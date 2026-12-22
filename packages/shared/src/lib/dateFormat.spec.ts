import { addDays, subDays } from 'date-fns';
import {
  postDateFormat,
  commentDateFormat,
  getLastActivityDateFormat,
  getReadHistoryDateFormat,
  isDateOnlyEqual,
  getTodayTz,
  formatDate,
  formatMonthYearOnly,
  publishTimeRelativeShort,
  TimeFormatType,
} from './dateFormat';

const now = new Date(2020, 5, 1, 12, 0, 0);

export const getLabel = (toCompare: Date): string => {
  const today = new Date();

  if (isDateOnlyEqual(today, toCompare)) {
    return 'Today';
  }

  if (isDateOnlyEqual(today, addDays(toCompare, 1))) {
    return 'Yesterday';
  }

  return '';
};

describe('postDateFormat', () => {
  it('should return "Now" when less than a minute', () => {
    const expected = 'Now';
    const date = new Date(2020, 5, 1, 11, 59, 22);
    const actual = postDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return "Today" when less than 24 hours', () => {
    const expected = 'Today';
    const date = new Date(2020, 5, 1, 11, 43, 16);
    const actual = postDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return "Yesterday" when more than a day but still yesterday', () => {
    const expected = 'Yesterday';
    const date = new Date(2020, 4, 31, 6, 36, 46);
    const actual = postDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return formatted date when more than 2 days', () => {
    const expected = 'Oct 04, 2017';
    const date = new Date(2017, 9, 4, 12, 0, 0);
    const actual = postDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });
});

describe('commentDateFormat', () => {
  it('should return "Now" when less than a minute', () => {
    const expected = 'Now';
    const date = new Date(2020, 5, 1, 11, 59, 22);
    const actual = commentDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in minutes when less than an hour', () => {
    const expected = '17 mins';
    const date = new Date(2020, 5, 1, 11, 43, 16);
    const actual = commentDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in hours when less than a day', () => {
    const expected = '11 hrs';
    const date = new Date(2020, 5, 1, 1, 23, 45);
    const actual = commentDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return formatted date when more than 1 day without the year', () => {
    const expected = 'Feb 6';
    const date = new Date(2020, 1, 6, 6, 37, 22);
    const actual = commentDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return formatted date when more than one year', () => {
    const expected = 'Oct 4, 2017';
    const date = new Date(2017, 9, 4, 12, 0, 0);
    const actual = commentDateFormat(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });
});

describe('getReadHistoryDateFormat', () => {
  it('should return formatted date for the same day', () => {
    const expected = 'Today';
    const date = new Date();
    const actual = getReadHistoryDateFormat(date);
    expect(actual).toEqual(expected);
  });

  it('should return formatted date for the day before', () => {
    const expected = 'Yesterday';
    const date = subDays(new Date(), 1);
    const actual = getReadHistoryDateFormat(date);
    expect(actual).toEqual(expected);
  });

  it('should return formatted date for the same year', () => {
    const year = new Date().getFullYear();
    const date = new Date(`${year}-03-31 07:15:51.247`);

    const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][
      date.getDay()
    ];
    const expected = getLabel(date) || `${weekday}, 31 Mar`;
    const actual = getReadHistoryDateFormat(date);
    expect(actual).toEqual(expected);
  });

  it('should return formatted date with a different year from today', () => {
    const expected = 'Sat, 31 Mar 2018';
    const date = new Date('2018-03-31 07:15:51.247');
    const actual = getReadHistoryDateFormat(date);
    expect(actual).toEqual(expected);
  });
});

