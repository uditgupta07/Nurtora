import { monthsOld } from "./model.mjs";
// Meal choices remain references. Allergy or preference edits must take effect on
// every calendar, handover and dashboard without rewriting the family's history.
export function resolveMeals(ctx, dayMeals, dayPlay) {
  const cache = new Map();
  return ctx.records.map((r) => {
    if (r.kind !== "task") return r;
    const day = r.at.slice(0, 10);
    if (r.data.autoPlay && dayPlay) {
      const months = monthsOld(ctx.child.dob, day);
      const play = dayPlay(
        {
          ...ctx,
          today: day,
          months,
          low: ctx.state.user.preferences?.lowDay === day,
        },
        r.data.playId,
      );
      const eligible = play && play.min <= months && months <= play.max;
      return {
        ...r,
        data: {
          ...r.data,
          playId: eligible ? play.id : "",
          subtitle: eligible
            ? play.title + " · " + play.minutes + " min"
            : "Choose a family activity",
        },
      };
    }
    let slot = r.data.mealSlot;
    if (!slot && r.data.icon === "feed" && ctx.state.user.demo) {
      if (r.title === "Breakfast" && r.data.subtitle === "Ripe banana mash")
        slot = "Breakfast";
      if (r.title === "Lunch" && r.data.subtitle === "Moong dal khichdi")
        slot = "Lunch";
    }
    if (!["Breakfast", "Lunch", "Dinner"].includes(slot)) return r;
    if (!cache.has(day))
      cache.set(
        day,
        ctx.canRead && !ctx.canRead("feed") ? [] : dayMeals(ctx, day),
      );
    const sample = cache.get(day).find((m) => m.slot === slot);
    const pin = ctx.records.find(
      (x) => x.kind === "plan" && x.data.day === day && x.data.slot === slot,
    );
    const approved =
      sample?.published &&
      (!pin ||
        (pin.data.recipe === sample.id &&
          pin.data.recipeVersion === sample.version));
    return {
      ...r,
      data: {
        ...r.data,
        mealSlot: slot,
        subtitle: approved
          ? sample.title + " · Published"
          : "Follow your family’s plan",
      },
    };
  });
}
export function planItems(rows) {
  return rows.map(({ at, title, data }) => ({
    title,
    time: at.slice(11, 16),
    icon: data.icon || "task",
    autoPlay: !!data.autoPlay,
    playId: data.autoPlay ? data.playId || "" : "",
    subtitle: data.mealSlot || data.autoPlay ? "" : data.subtitle || "",
    assignee: data.assignee || "",
    mealSlot: data.mealSlot || "",
  }));
}
// Input is chronological. Keep missed tasks available without labelling them as future work.
export function routineWindow(rows, at, compact) {
  const open = rows.filter((r) => !r.data.done && !r.data.skipped);
  const start = open.findIndex((r) => r.at >= at);
  const next = start === -1 ? undefined : open[start];
  const display = compact
    ? next && start + 1 < open.length
      ? open.slice(start, start + 2)
      : open.slice(-2)
    : rows;
  return { next, display };
}
export function nextStep(ctx, activity, at) {
  const remaining = ctx.records
    .filter(
      (r) =>
        r.at.startsWith(ctx.today) &&
        !r.data.done &&
        !r.data.skipped &&
        !r.data.cancelled &&
        ["task", "reminder", "appointment"].includes(r.kind),
    )
    .sort((a, b) => a.at.localeCompare(b.at));
  const filter = remaining.filter(
    (r) =>
      !r.data.assignee ||
      r.data.assignee === "Anyone" ||
      r.data.assignee === ctx.state.user.name,
  );
  const next = filter.find((r) => r.at >= at);
  if (next)
    return {
      r: next,
      why: "This is the next open item on your family calendar for you or anyone in the family. You can adjust the time.",
    };
  if (filter.length)
    return {
      r: filter.at(-1),
      why: "This item is still open from earlier today. Move it to another time or skip it if it no longer fits.",
    };
  return {
    activity,
    why: "No more tasks are assigned to you today. This short activity matches the age range in your child’s profile. Only try it if you both feel like it.",
  };
}

