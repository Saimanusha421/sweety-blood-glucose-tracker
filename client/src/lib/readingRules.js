// The same rules the server enforces, so people get instant feedback.
// The server is still the source of truth (it also checks one-per-slot and max-4-per-day).

export const MIN_VALUE = 40;
export const MAX_VALUE = 600;

export const SLOTS = [
  { key: 'morning', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

/** Returns an error message string, or null when the form values are fine. */
export function validateReadingForm({ date, slot, value }, today) {
  const text = String(value ?? '').trim();

  if (text === '') return 'Please enter a glucose value.';
  if (!/^\d+$/.test(text) || Number(text) < MIN_VALUE || Number(text) > MAX_VALUE) {
    return `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`;
  }

  if (!date) return 'Please choose a date.';
  if (date > today) return 'Date cannot be in the future.';

  if (!SLOTS.some((s) => s.key === slot)) return 'Please choose a time slot.';

  return null;
}
