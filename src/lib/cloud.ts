// 云同步客户端：数据推送到服务器（Supabase），支持换浏览器/设备用同步码恢复
import { ensureUserKey, loadData, saveData, type AppData } from './store';

interface ResolveResult {
  resolved: boolean;
  userKey: string | null;
  data: AppData | null;
}

async function post<T>(url: string, body: unknown, timeoutMs = 8000): Promise<T | null> {
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** 推送到云端（失败静默，本地数据始终可用） */
export async function cloudSave(data: AppData): Promise<boolean> {
  if (!data.userKey) return false;
  const res = await post<{ ok: boolean }>('/api/cloud/save', { userKey: data.userKey, data });
  if (res?.ok) {
    data.syncedAt = Date.now();
    saveData(data);
    return true;
  }
  return false;
}

/** 按 userKey 拉取云端数据 */
export async function cloudLoad(userKey: string): Promise<AppData | null> {
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`/api/cloud/load?userKey=${encodeURIComponent(userKey)}`, { signal: ctrl.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { data: AppData | null };
    return json?.data ?? null;
  } catch {
    return null;
  }
}

/** 生成/查看 6 位同步码（同设备可重复获取） */
export async function cloudLink(userKey: string): Promise<string | null> {
  const res = await post<{ ok: boolean; code: string }>('/api/cloud/link', { userKey });
  return res?.ok ? res.code : null;
}

/** 输入同步码恢复：返回目标设备数据 */
export async function cloudResolve(code: string): Promise<ResolveResult> {
  const res = await post<ResolveResult>('/api/cloud/resolve', { code });
  return res ?? { resolved: false, userKey: null, data: null };
}

/** 合并本地与云端数据：并集，不丢任何一端的数据 */
export function mergeData(local: AppData, remote: AppData | null): AppData {
  const localSynced = typeof local.syncedAt === 'number' ? local.syncedAt : 0;
  const remoteSynced = remote && typeof remote.syncedAt === 'number' ? remote.syncedAt : 0;
  const cloudData = remote ?? {
    startDate: local.startDate,
    records: {},
    seenMilestones: [],
    onboarded: local.onboarded,
    userKey: undefined,
    syncedAt: 0,
  };

  // 开始日期取较早；记录逐日取较大值；里程碑取并集
  const startDate = local.startDate < cloudData.startDate ? local.startDate : cloudData.startDate;
  const records: Record<string, number> = { ...cloudData.records };
  for (const [k, v] of Object.entries(local.records)) {
    const prev = records[k] ?? 0;
    if (v > prev) records[k] = v;
  }
  const seenSet = new Set([...(cloudData.seenMilestones ?? []), ...(local.seenMilestones ?? [])]);

  return {
    startDate,
    records,
    seenMilestones: Array.from(seenSet).sort((a, b) => a - b),
    onboarded: local.onboarded || (cloudData.onboarded ?? false),
    userKey: local.userKey ?? cloudData.userKey,
    syncedAt: Math.max(localSynced, remoteSynced),
  };
}

/** 启动时同步：先推本地，再拉云端合并（合并有变化则写回两端） */
export async function syncOnBoot(): Promise<boolean> {
  const local = loadData();
  if (!local || !local.onboarded) return false;
  ensureUserKey(local);

  // 1) 推送本地最新 → 2) 拉云端 → 3) 合并
  await cloudSave(local);
  if (!local.userKey) return false;
  const remote = await cloudLoad(local.userKey);
  const merged = mergeData(local, remote);
  const mergedChanged =
    merged.startDate !== local.startDate ||
    JSON.stringify(merged.records) !== JSON.stringify(local.records) ||
    merged.seenMilestones.join(',') !== local.seenMilestones.join(',');

  if (mergedChanged || !remote) {
    saveData(merged);
    await cloudSave(merged);
  }
  return true;
}