export const routineTypes = {
  sleep: ["Sleep", "sleep"],
  feed: ["Feeding", "feed"],
  hygiene: ["Hygiene", "diaper"],
  outdoor: ["Outdoor time", "mood"],
  play: ["Play together", "activity"],
  appointment: ["Appointment", "appointment"],
  other: ["Other", "task"],
};
export function taskType(row) {
  if (row.kind === "appointment") return "appointment";
  if (row.data.mealSlot) return "feed";
  return (
    {
      sleep: "sleep",
      feed: "feed",
      diaper: "hygiene",
      mood: "outdoor",
      activity: "play",
    }[row.data.icon] || (row.title === "Outdoor time" ? "outdoor" : "other")
  );
}
export function dayRows(ctx, day) {
  return ctx.records
    .filter(
      (r) =>
        ["task", "appointment"].includes(r.kind) &&
        !(r.kind === "appointment" && r.data.cancelled) &&
        r.at.startsWith(day),
    )
    .reverse();
}
export const revisions = (rows) =>
  Object.fromEntries(rows.map((r) => [r.id, r.revision]));
export function draftRow(row) {
  return {
    ...planItems([row])[0],
    id: row.id,
    key: row.id,
    kind: row.kind,
    type: taskType(row),
    locked: row.kind === "appointment" || row.data.done || row.data.skipped,
    status: row.data.skipped ? "Skipped" : row.data.done ? "Done" : "",
  };
}
export function newItem(type, time, assignee = "Anyone") {
  const [title, icon] = routineTypes[type];
  return {
    type,
    title,
    time,
    icon,
    kind: type === "appointment" ? "appointment" : "task",
    subtitle: "",
    assignee,
    mealSlot: "",
    autoPlay: false,
    playId: "",
  };
}
export function suggest(ctx, day, rows, { start, end, helper, from, until }) {
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const hhmm = (m) =>
    String(Math.floor(m / 60)).padStart(2, "0") +
    ":" +
    String(m % 60).padStart(2, "0");
  const age = monthsOld(ctx.child.dob, day);
  const currentAge = monthsOld(ctx.child.dob, ctx.today || day);
  const used = new Set(rows.map((r) => r.time));
  const ideas = ["hygiene", "play", "feed", "outdoor", "sleep"];
  const result = [];
  for (const [index, type] of ideas.entries()) {
    if (rows.some((r) => r.type === type)) continue;
    // Milk is flexible. Only a meal-planning link belongs on a timed draft.
    if (
      type === "feed" &&
      (!(age >= 6 && age <= 227 && currentAge >= 6 && currentAge <= 227) ||
        !ctx.canRead("feed"))
    )
      continue;
    const target =
      minutes(start) +
      Math.round(((minutes(end) - minutes(start)) * index) / 4);
    let t = target;
    while (t <= minutes(end) && used.has(hhmm(t))) t += 5;
    if (t > minutes(end)) {
      t = target - 5;
      while (t >= minutes(start) && used.has(hhmm(t))) t -= 5;
    }
    if (t < minutes(start)) continue;
    const time = hhmm(t);
    used.add(time);
    const item = newItem(
      type,
      time,
      helper && time >= from && time <= until ? helper : "Anyone",
    );
    if (type === "feed") {
      item.title = "Check meal plan";
      item.mealSlot = t < 660 ? "Breakfast" : t < 960 ? "Lunch" : "Dinner";
    }
    if (type === "play") item.autoPlay = true;
    if (type === "sleep") item.title = "Wind down";
    result.push(item);
  }
  return result;
}
export function swapTimes(rows, a, b) {
  return rows.map((r) =>
    r === a ? { ...a, time: b.time } : r === b ? { ...b, time: a.time } : r,
  );
}
