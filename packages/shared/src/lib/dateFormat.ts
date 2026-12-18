import {
  addDays,
  isEqual,
  isSameDay,
  isSameYear,
  isToday,
  subDays,
} from 'date-fns';
import { pluralize } from './strings';

export const isValidDate = (date: Date): boolean =>
  !Number.isNaN(date.getTime());

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const padNumber = (value: number, length: number): string =>
  String(value).padStart(length, '0');

const formatTimezoneOffset = (date: Date): string => {
  const offset = date.getTimezoneOffset();
  const absoluteOffset = Math.abs(offset);

  return `GMT${offset > 0 ? '-' : '+'}${padNumber(
    Math.floor(absoluteOffset / 60),
    2,
  )}:${padNumber(absoluteOffset % 60, 2)}`;
};

// Years before 1 AD count down from 1 BC, as date-fns renders them.
const getEraYear = (date: Date): number => {
  const year = date.getFullYear();

  return year > 0 ? year : 1 - year;
};

const patternTokenFormatters: Record<string, (date: Date) => string> = {
  y: (date) => String(getEraYear(date)),
  yyyy: (date) => padNumber(getEraYear(date), 4),
  M: (date) => String(date.getMonth() + 1),
  MM: (date) => padNumber(date.getMonth() + 1, 2),
  MMM: (date) => MONTH_NAMES[date.getMonth()].slice(0, 3),
  MMMM: (date) => MONTH_NAMES[date.getMonth()],
  d: (date) => String(date.getDate()),
  dd: (date) => padNumber(date.getDate(), 2),
  EEE: (date) => DAY_NAMES[date.getDay()].slice(0, 3),
  eee: (date) => DAY_NAMES[date.getDay()].slice(0, 3),
  iiiii: (date) => DAY_NAMES[date.getDay()][0],
  H: (date) => String(date.getHours()),
  HH: (date) => padNumber(date.getHours(), 2),
  h: (date) => String(date.getHours() % 12 || 12),
  mm: (date) => padNumber(date.getMinutes(), 2),
  ss: (date) => padNumber(date.getSeconds(), 2),
  a: (date) => (date.getHours() < 12 ? 'AM' : 'PM'),
  OOOO: formatTimezoneOffset,
};

