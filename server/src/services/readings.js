const { SLOT_KEYS, slotLabel } = require('../utils/validation');

// Columns selected for every reading query (reading_date is aliased to `date`).
const READING_COLUMNS = 'id, reading_date AS date, slot, value, created_at, updated_at';

// Sort slots in their natural order of the day (morning first), not alphabetically.
const SLOT_ORDER_SQL = `array_position(ARRAY[${SLOT_KEYS.map((k) => `'${k}'`).join(', ')}], slot::text)`;

/** Shape a database row for the API response. */
function toReading(row) {
  return {
    id: row.id,
    date: row.date,
    slot: row.slot,
    slotLabel: slotLabel(row.slot),
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

module.exports = { READING_COLUMNS, SLOT_ORDER_SQL, toReading };
