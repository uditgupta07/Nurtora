import { occurrence } from "./reminders.mjs";
import { useEffect, useState } from "react";

function read(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return saved;
  } catch {}
  return [];
}

// Mounted with a key per user, family and child. Acknowledging a notice
// never marks a shared record done or writes its contents to this browser.
export function ReminderNotice({ ctx, storageKey }) {
  const [hidden, setHidden] = useState(() => read(storageKey));
  useEffect(() => {
    function sync(event) {
      if (!event.key || event.key === storageKey) setHidden(read(storageKey));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);
  const occurrences = ctx.reminders.due.map(occurrence);
  const seen = new Set(hidden);
  const count = occurrences.filter((id) => !seen.has(id)).length;
  if (!count || ctx.page === "Notifications") return null;
  function dismiss() {
    const current = new Set(occurrences);
    const merged = [
      ...new Set(
        [...read(storageKey), ...hidden].filter((id) => !current.has(id)),
      ),
      ...occurrences,
    ].slice(-Math.max(1000, occurrences.length));
    setHidden(merged);
    try {
      localStorage.setItem(storageKey, JSON.stringify(merged));
    } catch {} // Keep dismissal in memory when persistence is unavailable.
  }
  return (
    <div className="sharingNotice dueNotice">
      <b role="status">
        {count} {count === 1 ? "item" : "items"} due for {ctx.child.name}
      </b>
      <button
        className="link"
        onClick={() => {
          dismiss();
          ctx.go("Notifications");
        }}
      >
        View due items
      </button>
      <button className="link" onClick={dismiss}>
        Dismiss
      </button>
    </div>
  );
}
