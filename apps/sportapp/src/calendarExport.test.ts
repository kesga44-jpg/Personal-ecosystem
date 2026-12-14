import { describe, expect, it } from 'vitest';
import { trainingCalendarFile } from './calendarExport';
import type { PlannedSession } from './planning';

const plan: PlannedSession = { id: 'test-1', kind: 'plan', date: '2027-01-03', title: 'Training', minutes: 45, trainingId: null };
const now = new Date('2026-12-14T10:00:00Z');

describe('training calendar export', () => {
  it('exports a transparent all-day event with stable identity', () => {
    const result = trainingCalendarFile(plan, now);
    expect(result).toContain('UID:test-1@personal-ecosystem.local\r\n');
    expect(result).toContain('DTSTART;VALUE=DATE:20270103\r\n');
    expect(result).toContain('DTSTAMP:20261214T100000Z\r\n');
    expect(result).toContain('TRANSP:TRANSPARENT\r\n');
    expect(result).not.toContain('DTEND:');
    expect(result.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('escapes text without injecting calendar properties', () => {
    const result = trainingCalendarFile({ ...plan, title: 'Loop, rustig; test\nATTENDEE:example' }, now);
    expect(result).toContain('SUMMARY:Loop\\, rustig\\; test\\nATTENDEE:example');
    expect(result).not.toContain('\r\nATTENDEE:');
  });
  it('folds unicode lines within 75 UTF-8 bytes', () => {
    const result = trainingCalendarFile({ ...plan, title: 'é'.repeat(90) }, now);
    expect(result).toContain('\r\n ');
    for (const line of result.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(result.replace(/\r\n /g, '')).toContain('SUMMARY:' + 'é'.repeat(90));
  });
  it('rejects invalid plans', () => {
    expect(() => trainingCalendarFile({ ...plan, minutes: 0 }, now)).toThrow();
  });
});
