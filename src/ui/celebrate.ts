// 里程碑庆祝卡片与激励 toast

import type { Milestone } from '../lib/data';
import { isComplete, saveData, type AppData } from '../lib/store';
import { fmtDate, fmtMilestoneHeight } from '../lib/utils';
import { h, openOverlay, particleBurst } from './dom';

/** 依次弹出里程碑庆祝卡片队列 */
export function showMilestoneQueue(milestones: Milestone[], onAllDone?: () => void): void {
  const queue = [...milestones];
  const showNext = (): void => {
    const m = queue.shift();
    if (!m) {
      onAllDone?.();
      return;
    }
    const card = h<HTMLDivElement>(`
      <div class="milestone-card relative w-[86vw] max-w-[340px] rounded-2xl px-6 pb-6 pt-7 text-center">
        <div class="burst-layer"></div>
        <div class="porthole-photo"><img src="${m.img}" alt="${m.name}舷窗风景" /></div>
        <div class="mt-3 text-[13px] tracking-[0.3em] text-[#E8B54D]">NEW MILESTONE · 舷窗风景</div>
        <h3 class="mt-1 font-display text-[26px] leading-tight text-[#FFF3D6]">恭喜抵达<br/>「${m.name}」</h3>
        <div class="mt-2 inline-block rounded-full border border-[#E8B54D55] bg-[#E8B54D14] px-3 py-1 text-[12px] text-[#E8B54D]">
          ${m.emoji} 高度 ${fmtMilestoneHeight(m.h)}
        </div>
        <p class="mt-3 text-[13.5px] leading-6 text-[#C9CFE8]">${m.desc}</p>
        <p class="mt-2 text-[13px] leading-6 text-[#9AA3C7]">${m.congrats}</p>
        <button class="btn-fire mt-5 w-full" data-act="next">继续飞行</button>
      </div>
    `);
    const close = openOverlay(card);
    const burstLayer = card.querySelector<HTMLDivElement>('.burst-layer');
    if (burstLayer) {
      particleBurst(burstLayer, 26);
      window.setTimeout(() => particleBurst(burstLayer, 16), 420);
    }
    card.querySelector<HTMLButtonElement>('[data-act="next"]')?.addEventListener('click', () => {
      close();
      window.setTimeout(showNext, 280);
    });
  };
  showNext();
}

/** 打卡成功后的激励 toast（自动消失） */
export function showMotivationToast(message: string, addedKm: number): void {
  document.querySelectorAll('.motivation-toast').forEach(n => n.remove());
  const toast = h<HTMLDivElement>(`
    <div class="motivation-toast">
      <div class="text-[15px] font-semibold text-[#FFC53D]">+${addedKm} km · 推进成功</div>
      <div class="mt-1 text-[13.5px] leading-5 text-[#F3EEFF]">${message}</div>
    </div>
  `);
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('motivation-toast-show'));
  window.setTimeout(() => {
    toast.classList.remove('motivation-toast-show');
    window.setTimeout(() => toast.remove(), 400);
  }, 3400);
}

/** 达成 100 天打卡时弹出任务达成庆祝卡（每种数据只弹一次） */
export function celebrateComplete(data: AppData, today: string): void {
  if (!isComplete(data) || data.seenComplete) return;
  data.seenComplete = true;
  saveData(data);
  const card = h<HTMLDivElement>(`
    <div class="milestone-card relative w-[86vw] max-w-[340px] rounded-2xl px-6 pb-6 pt-9 text-center">
      <div class="burst-layer"></div>
      <div class="milestone-medal">🏆</div>
      <div class="mt-3 text-[12px] tracking-[0.3em] text-[#E8B54D]">MISSION ACCOMPLISHED</div>
      <h3 class="mt-2 font-display text-[27px] leading-tight text-[#FFF3D6]">跑满 100 天<br/>任务达成！</h3>
      <p class="mt-3 text-[13.5px] leading-6 text-[#C9CFE8]">
        从 ${data.startDate} 启程，到今天 ${fmtDate(new Date())}，<br/>
        你一共点亮了 <b class="text-[#FFC53D]">100 个打卡格</b>。<br/>
        每一公里都算数，火箭已经带着你出发了。
      </p>
      <p class="mt-2 text-[12.5px] leading-5 text-[#9AA3C7]">太空地图里，38.4 万公里外的月球仍在等你继续加注燃料。</p>
      <button class="btn-fire mt-5 w-full" data-act="done">继续星辰大海</button>
    </div>
  `);
  const close = openOverlay(card);
  const burstLayer = card.querySelector<HTMLDivElement>('.burst-layer');
  if (burstLayer) {
    particleBurst(burstLayer, 30);
    window.setTimeout(() => particleBurst(burstLayer, 18), 420);
  }
  card.querySelector<HTMLButtonElement>('[data-act="done"]')?.addEventListener('click', close);
}
