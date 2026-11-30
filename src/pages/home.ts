// 页面1：今日飞行

import { MOTIVATIONS, portholeForHeight } from '../lib/data';
import {
  addRecord,
  CHALLENGE_TARGET,
  checkedDays,
  isComplete,
  nextMilestone,
  plannedEndDate,
  totalHeight,
  type CheckinResult,
} from '../lib/store';
import { clamp, diffDays, fmtKm, fmtNum, pickRandom } from '../lib/utils';
import type { AppCtx } from '../ui/ctx';
import { celebrateComplete, showMilestoneQueue, showMotivationToast } from '../ui/celebrate';
import { buildStars, countUp, h, openOverlay } from '../ui/dom';
import { openRecordModal } from '../ui/modals';
import { openSyncModal } from '../ui/syncModal';
import { rocketSVG } from '../ui/rocket';
import { skyDecorHTML, skyTheme } from '../ui/sky';
import { cloudSave } from '../lib/cloud';

export function renderHome(container: HTMLElement, ctx: AppCtx): void {
  const { data, today } = ctx;
  const height = totalHeight(data);
  const todayKm = data.records[today] ?? 0;
  const day = checkedDays(data);
  const naturalDay = diffDays(data.startDate, today) + 1;
  const remaining = Math.max(CHALLENGE_TARGET - day, 0);
  const done = remaining === 0 && isComplete(data);
  const endDate = plannedEndDate(data, today);
  const theme = skyTheme(height);
  const next = nextMilestone(data);
  const porthole = portholeForHeight(height);

  // 距下一里程碑进度（在当前区间内线性）
  let progressPct = 0;
  let prevBase = 0;
  if (next) {
    const idx = [8848, 10000, 20000, 50000, 100000, 400000, 700000, 384400000];
    const i = idx.indexOf(next.h);
    prevBase = i > 0 ? idx[i - 1] : 0;
    progressPct = clamp(((height - prevBase) / (next.h - prevBase)) * 100, 0, 100);
  }

  const page = h<HTMLElement>(`
    <section class="page-enter flex h-full flex-col">
      <header class="px-5 pb-3 pt-5">
        <div class="flex items-end justify-between">
          <div>
            <div class="text-[10px] font-medium tracking-[0.32em] text-[#9AA3C7]">100 DAYS · ROCKET PROGRAM</div>
            <h1 class="mt-1 font-display text-[25px] leading-none text-[#F3EEFF]">百日跑步<span class="text-[#FF7A29]">·</span>火箭计划</h1>
          </div>
          <div class="flex flex-col items-end gap-1.5">
            <div class="day-badge">
              <span class="font-num text-[22px] leading-none text-[#FFC53D]">${day > 100 ? 100 : day}</span>
              <span class="text-[10px] text-[#9AA3C7]">/${CHALLENGE_TARGET} 打卡</span>
            </div>
            <button class="sync-btn" data-act="sync" type="button" aria-label="云同步"
              title="${data.syncedAt ? '数据已同步到云 · 点击管理' : '云同步 · 数据存服务器，换设备不丢'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6.5 16a4.5 4.5 0 1 1 .8-8.9A6 6 0 0 1 18.8 9.5a3.8 3.8 0 0 1-.3 6.6"/>
              </svg>
              <span class="sync-dot ${data.syncedAt ? 'is-on' : ''}"></span>
            </button>
          </div>
        </div>
        <p class="mt-1.5 text-[11px] leading-4 text-[#6F78A0]">
          启程第 ${naturalDay} 天 · ${done ? '100 天目标已达成，可以继续加注燃料' : `打卡满 ${CHALLENGE_TARGET} 天即达成${endDate ? ` · 预计 ${endDate}` : ''} · 缺卡自动顺延`}
        </p>
      </header>

      <div class="sky relative mx-4 flex-1 overflow-hidden rounded-[24px] border border-[#FFFFFF10]"
           style="background: linear-gradient(180deg, ${theme.stops.join(', ')});">
        <div class="stars" data-stars></div>
        ${skyDecorHTML(theme)}

        <div class="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center pt-4">
          <div class="text-[10px] tracking-[0.28em] text-[#9AA3C7]">当前累计高度 · ${theme.zone}</div>
          <div class="mt-1 flex items-baseline gap-1.5">
            <span class="alt-num font-num text-[44px] leading-none text-[#FFF9EE]" data-alt>${fmtNum(height)}</span>
            <span class="text-[14px] text-[#9AA3C7]">m</span>
          </div>
          <div class="mt-1.5 rounded-full border border-[#FFC53D33] bg-[#FFC53D12] px-3 py-0.5 text-[12px] text-[#FFC53D]">
            今日推进 <span class="font-num" data-today-add>+${fmtNum(todayKm * 1000)}</span> m
          </div>
        </div>

        <div class="rocket-stage" data-rocket>
          ${rocketSVG()}
        </div>

        <button class="porthole-chip" data-act="porthole" type="button" aria-label="查看舷窗风景">
          <span class="porthole-thumb"><img src="${porthole.img}" alt="此刻窗外" /></span>
          <span class="text-left leading-tight">
            <span class="block text-[9px] tracking-[0.2em] text-[#9AA3C7]">此刻窗外</span>
            <span class="block text-[12px] text-[#FFF3D6]">${porthole.label}</span>
          </span>
        </button>
      </div>

      <div class="px-5 pb-4 pt-3.5">
        ${
          next
            ? `<div class="mb-3">
                <div class="flex items-baseline justify-between text-[12px]">
                  <span class="text-[#9AA3C7]">下一站 · <b class="text-[#E8B54D]">${next.emoji} ${next.name}</b></span>
                  <span class="font-num text-[#C9CFE8]">${fmtNum(height)} / ${fmtNum(next.h)} m</span>
                </div>
                <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-[#FFFFFF12]">
                  <div class="progress-fire h-full rounded-full" style="width: ${progressPct.toFixed(1)}%"></div>
                </div>
                <div class="mt-1 text-right text-[11px] text-[#6F78A0]">还差 ${fmtNum(next.h - height)} m ≈ ${fmtKm((next.h - height) / 1000)} km</div>
              </div>`
            : `<div class="mb-3 rounded-2xl border border-[#E8B54D44] bg-[#E8B54D12] px-4 py-2.5 text-center text-[13px] text-[#E8B54D]">🌕 已抵达月球！百日奔月计划圆满完成</div>`
        }
        <button class="btn-fire w-full text-[17px]" data-act="checkin">
          ${todayKm > 0 ? `已飞 ${fmtKm(todayKm)} km · 打卡/补录` : '今日打卡 · 可补录漏卡'}
        </button>
      </div>
    </section>
  `);

  container.innerHTML = '';
  container.appendChild(page);

  const starsBox = page.querySelector<HTMLElement>('[data-stars]');
  if (starsBox) buildStars(starsBox, theme.stars);

  page.querySelector<HTMLButtonElement>('[data-act="checkin"]')?.addEventListener('click', () => {
    openRecordModal({
      title: '今日打卡 / 补录',
      minDate: data.startDate,
      maxDate: today,
      defaultDate: today,
      getExistingKm: (d: string) => ctx.data.records[d] ?? 0,
      onConfirm: (date: string, km: number) => {
        const res = addRecord(ctx.data, date, km);
        // 异步推送云端（失败静默，本地数据始终可用）
        void cloudSave(ctx.data);
        const finalCelebrate = (): void => celebrateComplete(ctx.data, ctx.today);
        if (date === ctx.today) {
          // 今日打卡 → 完整升空仪式
          playLaunch(page, ctx, res, km, finalCelebrate);
        } else {
          // 补录过去某天 → 轻量更新 + 提示
          ctx.refresh();
          showMotivationToast(`已补录 ${date} · ${pickRandom(MOTIVATIONS)}`, km);
          if (res.newMilestones.length > 0) {
            window.setTimeout(() => showMilestoneQueue(res.newMilestones, finalCelebrate), 650);
          } else {
            window.setTimeout(finalCelebrate, 1900);
          }
        }
      },
    });
  });

  page.querySelector<HTMLButtonElement>('[data-act="sync"]')?.addEventListener('click', () => {
    openSyncModal(ctx);
  });

  page.querySelector<HTMLButtonElement>('[data-act="porthole"]')?.addEventListener('click', () => {
    openPortholeView(porthole.img, porthole.label, height);
  });
}

/** 舷窗风景大图弹层（此刻窗外） */
function openPortholeView(img: string, label: string, height: number): void {
  const card = h<HTMLDivElement>(`
    <div class="milestone-card relative w-[86vw] max-w-[340px] rounded-2xl px-6 pb-6 pt-7 text-center">
      <div class="porthole-photo"><img src="${img}" alt="${label}舷窗风景" /></div>
      <div class="mt-3 text-[12px] tracking-[0.3em] text-[#E8B54D]">此刻窗外</div>
      <h3 class="mt-1 font-display text-[24px] text-[#FFF3D6]">${label}</h3>
      <div class="mt-2 inline-block rounded-full border border-[#FFFFFF1A] bg-[#FFFFFF0A] px-3 py-1 text-[12px] text-[#9AA3C7]">
        当前高度 ${fmtNum(height)} m
      </div>
      <button class="btn-fire mt-5 w-full" data-act="close">继续飞行</button>
    </div>
  `);
  const close = openOverlay(card);
  card.querySelector<HTMLButtonElement>('[data-act="close"]')?.addEventListener('click', () => close());
}

/** 打卡后的火箭上升仪式：火焰变大 → 星空移动 → 屏幕微震 → 数字滚动 → 激励语 → 里程碑庆祝 */
function playLaunch(page: HTMLElement, ctx: AppCtx, res: CheckinResult, addedKm: number, onDone?: () => void): void {
  const sky = page.querySelector<HTMLElement>('.sky');
  const altEl = page.querySelector<HTMLElement>('[data-alt]');
  const addEl = page.querySelector<HTMLElement>('[data-today-add]');
  document.getElementById('app')?.classList.add('shake');
  sky?.classList.add('launching');

  window.setTimeout(() => {
    if (altEl) countUp(altEl, res.prevHeight, res.newHeight, 950, fmtNum);
    // 今日增量同步滚动（从打卡前的今日值到新今日值）
    if (addEl) {
      const newTodayM = (ctx.data.records[ctx.today] ?? 0) * 1000;
      countUp(addEl, newTodayM - addedKm * 1000, newTodayM, 950, (v: number) => `+${fmtNum(v)}`);
    }
  }, 260);

  window.setTimeout(() => {
    document.getElementById('app')?.classList.remove('shake');
    sky?.classList.remove('launching');
    showMotivationToast(pickRandom(MOTIVATIONS), addedKm);
    ctx.refresh();
    if (res.newMilestones.length > 0) {
      window.setTimeout(() => showMilestoneQueue(res.newMilestones, onDone), 650);
    } else {
      window.setTimeout(() => onDone?.(), 1900);
    }
  }, 1500);
}
