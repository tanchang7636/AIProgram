// 绘本风 SVG 火箭（含分层火焰动画）

let rocketSeq = 0;

/**
 * 生成火箭 SVG 字符串。
 * 外层包 .rocket-float 实现待机浮动；父级加 .launching 时火焰变大、箭体上冲。
 */
export function rocketSVG(): string {
  rocketSeq += 1;
  const id = `rk${rocketSeq}`;
  return `
  <div class="rocket-float">
    <svg class="rocket-svg" viewBox="0 0 200 360" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="火箭">
      <defs>
        <linearGradient id="${id}-body" x1="52" y1="140" x2="148" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FFF9EE"/>
          <stop offset="0.5" stop-color="#F5E9D2"/>
          <stop offset="1" stop-color="#D8C2A0"/>
        </linearGradient>
        <linearGradient id="${id}-nose" x1="100" y1="14" x2="100" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FF9A4D"/>
          <stop offset="1" stop-color="#E04F2E"/>
        </linearGradient>
        <linearGradient id="${id}-fin" x1="0" y1="190" x2="0" y2="282" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FF7A29"/>
          <stop offset="1" stop-color="#D63B22"/>
        </linearGradient>
        <radialGradient id="${id}-glass" cx="0.35" cy="0.3" r="1">
          <stop offset="0" stop-color="#DFF6FF"/>
          <stop offset="0.45" stop-color="#8FD8FF"/>
          <stop offset="1" stop-color="#3E8FD6"/>
        </radialGradient>
        <linearGradient id="${id}-flameOut" x1="0" y1="0" x2="0" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FFB03A"/>
          <stop offset="0.55" stop-color="#FF7A29"/>
          <stop offset="1" stop-color="#FF3D00" stop-opacity="0.1"/>
        </linearGradient>
        <linearGradient id="${id}-flameMid" x1="0" y1="4" x2="0" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FFF3C4"/>
          <stop offset="1" stop-color="#FFC53D"/>
        </linearGradient>
      </defs>

      <!-- 尾焰（高频抖动 + 呼吸） -->
      <g class="flame" transform="translate(100 272)">
        <path class="flame-outer" d="M0 0 C 24 20 28 54 0 88 C -28 54 -24 20 0 0 Z" fill="url(#${id}-flameOut)"/>
        <path class="flame-mid" d="M0 4 C 15 17 18 42 0 64 C -18 42 -15 17 0 4 Z" fill="url(#${id}-flameMid)"/>
        <path class="flame-core" d="M0 8 C 8 17 10 32 0 48 C -10 32 -8 17 0 8 Z" fill="#FFF8E2"/>
      </g>

      <!-- 侧翼 -->
      <path d="M60 186 C 40 216 27 248 24 282 L 64 272 Z" fill="url(#${id}-fin)"/>
      <path d="M140 186 C 160 216 173 248 176 282 L 136 272 Z" fill="url(#${id}-fin)"/>

      <!-- 箭体 -->
      <path d="M100 14 C 132 44 148 96 148 156 C 148 210 131 252 100 264 C 69 252 52 210 52 156 C 52 96 68 44 100 14 Z" fill="url(#${id}-body)"/>
      <!-- 鼻锥 -->
      <path d="M100 14 C 124 36 139 66 144 102 L 56 102 C 61 66 76 36 100 14 Z" fill="url(#${id}-nose)"/>
      <rect x="56" y="102" width="88" height="10" rx="5" fill="#C9552E"/>
      <!-- 底部引擎环 -->
      <path d="M74 250 C 84 258 116 258 126 250 L 120 272 C 108 278 92 278 80 272 Z" fill="#8A4A33"/>
      <!-- 舷窗 -->
      <circle cx="100" cy="142" r="27" fill="#E04F2E"/>
      <circle cx="100" cy="142" r="27" stroke="#FFF3D6" stroke-width="3" fill="none" opacity="0.6"/>
      <circle cx="100" cy="142" r="20" fill="url(#${id}-glass)"/>
      <ellipse cx="92" cy="134" rx="7" ry="4.5" fill="#FFFFFF" opacity="0.85" transform="rotate(-24 92 134)"/>
      <!-- 箭体高光与铆钉 -->
      <path d="M68 118 C 64 156 66 206 78 238" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.45"/>
      <circle cx="72" cy="196" r="2.4" fill="#C7B392"/>
      <circle cx="128" cy="196" r="2.4" fill="#C7B392"/>
      <circle cx="76" cy="222" r="2.4" fill="#C7B392"/>
      <circle cx="124" cy="222" r="2.4" fill="#C7B392"/>
    </svg>
  </div>`;
}
