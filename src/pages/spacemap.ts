// 页面2：太空地图（纵向高度轴）

import { GROUND_PORTHOLE, MILESTONES } from '../lib/data';
import { totalHeight } from '../lib/store';
import { fmtHeightHuman, fmtKm, fmtMilestoneHeight, fmtNum } from '../lib/utils';
import type { AppCtx } from '../ui/ctx';
import { h, openOverlay, particleBurst } from '../ui/dom';
import { rocketSVG } from '../ui/rocket';

interface Station {
  h: number;
  emoji: string;
  name: string;
  desc: string;
  congrats: string;
  img: string;
  isGround?: boolean;
}

const GROUND: Station = {
  h: 0,
  emoji: '🔥',
  name: '点火原点',
  desc: '一切开始的地方。发射架上还留着你的体温。',
  congrats: '梦想点火成功。',
  img: GROUND_PORTHOLE,
  isGround: true,
};

/** 自上而下的站点：月球在最顶，地面在最底 */
const STATIONS: Station[] = [...MILESTONES].reverse().map(m => ({ ...m })).concat(GROUND);

const SECTION_H = 168;
const PAD_Y = 34;

function nodeY(index: number): number {
  return PAD_Y + index * SECTION_H + 22;
}

/** 用对数刻度计算火箭在轴上的纵坐标（相邻站点间插值） */
function rocketY(height: number): number {
  if (height >= STATIONS[0].h) return nodeY(0);
  for (let i = 0; i < STATIONS.length - 1; i += 1) {
    const upper = STATIONS[i];
    const lower = STATIONS[i + 1];
    if (height <= upper.h && height >= lower.h) {
      const lo = Math.log(lower.h + 1);
      const hi = Math.log(upper.h + 1);
      const frac = hi === lo ? 0 : (Math.log(height + 1) - lo) / (hi - lo);
      return nodeY(i) + frac * (nodeY(i + 1) - nodeY(i));
    }
  }
  return nodeY(STATIONS.length - 1);
}

