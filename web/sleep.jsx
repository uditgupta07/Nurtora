import { useEffect, useState } from "react";
import { Timer, Check } from "lucide-react";
import { clock, dateLabel, duration, now } from "./model.mjs";
export function ActiveSleep({ ctx, onClose }) {
  const timer = ctx.timer;
  const [busy, setBusy] = useState(false);
  const [at, set] = useState(now);
  useEffect(() => {
    const id = setInterval(() => set(now()), 15000);
    return () => clearInterval(id);
  }, []);
  const minutes = Math.max(
    0,
    Math.floor(
      (Date.parse(at + "+05:30") - Date.parse(timer.started + "+05:30")) /
        60000,
    ),
  );
  async function finish(discard) {
    if (discard && !confirm("Discard this timer without logging sleep?"))
      return;
    setBusy(true);
    const r = await ctx.mutate("sleep/finish", {
      childId: ctx.child.id,
      timerId: timer.id,
      discard,
    });
    setBusy(false);
    if (r) {
      ctx.toast(discard ? "Timer discarded" : "Sleep saved");
      onClose?.();
    }
  }
  return (
    <div className="sleepLive">
      <div className="row">
        <img src="/moon.webp" alt="" width="60" />
        <div>
          <b>
            {timer.label} in progress ·{" "}
            {minutes ? duration(minutes) : "Just started"}
          </b>
          <small>
            Since {clock(timer.started)} on {dateLabel(timer.started)} ·{" "}
            {timer.author}
          </small>
        </div>
      </div>
      {ctx.canWrite("sleep") && (
        <div className="row">
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => finish(true)}
          >
            Discard
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => finish(false)}
          >
            <Check size={16} />
            End & save
          </button>
        </div>
      )}
    </div>
  );
}
export function StartSleep({ ctx, onClose }) {
  const [busy, setBusy] = useState(false);
  async function start(e) {
    const data = new FormData(e.currentTarget.form);
    setBusy(true);
    const r = await ctx.mutate("sleep/start", {
      childId: ctx.child.id,
      label: data.get("title"),
      at: data.get("at"),
    });
    setBusy(false);
    if (r) {
      onClose();
      ctx.toast("Sleep timer started");
    }
  }
  return (
    <div className="stack sleepStart">
      <div className="row">
        <img src="/moon.webp" alt="" width="78" />
        <p>
          Time for {ctx.child.name} to rest? Everyone who shares care can see
          the timer if their sleep access is enabled.
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        className="btn secondary"
        onClick={start}
      >
        <Timer size={17} />
        Start sleep timer
      </button>
      <small>Already awake? Enter the sleep duration below.</small>
    </div>
  );
}
