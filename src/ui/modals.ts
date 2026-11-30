// 录入弹窗（今日打卡 / 历史补录共用）与首次引导

import { h, openOverlay } from './dom';
import { diffDays, fmtDate, todayStr } from '../lib/utils';

export interface RecordModalOpts {
  title: string;
  /** 日期可选范围 */
  minDate: string;
  maxDate: string;
  /** 默认选中日期（今日打卡传今天，点格子补录传该格子日期） */
  defaultDate: string;
  /** 该日期已有公里数（用于提示累加） */
  existingKm?: number;
  /** 根据所选日期动态返回已有公里数 */
  getExistingKm?: (date: string) => number;
  onConfirm: (date: string, km: number) => void;
}

/**
 * 打卡 / 补录共用弹窗。
 * 日期默认选中 defaultDate；"回到今天"快捷；切换日期时动态提示该日已有记录（将累加）。
 */
export function openRecordModal(opts: RecordModalOpts): void {
  const today = todayStr();
  const isDefaultToday = opts.defaultDate === today;
  const distText = isDefaultToday
    ? '今天'
    : diffDays(opts.defaultDate, today) > 0
      ? `补录 · ${diffDays(opts.defaultDate, today)} 天前`
      : today;

  const card = h<HTMLDivElement>(`
    <div class="sheet w-full max-w-[430px] rounded-t-3xl px-6 pb-8 pt-5">
      <div class="mx-auto mb-4 h-1 w-10 rounded-full bg-[#FFFFFF2E]"></div>
      <h3 class="font-display text-[20px] text-[#F3EEFF]">${opts.title}</h3>

      <div class="mt-4 flex items-end justify-between">
        <label class="text-[12px] text-[#9AA3C7]">打卡日期（补录前几天直接选日期）</label>
        <button class="back-today ${isDefaultToday ? 'hidden' : ''}" data-f="today" type="button">回到今天</button>
      </div>
      <div class="mt-1 flex items-center gap-2">
        <input data-f="date" type="date" min="${opts.minDate}" max="${opts.maxDate}" value="${opts.defaultDate}"
          class="field flex-1" />
        <span class="shrink-0 rounded-full border border-[#FFC53D33] bg-[#FFC53D12] px-2.5 py-1 text-[11px] text-[#FFC53D]" data-f="date-tag">${distText}</span>
      </div>

      <label class="mt-4 block text-[12px] text-[#9AA3C7]">跑步距离（公里，支持小数）</label>
      <div class="mt-1 flex items-center gap-2">
        <input data-f="km" type="number" inputmode="decimal" step="0.1" min="0" max="200" placeholder="例如 5.2"
          class="field w-full text-[20px] font-semibold" />
        <span class="shrink-0 text-[14px] text-[#9AA3C7]">km</span>
      </div>
      <div data-f="hint" class="mt-2 min-h-[18px] text-[12px] text-[#9AA3C7]">
        ${opts.existingKm && opts.existingKm > 0 ? `该日已记录 ${opts.existingKm} km，本次将累加` : '换算规则：1 公里 = 1000 米爬升高度'}
      </div>
      <div class="mt-4 grid grid-cols-4 gap-2">
        ${[3, 5, 8, 10].map(v => `<button class="quick-km" data-km="${v}">${v} km</button>`).join('')}
      </div>
      <button class="btn-fire mt-5 w-full" data-act="ok">点火 · 确认打卡</button>
    </div>
  `);
  const close = openOverlay(card, { dismissible: true });
  const kmInput = card.querySelector<HTMLInputElement>('[data-f="km"]')!;
  const dateInput = card.querySelector<HTMLInputElement>('[data-f="date"]')!;
  const dateTag = card.querySelector<HTMLSpanElement>('[data-f="date-tag"]')!;
  const todayBtn = card.querySelector<HTMLButtonElement>('[data-f="today"]')!;
  const hint = card.querySelector<HTMLDivElement>('[data-f="hint"]')!;

  const updateDateHint = (): void => {
    const v = dateInput.value;
    const backDays = diffDays(v, today);
    dateTag.textContent = v === today ? '今天' : backDays > 0 ? `补录 · ${backDays} 天前` : today;
    const existed = opts.getExistingKm ? opts.getExistingKm(v) : 0;
    hint.classList.remove('text-[#FF8A6A]');
    hint.textContent = existed > 0 ? `该日已记录 ${existed} km，本次将累加` : '换算规则：1 公里 = 1000 米爬升高度';
  };

  dateInput.addEventListener('change', updateDateHint);
  todayBtn.addEventListener('click', () => {
    dateInput.value = today;
    updateDateHint();
  });

  card.querySelectorAll<HTMLButtonElement>('.quick-km').forEach(btn => {
    btn.addEventListener('click', () => {
      kmInput.value = btn.dataset.km ?? '';
      kmInput.focus();
    });
  });

  card.querySelector<HTMLButtonElement>('[data-act="ok"]')?.addEventListener('click', () => {
    const km = Number(kmInput.value);
    if (!Number.isFinite(km) || km <= 0) {
      hint.textContent = '请输入大于 0 的公里数';
      hint.classList.add('text-[#FF8A6A]');
      kmInput.focus();
      return;
    }
    if (km > 200) {
      hint.textContent = '单日超过 200 公里？火箭也装不下这么多燃料';
      hint.classList.add('text-[#FF8A6A]');
      return;
    }
    const date = dateInput.value;
    if (!date || date < opts.minDate || date > opts.maxDate) {
      hint.textContent = `日期需在 ${opts.minDate} ~ ${opts.maxDate} 之间`;
      hint.classList.add('text-[#FF8A6A]');
      return;
    }
    close();
    opts.onConfirm(date, Math.round(km * 100) / 100);
  });
  window.setTimeout(() => kmInput.focus(), 320);
}

