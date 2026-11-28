import { formatDate } from '../lib/dates';

export default function ReadingsTable({ readings, onEdit, onDelete, editingId }) {
  if (readings.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-title">No readings yet</p>
        <p>Add your first reading above and it will show up here.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Time slot</th>
            <th className="num">mg/dl</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {readings.map((r) => (
            <tr key={r.id} className={r.id === editingId ? 'row-editing' : undefined}>
              <td>{formatDate(r.date)}</td>
              <td>{r.slotLabel}</td>
              <td className="num">{r.value}</td>
              <td className="actions">
                <div className="row-actions">
                  <button type="button" className="btn btn-small" onClick={() => onEdit(r)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-danger"
                    onClick={() => onDelete(r)}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
