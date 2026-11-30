// 随高度变化的天空场景主题

export interface SkyTheme {
  /** 渐变 stops（从上到下） */
  stops: string[];
  /** 星星数量 */
  stars: number;
  /** 是否显示云层 */
  clouds: boolean;
  /** 是否显示极光 */
  aurora: boolean;
  /** 地球呈现方式 */
  earth: 'none' | 'horizon' | 'marble';
  /** 是否显示月球 */
  moon: boolean;
  /** 当前所处空域名称 */
  zone: string;
}

export function skyTheme(h: number): SkyTheme {
  if (h >= 384400000) {
    return { stops: ['#010104', '#05060F', '#0A0D20'], stars: 150, clouds: false, aurora: false, earth: 'marble', moon: true, zone: '月球轨道' };
  }
  if (h >= 700000) {
    return { stops: ['#010208', '#04061A', '#0A1030'], stars: 140, clouds: false, aurora: false, earth: 'marble', moon: true, zone: '高轨道卫星区' };
  }
  if (h >= 400000) {
    return { stops: ['#020410', '#070C26', '#10173C'], stars: 120, clouds: false, aurora: false, earth: 'marble', moon: false, zone: '空间站轨道' };
  }
  if (h >= 100000) {
    return { stops: ['#030613', '#0A1030', '#16204A'], stars: 100, clouds: false, aurora: false, earth: 'horizon', moon: false, zone: '太空·卡门线之上' };
  }
  if (h >= 50000) {
    return { stops: ['#050818', '#0E1440', '#1B2B5C'], stars: 85, clouds: false, aurora: true, earth: 'horizon', moon: false, zone: '中间层' };
  }
  if (h >= 20000) {
    return { stops: ['#070A22', '#161B45', '#2E2260'], stars: 70, clouds: false, aurora: false, earth: 'horizon', moon: false, zone: '平流层高空' };
  }
  if (h >= 10000) {
    return { stops: ['#0A0E2A', '#1B2760', '#4A3F7E'], stars: 55, clouds: true, aurora: false, earth: 'horizon', moon: false, zone: '云海之上' };
  }
  return { stops: ['#0B1030', '#1B2450', '#3B2E63'], stars: 40, clouds: true, aurora: false, earth: 'none', moon: false, zone: '低空夜色' };
}

/** 场景装饰 HTML（云层/极光/地球/月球） */
export function skyDecorHTML(theme: SkyTheme): string {
  const parts: string[] = [];
  if (theme.clouds) {
    parts.push(`
      <div class="cloud cloud-a"></div>
      <div class="cloud cloud-b"></div>
      <div class="cloud cloud-c"></div>`);
  }
  if (theme.aurora) {
    parts.push('<div class="aurora aurora-a"></div><div class="aurora aurora-b"></div>');
  }
  if (theme.earth === 'horizon') {
    parts.push('<div class="earth-horizon"></div>');
  } else if (theme.earth === 'marble') {
    parts.push(`
      <div class="earth-marble">
        <div class="earth-marble-shine"></div>
      </div>`);
  }
  if (theme.moon) {
    parts.push(`
      <div class="moon">
        <span class="moon-crater c1"></span>
        <span class="moon-crater c2"></span>
        <span class="moon-crater c3"></span>
      </div>`);
  }
  return parts.join('');
}