describe('getTodayTz', () => {
  const mockDate = new Date('2024-01-01T00:00:00Z');

  it('should return the current date in New York timezone', () => {
    const date = getTodayTz('America/New_York', mockDate);
    expect(date).toEqual(new Date('2023-12-31T19:00:00'));
  });

  it('should return the correct date in Berlin timezone', () => {
    const date = getTodayTz('Europe/Berlin', mockDate);
    expect(date).toEqual(new Date('2024-01-01T01:00:00'));
  });

  it('should return the correct date in India timezone', () => {
    const date = getTodayTz('Asia/Kolkata', mockDate);
    expect(date).toEqual(new Date('2024-01-01T05:30:00'));
  });

  it('should return the current date in UTC timezone', () => {
    const date = getTodayTz('UTC', mockDate);
    expect(date).toEqual(new Date('2024-01-01T00:00:00'));
  });

  it('should return the correct date in New York timezone during daylight saving time', () => {
    const date = getTodayTz(
      'America/New_York',
      new Date('2024-03-11T00:00:00Z'),
    );
    expect(date).toEqual(new Date('2024-03-10T20:00:00'));
  });

  it('should return the correct date in Berlin timezone during daylight saving time', () => {
    const date = getTodayTz('Europe/Berlin', new Date('2024-04-01T00:00:00Z'));
    expect(date).toEqual(new Date('2024-04-01T02:00:00'));
  });

  it('should return same date as today if second argument is not supplied', () => {
    const dateNow = new Date();
    const date = getTodayTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(date.toISOString().slice(0, 10)).toEqual(
      dateNow.toISOString().slice(0, 10),
    );
  });

  it('should throw an error for invalid timezone', () => {
    expect(() => getTodayTz('Invalid/Timezone')).toThrow();
  });
});

describe('publishTimeRelativeShort', () => {
  it('should return now when less than a minute', () => {
    const expected = 'now';
    const date = new Date(2020, 5, 1, 11, 59, 22);
    const actual = publishTimeRelativeShort(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in minutes when less than an hour', () => {
    const expected = '17m';
    const date = new Date(2020, 5, 1, 11, 43, 16);
    const actual = publishTimeRelativeShort(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in hours when less than a day', () => {
    const expected = '11h';
    const date = new Date(2020, 5, 1, 1, 23, 45);
    const actual = publishTimeRelativeShort(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in days when less than a week', () => {
    const expected = '2d';
    const date = new Date(2020, 4, 30, 6, 36, 46);
    const actual = publishTimeRelativeShort(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in weeks when less than a year', () => {
    const expected = '5w';
    const date = new Date(2020, 3, 30, 6, 36, 46);
    const actual = publishTimeRelativeShort(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });

  it('should return time ago in years when more than a year', () => {
    const expected = '2y';
    const date = new Date(2018, 5, 1, 12, 0, 0);
    const actual = publishTimeRelativeShort(date.toISOString(), now);
    expect(actual).toEqual(expected);
  });
});

describe('formatDate invalid input', () => {
  it('should return empty string for undefined value', () => {
    expect(
      formatDate({
        value: undefined as never,
        type: TimeFormatType.Post,
      }),
    ).toBe('');
  });

  it('should return empty string for malformed date string', () => {
    expect(
      formatDate({
        value: 'invalid date',
        type: TimeFormatType.Post,
      }),
    ).toBe('');
  });

  it('should return empty string for invalid now in live timer mode', () => {
    expect(
      formatDate({
        value: new Date(),
        now: 'invalid date',
        type: TimeFormatType.LiveTimer,
      }),
    ).toBe('');
  });
});

describe('getLastActivityDateFormat', () => {
  it('should keep showing hours up to 72 hours when configured', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-04-05T12:00:00.000Z'));

    expect(
      getLastActivityDateFormat('2026-04-03T13:00:00.000Z', {
        maxHoursAgo: 72,
      }),
    ).toEqual('47h ago');

    jest.useRealTimers();
  });

  it('should switch to days after the configured hour threshold', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-04-06T12:00:00.000Z'));

    expect(
      getLastActivityDateFormat('2026-04-03T13:00:00.000Z', {
        maxHoursAgo: 72,
      }),
    ).toEqual('71h ago');

    expect(
      getLastActivityDateFormat('2026-04-03T12:00:00.000Z', {
        maxHoursAgo: 72,
      }),
    ).toEqual('72h ago');

    expect(
      getLastActivityDateFormat('2026-04-03T11:00:00.000Z', {
        maxHoursAgo: 72,
      }),
    ).toEqual('3d ago');

    jest.useRealTimers();
  });
});

describe('formatMonthYearOnly', () => {
  it('should keep the calendar month of a UTC midnight date when utc is set', () => {
    // date-only values from the API arrive as midnight UTC
    expect(
      formatMonthYearOnly(new Date('2026-10-01T00:00:00.000Z'), { utc: true }),
    ).toBe('Oct 2026');
    expect(
      formatMonthYearOnly(new Date('2026-05-01T00:00:00.000Z'), { utc: true }),
    ).toBe('May 2026');
  });
});
