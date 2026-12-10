import { describe, expect, it } from 'vitest';
import { getEvent, listEventIds, loadEvents, DEMO_NOW } from '@/lib/data/events';
import { getPhase, formatCapacity, formatTimeRange, formatEventDate } from '@/lib/time';
import { resolveEnrollment } from '@/lib/enrollment';

describe('mock 数据', () => {
  it('五个活动，id 唯一且都能取到', () => {
    const ids = listEventIds();
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
    for (const id of ids) expect(getEvent(id)?.id).toBe(id);
    expect(getEvent('evt-404')).toBeUndefined();
    expect(loadEvents()).toHaveLength(5);
  });

  it('演示时间固定在 2026-12-10', () => {
    expect(new Date(DEMO_NOW).toISOString()).toBe('2026-12-10T02:00:00.000Z');
  });

  it('只含虚构数据：无客户名与真实企业信息', () => {
    const text = JSON.stringify(loadEvents());
    expect(text).not.toMatch(/@[a-z0-9-]+\.(com|cn|net)/i);
    expect(text).not.toMatch(/1[3-9]\d{9}/);
  });
});

describe('生命周期与名额', () => {
  const now = new Date(DEMO_NOW);
  const e = (id: string) => getEvent(id)!;

  it('未结束 / 进行中 / 已结束', () => {
    expect(getPhase(e('evt-101').startAt, e('evt-101').endAt, now)).toBe('upcoming');
    expect(getPhase(e('evt-103').startAt, e('evt-103').endAt, now)).toBe('ended');
    expect(getPhase(e('evt-105').startAt, e('evt-105').endAt, now)).toBe('ended');
    const mid = new Date('2026-12-18T15:00:00+08:00');
    expect(getPhase(e('evt-101').startAt, e('evt-101').endAt, mid)).toBe('ongoing');
  });

  it('名额文案四种状态', () => {
    expect(formatCapacity(80, 23, 'upcoming')).toEqual({ state: 'available', text: '剩余 23 / 80 席' });
    expect(formatCapacity(30, 5, 'upcoming').state).toBe('limited');
    expect(formatCapacity(50, 0, 'upcoming').state).toBe('full');
    expect(formatCapacity(30, null, 'upcoming').state).toBe('not_required');
    expect(formatCapacity(60, 0, 'ended')).toEqual({ state: 'closed', text: '活动已结束' });
  });

  it('时间按时区格式化，结果与构建机时区无关', () => {
    expect(formatEventDate('2026-12-18T13:30:00+08:00', 'Asia/Shanghai')).toEqual({ date: '2026 年 12 月 18 日', weekday: '周五' });
    expect(formatTimeRange('2026-12-18T13:30:00+08:00', '2026-12-18T17:00:00+08:00', 'Asia/Shanghai')).toBe('13:30 – 17:00');
    expect(formatTimeRange('2026-12-18T13:30:00+08:00', '2026-12-19T01:00:00+08:00', 'Asia/Shanghai')).toBe('13:30 – 12 月 19 日 01:00');
  });
});

describe('报名入口规则矩阵', () => {
  const base = { visibility: 'public' as const, remaining: 10, hasLink: true, viewport: 'mobile' as const };

  it('已结束优先于其它一切条件', () => {
    for (const viewport of ['desktop', 'mobile'] as const) {
      for (const visibility of ['public', 'member_only'] as const) {
        const v = resolveEnrollment({ ...base, viewport, visibility, phase: 'ended' });
        expect(v.visible).toBe(false);
        expect(v.showQr).toBe(false);
        expect(v.showAppButton).toBe(false);
        expect(v.showJoinPrompt).toBe(false);
      }
    }
  });

  it('名额已满不显示报名入口但保留会员引导', () => {
    const v = resolveEnrollment({ ...base, remaining: 0, visibility: 'member_only', phase: 'upcoming' });
    expect(v.mode).toBe('full');
    expect(v.showQr).toBe(false);
    expect(v.showAppButton).toBe(false);
    expect(v.showJoinPrompt).toBe(true);
  });

  it('移动端有链接 → 按钮；无链接 → 小程序码', () => {
    expect(resolveEnrollment({ ...base, phase: 'upcoming' }).showAppButton).toBe(true);
    expect(resolveEnrollment({ ...base, phase: 'upcoming', hasLink: false }).showQr).toBe(true);
  });

  it('桌面端始终显示小程序码与扫码说明', () => {
    const v = resolveEnrollment({ ...base, phase: 'upcoming', viewport: 'desktop' });
    expect(v.showQr).toBe(true);
    expect(v.showScanHint).toBe(true);
    expect(v.showAppButton).toBe(false);
  });
});
