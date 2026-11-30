// 页面共享上下文

import type { AppData } from '../lib/store';

export interface AppCtx {
  data: AppData;
  /** 今天 YYYY-MM-DD */
  today: string;
  /** 重绘当前 Tab 页 */
  refresh: () => void;
}
