import { formatRange } from '../lib/dates';

const fmtAverage = (n) => n.toFixed(1);

function Stat({ label, value, unit }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        {value}
        {unit && <span className="unit"> {unit}</span>}
      </dd>
    </div>
  );
}

/**
 * One report: title, date range, the 4 numbers, and (for the daily report) the readings list.
 * `report` is { range, stats: { count, highest, lowest, average }, readings? }.
 */
export default function ReportCard({ title, report, emptyMessage }) {
  const { range, stats, readings } = report;

  return (
    <section className="card report-card" aria-label={title}>
      <header className="report-header">
        <h2>{title}</h2>
        <p className="range">{formatRange(range)}</p>
      </header>

      {stats.count === 0 ? (
        <div className="empty-state">
          <p className="empty-title">Nothing to show yet</p>
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <>
          <dl className="stats">
            <Stat label="Highest" value={stats.highest} unit="mg/dl" />
            <Stat label="Lowest" value={stats.lowest} unit="mg/dl" />
            <Stat label="Average" value={fmtAverage(stats.average)} unit="mg/dl" />
            <Stat label="Readings" value={stats.count} />
          </dl>

          {readings && (
            <ul className="reading-list">
              {readings.map((r) => (
                <li key={r.id}>
                  <span>{r.slotLabel}</span>
                  <strong>{r.value} mg/dl</strong>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
