// 日期与格式化工具

/** 把 Date 格式化为本地 YYYY-MM-DD（避免 toISOString 的时区偏移） */
export function fmtDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 解析 YYYY-MM-DD 为本地 Date（零点） */
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 今天（YYYY-MM-DD） */
export function todayStr(): string {
  return fmtDate(new Date());
}

/** 日期加 n 天 */
export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return fmtDate(d);
}

/** 两个日期相差天数（b - a） */
export function diffDays(a: string, b: string): number {
  const ms = parseDate(b).getTime() - parseDate(a).getTime();
  return Math.round(ms / 86400000);
}

/** 千分位数字 */
export function fmtNum(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** 公里数显示：去掉多余的 0（5.0 -> 5，5.25 -> 5.25） */
export function fmtKm(km: number): string {
  return String(Math.round(km * 100) / 100);
}

/** 高度人性化显示（用于副文案） */
export function fmtHeightHuman(meters: number): string {
  if (meters >= 100000000) return `${(meters / 100000000).toFixed(2)} 亿米`;
  if (meters >= 10000) return `${(meters / 10000).toFixed(2)} 万米`;
  return `${fmtNum(meters)} 米`;
}

/** 里程碑高度的简短标签，如 38.4万km */
export function fmtMilestoneHeight(meters: number): string {
  if (meters >= 1000000) return `${fmtNum(meters / 1000)} km`;
  if (meters >= 10000) return `${fmtNum(meters)} m`;
  return `${fmtNum(meters)} m`;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** 时间戳（epoch ms）→ 显示 "M/D HH:MM"，今天则只显示 "HH:MM" */
export function fmtTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const date = `${d.getMonth() + 1}/${d.getDate()}`;
  return fmtDate(d) === todayStr() ? `${hh}:${mm}` : `${date} ${hh}:${mm}`;
}

/** 从数组随机取一条 */
export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
