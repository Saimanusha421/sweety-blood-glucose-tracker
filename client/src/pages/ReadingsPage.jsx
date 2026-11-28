import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import ReadingForm from '../components/ReadingForm';
import ReadingsTable from '../components/ReadingsTable';
import { formatDate } from '../lib/dates';

const PAGE_SIZE = 10;

export default function ReadingsPage() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null); // { data, total, totalPages }
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.listReadings({ page, limit: PAGE_SIZE });
      // If the last item on the last page was deleted, step back one page.
      if (data.data.length === 0 && page > 1) setPage(page - 1);
      else setResult(data);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(values) {
    if (editing) {
      await api.updateReading(editing.id, values);
      setEditing(null);
    } else {
      await api.createReading(values);
      setPage(1); // new readings appear near the top
    }
    await load();
  }

  async function handleDelete(reading) {
    const ok = window.confirm(
      `Delete the ${reading.slotLabel} reading (${reading.value} mg/dl) from ${formatDate(reading.date)}?`
    );
    if (!ok) return;
    try {
      await api.deleteReading(reading.id);
      if (editing?.id === reading.id) setEditing(null);
      await load();
    } catch (err) {
      setLoadError(err.message);
    }
  }

  return (
    <>
      <h1 className="page-title">Your readings</h1>

      <ReadingForm
        reading={editing}
        onSubmit={handleSubmit}
        onCancel={() => setEditing(null)}
      />

      <section className="card">
        <h2>History</h2>
        {loadError && (
          <p className="form-error" role="alert">
            {loadError}
          </p>
        )}
        {!result && !loadError && <p className="muted">Loading…</p>}
        {result && (
          <>
            <ReadingsTable
              readings={result.data}
              editingId={editing?.id}
              onEdit={(r) => {
                setEditing(r);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onDelete={handleDelete}
            />
            {result.totalPages > 1 && (
              <nav className="pager" aria-label="Pagination">
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  ← Newer
                </button>
                <span>
                  Page {result.page} of {result.totalPages} · {result.total} readings
                </span>
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={page >= result.totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Older →
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}
