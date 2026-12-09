/**
 * Checks if two ISO-8601 time ranges [aStart, aEnd) and [bStart, bEnd) overlap.
 * Adjacent slots where one ends exactly when the next begins do NOT overlap.
 */
export function doTimeSlotsOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string
): boolean {
  const aStart = Date.parse(aStartIso);
  const aEnd = Date.parse(aEndIso);
  const bStart = Date.parse(bStartIso);
  const bEnd = Date.parse(bEndIso);

  if (Number.isNaN(aStart) || Number.isNaN(aEnd) || Number.isNaN(bStart) || Number.isNaN(bEnd)) {
    throw new Error('Invalid ISO timestamp passed to doTimeSlotsOverlap');
  }
  if (aEnd <= aStart || bEnd <= bStart) {
    throw new Error('Slot end time must be strictly after start time');
  }

  return aStart < bEnd && bStart < aEnd;
}

/**
 * Returns true if targetIso is in the future (or at now) and within `days` days of `nowIso`.
 */
export function isWithinDays(targetIso: string, days: number, nowIso: string): boolean {
  const target = Date.parse(targetIso);
  const now = Date.parse(nowIso);
  if (Number.isNaN(target) || Number.isNaN(now)) {
    return false;
  }
  const diffMs = target - now;
  const maxMs = days * 24 * 60 * 60 * 1000;
  return diffMs >= 0 && diffMs <= maxMs;
}

export function formatIcsUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date for ICS formatting: ${iso}`);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export interface IcsEventInput {
  uid: string;
  title: string;
  startIso: string;
  endIso: string;
  location: string;
  description: string;
  nowIso?: string;
}

function buildVEventLines(event: IcsEventInput, dtStamp: string): string[] {
  const dtStart = formatIcsUtcTimestamp(event.startIso);
  const dtEnd = formatIcsUtcTimestamp(event.endIso);
  return [
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(event.uid)}@scribematch.demo`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT24H',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${escapeIcsText(event.title)} tomorrow`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${escapeIcsText(event.title)} in 2 hours`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

/**
 * Generates an RFC 5545 .ics calendar payload with 24-hour and 2-hour reminders.
 */
export function formatIcsContent(event: IcsEventInput): string {
  return formatMultiIcsContent([event], event.nowIso);
}

/**
 * Generates a single RFC 5545 .ics calendar containing multiple matched exam events.
 */
export function formatMultiIcsContent(
  events: IcsEventInput[],
  nowIso: string = new Date().toISOString()
): string {
  const dtStamp = formatIcsUtcTimestamp(nowIso);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ScribeMatch//Exam Scribe Coordination//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events.flatMap((event) => buildVEventLines(event, dtStamp)),
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

export function formatExamDateTime(startIso: string, endIso: string): {
  dateLabel: string;
  timeRangeLabel: string;
} {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const dateLabel = start.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeOpts: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  };
  const timeRangeLabel = `${start.toLocaleTimeString('en-IN', timeOpts)} – ${end.toLocaleTimeString('en-IN', timeOpts)}`;
  return { dateLabel, timeRangeLabel };
}
