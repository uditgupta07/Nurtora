export const measures = {
  kg: { label: "Weight", unit: "kg" },
  cm: { label: "Length / height", unit: "cm" },
  headCm: { label: "Head circumference", unit: "cm" },
};

// Events share one time zone. Preserve the distance between visits, including
// irregular gaps and multiple checks on one day. Missing values stay missing.
export function historyFor(records, key) {
  return records
    .filter(
      (r) =>
        r.kind === "growth" &&
        Number.isFinite(Number(r.data[key])) &&
        Number(r.data[key]) > 0,
    )
    .map((r) => ({
      record: r,
      value: Number(r.data[key]),
      time: Date.parse(r.at + "+05:30"),
    }))
    .sort((a, b) => a.time - b.time);
}

export function plot(history, key) {
  if (!history.length) return null;
  let low = history[0].value,
    high = low;
  for (const { value } of history) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  // Leave space around the series, including if every check has the same value.
  const precision = key === "kg" ? 100 : 10;
  const pad = Math.max((high - low) * 0.22, high * 0.025, 1 / precision);
  const bottom = Math.max(0, Math.floor((low - pad) * precision) / precision);
  const top = Math.ceil((high + pad) * precision) / precision;
  const first = history[0].time,
    span = history.at(-1).time - first;
  return {
    bottom,
    top,
    points: history.map(({ time, value }) => ({
      x: span ? (100 * (time - first)) / span : 50,
      y: (100 * (top - value)) / (top - bottom),
    })),
  };
}

// Persist metric values. Reopening an entry must never round a stored value.
export function displayMeasure(key, value, units) {
  const imperial = units === "Imperial";
  const factor = imperial ? (key === "kg" ? 0.45359237 : 2.54) : 1;
  return {
    unit: imperial ? (key === "kg" ? "lb" : "in") : measures[key].unit,
    value:
      value == null
        ? undefined
        : imperial
          ? Number((value / factor).toFixed(2))
          : Number(value),
    factor,
  };
}
export function metricMeasure(key, value, units, original) {
  const displayed = displayMeasure(key, original, units);
  if (displayed.value === Number(value)) return original;
  return Number((Number(value) * displayed.factor).toFixed(4));
}
