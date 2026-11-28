const { isValidDateString } = require('./dates');

const MIN_VALUE = 40;
const MAX_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

// Order matters: this is the order slots are shown in everywhere.
const SLOTS = [
  { key: 'morning', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((s) => s.key);
const slotLabel = (key) => SLOTS.find((s) => s.key === key)?.label ?? key;

const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueRange: `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`,
  dateRequired: 'Please choose a date.',
  dateInvalid: 'Please enter a valid date.',
  dateFuture: 'Date cannot be in the future.',
  slotRequired: 'Please choose a time slot.',
  maxPerDay: `You can add only ${MAX_READINGS_PER_DAY} readings per day.`,
  duplicateSlot: (key) => {
    const label = slotLabel(key);
    const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
    return `You already have ${article} ${label} reading for this date.`;
  },
};

/**
 * Turn whatever the client sent into a whole number.
 * Returns { missing: true } | { invalid: true } | { value: <integer> }.
 */
function parseValue(raw) {
  if (raw === undefined || raw === null) return { missing: true };
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === '') return { missing: true };
    if (!/^-?\d+$/.test(trimmed)) return { invalid: true }; // "abc", "12.5", "1e2"
    return { value: Number(trimmed) };
  }
  if (typeof raw === 'number' && Number.isInteger(raw)) return { value: raw };
  return { invalid: true };
}

/**
 * Validate the fields of a reading that do not need the database.
 * Returns null when OK, otherwise { field, code, message } for the first problem found.
 * `today` is 'YYYY-MM-DD' (injected so this stays easy to test).
 */
function validateReadingInput({ value, date, slot }, today) {
  const parsed = parseValue(value);
  if (parsed.missing) {
    return { field: 'value', code: 'VALUE_REQUIRED', message: MESSAGES.valueRequired };
  }
  if (parsed.invalid || parsed.value < MIN_VALUE || parsed.value > MAX_VALUE) {
    return { field: 'value', code: 'VALUE_OUT_OF_RANGE', message: MESSAGES.valueRange };
  }

  if (date === undefined || date === null || date === '') {
    return { field: 'date', code: 'DATE_REQUIRED', message: MESSAGES.dateRequired };
  }
  if (!isValidDateString(date)) {
    return { field: 'date', code: 'DATE_INVALID', message: MESSAGES.dateInvalid };
  }
  if (date > today) {
    return { field: 'date', code: 'DATE_IN_FUTURE', message: MESSAGES.dateFuture };
  }

  if (slot === undefined || slot === null || slot === '') {
    return { field: 'slot', code: 'SLOT_REQUIRED', message: MESSAGES.slotRequired };
  }
  if (!SLOT_KEYS.includes(slot)) {
    return { field: 'slot', code: 'SLOT_INVALID', message: MESSAGES.slotRequired };
  }

  return null;
}

module.exports = {
  MIN_VALUE,
  MAX_VALUE,
  MAX_READINGS_PER_DAY,
  SLOTS,
  SLOT_KEYS,
  MESSAGES,
  slotLabel,
  parseValue,
  validateReadingInput,
};
