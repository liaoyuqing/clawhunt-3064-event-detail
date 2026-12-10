import { describe, expect, it } from 'vitest';
import {
  buildIcs,
  createCalendarFile,
  escapeText,
  foldLine,
  makeIcsFilename,
  makeUid,
  toCalendarInput,
  toLocalDateTime,
  toUtcDateTime,
  type CalendarInput,
} from '@/lib/ics';

const FIXED_NOW = new Date('2026-12-10T02:00:00Z');

const BASE: CalendarInput = {
  id: 'evt-101',
  title: '长三角先进制造产业路演 · 2026 冬季场',
  startAt: '2026-12-18T13:30:00+08:00',
  endAt: '2026-12-18T17:00:00+08:00',
  timezone: 'Asia/Shanghai',
  spaceName: '云汇中心 · 八层路演厅',
};

/** 展开折行后再按逻辑行切分，便于断言字段。 */
function logicalLines(ics: string): string[] {
  return ics.replace(/\r\n /g, '').split('\r\n').filter((l) => l.length > 0);
}

function prop(ics: string, name: string): string | undefined {
  const hit = logicalLines(ics).find((l) => l.startsWith(name));
  return hit?.slice(name.length + 1);
}

describe('buildIcs 基础结构', () => {
  const ics = buildIcs(BASE, FIXED_NOW);

  it('含 VCALENDAR / VEVENT 包裹与必需字段', () => {
    const lines = logicalLines(ics);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('END:VCALENDAR');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain('END:VEVENT');
    expect(lines).toContain('VERSION:2.0');
    for (const key of ['UID', 'DTSTAMP', 'DTSTART', 'DTEND', 'SUMMARY', 'LOCATION']) {
      expect(prop(ics, key), key).toBeDefined();
    }
  });

  it('UID 由活动 id 派生且稳定、不重复', () => {
    expect(prop(ics, 'UID')).toBe('event-evt-101@calendar.member-space.example');
    const again = buildIcs(BASE, new Date('2030-01-01T00:00:00Z'));
    expect(prop(again, 'UID')).toBe(prop(ics, 'UID'));
    const other = buildIcs({ ...BASE, id: 'evt-102' }, FIXED_NOW);
    expect(prop(other, 'UID')).not.toBe(prop(ics, 'UID'));
    expect(makeUid('a b/c')).toBe('event-a_b_c@calendar.member-space.example');
  });

  it('DTSTART 带时区参数且为本地时间（无 Z 后缀）', () => {
    expect(prop(ics, 'DTSTART;TZID=Asia/Shanghai')).toBe('20261218T133000');
    expect(prop(ics, 'DTEND;TZID=Asia/Shanghai')).toBe('20261218T170000');
    expect(ics).not.toMatch(/DTSTART:.*Z/);
  });

  it('同一时刻在不同时区生成的时间串各自正确', () => {
    const tokyo = buildIcs({ ...BASE, timezone: 'Asia/Tokyo' }, FIXED_NOW);
    expect(prop(tokyo, 'DTSTART;TZID=Asia/Tokyo')).toBe('20261218T143000');
    const utc = buildIcs({ ...BASE, timezone: 'UTC' }, FIXED_NOW);
    expect(prop(utc, 'DTSTART;TZID=UTC')).toBe('20261218T053000');
  });

  it('DTSTAMP 为 UTC 且带 Z', () => {
    expect(prop(ics, 'DTSTAMP')).toBe('20261210T020000Z');
    expect(toUtcDateTime('2026-12-31T23:59:59Z')).toBe('20261231T235959Z');
  });

  it('SUMMARY 与 LOCATION 取标题与空间名称', () => {
    expect(prop(ics, 'SUMMARY')).toBe(BASE.title);
    expect(prop(ics, 'LOCATION')).toBe('云汇中心 · 八层路演厅');
    expect(toLocalDateTime(BASE.startAt, 'Asia/Shanghai')).toBe('20261218T133000');
  });

  it('行尾全部为 CRLF, 无裸 LF', () => {
    expect(ics).toMatch(/\r\n$/);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    const byCr = ics.split('\r\n');
    expect(byCr[byCr.length - 1]).toBe('');
  });
});

