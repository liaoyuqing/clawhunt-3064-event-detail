// 活动领域模型。字段名与会员空间平台数据契约（官网 Site / 小程序 Mini 共用）对齐。

/** 活动类型标签：路演 / 培训 / 对接会 / 沙龙。 */
export type EventType = 'roadshow' | 'training' | 'matchmaking' | 'salon';

/** 名额状态：有余额 / 少量余额 / 已满 / 无需名额。 */
export type CapacityStatus = 'available' | 'limited' | 'full' | 'not_required';

/** 活动生命周期：upcoming 未开始 / ongoing 进行中 / ended 已结束。 */
export type EventPhase = 'upcoming' | 'ongoing' | 'ended';

/** 可见性：public 公开 / member_only 会员专享。 */
export type Visibility = 'public' | 'member_only';

export interface SpaceRef {
  id: string;
  name: string;
  address: string;
}

export interface IndustryTag {
  code: string;
  label: string;
}

export interface Capacity {
  seats: number;
  remaining: number | null;
}

export interface SiteEvent {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  timezone: string;
  space: SpaceRef;
  type: EventType;
  summary: string;
  industries: IndustryTag[];
  capacity: Capacity;
  visibility: Visibility;
  cover: { src: string; alt: string };
  miniProgramCode: { src: string; alt: string };
  miniProgramLink: string | null;
}

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  roadshow: '项目路演',
  training: '主题培训',
  matchmaking: '供需对接',
  salon: '行业沙龙',
};
