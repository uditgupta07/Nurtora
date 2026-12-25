import { canSee } from "./permissions.mjs";

export function activeVisit(r) {
  return (
    !r.data.cancelled &&
    !(
      r.kind === "booking" &&
      ["declined", "cancelled", "completed"].includes(r.data.status)
    )
  );
}
export function noticeTime(row) {
  const lead = row.data.remindBefore;
  if (!lead || lead < 0) return row.at;
  // Shift India wall-clock minutes without introducing the browser's zone or DST.
  return new Date(Date.parse(row.at + "Z") - lead * 60000)
    .toISOString()
    .slice(0, 16);
}
export function occurrence(row) {
  return (
    row.id +
    "@" +
    row.at +
    (row.data.remindBefore > 0 ? "-" + row.data.remindBefore : "")
  );
}
// Both the API and now() use sortable India-local minutes.
export function remindersFor({ records, child, state }, minute) {
  const due = [],
    upcoming = [];
  const prefs = state.user.preferences || {};
  const today = minute.slice(0, 10);
  for (const row of records) {
    const { childId, kind, data, at } = row;
    if (
      childId !== child.id ||
      data.done ||
      data.skipped ||
      !activeVisit(row) ||
      !canSee(state.family, kind)
    )
      continue;
    if (kind === "task") {
      if (prefs.taskNotices === false) continue;
      if (
        data.assignee &&
        data.assignee !== "Anyone" &&
        data.assignee !== state.user.name
      )
        continue;
    } else if (kind === "appointment" || kind === "booking") {
      if (prefs.visitNotices === false || data.remindBefore === -1) continue;
      if (
        kind === "booking" &&
        !["accepted", "rescheduled"].includes(data.status)
      )
        continue;
      // Visits have no completion control. Retire them at midnight.
      if (at.slice(0, 10) < today) continue;
    } else if (kind !== "reminder" || prefs.careNotices === false) continue;
    if (noticeTime(row).slice(0, 16) <= minute) due.push(row);
    else if (kind !== "task") upcoming.push(row);
  }
  const byTime = (a, b) =>
    noticeTime(a).localeCompare(noticeTime(b)) || a.id.localeCompare(b.id);
  return { due: due.sort(byTime), upcoming: upcoming.sort(byTime) };
}
