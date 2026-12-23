import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveMeals,
  nextStep,
  planItems,
  routineWindow,
  homeReminders,
  pendingVisitOrReminder,
} from "../planning.mjs";
import { monthsOld, summary, move, now } from "../model.mjs";
const ctx = {
  today: "2026-01-01",
  state: { user: { name: "Tara", demo: true } },
  records: [
    {
      kind: "task",
      at: "2026-01-01T13:00",
      title: "Lunch",
      data: { icon: "feed", subtitle: "Moong dal khichdi" },
    },
    {
      kind: "task",
      at: "2026-01-01T18:00",
      title: "Take a walk",
      data: { assignee: "Raj" },
    },
  ],
};

test("overdue reminders stay visible without crowding out upcoming visits", () => {
  const day = "2026-05-06";
  const item = (kind, at, done = false) => ({ kind, at, data: { done } });
  const upcoming = item("appointment", "2026-05-07");
  const today = item("reminder", day);
  const overdue = item("reminder", "2026-05-05");
  const records = [
    upcoming,
    today,
    item("appointment", "2026-05-05"),
    overdue,
    item("reminder", "2026-05-04"),
    item("reminder", "2026-05-03", true),
  ];
  assert.deepEqual(homeReminders(records, day), [overdue, today, upcoming]);
  assert.equal(pendingVisitOrReminder(overdue, day), true);
  assert.equal(pendingVisitOrReminder(item("reminder", day, true), day), false);
  assert.equal(
    pendingVisitOrReminder(item("appointment", "2026-05-05"), day),
    false,
  );
  assert.equal(pendingVisitOrReminder(item("task", day), day), false);
});
test("Meal substitutions and restrictions apply even to original demo records", () => {
  const newItems = resolveMeals(ctx, () => [
    { slot: "Lunch", title: "Example" },
  ]);
  assert.match(newItems[0].data.subtitle, /Example/);
  assert.equal(planItems(newItems)[0].subtitle, "");
  assert.equal(planItems(newItems)[0].mealSlot, "Lunch");
  assert.doesNotMatch(resolveMeals(ctx, () => [])[0].data.subtitle, /dal/);
  assert.equal(ctx.records[0].data.subtitle, "Moong dal khichdi");
});
test("Next item respects assignee and time and excludes completed tasks", () => {
  assert.equal(nextStep(ctx, null, "2026-01-01T10:00").r.title, "Lunch");
  const recs = structuredClone(ctx);
  recs.records[0].data.done = true;
  assert.equal(nextStep(recs, "play", "2026-01-01T14:30").activity, "play");
});
test("Dates and summaries cross month and timezone boundaries", () => {
  assert.equal(now(new Date("2026-01-01T19:01Z")), "2026-01-02T00:31");
  assert.equal(move("2024-03-01", -1), "2024-02-29");
  assert.equal(monthsOld("2025-06-21", "2026-01-20"), 6);
  const info = summary([
    { kind: "feed" },
    { kind: "sleep", data: { minutes: 37 } },
    { kind: "expense", data: { amount: 22 } },
  ]);
  assert.equal(info.feed, 1);
  assert.equal(info.sleep, 37);
  assert.equal(info.expense, 22);
});

test("Compact routine prioritises upcoming tasks and never calls missed tasks up next", () => {
  const rows = ["09:00", "10:00", "11:00", "18:00"].map((time, i) => ({
    at: "2026-01-01T" + time,
    data: { done: i === 2 },
  }));
  const current = routineWindow(rows, "2026-01-01T09:45", true);
  assert.equal(current.next, rows[1]);
  assert.deepEqual(current.display, [rows[1], rows[3]]);
  const evening = routineWindow(rows, "2026-01-01T20:00", true);
  assert.equal(evening.next, undefined);
  assert.deepEqual(evening.display, [rows[1], rows[3]]);
  assert.deepEqual(
    routineWindow(rows, "2026-01-01T20:00", false).display,
    rows,
  );
});
