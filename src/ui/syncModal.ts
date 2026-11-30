// 云同步面板：查看/生成同步码、立即同步、输入同步码恢复其他设备数据
import { cloudLink, cloudLoad, cloudResolve, cloudSave, mergeData } from '../lib/cloud';
import { ensureUserKey, saveData } from '../lib/store';
import { fmtTime } from '../lib/utils';
import type { AppCtx } from './ctx';
import { h, openOverlay } from './dom';

export function openSyncModal(ctx: AppCtx): void {
  ensureUserKey(ctx.data);

  const card = h<HTMLDivElement>(`
    <div class="sheet w-full max-w-[430px] rounded-t-3xl px-6 pb-8 pt-5">
      <div class="mx-auto mb-4 h-1 w-10 rounded-full bg-[#FFFFFF2E]"></div>
      <div class="flex items-center justify-between">
        <h3 class="font-display text-[20px] text-[#F3EEFF]">云同步</h3>
        <span class="rounded-full border border-[#5EF2C833] bg-[#5EF2C80F] px-2.5 py-1 text-[11px] text-[#5EF2C8]"
          data-f="status">数据存在服务器，换设备不怕丢</span>
      </div>

      <p class="mt-3 text-[12.5px] leading-5 text-[#9AA3C7]">
        打卡记录会保存在服务器上。换浏览器 / 换手机后，打开本页输入<b class="text-[#F3EEFF]">同步码</b>，即可把旧设备的数据合并回来。
      </p>

      <div class="mt-4 rounded-2xl border border-[#E8B54D33] bg-[#E8B54D0D] px-4 py-4">
        <div class="flex items-center justify-between">
          <span class="text-[12px] text-[#9AA3C7]">本设备同步码</span>
          <span data-f="last-sync" class="text-[11px] text-[#6F78A0]"></span>
        </div>
        <div data-f="code-zone" class="mt-2">
          <span class="block text-center font-num text-[34px] tracking-[0.18em] text-[#FFC53D]" data-f="code">——</span>
        </div>
        <div class="mt-3 flex gap-2">
          <button class="btn-ghost flex-1 text-[13px]" data-act="gen-code">生成 / 刷新同步码</button>
        </div>
      </div>

      <button class="btn-fire mt-4 w-full text-[15px]" data-act="dbsync">立即同步</button>

      <div class="mt-5 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF08] px-4 py-3">
        <label class="block text-[12px] text-[#9AA3C7]">换新设备？输入旧设备的同步码</label>
        <div class="mt-1.5 flex gap-2">
          <input data-f="restore-code" type="text" maxlength="8" autocomplete="off" spellcheck="false"
            placeholder="6 位同步码" class="field flex-1 uppercase tracking-[0.2em]" />
          <button class="btn-ghost shrink-0 text-[13px]" data-act="restore">恢复并合并</button>
        </div>
        <p data-f="msg" class="mt-2 min-h-[16px] text-[11.5px] leading-4 text-[#6F78A0]">合并规则：两边的打卡记录取并集，不会覆盖丢失。</p>
      </div>
    </div>
  `);

  const close = openOverlay(card, { dismissible: true });
  const codeEl = card.querySelector<HTMLElement>('[data-f="code"]')!;
  const lastSync = card.querySelector<HTMLElement>('[data-f="last-sync"]')!;
  const msg = card.querySelector<HTMLParagraphElement>('[data-f="msg"]')!;
  const restoreInput = card.querySelector<HTMLInputElement>('[data-f="restore-code"]')!;

  const fmtLast = (): void => {
    lastSync.textContent = ctx.data.syncedAt ? `已同步 ${fmtTime(ctx.data.syncedAt)}` : '';
  };
  const renderCode = (): void => {
    codeEl.textContent = ctx.data.syncCode ?? '——';
    codeEl.style.color = ctx.data.syncCode ? '' : '#6F78A0';
  };
  fmtLast();
  renderCode();

  const setMsg = (text: string, ok: boolean): void => {
    msg.textContent = text;
    msg.classList.toggle('text-[#FF8A6A]', !ok);
    msg.classList.toggle('text-[#5EF2C8]', ok);
    msg.classList.toggle('text-[#6F78A0]', ok === undefined);
  };

  card.querySelector<HTMLButtonElement>('[data-act="gen-code"]')?.addEventListener('click', async () => {
    if (!ctx.data.userKey) ensureUserKey(ctx.data);
    const code = await cloudLink(ctx.data.userKey!);
    if (!code) {
      setMsg('生成失败，请检查网络后重试', false);
      return;
    }
    ctx.data.syncCode = code;
    saveData(ctx.data);
    renderCode();
    setMsg('已生成。在新设备输入这串码即可找回数据', true);
  });

  card.querySelector<HTMLButtonElement>('[data-act="dbsync"]')?.addEventListener('click', async () => {
    setMsg('正在同步…', false);
    const pushed = await cloudSave(ctx.data);
    if (ctx.data.userKey) {
      const remote = await cloudLoad(ctx.data.userKey);
      const merged = mergeData(ctx.data, remote);
      Object.assign(ctx.data, merged);
      saveData(ctx.data);
      await cloudSave(ctx.data);
    }
    fmtLast();
    setMsg(pushed ? '已同步到服务器 ✓（自动合并了云端数据）' : '同步失败，请检查网络后重试', pushed);
    close();
    ctx.refresh();
  });

  card.querySelector<HTMLButtonElement>('[data-act="restore"]')?.addEventListener('click', async () => {
    const code = restoreInput.value.trim().toUpperCase();
    if (code.length < 4) {
      setMsg('请输入完整的 6 位同步码', false);
      return;
    }
    setMsg('正在验证同步码…', false);
    const r = await cloudResolve(code);
    if (!r.resolved || !r.data) {
      setMsg('同步码无效，请检查后重试', false);
      return;
    }
    const remoteData = { ...r.data, userKey: r.userKey ?? r.data.userKey ?? ctx.data.userKey };
    const merged = mergeData(ctx.data, remoteData);
    Object.assign(ctx.data, merged);
    ctx.data.onboarded = true;
    saveData(ctx.data);
    await cloudSave(ctx.data);
    fmtLast();
    setMsg('恢复成功！已合并旧设备数据（记录取并集）', true);
    window.setTimeout(close, 900);
    ctx.refresh();
  });
}