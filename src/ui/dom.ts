// DOM 与动效辅助工具

/** 从 HTML 字符串创建元素 */
export function h<T extends HTMLElement = HTMLElement>(html: string): T {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild as T;
}

/** 数字滚动动画（ease-out） */
export function countUp(
  el: HTMLElement,
  from: number,
  to: number,
  duration: number,
  format: (v: number) => string,
  onDone?: () => void,
): void {
  const start = performance.now();
  const tick = (now: number): void => {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = format(from + (to - from) * eased);
    if (p < 1) {
      requestAnimationFrame(tick);
    } else if (onDone) {
      onDone();
    }
  };
  requestAnimationFrame(tick);
}

/** 生成星空（星星闪烁 + 可选视差层） */
export function buildStars(container: HTMLElement, count: number): void {
  container.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const star = document.createElement('i');
    star.className = 'star';
    const size = Math.random() < 0.85 ? 1 + Math.random() * 1.6 : 2.6 + Math.random() * 1.6;
    star.style.width = `${size}px`;
    star.style.height = `${size}px`;
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.animationDelay = `${(Math.random() * 4).toFixed(2)}s`;
    star.style.animationDuration = `${(2 + Math.random() * 3.5).toFixed(2)}s`;
    if (Math.random() < 0.12) star.style.background = '#FFE9B8';
    frag.appendChild(star);
  }
  container.appendChild(frag);
}

/** 里程碑粒子庆祝（金橙粒子从中心炸开） */
export function particleBurst(container: HTMLElement, count = 26): void {
  const colors = ['#FFC53D', '#FF7A29', '#E8B54D', '#FFF3D6', '#5EF2C8'];
  for (let i = 0; i < count; i += 1) {
    const p = document.createElement('i');
    p.className = 'burst-particle';
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 110;
    p.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
    p.style.setProperty('--dy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    const s = 4 + Math.random() * 6;
    p.style.width = `${s}px`;
    p.style.height = `${s}px`;
    p.style.animationDelay = `${(Math.random() * 0.12).toFixed(2)}s`;
    container.appendChild(p);
    window.setTimeout(() => p.remove(), 1400);
  }
}

/** 通用弹层（返回关闭函数）。里程碑卡片始终居中，底部 sheet 贴底 */
export function openOverlay(content: HTMLElement, opts?: { dismissible?: boolean }): () => void {
  const centered = content.classList.contains('milestone-card');
  const overlay = h<HTMLDivElement>(
    `<div class="overlay fixed inset-0 z-50 flex ${centered ? 'items-center' : 'items-end'} justify-center"></div>`,
  );
  overlay.appendChild(content);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('overlay-show'));
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    overlay.classList.remove('overlay-show');
    window.setTimeout(() => overlay.remove(), 260);
  };
  if (opts?.dismissible !== false) {
    overlay.addEventListener('click', (e: MouseEvent) => {
      if (e.target === overlay) close();
    });
  }
  return close;
}