/** 首次引导的两种去向：新建挑战 / 用同步码恢复另一台设备的数据 */
export type OnboardingResult =
  | { mode: 'new'; startDate: string }
  | { mode: 'restore'; code: string };

/** 首次进入欢迎引导（支持换设备用同步码恢复） */
export function openOnboarding(onDone: (res: OnboardingResult) => void): void {
  const today = todayStr();
  const card = h<HTMLDivElement>(`
    <div class="sheet w-full max-w-[430px] rounded-t-3xl px-7 pb-9 pt-6 text-center">
      <div class="mx-auto mb-4 h-1 w-10 rounded-full bg-[#FFFFFF2E]"></div>
      <div class="text-[13px] tracking-[0.35em] text-[#E8B54D]">MISSION BRIEFING</div>
      <h2 class="mt-2 font-display text-[30px] leading-tight text-[#F3EEFF]">欢迎登船，宇航员</h2>
      <p class="mt-3 text-[13.5px] leading-6 text-[#C9CFE8]">
        未来 <b class="text-[#FFC53D]">100 天</b>，每一次跑步都会为火箭加注燃料：<br/>
        <b class="text-[#FF7A29]">1 公里 = 1000 米爬升高度</b>，累计高度决定你看到的风景。<br/>
        从珠穆朗玛到卡门线，终点是 <b class="text-[#E8B54D]">38.4 万公里外的月球</b>。
      </p>
      <div data-f="new-box" class="mt-5 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF08] px-4 py-3 text-left">
        <label class="block text-[12px] text-[#9AA3C7]">确认挑战开始日期</label>
        <input data-f="start" type="date" value="${today}" max="${today}" class="field mt-1 w-full" />
        <p class="mt-1.5 text-[11.5px] leading-5 text-[#6F78A0]">默认今天。挑战目标为<b class="text-[#C9CFE8]">打卡满 100 天</b>——偶尔忘打卡，完成日自动顺延，不用慌；也可随时从「百日记录」补录。</p>
      </div>
      <button class="btn-fire mt-6 w-full text-[17px]" data-act="go">点火启程</button>
      <button class="mt-3 w-full py-1 text-center text-[12.5px] text-[#8EA0CC] underline underline-offset-4 decoration-[#8EA0CC44]" data-f="restore-toggle" type="button">换过浏览器 / 手机？输入同步码恢复之前的数据</button>
      <div data-f="restore-box" class="mt-3 hidden rounded-2xl border border-[#E8B54D33] bg-[#E8B54D0D] px-4 py-3 text-left">
        <label class="block text-[12px] text-[#E8B54D]">输入另一台设备上的 6 位同步码</label>
        <input data-f="code" type="text" maxlength="8" autocomplete="off" spellcheck="false"
          placeholder="例如 AB3K9Z" class="field mt-1.5 w-full text-center uppercase tracking-[0.3em]" />
        <p data-f="restore-hint" class="mt-1.5 min-h-[16px] text-[11.5px] leading-4 text-[#6F78A0]">同步码可在旧设备的「云同步」面板中查看。</p>
        <button class="btn-ghost mt-2 w-full" data-act="restore">验证同步码并恢复</button>
      </div>
    </div>
  `);
  openOverlay(card, { dismissible: false });
  const newBox = card.querySelector<HTMLDivElement>('[data-f="new-box"]')!;
  const restoreBox = card.querySelector<HTMLDivElement>('[data-f="restore-box"]')!;
  const restoreHint = card.querySelector<HTMLParagraphElement>('[data-f="restore-hint"]')!;

  card.querySelector<HTMLButtonElement>('[data-f="restore-toggle"]')?.addEventListener('click', () => {
    newBox.classList.add('hidden');
    restoreBox.classList.remove('hidden');
  });

  card.querySelector<HTMLButtonElement>('[data-act="go"]')?.addEventListener('click', () => {
    const v = card.querySelector<HTMLInputElement>('[data-f="start"]')?.value;
    const start = v && v <= today ? v : today;
    // 移除弹层（此处直接关掉最近一个 overlay）
    document.querySelectorAll('.overlay').forEach(o => o.remove());
    onDone({ mode: 'new', startDate: start });
  });

  card.querySelector<HTMLButtonElement>('[data-act="restore"]')?.addEventListener('click', () => {
    const code = card.querySelector<HTMLInputElement>('[data-f="code"]')?.value.trim().toUpperCase() ?? '';
    if (code.length < 4) {
      restoreHint.textContent = '请输入完整的 6 位同步码（在旧设备「云同步」中查看）';
      restoreHint.classList.add('text-[#FF8A6A]');
      return;
    }
    document.querySelectorAll('.overlay').forEach(o => o.remove());
    onDone({ mode: 'restore', code });
  });
  // 日期输入兜底：某些 WebView 对 date 支持不佳时允许手输
  const startInput = card.querySelector<HTMLInputElement>('[data-f="start"]');
  startInput?.addEventListener('blur', () => {
    const v = startInput.value;
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) startInput.value = fmtDate(d);
    }
  });
}