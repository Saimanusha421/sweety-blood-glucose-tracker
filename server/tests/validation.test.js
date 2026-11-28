const { parseValue, validateReadingInput, MESSAGES } = require('../src/utils/validation');

const TODAY = '2026-10-15';
const valid = { value: 120, date: '2026-10-15', slot: 'morning' };

describe('parseValue', () => {
  it('accepts whole numbers and numeric strings', () => {
    expect(parseValue(120)).toEqual({ value: 120 });
    expect(parseValue(' 120 ')).toEqual({ value: 120 });
  });

  it('treats null, undefined and blank strings as missing', () => {
    expect(parseValue(undefined)).toEqual({ missing: true });
    expect(parseValue(null)).toEqual({ missing: true });
    expect(parseValue('   ')).toEqual({ missing: true });
  });

  it.each([120.5, '120.5', 'abc', '1e2', NaN, true, {}, []])('rejects %p', (input) => {
    expect(parseValue(input)).toEqual({ invalid: true });
  });
});

describe('validateReadingInput', () => {
  it('returns null for a valid reading', () => {
    expect(validateReadingInput(valid, TODAY)).toBeNull();
  });

  it('requires a value', () => {
    const result = validateReadingInput({ ...valid, value: '' }, TODAY);
    expect(result).toMatchObject({ field: 'value', message: 'Please enter a glucose value.' });
  });

  it.each([39, 601, 0, -50, 120.5, 'abc'])('rejects out-of-range or non-whole value %p', (value) => {
    const result = validateReadingInput({ ...valid, value }, TODAY);
    expect(result).toMatchObject({
      field: 'value',
      message: 'Value must be between 40 and 600 mg/dl.',
    });
  });

  it.each([40, 600])('accepts the boundary value %p', (value) => {
    expect(validateReadingInput({ ...valid, value }, TODAY)).toBeNull();
  });

  it('rejects a future date but allows today', () => {
    expect(validateReadingInput({ ...valid, date: '2026-10-16' }, TODAY)).toMatchObject({
      field: 'date',
      message: 'Date cannot be in the future.',
    });
    expect(validateReadingInput({ ...valid, date: TODAY }, TODAY)).toBeNull();
  });

  it('rejects missing, malformed and impossible dates', () => {
    expect(validateReadingInput({ ...valid, date: '' }, TODAY).code).toBe('DATE_REQUIRED');
    expect(validateReadingInput({ ...valid, date: '15/10/2026' }, TODAY).code).toBe('DATE_INVALID');
    expect(validateReadingInput({ ...valid, date: '2026-02-30' }, TODAY).code).toBe('DATE_INVALID');
  });

  it('rejects an unknown or missing slot', () => {
    expect(validateReadingInput({ ...valid, slot: 'midnight' }, TODAY).field).toBe('slot');
    expect(validateReadingInput({ ...valid, slot: undefined }, TODAY).field).toBe('slot');
  });

  it('reports the value problem first when several things are wrong', () => {
    const result = validateReadingInput({ value: '', date: '2099-01-01', slot: 'nope' }, TODAY);
    expect(result.field).toBe('value');
  });
});

describe('duplicate slot message', () => {
  it('uses the slot label and the right article', () => {
    expect(MESSAGES.duplicateSlot('after_lunch')).toBe(
      'You already have an After lunch reading for this date.'
    );
    expect(MESSAGES.duplicateSlot('morning')).toBe(
      'You already have a Morning (fasting) reading for this date.'
    );
  });
});
