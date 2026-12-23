// Records arrive newest first, already filtered for the active child and role.
export function pendingVisitOrReminder(record, today) {
  if (record.data.done) return false;
  return (
    record.kind === "reminder" ||
    (["appointment", "booking"].includes(record.kind) &&
      record.at.slice(0, 10) >= today)
  );
}

export function homeReminders(records, today) {
  const pending = records.filter((r) => pendingVisitOrReminder(r, today));
  const future = pending.filter((r) => r.at.slice(0, 10) >= today).reverse();
  const overdue = pending.filter((r) => r.at.slice(0, 10) < today);
  const slots = Math.max(1, 3 - future.length);
  return [...overdue.slice(0, slots), ...future].slice(0, 3);
}

// Meal choices remain references. Allergy or preference edits must take effect on
// every calendar, handover and dashboard without rewriting the family's history.
export function resolveMeals(ctx, dayMeals) {
  const cache = new Map();
  return ctx.records.map((r) => {
    if (r.kind !== "task") return r;
    let slot = r.data.mealSlot;
    if (!slot && r.data.icon === "feed" && ctx.state.user.demo) {
      if (r.title === "Breakfast" && r.data.subtitle === "Ripe banana mash")
        slot = "Breakfast";
      if (r.title === "Lunch" && r.data.subtitle === "Moong dal khichdi")
        slot = "Lunch";
    }
    if (!["Breakfast", "Lunch", "Dinner"].includes(slot)) return r;
    const day = r.at.slice(0, 10);
    if (!cache.has(day)) cache.set(day, dayMeals(ctx, day));
    const sample = cache.get(day).find((m) => m.slot === slot);
    return {
      ...r,
      data: {
        ...r.data,
        mealSlot: slot,
        subtitle: sample
          ? sample.title + (sample.published ? " · Published" : " · Sample")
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
    subtitle: data.mealSlot ? "" : data.subtitle || "",
    assignee: data.assignee || "",
    mealSlot: data.mealSlot || "",
  }));
}
// Input is chronological. Keep missed tasks available without labelling them as future work.
export function routineWindow(rows, at, compact) {
  const open = rows.filter((r) => !r.data.done);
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