function stationHTML(s: Station, reached: boolean, index: number): string {
  return `
    <div class="map-station" style="top: ${nodeY(index)}px" data-station="${s.h}">
      <div class="map-node ${reached ? 'map-node-lit' : ''} ${s.isGround ? 'map-node-ground' : ''}">
        ${reached ? '✓' : ''}
      </div>
      <div class="map-card ${reached ? 'map-card-lit' : ''}">
        <div class="flex items-start gap-2.5">
          <div class="porthole-thumb ${reached ? '' : 'porthole-thumb-dim'}">
            <img src="${s.img}" alt="${s.name}舷窗风景" loading="lazy" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between">
              <span class="text-[15px]">${s.emoji}</span>
              <span class="font-num text-[11px] ${reached ? 'text-[#E8B54D]' : 'text-[#6F78A0]'}">${s.isGround ? '0 m' : fmtMilestoneHeight(s.h)}</span>
            </div>
            <div class="mt-0.5 font-display text-[17px] ${reached ? 'text-[#FFF3D6]' : 'text-[#8B92B8]'}">${s.name}</div>
            <div class="mt-0.5 text-[11.5px] leading-4 ${reached ? 'text-[#C9CFE8]' : 'text-[#5A628A]'}">${s.desc}</div>
            ${reached && !s.isGround ? '<div class="mt-1 inline-block rounded-full bg-[#E8B54D1F] px-2 py-0.5 text-[10px] tracking-widest text-[#E8B54D]">已抵达 · 徽章点亮</div>' : ''}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderSpaceMap(container: HTMLElement, ctx: AppCtx): void {
  const { data } = ctx;
  const height = totalHeight(data);
  const litCount = MILESTONES.filter(m => height >= m.h).length;
  const totalH = PAD_Y * 2 + (STATIONS.length - 1) * SECTION_H + 60;
  const ry = rocketY(height);
  // 已飞行路径：从地面节点（底部）到火箭位置
  const groundY = nodeY(STATIONS.length - 1);
  const glowBottom = totalH - groundY;

  const page = h<HTMLElement>(`
    <section class="page-enter flex h-full flex-col">
      <header class="px-5 pb-3 pt-5">
        <div class="flex items-end justify-between">
          <div>
            <div class="text-[10px] font-medium tracking-[0.32em] text-[#9AA3C7]">SPACE MAP</div>
            <h1 class="mt-1 font-display text-[25px] leading-none text-[#F3EEFF]">太空地图</h1>
          </div>
          <div class="rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF08] px-3 py-1.5 text-right">
            <div class="font-num text-[15px] leading-tight text-[#FFC53D]">${fmtNum(height)} m</div>
            <div class="text-[10px] text-[#9AA3C7]">徽章 ${litCount}/${MILESTONES.length}</div>
          </div>
        </div>
      </header>
      <div class="map-scroll flex-1 overflow-y-auto px-4" data-map-scroll>
        <div class="map-axis" style="height: ${totalH}px">
          <div class="map-line"></div>
          <div class="map-line-glow" style="top: ${ry}px; bottom: ${glowBottom}px"></div>
          <div class="map-rocket" style="top: ${ry}px">
            ${rocketSVG()}
          </div>
          ${STATIONS.map((s, i) => stationHTML(s, s.h === 0 ? true : height >= s.h, i)).join('')}
        </div>
      </div>
    </section>
  `);

  container.innerHTML = '';
  container.appendChild(page);

  // 打开时滚动到火箭位置
  const scroller = page.querySelector<HTMLElement>('[data-map-scroll]');
  if (scroller) {
    scroller.scrollTop = Math.max(ry - scroller.clientHeight * 0.55, 0);
  }

  // 点击站点查看详情
  page.querySelectorAll<HTMLElement>('[data-station]').forEach(el => {
    el.addEventListener('click', () => {
      const hVal = Number(el.dataset.station);
      const s = STATIONS.find(x => x.h === hVal);
      if (!s) return;
      openStationDetail(s, height);
    });
  });
}

/** 站点详情弹层（已抵达的复现庆祝卡，未抵达的显示差距） */
function openStationDetail(s: Station, curHeight: number): void {
  const reached = s.h === 0 ? true : curHeight >= s.h;
  const card = h<HTMLDivElement>(`
    <div class="milestone-card relative w-[86vw] max-w-[340px] rounded-2xl px-6 pb-6 pt-7 text-center">
      <div class="burst-layer"></div>
      <div class="porthole-photo ${reached ? '' : 'porthole-photo-dim'}">
        <img src="${s.img}" alt="${s.name}舷窗风景" />
      </div>
      <div class="mt-3 text-[12px] tracking-[0.3em] ${reached ? 'text-[#E8B54D]' : 'text-[#6F78A0]'}">
        ${s.emoji} ${s.isGround ? 'LAUNCH SITE' : reached ? '舷窗风景 · BADGE UNLOCKED' : 'LOCKED · 未抵达的窗外'}
      </div>
      <h3 class="mt-1 font-display text-[24px] leading-tight ${reached ? 'text-[#FFF3D6]' : 'text-[#C9CFE8]'}">${s.name}</h3>
      <div class="mt-2 inline-block rounded-full border border-[#FFFFFF1A] bg-[#FFFFFF0A] px-3 py-1 text-[12px] text-[#9AA3C7]">
        高度 ${s.isGround ? '0 m' : fmtMilestoneHeight(s.h)}
      </div>
      <p class="mt-3 text-[13.5px] leading-6 text-[#C9CFE8]">${s.desc}</p>
      ${
        reached
          ? `<p class="mt-2 text-[13px] leading-6 text-[#9AA3C7]">${s.congrats}</p>`
          : `<p class="mt-2 text-[13px] text-[#FF7A29]">还差 ${fmtHeightHuman(s.h - curHeight)} ≈ ${fmtKm((s.h - curHeight) / 1000)} km 跑步</p>`
      }
      <button class="btn-fire mt-5 w-full" data-act="close">${reached ? '收到，继续飞行' : '回去跑步'}</button>
    </div>
  `);
  const close = openOverlay(card);
  if (reached && !s.isGround) {
    const layer = card.querySelector<HTMLDivElement>('.burst-layer');
    if (layer) particleBurst(layer, 20);
  }
  card.querySelector<HTMLButtonElement>('[data-act="close"]')?.addEventListener('click', () => close());
}
