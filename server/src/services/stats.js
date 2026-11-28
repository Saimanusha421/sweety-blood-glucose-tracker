/**
 * Turn raw aggregates from the database into the numbers shown in a report.
 * `total` is the sum of all values, so the average can be computed with
 * integer maths and rounded once, to 1 decimal place.
 */
function buildStats({ count, lowest, highest, total }) {
  if (!count) {
    return { count: 0, highest: null, lowest: null, average: null };
  }
  return {
    count,
    highest,
    lowest,
    average: Math.round((total * 10) / count) / 10,
  };
}

module.exports = { buildStats };
