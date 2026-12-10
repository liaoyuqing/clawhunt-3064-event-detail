import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { EventDetail } from '@/components/EventDetail';
import { getEvent, listEventIds, loadEvents, DEMO_NOW } from '@/lib/data/events';
import { getPhase } from '@/lib/time';
import type { SiteEvent } from '@/lib/types';

// 按 id 增量静态生成：只预渲染 mock 数据里的活动，其余 id 构建后不再按需渲染（dynamicParams=false → 404）。
export const dynamicParams = false;
export const dynamic = 'force-static';

type Params = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return listEventIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const event = getEvent(id);
  if (!event) return { title: '活动不存在 · 会员空间平台' };
  return {
    title: `${event.title} · 会员空间平台`,
    description: event.summary.slice(0, 80),
  };
}

function toPublicEvent(event: SiteEvent) {
  // 只把页面需要的字段投影给客户端组件（日历输入、报名入口与展示字段）。
  return {
    id: event.id,
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone,
    spaceName: event.space.name,
  };
}

export default async function EventPage({ params }: Params) {
  const { id } = await params;
  const event = getEvent(id);
  if (!event) notFound();
  const phase = getPhase(event.startAt, event.endAt, new Date(DEMO_NOW));
  return <EventDetail event={event} calendar={toPublicEvent(event)} phase={phase} />;
}
