const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n) => String(n).padStart(2, '0');

/** Today's date in the browser's time zone as 'YYYY-MM-DD'. */
export function todayLocal(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function parts(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
}

/** '2026-10-15' -> '15 Oct 2026' */
export function formatDate(iso) {
  const { year, month, day } = parts(iso);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** { from: '2026-10-01', to: '2026-10-15' } -> '1 Oct – 15 Oct 2026' */
export function formatRange({ from, to }) {
  if (from === to) return formatDate(from);
  const a = parts(from);
  const b = parts(to);
  const start = a.year === b.year ? `${a.day} ${MONTHS[a.month - 1]}` : formatDate(from);
  return `${start} – ${formatDate(to)}`;
}
