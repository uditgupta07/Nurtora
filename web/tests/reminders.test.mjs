import { test } from "node:test";
import assert from "node:assert/strict";
import { now } from "../model.mjs";
import { remindersFor } from "../reminders.mjs";

const start = now(new Date("2026-01-01T18:29:59Z"));
const end = now(new Date("2026-01-01T18:30:00Z"));
function row(id, kind, at = start, data = {}) {
  return { id, childId: "a", title: "Same title", kind, at, data };
}
function list(records, minute = end, categories = ["schedule"], id = "a") {
  return remindersFor(
    {
      records,
      child: { id },
      state: { user: { name: "Alex" }, family: { role: "viewer", categories } },
    },
    minute,
  );
}
test("India midnight retains open reminders and tasks, retires visits and delivers simultaneous items once", () => {
  const records = [
    row("b", "task"),
    row("a", "reminder"),
    row("c", "appointment"),
    row("d", "reminder", end),
  ];
  assert.deepEqual(list(records, start).upcoming, [records[3]]);
  assert.deepEqual(
    list(records).due.map((r) => r.id),
    ["a", "b", "d"],
  );
  assert.deepEqual(list(records).upcoming, []);
  assert.deepEqual(list(records).due, list(records.toReversed()).due);
});
test("scope, assignee, permissions and completion apply on each snapshot", () => {
  const records = [
    row("a", "task", start, { assignee: "Alex" }),
    row("b", "task", start, { assignee: "Sam" }),
    row("c", "reminder", start, { done: true }),
    { ...row("d", "reminder"), childId: "b" },
    row("e", "booking", end),
    row("f", "note"),
    row("g", "task", start, { skipped: true }),
  ];
  assert.deepEqual(list(records).due, [records[0]]);
  assert.deepEqual(list(records, end, []).due, []);
  assert.deepEqual(list(records, end, undefined, "b").due, [records[3]]);
  records[0].data.done = true;
  assert.deepEqual(list(records).due, []);
});
test("rescheduling moves an item out of due without duplicating it", () => {
  const item = row("a", "reminder");
  assert.deepEqual(list([item], start).due, [item]);
  item.at = end;
  assert.deepEqual(list([item], start), { due: [], upcoming: [item] });
  assert.deepEqual(list([item], end), { due: [item], upcoming: [] });
});
