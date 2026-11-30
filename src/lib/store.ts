// localStorage 数据层与派生计算

import { KM_TO_M, MILESTONES, type Milestone } from './data';
import { addDays, todayStr } from './utils';

export interface AppData {
  /** 挑战开始日期 YYYY-MM-DD */
  startDate: string;
  /** 日期 -> 当天跑步公里数 */
  records: Record<string, number>;
  /** 已庆祝过的里程碑高度 */
  seenMilestones: number[];
  /** 是否完成首次引导 */
  onboarded: boolean;
  /** 设备身份键（云同步用），跨浏览器迁移靠同步码恢复 */
  userKey?: string;
  /** 最近一次云端同步时间（epoch ms） */
  syncedAt?: number;
  /** 本设备的 6 位同步码（换设备恢复用） */
  syncCode?: string;
  /** 是否已庆祝过 100 天达成 */
  seenComplete?: boolean;
}

const STORAGE_KEY = 'rocket100.v1';

/** 生成设备身份键（浏览器端 UUID） */
export function newUserKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fallback 到时间戳随机串
  }
  return `k_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/** 确保 data 上有 userKey（无则生成并持久化） */
export function ensureUserKey(data: AppData): void {
  if (!data.userKey) {
    data.userKey = newUserKey();
    saveData(data);
  }
}

export function loadData(): AppData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as AppData;
    if (!data.startDate || typeof data.records !== 'object') return null;
    if (!Array.isArray(data.seenMilestones)) data.seenMilestones = [];
    return data;
  } catch {
    return null;
  }
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function createData(startDate: string): AppData {
  const data: AppData = { startDate, records: {}, seenMilestones: [], onboarded: true };
  saveData(data);
  return data;
}

export function totalKm(data: AppData): number {
  return Object.values(data.records).reduce((s, v) => s + v, 0);
}

export function totalHeight(data: AppData): number {
  return totalKm(data) * KM_TO_M;
}

/** 打卡记录过的天数 */
export function checkedDays(data: AppData): number {
  return Object.values(data.records).filter(v => v > 0).length;
}

/** 某日结束时的累计高度（米）：该日及之前所有打卡之和 × 1000 */
export function heightAfterDate(data: AppData, date: string): number {
  let km = 0;
  for (const [d, v] of Object.entries(data.records)) {
    if (d <= date) km += v;
  }
  return km * KM_TO_M;
}

/** 挑战目标：打卡满 100 天即达成（缺卡自动顺延，无硬性截止日） */
export const CHALLENGE_TARGET = 100;

/** 是否已达成 100 天打卡目标 */
export function isComplete(data: AppData): boolean {
  return checkedDays(data) >= CHALLENGE_TARGET;
}

/** 预计达成日：按「从今天起不再缺卡」推算；中途缺卡会自动顺延 */
export function plannedEndDate(data: AppData, today: string): string | null {
  if (isComplete(data)) return null;
  const remaining = CHALLENGE_TARGET - checkedDays(data);
  const todayChecked = (data.records[today] ?? 0) > 0;
  // 今天已打卡 → 从明天起还需 remaining 天；今天未打卡 → 今天也能算一天
  const extra = todayChecked ? remaining : remaining - 1;
  return addDays(today, Math.max(extra, 0));
}

/** 已打卡日期（按日期升序），第 k 项即第 k 次打卡 */
export function sortedCheckinDates(data: AppData): string[] {
  return Object.keys(data.records)
    .filter(k => (data.records[k] ?? 0) > 0)
    .sort();
}

/** 连续打卡天数（今天未打卡则从前一天往前数） */
export function streakDays(data: AppData, today: string): number {
  let streak = 0;
  let cursor = data.records[today] ? today : addDays(today, -1);
  // 开始日期之前不算
  while (data.records[cursor] && data.records[cursor] > 0 && cursor >= data.startDate) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** 单日最高纪录 */
export function maxSingleKm(data: AppData): number {
  const vals = Object.values(data.records);
  return vals.length ? Math.max(...vals) : 0;
}

export interface CheckinResult {
  prevHeight: number;
  newHeight: number;
  /** 本次跨越的、尚未庆祝过的里程碑（升序） */
  newMilestones: Milestone[];
}

/** 录入打卡（同一天多次会累加），返回本次跨越的里程碑 */
export function addRecord(data: AppData, date: string, km: number): CheckinResult {
  const prevHeight = totalHeight(data);
  data.records[date] = Math.round(((data.records[date] ?? 0) + km) * 100) / 100;
  const newHeight = totalHeight(data);
  const newMilestones = MILESTONES.filter(
    m => m.h > prevHeight && m.h <= newHeight && !data.seenMilestones.includes(m.h),
  );
  for (const m of newMilestones) data.seenMilestones.push(m.h);
  saveData(data);
  return { prevHeight, newHeight, newMilestones };
}

/** 当前已抵达的最高里程碑（未达任何一个返回 null） */
export function currentMilestone(data: AppData): Milestone | null {
  const h = totalHeight(data);
  let cur: Milestone | null = null;
  for (const m of MILESTONES) {
    if (h >= m.h) cur = m;
  }
  return cur;
}

/** 下一个待抵达里程碑 */
export function nextMilestone(data: AppData): Milestone | null {
  const h = totalHeight(data);
  for (const m of MILESTONES) {
    if (h < m.h) return m;
  }
  return null;
}

export { todayStr };
