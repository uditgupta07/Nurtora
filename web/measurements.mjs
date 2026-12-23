export const healthKinds = ["observation", "growth", "appointment", "vaccine"];

export function matchesHealth(record, query) {
  return [
    record.title,
    record.at,
    record.data.since,
    record.data.questions,
    record.data.note,
  ].some((value) =>
    String(value ?? "")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
}

export const measures = {
  kg: { label: "Weight", unit: "kg" },
  cm: { label: "Length / height", unit: "cm" },
  headCm: { label: "Head circumference", unit: "cm" },
};

// Events share one time zone. Preserve the distance between visits, including
// irregular gaps and multiple checks on one day. Missing values stay missing.
export function historyFor(records, key) {
  return (
    records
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
      // State orders equal timestamps newest first. Keep that reading last on the chart.
      .reverse()
      .sort((a, b) => a.time - b.time)
  );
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
