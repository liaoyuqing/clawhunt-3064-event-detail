'use client';

import { useState } from 'react';
import { JOIN_URL, resolveEnrollment } from '@/lib/enrollment';
import { createCalendarFile, toCalendarInput, type CalendarInput } from '@/lib/ics';
import { EVENT_TYPE_LABEL, type SiteEvent } from '@/lib/types';
import { formatCapacity, formatEventDate, formatTimeRange } from '@/lib/time';

type Phase = 'upcoming' | 'ongoing' | 'ended';

export interface EventDetailProps {
  event: SiteEvent;
  calendar: CalendarInput;
  phase: Phase;
}

// 视口切换完全交给 CSS：两套分支都在服务端渲染进静态 HTML，媒体查询决定显示哪一套，
// 首帧（JS 执行前）就已是正确分支，不存在「先渲染桌面二维码再跳成按钮」的闪烁。
export const ENROLL_STYLE = [
  '.enroll-mobile{display:none}',
  '@media (max-width:899px){.enroll-desktop{display:none}.enroll-mobile{display:block}}',
].join('');

export function EventDetail({ event, calendar, phase }: EventDetailProps) {
  const hasLink = Boolean(event.miniProgramLink && event.miniProgramLink.trim());
  const base = { phase, visibility: event.visibility, remaining: event.capacity.remaining, hasLink };
  const desktop = resolveEnrollment({ ...base, viewport: 'desktop' });
  const mobile = resolveEnrollment({ ...base, viewport: 'mobile' });
  // 与视口无关的展示条件（已结束、满额、会员引导）取自桌面分支：二者在这些字段上相等。
  const enrollment = desktop;

  const capacity = formatCapacity(event.capacity.seats, event.capacity.remaining, phase);
  const date = formatEventDate(event.startAt, event.timezone);
  const timeRange = formatTimeRange(event.startAt, event.endAt, event.timezone);

  return (
    <article className="event-grid" data-testid="event-detail" data-phase={phase}>
      <div>
        <img className="cover" src={event.cover.src} alt={event.cover.alt} width={1200} height={675} />
        <div className="badge-row">
          <span className="badge type" data-testid="event-type">{EVENT_TYPE_LABEL[event.type]}</span>
          {event.visibility === 'member_only' ? <span className="badge member">会员专享</span> : null}
          {phase === 'ended' ? <span className="badge ended">已结束</span> : null}
          {event.industries.map((tag) => (
            <span key={tag.code} className="badge industry" data-industry={tag.code}>
              {tag.label}
            </span>
          ))}
        </div>
        <h1 className="event-title">{event.title}</h1>
        <ul className="meta">
          <li>
            <span className="k">时间</span>
            <span data-testid="event-time">
              {date.date}（{date.weekday}）{timeRange}
            </span>
          </li>
          <li>
            <span className="k">空间</span>
            <span data-testid="event-space">{event.space.name}</span>
          </li>
          <li>
            <span className="k">名额</span>
            <span className="capacity" data-testid="event-capacity" data-state={capacity.state}>
              {capacity.text}
            </span>
          </li>
        </ul>
        <p className="summary" data-testid="event-summary">
          {event.summary}
        </p>
      </div>

      <aside className="panel" data-testid="enrollment-panel" data-visible={String(enrollment.visible)}>
        <style>{ENROLL_STYLE}</style>
        <h2>报名方式</h2>
        {enrollment.visible ? (
          <>
            {desktop.showQr || mobile.showQr || mobile.showAppButton ? (
              <>
                <div className="enroll-desktop" data-testid="enroll-desktop">
                  {desktop.showQr ? <QrBlock event={event} showScanHint={desktop.showScanHint} /> : null}
                </div>
                <div className="enroll-mobile" data-testid="enroll-mobile">
                  {mobile.showAppButton ? (
                    <a className="btn primary" data-testid="open-in-wechat" href={event.miniProgramLink ?? '#'}>
                      在微信中打开报名
                    </a>
                  ) : null}
                  {mobile.showQr ? <QrBlock event={event} showScanHint={mobile.showScanHint} /> : null}
                </div>
              </>
            ) : null}
            {enrollment.showFullNotice ? (
              <p className="full-notice" data-testid="full-notice">
                本场名额已满，可加入候补或关注下一场活动。
              </p>
            ) : null}
          </>
        ) : (
          <p style={{ margin: 0, color: '#5b6b7b', fontSize: 14 }} data-testid="enrollment-closed">
            活动已结束，报名入口已关闭。
          </p>
        )}

        {enrollment.showJoinPrompt ? (
          <p className="join-prompt" data-testid="join-prompt">
            会员专享，非会员可先<a href={JOIN_URL} data-testid="join-link">申请入会</a>
          </p>
        ) : null}

        <CalendarButton calendar={calendar} />
      </aside>
    </article>
  );
}

/** 小程序码 + 扫码说明。桌面、移动（链接为空时）两套分支复用同一段标记。 */
function QrBlock({ event, showScanHint }: { event: SiteEvent; showScanHint: boolean }) {
  return (
    <div data-testid="qr-block">
      <img className="qr" data-testid="mini-program-qr" src={event.miniProgramCode.src} alt={event.miniProgramCode.alt} width={168} height={168} />
      {showScanHint ? (
        <p className="scan-hint" data-testid="scan-hint">
          微信扫码报名
          <small>使用微信「扫一扫」打开会员小程序，进入活动页完成报名。</small>
        </p>
      ) : null}
    </div>
  );
}

/** 纯前端本地生成 .ics 并触发下载，不发任何网络请求。 */
export function CalendarButton({ calendar }: { calendar: CalendarInput }) {
  const [status, setStatus] = useState<'idle' | 'done' | 'error'>('idle');

  function onAdd() {
    try {
      // 纯前端本地生成，不发任何网络请求。
      const file = createCalendarFile(toCalendarInput(calendar));
      const blob = new Blob([file.content], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.filename;
      a.dataset.testid = 'ics-download';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      setStatus('done');
    } catch {
      setStatus('error');
    }
  }

  return (
    <div style={{ marginTop: 14 }}>
      <button type="button" className="btn secondary" data-testid="add-to-calendar" onClick={onAdd}>
        添加到日历（.ics）
      </button>
      {status === 'done' ? (
        <p style={{ fontSize: 12, color: '#5b6b7b', margin: '8px 0 0' }} data-testid="ics-status">
          日历文件已在本地生成
        </p>
      ) : null}
      {status === 'error' ? (
        <p style={{ fontSize: 12, color: '#a4231f', margin: '8px 0 0' }} data-testid="ics-status">
          日历文件生成失败，请重试
        </p>
      ) : null}
    </div>
  );
}