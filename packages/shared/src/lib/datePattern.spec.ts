// The local helpers must render exactly what date-fns renders for the
// patterns the app uses.
import { format, parse, parseISO, differenceInCalendarDays } from 'date-fns';
import { formatInTimeZone, utcToZonedTime } from 'date-fns-tz';
import type { DatePattern } from './dateFormat';
import { formatDatePattern, parseLocalDate } from './dateFormat';
import type { ZonedDatePattern } from './timezones';
import {
  DEFAULT_TIMEZONE,
  dateFormatInTimezone,
  toZonedTime,
} from './timezones';

const HOUR = 3600 * 1000;
const windows = [
  '2026-03-07T00:00:00Z',
  '2026-03-27T00:00:00Z',
  '2026-04-03T00:00:00Z',
  '2026-09-05T00:00:00Z',
  '2026-10-23T00:00:00Z',
  '2026-10-31T00:00:00Z',
  '2025-12-30T00:00:00Z',
  '2026-12-30T00:00:00Z',
  '2024-02-27T00:00:00Z',
];
const dates: Date[] = [];
windows.forEach((start) => {
  const base = new Date(start).getTime();
  for (let i = 0; i < 96; i += 1) {
    dates.push(new Date(base + i * HOUR + 17_123));
  }
});
let seed = 42;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 100; i += 1) {
  const min = new Date('1970-01-01T00:00:00Z').getTime();
  const max = new Date('2040-01-01T00:00:00Z').getTime();
  dates.push(new Date(min + random() * (max - min)));
}
dates.push(new Date('1969-12-31T23:59:59.500Z'), new Date(0));

// Typed as a record so the typecheck fails when a DatePattern is missing.
const patternSet: Record<DatePattern, true> = {
  'EEE MMM dd yyyy HH:mm:ss OOOO': true,
  "d MMMM yyyy 'at' HH:mm": true,
  EEE: true,
  MMM: true,
  'MMM dd': true,
  'MMM dd HH:mm': true,
  'MMM dd, yyyy': true,
  'MMM dd, yyyy HH:mm': true,
  'MMM yyyy': true,
  'MMMM y': true,
  'MMM d. yyyy': true,
  'MMM d, yyyy': true,
  'MMM d': true,
  'MMMM d, yyyy': true,
  'eee, MMM d, h:mm a': true,
  'EEE, MMM d': true,
  iiiii: true,
  HH: true,
  'HH:mm': true,
  'yyyy-MM-dd': true,
  'dd-MM-yyyy': true,
  'MMM d, yyyy · HH:mm': true,
  'MMMM dd, yyyy': true,
  "yyyy-MM-dd'T'HH:mm": true,
};
const patterns = Object.keys(patternSet) as DatePattern[];
const zonedPatterns = patterns.filter(
  (pattern): pattern is ZonedDatePattern => !pattern.includes('OOOO'),
);
const zones = [
  DEFAULT_TIMEZONE,
  'America/Los_Angeles',
  'America/Santiago',
  'Europe/London',
  'Asia/Jerusalem',
  'Asia/Kolkata',
  'Australia/Lord_Howe',
  'Pacific/Chatham',
];

describe('date pattern helpers', () => {
  it('formatDatePattern matches format', () => {
    const mismatches: string[] = [];
    dates.forEach((date) => {
      patterns.forEach((pattern) => {
        const expected = format(date, pattern);
        const actual = formatDatePattern(date, pattern);
        if (expected !== actual) {
          mismatches.push(
            `${date.toISOString()} ${pattern}: ${expected} != ${actual}`,
          );
        }
      });
    });
    expect(mismatches.slice(0, 20)).toEqual([]);
  });

  it('dateFormatInTimezone matches formatInTimeZone', () => {
    const mismatches: string[] = [];
    zones.forEach((zone) => {
      dates.forEach((date) => {
        expect(toZonedTime(date, zone).getTime()).toEqual(
          utcToZonedTime(date, zone).getTime(),
        );
        zonedPatterns.forEach((pattern) => {
          const expected = formatInTimeZone(date, zone, pattern);
          const actual = dateFormatInTimezone(date, pattern, zone);
          if (expected !== actual) {
            mismatches.push(
              `${zone} ${date.toISOString()} ${pattern}: ${expected} != ${actual}`,
            );
          }
        });
      });
    });
    expect(mismatches.slice(0, 20)).toEqual([]);
  });

  it('parseLocalDate matches parse and parseISO for API dates', () => {
    const inputs = [
      '2026-12-06',
      '2026-03-08',
      '2026-03-29',
      '2026-10-25',
      '2026-11-01',
      '2024-02-29',
      '2025-02-29',
      '2026-13-01',
      '2026-00-10',
      '2026-04-31',
      '2026-01-00',
      '0000-01-01',
      '',
      'garbage',
      '2026-12-06T10:00',
      '1999-12-31',
      '2000-01-01',
    ];
    inputs.forEach((input) => {
      const expected = parse(input, 'yyyy-MM-dd', new Date());
      const actual = parseLocalDate(input);
      expect([input, actual.getTime()]).toEqual([input, expected.getTime()]);
    });
    for (let i = 0; i < 400; i += 1) {
      const start = new Date(2025, 0, 1 + i);
      const startIso = format(start, 'yyyy-MM-dd');
      const endIso = format(new Date(2025, 0, 1 + i + (i % 15)), 'yyyy-MM-dd');
      expect(parseLocalDate(startIso).getTime()).toEqual(
        parseISO(startIso).getTime(),
      );
      expect(
        differenceInCalendarDays(
          parseLocalDate(endIso),
          parseLocalDate(startIso),
        ),
      ).toEqual(differenceInCalendarDays(parseISO(endIso), parseISO(startIso)));
    }
  });

  it('invalid input throws in both', () => {
    expect(() => format(new Date(NaN), 'MMM d')).toThrow(RangeError);
    expect(() => formatDatePattern(new Date(NaN), 'MMM d')).toThrow(RangeError);
    expect(() => formatInTimeZone(new Date(), 'Not/AZone', 'MMM d')).toThrow(
      RangeError,
    );
    expect(() =>
      dateFormatInTimezone(new Date(), 'MMM d', 'Not/AZone'),
    ).toThrow(RangeError);
  });
});
