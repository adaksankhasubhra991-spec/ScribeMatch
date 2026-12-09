import type {
  AvailabilityDay,
  AvailabilityWindow,
  CreateAvailabilityInput,
  ExamRequest,
  PublicProfile,
} from '../types/schema';

const DAY_NAMES: AvailabilityDay[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getLocalDayAndTimeRange(startIso: string, endIso: string): {
  day: AvailabilityDay;
  startHHmm: string;
  endHHmm: string;
} | null {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return null;
  }
  const day = DAY_NAMES[s.getDay()] ?? 'Any';
  const startHHmm = `${pad2(s.getHours())}:${pad2(s.getMinutes())}`;
  const endHHmm = `${pad2(e.getHours())}:${pad2(e.getMinutes())}`;
  return { day, startHHmm, endHHmm };
}

/**
 * Pure predicate checking whether an exam request fits inside a volunteer's
 * saved availability window (P2 #16) and matches their language.
 */
export function doesRequestMatchAvailability(
  request: ExamRequest,
  volunteer: PublicProfile,
  windows: AvailabilityWindow[]
): boolean {
  if (request.status !== 'open' || windows.length === 0) {
    return false;
  }

  const reqLang = request.language.trim().toLowerCase();
  const speaksLang = volunteer.languages.some((l) => l.trim().toLowerCase() === reqLang);
  if (!speaksLang) {
    return false;
  }

  const slot = getLocalDayAndTimeRange(request.start_at, request.end_at);
  if (!slot) {
    return false;
  }

  return windows.some((w) => {
    if (w.day_of_week !== 'Any' && w.day_of_week !== slot.day) {
      return false;
    }
    if (w.city && w.city.trim().toLowerCase() !== request.venue_city.trim().toLowerCase()) {
      return false;
    }
    return w.start_time <= slot.startHHmm && slot.endHHmm <= w.end_time;
  });
}

export function validateAvailabilityWindowInput(
  input: CreateAvailabilityInput
): Partial<Record<'start_time' | 'end_time', string>> {
  const errors: Partial<Record<'start_time' | 'end_time', string>> = {};
  if (!input.start_time) {
    errors.start_time = 'Enter a start time for your availability window.';
  }
  if (!input.end_time) {
    errors.end_time = 'Enter an end time for your availability window.';
  }
  if (input.start_time && input.end_time && input.end_time <= input.start_time) {
    errors.end_time = 'End time must be after start time.';
  }
  return errors;
}
