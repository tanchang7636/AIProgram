// 页面3：百日记录

import {
  addRecord,
  CHALLENGE_TARGET,
  checkedDays,
  heightAfterDate,
  maxSingleKm,
  plannedEndDate,
  sortedCheckinDates,
  streakDays,
  totalHeight,
  totalKm,
} from '../lib/store';
import { MOTIVATIONS, portholeForHeight } from '../lib/data';
import { addDays, fmtHeightHuman, fmtKm, fmtNum, pickRandom } from '../lib/utils';
import type { AppCtx } from '../ui/ctx';
import { celebrateComplete, showMilestoneQueue, showMotivationToast } from '../ui/celebrate';
import { h, openOverlay } from '../ui/dom';
import { openRecordModal } from '../ui/modals';
import { cloudSave } from '../lib/cloud';

function statCard(label: string, value: string, unit: string): string {
  return `
    <div class="stat-card">
      <div class="font-num text-[20px] leading-tight text-[#FFF9EE]">${value}<span class="ml-0.5 text-[11px] text-[#9AA3C7]">${unit}</span></div>
      <div class="mt-0.5 text-[11px] text-[#9AA3C7]">${label}</div>
    </div>`;
}

export function renderRecords(container: HTMLElement, ctx: AppCtx): void {
  const { data, today } = ctx;
  const tKm = totalKm(data);
  const tH = totalHeight(data);
  const days = checkedDays(data);
  const streak = streakDays(data, today);
  const maxKm = maxSingleKm(data);
  const remaining = Math.max(CHALLENGE_TARGET - days, 0);
  const endDate = plannedEndDate(data, today);

  // —— 10x10 打卡格子（按打卡序号排列，第 k 格 = 第 k 次打卡；点击可直接补录）——
  const checkDates = sortedCheckinDates(data);
  const todaySlot = (data.records[today] ?? 0) > 0
    ? checkDates.indexOf(today) + 1 // 今天已打卡 → 高亮当天所在格子
    : days + 1; // 今天未打卡 → 高亮下一个待打卡格
  const cells: string[] = [];
  for (let k = 1; k <= CHALLENGE_TARGET; k += 1) {
    const date = checkDates[k - 1];
    const km = date ? data.records[date] : 0;
    let cls = 'cell';
    let inner: string;
    if (km > 0) {
      cls += ' cell-lit';
      const md = date.slice(5).replace('-', '/');
      inner = `<span class="cell-km">${fmtKm(km)}</span><span class="cell-date">${md}</span>`;
    } else {
      cls += ' cell-missed';
      inner = `<span class="cell-day">${k}</span>`;
    }
    if (k === todaySlot) cls += ' cell-today';
    cls += ' cell-tappable';
    const title = km > 0 ? `补录/追加 ${date}` : '点击选择日期补录';
    cells.push(`<div class="${cls}" data-date="${date ?? ''}" title="${title}">${inner}</div>`);
  }

  // —— 近 30 天折线图 ——
  const chartHTML = buildChart(data, today);

  const page = h<HTMLElement>(`
    <section class="page-enter records-scroll flex h-full flex-col overflow-y-auto">
      <header class="px-5 pb-3 pt-5">
        <div class="text-[10px] font-medium tracking-[0.32em] text-[#9AA3C7]">FLIGHT LOG</div>
        <h1 class="mt-1 font-display text-[25px] leading-none text-[#F3EEFF]">百日记录</h1>
        <p class="mt-1.5 text-[11px] leading-4 text-[#6F78A0]">打卡满 ${CHALLENGE_TARGET} 天即达成 · 缺卡自动顺延，无需连续</p>
      </header>

      <div class="grid grid-cols-3 gap-2 px-4">
        ${statCard('已打卡', String(days), '天')}
        ${statCard('连续打卡', String(streak), '天')}
        ${statCard('还需打卡', String(remaining), '天')}
        ${statCard('累计公里', fmtKm(tKm), 'km')}
        ${statCard('累计高度', fmtHeightHuman(tH), '')}
        ${statCard('单日最高', fmtKm(maxKm), 'km')}
      </div>

      <div class="mx-4 mt-3 rounded-2xl border border-[#FFFFFF14] bg-[#10173699] p-3.5">
        <div class="mb-2 flex items-center justify-between">
          <span class="text-[13px] font-semibold text-[#C9CFE8]">百日打卡格子</span>
          <span class="text-[11px] text-[#6F78A0]">${data.startDate} 启程</span>
        </div>
        <div class="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border border-[#FFC53D26] bg-[#FFC53D0A] px-3 py-2 text-[11px] leading-5 text-[#C9CFE8]">
          <span>弹性截止：打卡满 <b class="text-[#FFC53D]">${CHALLENGE_TARGET} 天</b> 即达成，缺卡的日子不用急——</span>
          ${days >= CHALLENGE_TARGET
            ? '<b class="text-[#5EF2C8]">目标已达成！</b>'
            : `<span>完成日自动顺延${endDate ? `，预计 <b class="text-[#FFC53D]">${endDate}</b>（如不再缺卡）` : ''}</span>`}
        </div>
        <div class="mt-2.5 grid grid-cols-10 gap-[3px]">${cells.join('')}</div>
        <div class="mt-2.5 flex items-center gap-3 text-[10.5px] text-[#6F78A0]">
          <span class="flex items-center gap-1"><i class="legend legend-lit"></i>已打卡（公里 + 日期）</span>
          <span class="flex items-center gap-1"><i class="legend legend-missed"></i>待打卡</span>
        </div>
        <div class="mt-1.5 text-[10.5px] text-[#FFC53D66]">每一个格子代表一次打卡 · 点击已亮格子可补录该天公里数，点击灰色格子选择日期补录</div>
      </div>

      <div class="mx-4 mt-3 rounded-2xl border border-[#FFFFFF14] bg-[#10173699] p-3.5">
        <div class="mb-1 flex items-center justify-between">
          <span class="text-[13px] font-semibold text-[#C9CFE8]">近 30 天跑步趋势</span>
          <span class="text-[11px] text-[#6F78A0]">单位：km</span>
        </div>
        ${chartHTML}
      </div>

      <div class="px-4 pb-6 pt-3.5">
        <button class="btn-ghost w-full" data-act="backfill">补录历史打卡</button>
      </div>
    </section>
  `);

  container.innerHTML = '';
  container.appendChild(page);

  /** 补录提交的公共逻辑（保存 → 云端推送 → 刷新 → 轻量提示 → 里程碑庆祝 → 达成庆祝） */
  const submitBackfill = (date: string, km: number): void => {
    const res = addRecord(ctx.data, date, km);
    void cloudSave(ctx.data);
    ctx.refresh();
    showMotivationToast(`已补录 ${date} · ${pickRandom(MOTIVATIONS)}`, km);
    const finalCelebrate = (): void => celebrateComplete(ctx.data, ctx.today);
    if (res.newMilestones.length > 0) {
      window.setTimeout(() => showMilestoneQueue(res.newMilestones, finalCelebrate), 650);
    } else {
      window.setTimeout(finalCelebrate, 1400);
    }
  };

  page.querySelector<HTMLButtonElement>('[data-act="backfill"]')?.addEventListener('click', () => {
    openRecordModal({
      title: '补录历史打卡',
      minDate: data.startDate,
      maxDate: today,
      defaultDate: today,
      getExistingKm: (d: string) => ctx.data.records[d] ?? 0,
      onConfirm: submitBackfill,
    });
  });

  // 点击格子：已亮格子先看「当日飞行卡」（舷窗风景），灰色格子直接打开补录弹窗
  page.querySelectorAll<HTMLElement>('.cell-tappable').forEach(cell => {
    cell.addEventListener('click', () => {
      const date = cell.dataset.date ?? '';
      if (date) {
        const km = ctx.data.records[date] ?? 0;
        if (km > 0) {
          openDayFlightCard(ctx, date, km, submitBackfill);
          return;
        }
        openRecordModal({
          title: `补录 ${date}`,
          minDate: data.startDate,
          maxDate: today,
          defaultDate: date,
          getExistingKm: (d: string) => ctx.data.records[d] ?? 0,
          onConfirm: submitBackfill,
        });
      } else {
        openRecordModal({
          title: '补录打卡',
          minDate: data.startDate,
          maxDate: today,
          defaultDate: today,
          getExistingKm: (d: string) => ctx.data.records[d] ?? 0,
          onConfirm: submitBackfill,
        });
      }
    });
  });
}

