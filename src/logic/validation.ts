import type { CreateRequestInput } from '../types/schema';

export type RequestFormErrors = Partial<Record<keyof CreateRequestInput | 'time_range', string>>;

export function validateCreateRequestInput(
  input: CreateRequestInput,
  nowIso: string = new Date().toISOString()
): RequestFormErrors {
  const errors: RequestFormErrors = {};

  if (!input.exam_name.trim()) {
    errors.exam_name = 'Enter the exam name (for example, Class 12 Mathematics Board Exam).';
  }
  if (!input.subject.trim()) {
    errors.subject = 'Select or enter the exam subject.';
  }
  if (!input.language.trim()) {
    errors.language = 'Select the exam language.';
  }
  if (!input.date.trim()) {
    errors.date = 'Choose the exam date.';
  }
  if (!input.start_time.trim()) {
    errors.start_time = 'Enter the exam start time.';
  }
  if (!input.end_time.trim()) {
    errors.end_time = 'Enter the exam end time.';
  }

  if (input.date && input.start_time && input.end_time) {
    const start = new Date(`${input.date}T${input.start_time}:00`);
    const end = new Date(`${input.date}T${input.end_time}:00`);
    const now = new Date(nowIso);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      errors.time_range = 'Enter a valid date and time.';
    } else {
      if (start.getTime() <= now.getTime()) {
        errors.date = 'Exam date and start time must be in the future.';
      }
      if (end.getTime() <= start.getTime()) {
        errors.end_time = 'End time must be after start time.';
      }
    }
  }

  if (!input.venue_name.trim()) {
    errors.venue_name = 'Enter the exam venue or centre name.';
  }
  if (!input.venue_city.trim()) {
    errors.venue_city = 'Enter the city where the exam venue is located.';
  }

  return errors;
}
