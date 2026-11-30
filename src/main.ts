// 应用主控：外壳、底部 Tab 导航、首次引导、云同步接入

import { renderHome } from './pages/home';
import { renderRecords } from './pages/records';
import { renderSpaceMap } from './pages/spacemap';
import { cloudResolve, cloudSave, syncOnBoot } from './lib/cloud';
import {
  createData,
  ensureUserKey,
  loadData,
  saveData,
  type AppData,
} from './lib/store';
import { todayStr } from './lib/utils';
import type { AppCtx } from './ui/ctx';
import { h } from './ui/dom';
import { openOnboarding, type OnboardingResult } from './ui/modals';
import { showMotivationToast } from './ui/celebrate';

type TabKey = 'home' | 'map' | 'records';

const TABS: { key: TabKey; label: string; icon: string }[] = [
  {
    key: 'home',
    label: '今日飞行',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c3 2.2 4.5 5.8 4.5 9.5 0 2.6-.7 5-1.8 6.9H9.3C8.2 16.5 7.5 14 7.5 11.5 7.5 7.8 9 4.2 12 2Z"/><circle cx="12" cy="10" r="1.8"/><path d="M9.3 18.4 7 21l2.2-.6M14.7 18.4 17 21l-2.2-.6M11 20.5c0 1-.4 1.8-1 2.5 1.9-.3 3.4-1.3 4-3"/></svg>',
  },
  {
    key: 'map',
    label: '太空地图',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="M3.3 8.5c2.8-2 6-3 9.7-3 3.4 0 6 .8 8 2.4M4 16.5c2.5 1.6 5.6 2.4 9 2.3 3.5-.1 6.1-1 7.7-2.5"/><circle cx="18.5" cy="5.5" r="1.3" fill="currentColor" stroke="none"/></svg>',
  },
  {
    key: 'records',
    label: '百日记录',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4"/><rect x="7" y="12.5" width="3" height="3" rx="0.8" fill="currentColor" stroke="none"/><rect x="14" y="12.5" width="3" height="3" rx="0.8"/></svg>',
  },
];

let appData: AppData | null = null;
let currentTab: TabKey = 'home';
let pageEl: HTMLElement | null = null;

export function initApp(): void {
  const app = document.getElementById('app');
  if (!app) {
    console.error('App element not found');
    return;
  }

  appData = loadData();
  renderShell(app);
  renderPage();

  if (!appData) {
    // 首次进入：引导新建挑战 或 用同步码恢复旧设备数据
    openOnboarding((res: OnboardingResult) => {
      void handleOnboarding(res);
    });
  } else {
    // 老用户：启动时后台同步（先推本地，再拉云端合并）
    ensureUserKey(appData);
    void syncOnBoot().then(changed => {
      if (changed) renderPage();
    });
  }
}

/** 引导结果处理：新建 / 恢复 */
async function handleOnboarding(res: OnboardingResult): Promise<void> {
  if (res.mode === 'new') {
    appData = createData(res.startDate);
    ensureUserKey(appData);
    renderPage();
    void cloudSave(appData);
    return;
  }

  // 输入同步码 → 从服务器恢复旧设备数据
  const r = await cloudResolve(res.code);
  if (!r.resolved || !r.data) {
    showMotivationToast(`同步码 ${res.code} 无效，请核对后重试`, 0);
    if (!appData) {
      // 恢复失败 → 重新弹引导（默认新建）
      window.setTimeout(() => {
        openOnboarding((again: OnboardingResult) => void handleOnboarding(again));
      }, 600);
    }
    return;
  }

  const base = {
    ...r.data,
    userKey: r.userKey ?? r.data.userKey,
    onboarded: true,
  };
  appData = base;
  saveData(appData);
  renderPage();
  void cloudSave(appData);
  showMotivationToast(`已从云端恢复 ${Object.keys(base.records).length} 天记录 ✓`, 0);
}

function renderShell(app: HTMLElement): void {
  const shell = h<HTMLDivElement>(`
    <div class="app-shell">
      <main class="page-host" id="page"></main>
      <nav class="tabbar">
        ${TABS.map(
          t => `
          <button class="tab-item" data-tab="${t.key}">
            <span class="tab-icon">${t.icon}</span>
            <span class="tab-label">${t.label}</span>
          </button>`,
        ).join('')}
      </nav>
    </div>
  `);
  app.innerHTML = '';
  app.appendChild(shell);
  pageEl = shell.querySelector<HTMLElement>('#page');

  shell.querySelectorAll<HTMLButtonElement>('.tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.tab as TabKey;
      if (key === currentTab) return;
      currentTab = key;
      renderPage();
    });
  });
}

function renderPage(): void {
  if (!pageEl || !appData) return;
  const ctx: AppCtx = {
    data: appData,
    today: todayStr(),
    refresh: renderPage,
  };

  if (currentTab === 'home') {
    renderHome(pageEl, ctx);
  } else if (currentTab === 'map') {
    renderSpaceMap(pageEl, ctx);
  } else {
    renderRecords(pageEl, ctx);
  }

  // 底部 Tab 高亮同步
  document.querySelectorAll<HTMLButtonElement>('.tab-item').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.tab === currentTab);
  });
}