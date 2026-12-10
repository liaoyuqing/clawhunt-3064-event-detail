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

// 组件不再读 matchMedia，这里仍提供一个桩，用来证明「渲染结果与视口无关」。
function setViewport(isMobile: boolean) {
  mobile = isMobile;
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

/** 取某个分支容器内的元素（两套分支同时在 DOM 里，必须限定范围再断言）。 */
function qIn(branch: 'enroll-desktop' | 'enroll-mobile', testid: string): HTMLElement | null {
  return q(branch)?.querySelector(`[data-testid="${testid}"]`) ?? null;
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
    expect(qIn('enroll-desktop', 'mini-program-qr')?.tagName).toBe('IMG');
    expect(qIn('enroll-desktop', 'mini-program-qr')?.getAttribute('src')?.startsWith('data:image/svg+xml;base64,')).toBe(true);
    expect(qIn('enroll-desktop', 'scan-hint')?.textContent).toContain('微信扫码报名');
    // 桌面分支里没有按钮（按钮只出现在移动分支，由 CSS 只在 <=899px 时显示）。
    expect(qIn('enroll-desktop', 'open-in-wechat')).toBeNull();
    // 移动分支：有链接时给按钮，不再给二维码（链接为空的退化分支见 AC4 用例）。
    expect(qIn('enroll-mobile', 'open-in-wechat')).not.toBeNull();
    expect(qIn('enroll-mobile', 'mini-program-qr')).toBeNull();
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
    expect(qIn('enroll-mobile', 'open-in-wechat')).not.toBeNull();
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
    expect(q('enroll-desktop')).toBeNull();
    expect(q('enroll-mobile')).toBeNull();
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
    const btn = qIn('enroll-mobile', 'open-in-wechat');
    expect(btn?.textContent).toBe('在微信中打开报名');
    expect(btn?.getAttribute('href')).toBe(e.miniProgramLink);
    expect(btn?.getAttribute('href')).toBe('weixin://dl/business/?t=mock_evt-101_site');
    // 移动分支里没有二维码；桌面分支照旧是二维码（由 CSS 隐藏）。
    expect(qIn('enroll-mobile', 'mini-program-qr')).toBeNull();
    expect(qIn('enroll-desktop', 'mini-program-qr')).not.toBeNull();
  });

  it('链接为空：移动端不显示按钮，退化为小程序码', () => {
    setViewport(true);
    const fixture = getEvent('evt-104')!;
    // 真实数据里 evt-104 的 miniProgramLink 就是 null，这里直接用；
    const noLink = { ...fixture, miniProgramLink: null };
    const calendar = toCalendarInput({ id: noLink.id, title: noLink.title, startAt: noLink.startAt, endAt: noLink.endAt, timezone: noLink.timezone, spaceName: noLink.space.name });
    act(() => root.render(<EventDetail event={noLink} calendar={calendar} phase="upcoming" />));
    expect(q('open-in-wechat')).toBeNull();
    expect(qIn('enroll-mobile', 'mini-program-qr')).not.toBeNull();
    // 移动端退化时只给小程序码，不给桌面专属的「扫一扫」文案。
    expect(qIn('enroll-mobile', 'scan-hint')).toBeNull();
    expect(qIn('enroll-desktop', 'scan-hint')).not.toBeNull();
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
    expect(qIn('enroll-mobile', 'mini-program-qr')).not.toBeNull();
  });

  it('两套分支在首帧同时存在于 DOM，视口只由 CSS 决定', () => {
    render('evt-101', 'upcoming');
    // 不触发任何 effect / 事件，渲染完成即可同时拿到两个容器。
    expect(q('enroll-desktop')).not.toBeNull();
    expect(q('enroll-mobile')).not.toBeNull();
    const style = container.querySelector('style')?.textContent ?? '';
    expect(style).toContain('.enroll-mobile{display:none}');
    expect(style).toContain('@media (max-width:899px)');
    // 服务端输出里不再带客户端状态标志。
    expect(container.querySelector('[data-enrollment-mode]')).toBeNull();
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