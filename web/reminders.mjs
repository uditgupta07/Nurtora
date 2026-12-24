import { canSee } from "./permissions.mjs";

// Both the API and now() use sortable India-local minutes.
export function remindersFor({ records, child, state }, minute) {
  const due = [],
    upcoming = [];
  const today = minute.slice(0, 10);
  for (const row of records) {
    const { childId, kind, data, at } = row;
    if (
      childId !== child.id ||
      data.done ||
      data.skipped ||
      data.cancelled ||
      !canSee(state.family, kind)
    )
      continue;
    if (kind === "task") {
      if (
        data.assignee &&
        data.assignee !== "Anyone" &&
        data.assignee !== state.user.name
      )
        continue;
    } else if (kind === "appointment" || kind === "booking") {
      // Visits have no completion control. Retire them at midnight.
      if (at.slice(0, 10) < today) continue;
    } else if (kind !== "reminder") continue;
    if (at.slice(0, 16) <= minute) due.push(row);
    else if (kind !== "task") upcoming.push(row);
  }
  const byTime = (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id);
  return { due: due.sort(byTime), upcoming: upcoming.sort(byTime) };
}
