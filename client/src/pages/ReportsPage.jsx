import { useEffect, useState } from 'react';
import { api } from '../api';
import ReportCard from '../components/ReportCard';
import { todayLocal } from '../lib/dates';

export default function ReportsPage() {
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!date) return;
    if (date > today) {
      setError('Date cannot be in the future.');
      return;
    }

    let cancelled = false; // ignore slow responses for a date the user has already moved away from
    setError('');
    api
      .getReports(date)
      .then((data) => !cancelled && setReports(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [date, today]);

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Reports</h1>
        <label className="inline-label">
          Report date
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {!reports && !error && <p className="muted">Loading…</p>}

      {reports && (
        <div className="reports-grid">
          <ReportCard
            title="Daily"
            report={reports.daily}
            emptyMessage="You have not logged any readings for this day."
          />
          <ReportCard
            title="Month to date"
            report={reports.monthToDate}
            emptyMessage="No readings between the 1st of the month and this date."
          />
          <ReportCard
            title="Previous month"
            report={reports.previousMonth}
            emptyMessage="You have no readings from the previous month."
          />
        </div>
      )}
    </>
  );
}