/** 当日飞行卡：展示该天结束时的舷窗风景（按当日累计高度匹配层级）+ 数据，可进入补录/追加 */
function openDayFlightCard(ctx: AppCtx, date: string, km: number, onBackfill: (date: string, km: number) => void): void {
  const hAfter = heightAfterDate(ctx.data, date);
  const porthole = portholeForHeight(hAfter);
  const seq = sortedCheckinDates(ctx.data).indexOf(date) + 1;
  const card = h<HTMLDivElement>(`
    <div class="milestone-card relative w-[86vw] max-w-[340px] rounded-2xl px-6 pb-6 pt-7 text-center">
      <div class="porthole-photo"><img src="${porthole.img}" alt="${date}舷窗风景" /></div>
      <div class="mt-3 text-[12px] tracking-[0.3em] text-[#E8B54D]">第 ${seq} 次打卡 · 当日舷窗</div>
      <h3 class="mt-1 font-display text-[24px] leading-tight text-[#FFF3D6]">${date}</h3>
      <div class="mt-2.5 flex items-center justify-center gap-2">
        <span class="rounded-full border border-[#FFC53D44] bg-[#FFC53D12] px-3 py-1 font-num text-[12px] text-[#FFC53D]">+${fmtKm(km)} km</span>
        <span class="rounded-full border border-[#FFFFFF1A] bg-[#FFFFFF0A] px-3 py-1 font-num text-[12px] text-[#9AA3C7]">累计 ${fmtNum(hAfter)} m</span>
      </div>
      <p class="mt-2.5 text-[12.5px] leading-5 text-[#C9CFE8]">那天收工时，窗外是「${porthole.label}」的风景。</p>
      <button class="btn-ghost mt-4 w-full" data-act="edit">补录 / 追加这一天</button>
      <button class="btn-fire mt-2.5 w-full" data-act="close">收好这张舷窗照</button>
    </div>
  `);
  const close = openOverlay(card);
  card.querySelector<HTMLButtonElement>('[data-act="close"]')?.addEventListener('click', () => close());
  card.querySelector<HTMLButtonElement>('[data-act="edit"]')?.addEventListener('click', () => {
    close();
    window.setTimeout(() => {
      openRecordModal({
        title: `补录 ${date}（已有 ${fmtKm(km)} km）`,
        minDate: ctx.data.startDate,
        maxDate: ctx.today,
        defaultDate: date,
        getExistingKm: (d: string) => ctx.data.records[d] ?? 0,
        onConfirm: onBackfill,
      });
    }, 200);
  });
}

