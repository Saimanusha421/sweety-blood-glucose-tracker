import { useEffect, useState } from 'react';
import { SLOTS, validateReadingForm } from '../lib/readingRules';
import { todayLocal } from '../lib/dates';

/**
 * Add / edit form for a single reading.
 *
 * Props:
 *  - reading:   the reading being edited, or null/undefined when adding a new one
 *  - onSubmit:  async ({ date, slot, value }) => void. Throw an Error to show its message.
 *  - onCancel:  called when "Cancel" is clicked while editing
 *  - today:     'YYYY-MM-DD' (override in tests); defaults to the browser's today
 */
export default function ReadingForm({ reading, onSubmit, onCancel, today = todayLocal() }) {
  const isEditing = Boolean(reading);

  const [date, setDate] = useState(reading?.date ?? today);
  const [slot, setSlot] = useState(reading?.slot ?? SLOTS[0].key);
  const [value, setValue] = useState(reading ? String(reading.value) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // When the user clicks "Edit" on a different row, load that reading into the form.
  useEffect(() => {
    setDate(reading?.date ?? today);
    setSlot(reading?.slot ?? SLOTS[0].key);
    setValue(reading ? String(reading.value) : '');
    setError('');
  }, [reading]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const problem = validateReadingForm({ date, slot, value }, today);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    try {
      await onSubmit({ date, slot, value: Number(value) });
      if (!isEditing) setValue(''); // ready for the next reading
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card reading-form" onSubmit={handleSubmit} noValidate>
      <h2>{isEditing ? 'Edit reading' : 'Add a reading'}</h2>

      <div className="form-row">
        <label>
          Date
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label>
          Time slot
          <select value={slot} onChange={(e) => setSlot(e.target.value)}>
            {SLOTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Glucose (mg/dl)
          <input
            type="number"
            inputMode="numeric"
            placeholder="e.g. 110"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Add reading'}
        </button>
        {isEditing && (
          <button type="button" className="btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
