import { test } from "node:test";
import assert from "node:assert/strict";
import {
  suggest,
  swapTimes,
  resolveMeals,
  nextStep,
  planItems,
  routineWindow,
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
test("Meal substitutions and restrictions apply even to original demo records", () => {
  const newItems = resolveMeals(ctx, () => [
    { slot: "Lunch", title: "Example", published: true },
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

test("Suggestions fill gaps around existing plans and assign only within availability", () => {
  const child = { dob: "2025-05-01" };
  const saved = [
    { type: "appointment", time: "10:30" },
    { type: "sleep", time: "19:00", title: "Family bedtime" },
  ];
  const times = {
    start: "08:00",
    end: "18:00",
    from: "10:00",
    until: "12:00",
    helper: "Raj",
  };
  const options = { child, canRead: () => true };
  const rows = suggest(options, ctx.today, saved, times);
  assert.equal(rows.length, 4);
  assert.equal(rows.filter((r) => r.assignee === "Raj").length, 1);
  assert.equal(rows.find((r) => r.type === "play").time, "10:35");
  assert.equal(rows.find((r) => r.type === "feed").mealSlot, "Lunch");
  assert.equal(
    suggest(options, "2027-01-01", saved, times).find((r) => r.type === "feed")
      .mealSlot,
    "",
  );
  const swapped = swapTimes(rows, rows[0], rows[1]);
  assert.equal(swapped[1].title, rows[1].title);
  assert.equal(swapped[1].time, rows[0].time);
  assert.equal(saved[1].title, "Family bedtime");
});
test("A skip clears the next action without recording completion or carrying into tomorrow", () => {
  const row = { ...ctx.records[0], data: { skipped: true, done: false } };
  assert.equal(
    routineWindow([row], ctx.today + "T08:00", true).display.length,
    0,
  );
  assert.equal(
    nextStep({ ...ctx, records: [row] }, "game", ctx.today + "T08:00").activity,
    "game",
  );
  assert.equal(planItems([row])[0].skipped, undefined);
});
