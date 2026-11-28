import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReadingForm from './ReadingForm';

const TODAY = '2026-10-15';

function setup(props = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  render(<ReadingForm today={TODAY} onSubmit={onSubmit} onCancel={vi.fn()} {...props} />);
  return { user, onSubmit };
}

const valueInput = () => screen.getByLabelText(/glucose/i);
const dateInput = () => screen.getByLabelText(/^date/i);
const slotSelect = () => screen.getByLabelText(/time slot/i);
const submitButton = () => screen.getByRole('button', { name: /add reading|save changes/i });

describe('ReadingForm', () => {
  it('defaults the date to today and offers the four slots', () => {
    setup();
    expect(dateInput()).toHaveValue(TODAY);
    expect(dateInput()).toHaveAttribute('max', TODAY);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Morning (fasting)',
      'After breakfast',
      'After lunch',
      'After dinner',
    ]);
  });

  it('asks for a value when it is left empty', async () => {
    const { user, onSubmit } = setup();
    await user.click(submitButton());

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(['39', '601', '120.5'])('rejects %s as out of range / not whole', async (text) => {
    const { user, onSubmit } = setup();
    await user.type(valueInput(), text);
    await user.click(submitButton());

    expect(screen.getByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a date in the future', async () => {
    const { user, onSubmit } = setup();
    await user.type(valueInput(), '110');
    // A direct change event: the date picker stops you choosing past `max`, but a typed or
    // pasted value can still get through, so the form double-checks.
    fireEvent.change(dateInput(), { target: { value: '2026-10-16' } });
    await user.click(submitButton());

    expect(screen.getByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid values (value as a number) and clears the value field', async () => {
    const { user, onSubmit } = setup();
    await user.selectOptions(slotSelect(), 'after_lunch');
    await user.type(valueInput(), '142');
    await user.click(submitButton());

    expect(onSubmit).toHaveBeenCalledWith({ date: TODAY, slot: 'after_lunch', value: 142 });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(valueInput()).toHaveValue(null);
  });

  it('shows the server error message when saving fails', async () => {
    const message = 'You already have an After lunch reading for this date.';
    const { user } = setup({ onSubmit: vi.fn().mockRejectedValue(new Error(message)) });
    await user.selectOptions(slotSelect(), 'after_lunch');
    await user.type(valueInput(), '142');
    await user.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    // The typed value is kept so the person can fix the slot and try again.
    expect(valueInput()).toHaveValue(142);
  });

  it('loads an existing reading for editing', () => {
    const reading = { id: 7, date: '2026-10-10', slot: 'after_dinner', value: 133 };
    setup({ reading });

    expect(dateInput()).toHaveValue('2026-10-10');
    expect(slotSelect()).toHaveValue('after_dinner');
    expect(valueInput()).toHaveValue(133);
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });
});
