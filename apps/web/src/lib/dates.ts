const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function toISTParts(isoOrDate: string | Date): {
  day: string;
  month: string;
  year: number;
  hours12: number;
  minutes: string;
  ampm: 'AM' | 'PM';
} {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) {
    return { day: '--', month: '---', year: 2026, hours12: 12, minutes: '00', ampm: 'AM' };
  }

  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const monthIdx = Math.max(0, Math.min(11, Number(get('month')) - 1));
  const day = get('day').padStart(2, '0');
  const year = Number(get('year')) || date.getFullYear();
  const hour = Number(get('hour')) || 12;
  const minute = get('minute').padStart(2, '0');
  const dayPeriod = (get('dayPeriod') || 'AM').toUpperCase().includes('PM') ? 'PM' : 'AM';

  return { day, month: MONTHS[monthIdx], year, hours12: hour, minutes: minute, ampm: dayPeriod };
}

/** Formats ISO UTC date as `DD MMM YYYY` in IST (e.g. `10 Dec 2026`). */
export function formatDateIST(isoOrDate: string | Date): string {
  const p = toISTParts(isoOrDate);
  return `${p.day} ${p.month} ${p.year}`;
}

/** Formats ISO UTC date as `DD MMM YYYY, h:mm AM/PM IST`. */
export function formatDateTimeIST(isoOrDate: string | Date): string {
  const p = toISTParts(isoOrDate);
  return `${p.day} ${p.month} ${p.year}, ${p.hours12}:${p.minutes} ${p.ampm} IST`;
}

export function formatTimeIST(isoOrDate: string | Date): string {
  const p = toISTParts(isoOrDate);
  return `${p.hours12}:${p.minutes} ${p.ampm} IST`;
}

export function formatRelativeTime(isoOrDate: string | Date, now = new Date()): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const diffSec = Math.round((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 45) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 30) return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  return formatDateIST(date);
}
