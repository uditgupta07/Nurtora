export function now(date = new Date()) {
  return new Date(+date + 330 * 60000).toISOString().slice(0, 16);
}
export function move(day, n) {
  return new Date(+new Date(day.slice(0, 10) + "T12:00Z") + 86400000 * n)
    .toISOString()
    .slice(0, 10);
}
export const dateLabel = (day, full = false) =>
  new Date(day.slice(0, 10) + "T12:00:00").toLocaleDateString(
    "en-IN",
    full
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short" },
  );
export function clock(at) {
  const h = Number(at.slice(11, 13));
  return (h % 12 || 12) + ":" + at.slice(14, 16) + (h >= 12 ? " pm" : " am");
}
export function monthsOld(dob, day) {
  const [y, m, d] = dob.split("-").map(Number),
    [yy, mm, dd] = day.split("-").map(Number);
  return (yy - y) * 12 + mm - m - (dd < d ? 1 : 0);
}
export const ageLabel = (m) =>
  m < 24
    ? m + " month" + (m === 1 ? "" : "s")
    : Math.floor(m / 12) + " years" + (m % 12 ? " " + (m % 12) + " mo" : "");
export const duration = (min) =>
  min >= 60
    ? Math.floor(min / 60) + "h" + (min % 60 ? " " + (min % 60) + "m" : "")
    : min + "m";
export const kinds = {
  feed: "Feeding",
  sleep: "Sleep",
  diaper: "Diaper",
  activity: "Activity",
  mood: "Mood",
  growth: "Growth",
  note: "Note",
  reminder: "Reminder",
  appointment: "Appointment",
  task: "Routine",
  expense: "Expense",
  observation: "Observation",
  announcement: "Announcement",
  wellbeing: "Check-in",
  memory: "Nora memory",
  journal: "Memory",
  milestone: "Milestone",
  vaccine: "Vaccination",
  booking: "Demo consultation",
};
export const upcoming = ["reminder", "appointment", "booking", "task"];
export function summary(entries) {
  const by = (k) => entries.filter((x) => x.kind === k);
  const sum = (k, field) =>
    by(k).reduce((a, x) => a + (Number(x.data[field]) || 0), 0);
  return {
    feed: by("feed").length,
    sleep: sum("sleep", "minutes"),
    diaper: by("diaper").length,
    activity: by("activity").length,
    lesson: by("lesson").length,
    expense: sum("expense", "amount"),
    growth: by("growth").length,
    food: new Set(by("food").map((r) => r.title)).size,
  };
}
export async function api(path, body, method = body ? "POST" : "GET", signal) {
  let r;
  try {
    r = await fetch("/api/" + path, {
      method,
      signal: signal ?? AbortSignal.timeout?.(30000),
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new Error(
      error.name === "TimeoutError"
        ? "Nurtora took too long to respond. Check your records before retrying."
        : "Connection lost. Check your connection or restart the local server.",
    );
  }
  const hosted = r.headers.get("X-Nurtora-Demo") === "1";
  if (hosted && r.status === 401) {
    location.replace("/");
    throw new Error("Demo session ended.");
  }
  const data = await r.json().catch(() => null);
  if (hosted && data?.user) data.hosted = true;
  if (!r.ok || !data)
    throw Object.assign(
      new Error(
        data?.error ||
          data?.detail?.[0]?.msg ||
          (r.status >= 500
            ? "Nurtora is temporarily unavailable. Check your records before retrying."
            : "Could not complete that request. Please retry."),
      ),
      { status: r.status },
    );
  return data;
}