const patternTokenRegExp = /(\w)\1*|''|'(''|[^'])+('|$)|./g;

// Every pattern the app formats. A new one must be added here, which makes
// datePattern.spec.ts check it against date-fns before it can ship.
export type DatePattern =
  | 'EEE MMM dd yyyy HH:mm:ss OOOO'
  | "d MMMM yyyy 'at' HH:mm"
  | 'EEE'
  | 'MMM'
  | 'MMM dd HH:mm'
  | 'MMM dd, yyyy HH:mm'
  | 'MMM yyyy'
  | 'MMMM y'
  | 'MMM d. yyyy'
  | 'MMM d, yyyy'
  | 'MMM d'
  | 'MMMM d, yyyy'
  | 'eee, MMM d, h:mm a'
  | 'EEE, MMM d'
  | 'iiiii'
  | 'HH'
  | 'HH:mm'
  | 'yyyy-MM-dd'
  | 'dd-MM-yyyy'
  | 'MMM d, yyyy · HH:mm'
  | 'MMMM dd, yyyy'
  | "yyyy-MM-dd'T'HH:mm";

// A small subset of date-fns `format` patterns (en-US, the device time zone),
// so first-load code does not pull in the full formatter and locale.
export const formatDatePattern = (
  value: Date | number | string,
  pattern: DatePattern,
): string => {
  const date = new Date(value);

  if (!isValidDate(date)) {
    throw new RangeError('Invalid time value');
  }

  return (pattern.match(patternTokenRegExp) ?? [])
    .map((token) => {
      if (token === "''") {
        return "'";
      }

      if (token[0] === "'") {
        return token.replace(/^'|'$/g, '').replace(/''/g, "'");
      }

      if (!/[a-zA-Z]/.test(token[0])) {
        return token;
      }

      const formatter = patternTokenFormatters[token];

      if (!formatter) {
        throw new RangeError(`Unsupported date pattern token: ${token}`);
      }

      return formatter(date);
    })
    .join('');
};

const localDateRegExp = /^(\d{1,4})-(\d{1,2})-(\d{1,2})$/;

// Parses a plain local date (yyyy-MM-dd) as midnight in the device time zone,
// or an invalid date when the value is not a real calendar day.
export const parseLocalDate = (value: string): Date => {
  const match = localDateRegExp.exec(value);
  const [year, month, day] = (match?.slice(1) ?? []).map(Number);

  if (!year) {
    return new Date(NaN);
  }

  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  if (date.getMonth() !== month - 1 || date.getDate() !== day) {
    return new Date(NaN);
  }

  return date;
};

export const oneMinute = 60;
export const oneHour = 3600;
export const oneDay = 86400;
const oneWeek = 7 * oneDay;
const oneMonth = 30 * oneDay;
export const oneYear = oneDay * 365;

// Reads an ISO day stamp persisted through `usePersistentContext`, the
// once-per-day guard idiom shared by the quest offers popup and the reading
// reminder hero. A missing or unparseable stamp counts as not seen.
export const isTodayStamp = (stamp?: string | null): boolean => {
  if (!stamp) {
    return false;
  }

  const parsed = new Date(stamp);

  return isValidDate(parsed) && isToday(parsed);
};

export const publishTimeRelativeShort = (
  value: Date | number | string,
  now = new Date(),
): string => {
  const date = new Date(value);

  // Calculate time delta in seconds.
  const dt = (now.getTime() - date.getTime()) / 1000;

  if (dt <= oneMinute) {
    return 'now';
  }

  if (dt <= oneHour) {
    const numMinutes = Math.round(dt / oneMinute);
    return `${numMinutes}m`;
  }

  if (dt <= oneDay) {
    const numHours = Math.round(dt / oneHour);
    return `${numHours}h`;
  }

  if (dt <= oneWeek) {
    const numDays = Math.round(dt / oneDay);
    return `${numDays}d`;
  }

  if (dt <= oneYear) {
    const numWeeks = Math.round(dt / oneWeek);
    return `${numWeeks}w`;
  }

  const numYears = Math.round(dt / oneYear);
  return `${numYears}y`;
};

// Full, readable date for the notification timestamp tooltip — e.g.
// "15 April 2024 at 14:30".
export const getFullNotificationDate = (
  value: Date | number | string,
): string => formatDatePattern(value, "d MMMM yyyy 'at' HH:mm");

export const publishTimeLiveTimer: typeof publishTimeRelativeShort = (
  value,
  now = new Date(),
) => {
  const date = new Date(value);

  const dt = (now.getTime() - date.getTime()) / 1000;

  if (dt <= oneMinute) {
    const numSeconds = Math.round(dt) || 1; // always show at least 1s to show timer running

    return `${numSeconds}s`;
  }

  return publishTimeRelativeShort(value, now);
};

export enum TimeFormatType {
  Post = 'post',
  PostUpdated = 'postUpdated',
  Comment = 'comment',
  ReadHistory = 'readHistory',
  TopReaderBadge = 'topReaderBadge',
  PlusMember = 'plusMember',
  Transaction = 'transaction',
  LastActivity = 'lastActivity',
  LiveTimer = 'liveTimer',
  Experience = 'experience',
  Elapsed = 'elapsed',
}

export function postDateFormat(
  value: Date | number | string,
  now = new Date(),
): string {
  const date = new Date(value);

  // Calculate time delta in seconds.
  const dt = (now.getTime() - date.getTime()) / 1000;

  if (dt <= oneMinute) {
    return 'Now';
  }

  if (isSameDay(date, now)) {
    return 'Today';
  }

  if (isSameDay(date, subDays(now, 1))) {
    return 'Yesterday';
  }

  const options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: '2-digit',
  };
  if (!isSameYear(date, now)) {
    options.year = 'numeric';
  }
  return date.toLocaleString('en-US', options);
}

export function postUpdatedDateFormat(
  value: Date | number | string,
  now = new Date(),
): string {
  const date = new Date(value);

  if (isSameDay(date, now) || isSameDay(date, subDays(now, 1))) {
    const relative = publishTimeRelativeShort(value, now);
    return relative === 'now' ? relative : `${relative} ago`;
  }

  return postDateFormat(value, now);
}

export function commentDateFormat(
  value: Date | number | string,
  now = new Date(),
): string {
  const date = new Date(value);
  const dt = (now.getTime() - date.getTime()) / 1000;

  if (dt <= oneMinute) {
    return 'Now';
  }

  if (dt <= oneHour) {
    const numMinutes = Math.round(dt / oneMinute);
    return `${numMinutes} ${numMinutes === 1 ? 'min' : 'mins'}`;
  }

  if (dt <= oneDay) {
    const numHours = Math.round(dt / oneHour);
    return `${numHours} ${numHours === 1 ? 'hr' : 'hrs'}`;
  }

  if (dt <= oneYear) {
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  }

  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const isDateOnlyEqual = (left: Date, right: Date): boolean => {
  const formattedLeft = new Date(
    left.getFullYear(),
    left.getMonth(),
    left.getDate(),
  );
  const formattedRight = new Date(
    right.getFullYear(),
    right.getMonth(),
    right.getDate(),
  );

  return isEqual(formattedLeft, formattedRight);
};

export const getReadHistoryDateFormat = (currentDate: Date): string => {
  const today = new Date();

  if (isDateOnlyEqual(today, currentDate)) {
    return 'Today';
  }

  if (isDateOnlyEqual(today, addDays(currentDate, 1))) {
    return 'Yesterday';
  }

  const dayOfTheWeek = formatDatePattern(currentDate, 'EEE');
  const dayOfTheMonth = currentDate.getDate();
  const month = formatDatePattern(currentDate, 'MMM');
  const currentYear = currentDate.getFullYear();
  const year = currentYear === today.getFullYear() ? '' : ` ${currentYear}`;

  return `${dayOfTheWeek}, ${dayOfTheMonth} ${month}${year}`;
};

export const getTopReaderBadgeDateFormat = (
  date: string | Date,
  options?: {
    /**
     * Format on the UTC calendar rather than the viewer's. For a month that
     * was cut in UTC — a monthly ranking period, say — the local calendar
     * shifts the label by a month for anyone far enough east or west.
     */
    utc?: boolean;
  },
): string => {
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    ...(options?.utc && { timeZone: 'UTC' }),
  });
};