describe('buildIcs 不含任何报名信息', () => {
  it('只输出白名单属性，多余字段一律丢弃', () => {
    const withExtras = {
      ...BASE,
      registrationId: 'REG-2026-000123',
      miniProgramLink: 'weixin://dl/business/?t=secret',
      miniProgramCode: 'https://example.invalid/code.png',
      attendee: '张三 <zhangsan@example.invalid>',
      capacity: { seats: 80, remaining: 23 },
      contactPhone: '00000000000',
    } as CalendarInput;
    const ics = buildIcs(withExtras, FIXED_NOW);
    const keys = logicalLines(ics)
      .filter((l) => !l.startsWith('BEGIN') && !l.startsWith('END') && !l.startsWith(' '))
      .map((l) => l.split(/[:;]/)[0]);
    const allowed = new Set(['VERSION', 'PRODID', 'CALSCALE', 'METHOD', 'UID', 'DTSTAMP', 'DTSTART', 'DTEND', 'SUMMARY', 'LOCATION', 'STATUS', 'TRANSP']);
    for (const key of keys) {
      expect(allowed.has(key), `unexpected property ${key}`).toBe(true);
    }
    for (const banned of ['ATTENDEE', 'ORGANIZER', 'URL:', 'DESCRIPTION', 'registrationId', 'REG-2026', 'weixin://', 'example.invalid', '00000000000']) {
      expect(ics, banned).not.toContain(banned);
    }
  });

  it('toCalendarInput 只投影六个字段', () => {
    const projected = toCalendarInput({
      ...BASE,
      registrationId: 'REG-9',
    } as CalendarInput);
    expect(Object.keys(projected).sort()).toEqual(['endAt', 'id', 'spaceName', 'startAt', 'timezone', 'title']);
  });
});

describe('buildIcs 边界', () => {
  it('缺字段抛 MISSING_FIELD', () => {
    for (const key of ['id', 'title', 'startAt', 'endAt', 'timezone', 'spaceName'] as const) {
      const broken = { ...BASE, [key]: '' };
      expect(() => buildIcs(broken, FIXED_NOW)).toThrow(`MISSING_FIELD: ${key}`);
    }
  });

  it('结束不晚于开始抛 END_BEFORE_START', () => {
    expect(() => buildIcs({ ...BASE, endAt: BASE.startAt }, FIXED_NOW)).toThrow('END_BEFORE_START');
    expect(() => buildIcs({ ...BASE, endAt: '2026-12-18T12:00:00+08:00' }, FIXED_NOW)).toThrow('END_BEFORE_START');
  });

  it('非法时间串抛 INVALID_INSTANT', () => {
    expect(() => buildIcs({ ...BASE, startAt: 'not-a-date' }, FIXED_NOW)).toThrow('INVALID_INSTANT');
  });

  it('文本转义：逗号/分号/反斜杠/换行', () => {
    expect(escapeText('A,B;C\\D')).toBe('A\\,B\\;C\\\\D');
    expect(escapeText('第一行\n第二行')).toBe('第一行\\n第二行');
    const ics = buildIcs({ ...BASE, title: '会员日, 第 1 场; 分享\\复盘' }, FIXED_NOW);
    expect(prop(ics, 'SUMMARY')).toBe('会员日\\, 第 1 场\\; 分享\\\\复盘');
  });

  it('长标题按 75 八位组折行且不破坏多字节字符', () => {
    const longTitle = '产业资源'.repeat(30);
    const ics = buildIcs({ ...BASE, title: longTitle }, FIXED_NOW);
    const raw = ics.split('\r\n');
    const enc = new TextEncoder();
    for (const line of raw) {
      expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    }
    const folded = raw.filter((l) => l.startsWith(' '));
    expect(folded.length).toBeGreaterThan(1);
    expect(logicalLines(ics)).toContain(`SUMMARY:${longTitle}`);
    expect(foldLine('短行')).toBe('短行');
  });
});

describe('createCalendarFile', () => {
  it('文件名去掉非法字符并以 .ics 结尾', () => {
    const file = createCalendarFile(BASE, FIXED_NOW);
    expect(file.filename.endsWith('.ics')).toBe(true);
    expect(file.content.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(makeIcsFilename({ id: 'x', title: 'a/b:c*d?' })).toBe('a b c d.ics');
    expect(makeIcsFilename({ id: 'x', title: '会员日 · 第 1 场' })).toBe('会员日 · 第 1 场.ics');
  });

  it('标题为空时回退到 id', () => {
    expect(makeIcsFilename({ id: 'evt-9', title: '   ' })).toBe('evt-9.ics');
  });
});