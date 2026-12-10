// 【接口桩】S3-MINI 会员小程序模块负责生成报名跳转链接（mini_program_link）。
// 本单用 mock 先行；对接时替换 fetchMiniProgramLink 的实现即可，签名不变。

const GRANTABLE = Symbol.for('site.mock.grantPageId');

interface Grantable {
  [key: symbol]: Record<string, string | null>;
}

export interface MiniProgramLinkQuery {
  eventId: string;
  source: string;
}

/**
 * 读取本次活动的小程序报名链接。
 * - 默认返回 mock 数据里的值；
 * - 测试可用 withMockLink(eventId, link) 覆盖单个活动，传 null 模拟「小程序未生成链接」。
 */
export async function fetchMiniProgramLink(eventId: string): Promise<string | null> {
  const g = globalThis as unknown as Grantable;
  const overrides = g[GRANTABLE];
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, eventId)) {
    return overrides[eventId] ?? null;
  }
  const { getEvent } = await import('../data/events');
  const event = getEvent(eventId);
  return event?.miniProgramLink ?? null;
}

/** 测试辅助：只为指定活动覆盖链接；传 undefined 清除覆盖。 */
export function withMockLink(eventId: string, link: string | null | undefined): void {
  const g = globalThis as unknown as Grantable;
  g[GRANTABLE] = g[GRANTABLE] ?? {};
  if (link === undefined) {
    delete g[GRANTABLE][eventId];
    return;
  }
  g[GRANTABLE][eventId] = link;
}

/** 生成期望的小程序链接格式，仅作对接说明与 mock 数据来源。 */
export function buildLink({ eventId, source }: MiniProgramLinkQuery): string {
  return `weixin://dl/business/?t=mock_${eventId}_${source}`;
}
