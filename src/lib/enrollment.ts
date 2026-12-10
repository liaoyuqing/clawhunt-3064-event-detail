// 报名入口的展示规则集中在一个纯函数里，桌面 / 移动 / 已结束 / 会员专享四种情形都由它决定，
// 测试与页面共用同一份判断，避免「页面写了 if 但测试自说自话」。
import type { SiteEvent } from './types';

export type Viewport = 'desktop' | 'mobile';

export const JOIN_URL = '/join';

export interface EnrollmentView {
  /** 是否展示任何报名入口（小程序码 / 移动按钮 / 满额提示）。 */
  visible: boolean;
  /** 展示移动端「在微信中打开报名」按钮，且链接非空。 */
  showAppButton: boolean;
  /** 按钮跳转地址；showAppButton 为 false 时为 null。 */
  appLink: string | null;
  /** 展示小程序码图片。 */
  showQr: boolean;
  /** 展示「微信扫码报名」说明（仅桌面端）。 */
  showScanHint: boolean;
  /** 展示会员专享入会引导。 */
  showJoinPrompt: boolean;
  /** 名额已满提示（不提供报名入口）。 */
  showFullNotice: boolean;
  /** 机器可读原因，写进 data-enrollment-mode 便于测试与埋点。 */
  mode: 'ended' | 'full' | 'app-link' | 'qr-fallback';
}

export interface EnrollmentInput {
  phase: 'upcoming' | 'ongoing' | 'ended';
  visibility: SiteEvent['visibility'];
  remaining: number | null;
  hasLink: boolean;
  viewport: Viewport;
}

export function resolveEnrollment(input: EnrollmentInput): EnrollmentView {
  const hidden: EnrollmentView = {
    visible: false,
    showAppButton: false,
    appLink: null,
    showQr: false,
    showScanHint: false,
    showJoinPrompt: false,
    showFullNotice: false,
    mode: 'ended',
  };
  // 1) 已结束：全部报名入口隐藏，会员引导也一并隐藏（活动已不可报名）。
  if (input.phase === 'ended') {
    return hidden;
  }
  const showJoinPrompt = input.visibility === 'member_only';
  // 2) 名额已满：保留会员引导（非会员仍可入会等待后续场次），但不给报名入口。
  if (input.remaining !== null && input.remaining <= 0) {
    return { ...hidden, visible: true, showJoinPrompt, showFullNotice: true, mode: 'full' };
  }
  // 3) 移动端且有链接：显示跳转按钮。
  if (input.viewport === 'mobile' && input.hasLink) {
    return { ...hidden, visible: true, showAppButton: true, appLink: null, showJoinPrompt, mode: 'app-link' };
  }
  // 4) 其余情形（桌面端，或移动端链接为空）：退化为小程序码。
  return {
    ...hidden,
    visible: true,
    showQr: true,
    showScanHint: input.viewport === 'desktop',
    showJoinPrompt,
    mode: 'qr-fallback',
  };
}
