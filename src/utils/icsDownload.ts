import { formatIcsContent, formatMultiIcsContent } from '../logic/time';
import type { ExamRequest, ScheduleItem } from '../types/schema';

function buildDescriptionLines(request: ExamRequest, counterpartyName?: string): string {
  const descriptionParts = [
    `Exam: ${request.exam_name}`,
    `Subject: ${request.subject} (${request.language})`,
    counterpartyName ? `Matched with: ${counterpartyName}` : '',
    request.notes ? `Notes: ${request.notes}` : '',
    'Safety reminder: Meet only at the official exam venue. Confirm scribe rules with your exam body.',
  ].filter(Boolean);
  return descriptionParts.join('\n');
}

function triggerIcsDownload(ics: string, filename: string): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadRequestIcs(request: ExamRequest, counterpartyName?: string): void {
  const ics = formatIcsContent({
    uid: request.id,
    title: `ScribeMatch: ${request.exam_name}`,
    startIso: request.start_at,
    endIso: request.end_at,
    location: `${request.venue_name}, ${request.venue_city}`,
    description: buildDescriptionLines(request, counterpartyName),
  });

  const safeSlug = request.exam_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  triggerIcsDownload(ics, `scribematch-${safeSlug || request.id}.ics`);
}

export function downloadScheduleIcs(items: ScheduleItem[]): number {
  const matched = items.filter((item) => item.request.status === 'matched');
  if (matched.length === 0) {
    return 0;
  }
  const ics = formatMultiIcsContent(
    matched.map((item) => ({
      uid: item.request.id,
      title: `ScribeMatch: ${item.request.exam_name}`,
      startIso: item.request.start_at,
      endIso: item.request.end_at,
      location: `${item.request.venue_name}, ${item.request.venue_city}`,
      description: buildDescriptionLines(item.request, item.counterpartyName),
    }))
  );
  triggerIcsDownload(ics, 'scribematch-matched-schedule.ics');
  return matched.length;
}
