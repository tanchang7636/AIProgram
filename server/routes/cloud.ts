// 云同步 API：数据存 Supabase（server 端用 service_role_key 操作，RLS 已启用）
import { Router } from 'express';
import { getSupabaseClient } from '../src/storage/database/supabase-client';

const router = Router();

// 易辨识字符集（去掉 0/O/1/I/L）
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LEN = 6;

function randomCode(): string {
  let s = '';
  for (let i = 0; i < CODE_LEN; i++) {
    s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return s;
}

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// 保存整份数据（按 user_key upsert）
router.post('/api/cloud/save', async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const userKey = body?.userKey;
    const data = body?.data;
    if (typeof userKey !== 'string' || !userKey.trim() || !isPlainRecord(data)) {
      return res.status(400).json({ error: '参数无效：需要 userKey 与 data' });
    }
    const client = getSupabaseClient();
    const { error } = await client
      .from('rocket_records')
      .upsert({ user_key: userKey.trim(), data }, { onConflict: 'user_key' });
    if (error) throw new Error(`云端保存失败: ${error.message}`);
    res.json({ ok: true, savedAt: Date.now() });
  } catch (err) {
    next(err);
  }
});

// 按 user_key 拉取整份数据
router.get('/api/cloud/load', async (req, res, next) => {
  try {
    const userKey = String(req.query.userKey ?? '').trim();
    if (!userKey) return res.status(400).json({ error: '缺少 userKey' });
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('rocket_records')
      .select('data')
      .eq('user_key', userKey)
      .maybeSingle();
    if (error) throw new Error(`云端读取失败: ${error.message}`);
    res.json({ data: data?.data ?? null });
  } catch (err) {
    next(err);
  }
});

// 生成/查看同步码（将 user_key 绑定到一个 6 位短码）
router.post('/api/cloud/link', async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const userKey = typeof body?.userKey === 'string' ? body.userKey.trim() : '';
    if (!userKey) return res.status(400).json({ error: '需要 userKey' });
    const client = getSupabaseClient();

    for (let attempt = 0; attempt < 6; attempt++) {
      const code = randomCode();
      const { error } = await client.from('rocket_sync_codes').insert({ code, user_key: userKey });
      if (!error) return res.json({ ok: true, code });
      const msg = error.message ?? '';
      if (/23505/.test(msg)) continue; // 码冲突 → 换码重试
      if (/23503/.test(msg)) {
        // 外键缺失（该 user_key 尚无记录行）→ 先建占位记录再绑定一次
        const { error: fkErr } = await client
          .from('rocket_records')
          .upsert({ user_key: userKey, data: { created: true, syncedAt: Date.now() } }, { onConflict: 'user_key' });
        if (fkErr) throw new Error(`同步码生成失败: ${fkErr.message}`);
        const { error: retryErr } = await client.from('rocket_sync_codes').insert({ code, user_key: userKey });
        if (!retryErr) return res.json({ ok: true, code });
        if (!/23505/.test(retryErr.message ?? '')) throw new Error(`同步码生成失败: ${retryErr.message}`);
        continue;
      }
      throw new Error(`同步码生成失败: ${msg}`);
    }
    throw new Error('同步码生成失败: 重试次数超限');
  } catch (err) {
    next(err);
  }
});

// 输入同步码 → 找回 user_key 与该设备数据
router.post('/api/cloud/resolve', async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!code) return res.status(400).json({ error: '请输入同步码' });
    const client = getSupabaseClient();
    const { data: link, error } = await client
      .from('rocket_sync_codes')
      .select('user_key')
      .eq('code', code)
      .maybeSingle();
    if (error) throw new Error(`同步码查询失败: ${error.message}`);
    if (!link) return res.json({ resolved: false, userKey: null, data: null });

    const { data: rec, error: recErr } = await client
      .from('rocket_records')
      .select('data')
      .eq('user_key', link.user_key)
      .maybeSingle();
    if (recErr) throw new Error(`云端读取失败: ${recErr.message}`);
    res.json({ resolved: true, userKey: link.user_key, data: rec?.data ?? null });
  } catch (err) {
    next(err);
  }
});

export default router;