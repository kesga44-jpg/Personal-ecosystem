import { isPlannedSession, type PlannedSession } from './planning';

function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/g, '');
}

function fold(line: string): string {
  const encoder = new TextEncoder();
  let result = '', bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) { result += '\r\n '; bytes = 1; }
    result += char;
    bytes += size;
  }
  return result;
}

export function trainingCalendarFile(plan: PlannedSession, now = new Date()): string {
  if (!isPlannedSession(plan)) throw new Error('Ongeldige geplande training.');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Personal Ecosystem//Sport//NL','BEGIN:VEVENT',
    'UID:' + escapeText(encodeURIComponent(plan.id)) + '@personal-ecosystem.local',
    'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + plan.date.replace(/-/g, ''),
    'SUMMARY:' + escapeText(plan.title), 'DESCRIPTION:' + escapeText('Geplande duur: ' + plan.minutes + ' minuten. Kies zelf een starttijd.'),
    'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

export function downloadTrainingCalendar(plan: PlannedSession): void {
  const url = URL.createObjectURL(new Blob([trainingCalendarFile(plan)], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'training-' + plan.date + '.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
