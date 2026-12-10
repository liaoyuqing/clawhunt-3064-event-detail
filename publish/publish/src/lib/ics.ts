// 日历文件生成：纯函数，运行在浏览器本地（不打网络请求）。
// 只写入活动本身的公开信息：标题、起止时间、地点（空间名称）。
// 报名相关字段（报名号、报名链接、小程序码、参会人、名额、嘉宾联系方式）一律不写入：
// ICS_CALENDAR_PREFIX 是白名单校验，输入对象即使带多余字段也会被丢弃。

export interface CalendarInput {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  timezone: string;
  spaceName: string;
}

export interface CalendarFile {
  filename: string;
  content: string;
}

const PRODID = '-//Member Space Platform//Site Event Calendar//ZH';
const VERSION = '2.0';
const CALSCALE = 'GREGORIAN';
const METHOD = 'PUBLISH';

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function partsOfInstant(iso: string, timeZone: string): Parts {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`INVALID_INSTANT: ${iso}`);
  }
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const p: Record<string, number> = {};
  for (const part of fmt.formatToParts(d)) {
    if (part.type !== 'literal') p[part.type] = Number(part.value);
  }
  return {
    year: p.year,
    month: p.month,
    day: p.day,
    hour: p.hour === 24 ? 0 : p.hour,
    minute: p.minute,
    second: p.second,
  };
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** 带时区本地时间：YYYYMMDDTHHMMSS 无 Z 后缀，配合 TZID 使用。 */
export function toLocalDateTime(iso: string, timeZone: string): string {
  const p = partsOfInstant(iso, timeZone);
  return `${pad(p.year, 4)}${pad(p.month)}${pad(p.day)}T${pad(p.hour)}${pad(p.minute)}${pad(p.second)}`;
}

/** UTC 时间（带 Z）：YYYYMMDDTHHMMSSZ。 */
export function toUtcDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`INVALID_INSTANT: ${iso}`);
  }
  return (
    `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/** RFC 5545 文本转义：反斜杠 → 双反斜杠、分号、逗号；换行折成字面 \n。 */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\n|\r/g, '\\n');
}

/** 按字节折行（RFC 5545 75 八位组上限，折行后行首一个空格）。UTF-8 中文不截断字符。 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const out: string[] = [];
  let current = '';
  let limit = 75;
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit) {
      out.push(current);
      current = '';
      bytes = 0;
      limit = 74; // 续行行首空格的 1 字节
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

/** UID 只由活动 id 派生，同一活动在任何浏览器、任何时间生成的 UID 一致，避免重复导入。 */
export function makeUid(eventId: string): string {
  const safe = eventId.replace(/[^A-Za-z0-9._-]/g, '_');
  return `event-${safe}@calendar.member-space.example`;
}

/** 白名单：只读取这些键，其余一切字段都丢弃；缺任意一项即抛出异常。 */
const ALLOWED_KEYS: ReadonlyArray<keyof CalendarInput> = [
  'id',
  'title',
  'startAt',
  'endAt',
  'timezone',
  'spaceName',
];

export function buildIcs(input: CalendarInput, now: Date = new Date()): string {
  const required = { id: input.id, title: input.title, startAt: input.startAt, endAt: input.endAt, timezone: input.timezone, spaceName: input.spaceName };
  for (const key of ALLOWED_KEYS) {
    const value = required[key];
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`MISSING_FIELD: ${key}`);
    }
  }
  if (new Date(required.endAt).getTime() <= new Date(required.startAt).getTime()) {
    throw new Error('END_BEFORE_START');
  }
  const dtStart = toLocalDateTime(required.startAt, required.timezone);
  const dtEnd = toLocalDateTime(required.endAt, required.timezone);
  const stamp = toUtcDateTime(now.toISOString());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:' + VERSION,
    'PRODID:' + PRODID,
    'CALSCALE:' + CALSCALE,
    'METHOD:' + METHOD,
    'BEGIN:VEVENT',
    `UID:${makeUid(required.id)}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${required.timezone}:${dtStart}`,
    `DTEND;TZID=${required.timezone}:${dtEnd}`,
    `SUMMARY:${escapeText(required.title)}`,
    `LOCATION:${escapeText(required.spaceName)}`,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  // RFC 5545 规定 CRLF 行尾，最后一行也带 CRLF。
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** 文件名：活动标题清洗后截断，避免 Windows/macOS 非法字符。 */
export function makeIcsFilename(input: Pick<CalendarInput, 'id' | 'title'>): string {
  const cleaned = input.title
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)
    .trim();
  const base = cleaned || input.id;
  return `${base}.ics`;
}

export function createCalendarFile(input: CalendarInput, now: Date = new Date()): CalendarFile {
  return { filename: makeIcsFilename(input), content: buildIcs(input, now) };
}

/** 从页面数据投影出日历输入：只挑白名单字段，报名相关字段在这里就被截断。 */
export function toCalendarInput(event: CalendarInput): CalendarInput {
  return {
    id: event.id,
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone,
    spaceName: event.spaceName,
  };
}