/** 近 30 天每日跑步距离 SVG 折线图 */
function buildChart(data: { startDate: string; records: Record<string, number> }, today: string): string {
  const challengeEnd = addDays(data.startDate, 99);
  const end = today < challengeEnd ? today : challengeEnd;
  let start = addDays(end, -29);
  if (start < data.startDate) start = data.startDate;

  const dates: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) dates.push(d);

  const values = dates.map(d => data.records[d] ?? 0);
  const maxV = Math.max(...values, 1);
  const niceMax = Math.ceil(maxV / 5) * 5 || 5;

  const W = 340;
  const H = 150;
  const padL = 34;
  const padR = 10;
  const padT = 14;
  const padB = 24;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const n = values.length;

  const x = (i: number): number => padL + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number): number => padT + ih - (v / niceMax) * ih;

  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const baseY = padT + ih;
  const areaPath =
    n <= 1
      ? ''
      : `M ${x(0).toFixed(1)},${baseY} L ${points.split(' ').join(' L ')} L ${x(n - 1).toFixed(1)},${baseY} Z`;

  const gridLines = [0, niceMax / 2, niceMax]
    .map(
      v => `
      <line x1="${padL}" y1="${y(v)}" x2="${W - padR}" y2="${y(v)}" stroke="#FFFFFF10" stroke-dasharray="3 4"/>
      <text x="${padL - 5}" y="${y(v) + 3.5}" fill="#6F78A0" font-size="9" text-anchor="end" class="font-num">${v}</text>`,
    )
    .join('');

  const xLabels = dates
    .map((d, i) => ({ d, i }))
    .filter(({ i }) => i % 6 === 0 || i === n - 1)
    .map(({ d, i }) => {
      const [, mm, dd] = d.split('-');
      return `<text x="${x(i)}" y="${H - 8}" fill="#6F78A0" font-size="9" text-anchor="middle">${Number(mm)}/${dd}</text>`;
    })
    .join('');

  const dots = values
    .map((v, i) =>
      v > 0
        ? `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.6" fill="#FFC53D" stroke="#101736" stroke-width="1"/>`
        : '',
    )
    .join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" class="mt-1 w-full">
      <defs>
        <linearGradient id="chartArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FF7A29" stop-opacity="0.35"/>
          <stop offset="1" stop-color="#FF7A29" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${gridLines}
      ${areaPath ? `<path d="${areaPath}" fill="url(#chartArea)"/>` : ''}
      ${n > 1 ? `<polyline points="${points}" fill="none" stroke="#FF7A29" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${dots}
      ${xLabels}
    </svg>`;
}
