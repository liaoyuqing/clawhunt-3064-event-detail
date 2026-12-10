import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventDetail } from '@/components/EventDetail';
import { getEvent } from '@/lib/data/events';
import { resolveEnrollment, type EnrollmentInput } from '@/lib/enrollment';
import { toCalendarInput } from '@/lib/ics';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let mobile = false;

function setViewport(isMobile: boolean) {
  mobile = isMobile;
  // 只模拟站点自己定义的断点，其它查询一律不匹配。
  window.matchMedia = ((query: string) => ({
    matches: isMobile && query.includes('899px'),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  setViewport(false);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render(eventId: string, phase: 'upcoming' | 'ongoing' | 'ended') {
  const event = getEvent(eventId);
  if (!event) throw new Error(`missing fixture ${eventId}`);
  const calendar = toCalendarInput({
    id: event.id,
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone,
    spaceName: event.space.name,
  });
  act(() => {
    root.render(<EventDetail event={event} calendar={calendar} phase={phase} />);
  });
  return event;
}

function q(testid: string): HTMLElement | null {
  return container.querySelector(`[data-testid="${testid}"]`);
}

const BANNED_ENTRY = ['mini-program-qr', 'open-in-wechat', 'scan-hint', 'full-notice'];

describe('公开活动 · 桌面端', () => {
  it('展示封面/标题/时间/空间/类型标签/摘要/产业标签/名额', () => {
    render('evt-101', 'upcoming');
    expect(container.querySelector('img.cover')?.getAttribute('src')).toBe('/img/cover-101.svg');
    expect(container.querySelector('h1')?.textContent).toContain('长三角先进制造产业路演');
    expect(q('event-time')?.textContent).toContain('2026 年 12 月 18 日');
    expect(q('event-time')?.textContent).toContain('13:30 – 17:00');
    expect(q('event-space')?.textContent).toBe('云汇中心 · 八层路演厅');
    expect(container.querySelector('.badge.type')?.textContent).toBe('项目路演');
    expect(q('event-summary')?.textContent).toContain('三个赛道');
    expect(container.querySelectorAll('.badge.industry').length).toBe(3);
    expect(q('event-capacity')?.dataset.state).toBe('available');
    expect(q('event-capacity')?.textContent).toBe('剩余 23 / 80 席');
  });

  it('桌面端显示小程序码与「微信扫码报名」', () => {
    render('evt-101', 'upcoming');
    expect(q('mini-program-qr')?.tagName).toBe('IMG');
    expect(q('mini-program-qr')?.getAttribute('src')?.startsWith('data:image/svg+xml;base64,')).toBe(true);
    expect(q('scan-hint')?.textContent).toContain('微信扫码报名');
    expect(q('open-in-wechat')).toBeNull();
    expect(q('enrollment-panel')?.dataset.enrollmentMode).toBe('qr-fallback');
  });

  it('公开活动不出现入会引导', () => {
    render('evt-101', 'upcoming');
    expect(q('join-prompt')).toBeNull();
    expect(container.querySelector('a[href="/join"]')).toBeNull();
  });
});

describe('AC2 · 会员专享活动含 /join 链接', () => {
  it('会员专享显示引导文案并链到 /join', () => {
    render('evt-102', 'upcoming');
    const prompt = q('join-prompt');
    expect(prompt?.textContent).toBe('会员专享，非会员可先申请入会');
    const link = q('join-link');
    expect(link?.getAttribute('href')).toBe('/join');
    expect(container.querySelectorAll('a[href$="/join"]').length).toBe(1);
    expect(container.querySelector('.badge.member')?.textContent).toBe('会员专享');
  });

  it('会员专享在移动端同样保留 /join 链接', () => {
    setViewport(true);
    render('evt-102', 'upcoming');
    expect(q('open-in-wechat')).not.toBeNull();
    expect(q('join-link')?.getAttribute('href')).toBe('/join');
  });
});

describe('AC3 · 已结束活动隐藏全部报名入口', () => {
  it('已结束的会员专享活动：无二维码、无按钮、无引导、无 /join', () => {
    render('evt-103', 'ended');
    for (const id of BANNED_ENTRY) expect(q(id), id).toBeNull();
    expect(container.querySelector('img[alt*="小程序码"]')).toBeNull();
    expect(container.querySelector('a[href="/join"]')).toBeNull();
    expect(q('enrollment-closed')?.textContent).toContain('报名入口已关闭');
    expect(q('enrollment-panel')?.dataset.visible).toBe('false');
    expect(q('event-capacity')?.textContent).toBe('活动已结束');
    expect(container.querySelector('.badge.ended')?.textContent).toBe('已结束');
  });

  it('已结束的公开活动：同样无任何报名入口', () => {
    render('evt-105', 'ended');
    for (const id of ['mini-program-qr', 'open-in-wechat', 'scan-hint', 'full-notice']) expect(q(id), id).toBeNull();
    expect(q('add-to-calendar')).not.toBeNull();
  });

  it('已结束活动在移动端也不出现按钮与二维码', () => {
    setViewport(true);
    render('evt-103', 'ended');
    expect(q('open-in-wechat')).toBeNull();
    expect(q('mini-program-qr')).toBeNull();
  });
});

describe('AC4 · mini_program_link 为空时移动端退化为小程序码', () => {
  it('链接非空：移动端显示跳转按钮，按钮 href 即链接，不显示二维码', () => {
    setViewport(true);
    const e = render('evt-101', 'upcoming');
    const btn = q('open-in-wechat');
    expect(btn?.textContent).toBe('在微信中打开报名');
    expect(btn?.getAttribute('href')).toBe(e.miniProgramLink);
    expect(btn?.getAttribute('href')).toBe('weixin://dl/business/?t=mock_evt-101_site');
    expect(q('mini-program-qr')).toBeNull();
    expect(q('enrollment-panel')?.dataset.enrollmentMode).toBe('app-link');
  });

  it('链接为空：移动端不显示按钮，退化为小程序码', () => {
    setViewport(true);
    const fixture = getEvent('evt-104')!;
    // 真实数据里 evt-104 的 miniProgramLink 就是 null，这里直接用；
    const noLink = { ...fixture, miniProgramLink: null };
    const calendar = toCalendarInput({ id: noLink.id, title: noLink.title, startAt: noLink.startAt, endAt: noLink.endAt, timezone: noLink.timezone, spaceName: noLink.space.name });
    act(() => root.render(<EventDetail event={noLink} calendar={calendar} phase="upcoming" />));
    expect(q('open-in-wechat')).toBeNull();
    expect(q('mini-program-qr')).not.toBeNull();
    expect(q('enrollment-panel')?.dataset.enrollmentMode).toBe('qr-fallback');
    // 移动端退化时不显示桌面专属的扫码说明文案，但小程序码可见。
    expect(q('scan-hint')).toBeNull();
    expect(q('event-capacity')?.textContent).toBe('剩余 18 / 50 席');
  });

  it('链接为纯空白也按空处理', () => {
    setViewport(true);
    render('evt-101', 'upcoming');
    const fixture = getEvent('evt-101')!;
    const blank = { ...fixture, miniProgramLink: '   ' };
    const calendar = toCalendarInput({ id: blank.id, title: blank.title, startAt: blank.startAt, endAt: blank.endAt, timezone: blank.timezone, spaceName: blank.space.name });
    act(() => root.render(<EventDetail event={blank} calendar={calendar} phase="upcoming" />));
    expect(q('open-in-wechat')).toBeNull();
    expect(q('mini-program-qr')).not.toBeNull();
  });

  it('resolveEnrollment 的四种分支矩阵', () => {
    const base: EnrollmentInput = { phase: 'upcoming', visibility: 'public', remaining: 10, hasLink: true, viewport: 'desktop' };
    expect(resolveEnrollment({ ...base, phase: 'ended', viewport: 'mobile' }).visible).toBe(false);
    expect(resolveEnrollment({ ...base, phase: 'upcoming', remaining: 0, viewport: 'mobile' }).mode).toBe('full');
    expect(resolveEnrollment({ ...base, phase: 'upcoming', viewport: 'mobile' }).mode).toBe('app-link');
    expect(resolveEnrollment({ ...base, hasLink: false, viewport: 'mobile' }).mode).toBe('qr-fallback');
    expect(resolveEnrollment({ ...base, phase: 'upcoming', viewport: 'desktop' }).mode).toBe('qr-fallback');
    expect(resolveEnrollment({ ...base, hasLink: false, viewport: 'desktop' }).showScanHint).toBe(true);
  });
});

describe('添加到日历', () => {
  it('点击后生成 .ics 下载，内容不含报名信息', async () => {
    render('evt-102', 'upcoming');
    let captured = '';
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn((b: Blob) => {
      // jsdom 的 Blob 没有 text()，用 FileReader 读出真实内容
      const reader = new FileReader();
      reader.onload = () => {
        captured = String(reader.result);
      };
      reader.readAsText(b);
      return 'blob:mock';
    });
    URL.revokeObjectURL = vi.fn();
    let download: string | null = null;
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
      download = this.download;
    };
    act(() => {
      (q('add-to-calendar') as HTMLButtonElement).click();
    });
    await vi.waitFor(() => expect(captured.length).toBeGreaterThan(0));
    const text = captured;
    expect(download).toMatch(/\.ics$/);
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(text).toContain('DTSTART;TZID=Asia/Shanghai:20261222T093000');
    expect(text).toContain('DTEND;TZID=Asia/Shanghai:20261222T163000');
    expect(text).toContain('SUMMARY:会员专享 · 制造业数字化改造落地工作坊');
    expect(text).toContain('LOCATION:云汇中心 · 十二层研讨室');
    for (const banned of ['weixin://', 'ATTENDEE', 'ORGANIZER', 'URL', '报名', '小程序码', 'mock_evt-102', 'REG-']) {
      expect(text.split('LOCATION')[0], banned).not.toContain(banned);
    }
    expect(q('ics-status')?.textContent).toContain('已在本地生成');
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
    HTMLAnchorElement.prototype.click = origClick;
  });
});