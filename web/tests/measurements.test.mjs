import test from "node:test";
import assert from "node:assert/strict";
import {
  historyFor,
  plot,
  displayMeasure,
  metricMeasure,
} from "../measurements.mjs";

const point = (at, data, kind = "growth") => ({
  kind,
  at: "2026-11-" + at + "T10:00",
  data,
});
test("Measurement chart preserves irregular gaps and skips missing values", () => {
  const logs = [
    point("15", { kg: 8 }),
    point("03", { cm: 70 }),
    point("01", { kg: 7 }),
    point("02", { kg: "7.1" }),
    point("03", { kg: 8 }, "note"),
  ];
  const history = historyFor(logs, "kg");
  assert.deepEqual(
    history.map((p) => p.value),
    [7, 7.1, 8],
  );
  const { points, top, bottom } = plot(history, "kg");
  assert.deepEqual(
    points.map((p) => p.x),
    [0, 100 / 14, 100],
  );
  assert.ok(top > 8 && bottom < 7 && points[0].y > points[2].y);
  assert.equal(plot(historyFor(logs, "headCm"), "headCm"), null);
});
test("Coincident growth entries and constant values yield finite coordinates", () => {
  const logs = [point("04", { headCm: 44 }), point("04", { headCm: 44 })];
  const chart = plot(historyFor(logs, "headCm"), "headCm");
  assert.deepEqual(chart.points, [
    { x: 50, y: 50 },
    { x: 50, y: 50 },
  ]);
});

test("imperial edits preserve original precision and convert new measurements", () => {
  assert.equal(displayMeasure("cm", 25.4, "Imperial").value, 10);
  assert.equal(metricMeasure("headCm", 16, "Imperial"), 40.64);
  assert.equal(metricMeasure("kg", 10, "Imperial"), 4.5359);
  const shown = displayMeasure("kg", 7.823, "Imperial");
  assert.equal(
    metricMeasure("kg", String(shown.value), "Imperial", 7.823),
    7.823,
  );
});