export const getPlusMemberDateFormat = (date: string | Date): string => {
  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const getLastActivityDateFormat = (
  value: Date | number | string,
  options?: {
    maxHoursAgo?: number;
  },
): string => {
  const date = new Date(value);
  const now = new Date();
  const maxHoursAgo = options?.maxHoursAgo ?? 24;
  const maxHoursAgoInSeconds = maxHoursAgo * oneHour;

  // Calculate time delta in seconds.
  const dt = (now.getTime() - date.getTime()) / 1000;

  if (dt <= oneMinute) {
    return 'Now';
  }

  if (dt <= oneHour) {
    const numMinutes = Math.round(dt / oneMinute);
    return `${numMinutes}m ago`;
  }

  if (dt <= maxHoursAgoInSeconds) {
    const numHours = Math.round(dt / oneHour);
    return `${numHours}h ago`;
  }

  if (dt <= oneWeek) {
    const numDays = Math.round(dt / oneDay);
    return `${numDays}d ago`;
  }

  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
  });
};

const publishExperienceTime = (start: Date, end?: Date): string => {
  const difference =
    new Date(end || Date.now()).getTime() - new Date(start).getTime();
  const differenceInMonths = Math.floor(difference / oneMonth);
  const years = Math.floor(differenceInMonths / 12);
  const months = differenceInMonths % 12;

  if (years > 0) {
    const yearCopy = `${years} ${pluralize('year', years)}`;

    if (months === 0) {
      return yearCopy;
    }

    return `${yearCopy} ${months} ${pluralize('month', months)}`;
  }

  return months > 0
    ? `${months} ${pluralize('month', months)}`
    : 'Less than a month';
};

export const getTodayTz = (timeZone: string, now = new Date()): Date => {
  const timeZonedToday = now.toLocaleString('en', { timeZone });
  return new Date(timeZonedToday);
};

interface FormatDateProps {
  value: Date | number | string;
  type?: TimeFormatType;
  now?: Date | number | string; // Optional, used for testing or specific cases
}

export const formatDate = ({ value, type, now }: FormatDateProps): string => {
  const date = new Date(value);

  if (!isValidDate(date)) {
    return '';
  }

  const nowDate = now ? new Date(now) : undefined;
  if (nowDate && !isValidDate(nowDate)) {
    return '';
  }

  if (type === TimeFormatType.Elapsed) {
    return publishTimeRelativeShort(date, nowDate);
  }

  if (type === TimeFormatType.Post) {
    return postDateFormat(date);
  }

  if (type === TimeFormatType.PostUpdated) {
    return postUpdatedDateFormat(date);
  }

  if (type === TimeFormatType.Comment) {
    return publishTimeRelativeShort(date);
  }

  if (type === TimeFormatType.ReadHistory) {
    return getReadHistoryDateFormat(date);
  }

  if (type === TimeFormatType.TopReaderBadge) {
    return getTopReaderBadgeDateFormat(date);
  }

  if (type === TimeFormatType.PlusMember) {
    return getPlusMemberDateFormat(date);
  }

  if (type === TimeFormatType.Transaction) {
    const isCurrentYear = isSameYear(date, new Date());

    return formatDatePattern(
      date,
      isCurrentYear ? 'MMM dd HH:mm' : 'MMM dd, yyyy HH:mm',
    );
  }

  if (type === TimeFormatType.LastActivity) {
    return getLastActivityDateFormat(date);
  }

  if (type === TimeFormatType.LiveTimer) {
    return publishTimeLiveTimer(date, nowDate);
  }

  if (type === TimeFormatType.Experience) {
    return publishExperienceTime(date, nowDate);
  }

  return postDateFormat(date);
};

export const formatMonthYearOnly = (
  date: Date,
  { utc = false }: { utc?: boolean } = {},
): string =>
  new Date(date).toLocaleString('en-us', {
    month: 'short',
    year: 'numeric',
    ...(utc && { timeZone: 'UTC' }),
  });

export const formatDateRange = (
  startDate: Date | number | string | null | undefined,
  endDate?: Date | number | string | null | undefined,
): string => {
  const parts: string[] = [];

  if (startDate) {
    parts.push(formatDatePattern(startDate, 'MMM yyyy'));
  }

  if (endDate) {
    parts.push(formatDatePattern(endDate, 'MMM yyyy'));
  }

  return parts.join(' - ');
};
