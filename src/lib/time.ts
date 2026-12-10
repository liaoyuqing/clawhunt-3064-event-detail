// 时间工具：统一按活动时区格式化，避免构建机时区影响产物。

const WEEKDAY = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function partsOf(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  });
  const bag: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) {
    bag[p.type] = p.value;
  }
  // en-CA 的 hour 可能是 24 表示午夜，归一为 00。
  const hour = bag.hour === '24' ? '00' : bag.hour;
  return {
    year: bag.year,
    month: bag.month,
    day: bag.day,
    hour,
    minute: bag.minute,
    weekday: bag.weekday ?? '',
  };
}

const WEEKDAY_CN: Record<string, string> = {
  Sun: '周日',
  Mon: '周一',
  Tue: '周二',
  Wed: '周三',
  Thu: '周四',
  Fri: '周五',
  Sat: '周六',
};

/** 例：2026 年 12 月 18 日（周五）13:30 – 17:00 */
export function formatEventTime(startAt: string, endAt: string, timeZone: string): string {
  const s = partsOf(new Date(startAt), timeZone);
  const e = partsOf(new Date(endAt), timeZone);
  const day = `${Number(s.year)} 年 ${Number(s.month)} 月 ${Number(s.day)} 日`;
  const week = WEEKDAY_CN[s.weekday] ?? WEEKDAY[new Date(startAt).getDay()];
  const sameDay = s.year === e.year && s.month === e.month && s.day === e.day;
  const tail = sameDay
    ? `${s.hour}:${s.minute} – ${e.hour}:${e.minute}`
    : `${s.hour}:${s.minute} – ${Number(e.month)} 月 ${Number(e.day)} 日 ${e.hour}:${e.minute}`;
  return `${day}（${week}）${tail}`;
}

/** 单独取日期与时段，便于分两行排版。 */
export function formatEventDate(startAt: string, timeZone: string): { date: string; weekday: string } {
  const s = partsOf(new Date(startAt), timeZone);
  return {
    date: `${Number(s.year)} 年 ${Number(s.month)} 月 ${Number(s.day)} 日`,
    weekday: WEEKDAY_CN[s.weekday] ?? '',
  };
}

/** 只取当天时段，例如 13:30 – 17:00；跨天时补上结束日。 */
export function formatTimeRange(startAt: string, endAt: string, timeZone: string): string {
  const s = partsOf(new Date(startAt), timeZone);
  const e = partsOf(new Date(endAt), timeZone);
  const sameDay = s.year === e.year && s.month === e.month && s.day === e.day;
  return sameDay
    ? `${s.hour}:${s.minute} – ${e.hour}:${e.minute}`
    : `${s.hour}:${s.minute} – ${Number(e.month)} 月 ${Number(e.day)} 日 ${e.hour}:${e.minute}`;
}

/** 名额状态与文案。已结束的活动不展示名额（报名入口全部隐藏），由调用方先行判断。 */
export function formatCapacity(seats: number, remaining: number | null, phase: string): { state: string; text: string } {
  if (phase === 'ended') {
    return { state: 'closed', text: '活动已结束' };
  }
  if (remaining === null) {
    return { state: 'not_required', text: '无需报名，直接到场' };
  }
  if (remaining <= 0) {
    return { state: 'full', text: `名额已满（共 ${seats} 席）` };
  }
  if (remaining <= Math.max(5, Math.floor(seats * 0.1))) {
    return { state: 'limited', text: `少量余位 · 仅剩 ${remaining} / ${seats} 席` };
  }
  return { state: 'available', text: `剩余 ${remaining} / ${seats} 席` };
}

/** 生命周期判断：ended 以结束时间为准，ongoing 在起止之间。 */
export function getPhase(startAt: string, endAt: string, now: Date): 'upcoming' | 'ongoing' | 'ended' {
  const t = now.getTime();
  if (t >= new Date(endAt).getTime()) return 'ended';
  if (t >= new Date(startAt).getTime()) return 'ongoing';
  return 'upcoming';
}