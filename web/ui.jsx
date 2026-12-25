import { displayMeasure, metricMeasure, measures } from "./measurements.mjs";
import { useEffect, useRef, useState } from "react";
import {
  X,
  ChevronRight,
  Check,
  Plus,
  Clock3,
  Heart,
  Milk,
  MoonStar,
  Blocks,
  Smile,
  Ruler,
  NotebookPen,
  CalendarDays,
  Stethoscope,
  Bell,
  HandCoins,
  HeartPulse,
  Megaphone,
  Flower2,
  Sparkles,
  BookHeart,
  Flag,
  Syringe,
  Video,
} from "lucide-react";
import { kinds, clock, dateLabel, duration, now, upcoming } from "./model.mjs";
import { milkBlocks } from "./feeding.mjs";
export const icons = {
  feed: Milk,
  sleep: MoonStar,
  diaper: Diaper,
  activity: Blocks,
  mood: Smile,
  growth: Ruler,
  note: NotebookPen,
  reminder: Bell,
  appointment: Stethoscope,
  task: CalendarDays,
  expense: HandCoins,
  observation: HeartPulse,
  announcement: Megaphone,
  wellbeing: Flower2,
  memory: Sparkles,
  journal: BookHeart,
  milestone: Flag,
  vaccine: Syringe,
  booking: Video,
};
function Diaper({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.5 5h19v6q0 9-9.5 9t-9.5-9zM3 12q6 0 6 7m12-7q-6 0-6 7M3 9h3V7M21 9h-3V7" />
    </svg>
  );
}
export function Badge({ kind, size = 21 }) {
  const Icon = icons[kind] || Heart;
  return (
    <span aria-hidden="true" className={"badge " + kind}>
      <Icon size={size} />
    </span>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <img alt="" src="/mark.svg" />
      Nurtora
    </span>
  );
}
export function Avatar({ person, adult = false, demo }) {
  return demo && (adult || person?.name === "Mira") ? (
    <img
      className="avatar"
      alt=""
      src={adult ? "/ananya.webp" : "/mira.webp"}
    />
  ) : (
    <span className="avatar">{person?.name?.[0]?.toUpperCase()}</span>
  );
}
export function Modal({ title, onClose, children }) {
  const ref = useRef();
  useEffect(() => {
    let el = ref.current;
    const opener = document.activeElement;
    el.showModal();
    let old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
      if (opener?.isConnected && document.activeElement === document.body)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={typeof title === "string" ? title : "Details"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modalBody">
        <div className="between modalHead">
          <h2>{title}</h2>
          <button
            type="button"
            className="iconBtn"
            onClick={onClose}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Head({ title, sub, children }) {
  return (
    <header className="between pageHead">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children}
    </header>
  );
}
export function LinkRow({
  icon: Icon,
  title,
  sub,
  onClick,
  children,
  current,
}) {
  return (
    <button
      className="linkRow"
      aria-current={current ? "page" : undefined}
      onClick={onClick}
    >
      {Icon && <Icon />}
      <span className="grow">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {children || <ChevronRight size={18} />}
    </button>
  );
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
export function Field({ label, options, area, ...props }) {
  const Element = options ? "select" : area ? "textarea" : "input";
  return (
    <label className="field">
      {label}
      <Element {...props}>
        {options?.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </Element>
    </label>
  );
}
export function Toggle({ on, label, onChange }) {
  return (
    <button
      type="button"
      className="row toggle"
      role="switch"
      aria-checked={!!on}
      onClick={() => onChange(!on)}
    >
      {label}
      <i />
    </button>
  );
}
export function Pending({ children, className = "btn", onClick, ...props }) {
  const [busy, set] = useState(false);
  return (
    <button
      {...props}
      disabled={busy || props.disabled}
      className={className}
      onClick={async () => {
        set(true);
        try {
          await onClick();
        } finally {
          set(false);
        }
      }}
    >
      {busy ? "Saving…" : children}
    </button>
  );
}
export function details(r, units) {
  const measurement = (k) => {
    const { value, unit } = displayMeasure(k, r.data[k], units);
    return value + " " + unit;
  };
  let d = r.data;
  return [
    d.skipped ? "Skipped" : "",
    r.kind === "appointment" && d.cancelled && "Cancelled",
    d.assignee,
    !d.cancelled &&
      d.remindBefore > 0 &&
      "In-app reminder " + duration(d.remindBefore) + " before",
    d.subtitle,
    d.ml && d.ml + " ml",
    d.minutes && duration(d.minutes),
    d.kg && measurement("kg"),
    d.cm && (r.kind === "growth" ? "Length / height " : "") + measurement("cm"),
    d.headCm && "Head circumference " + measurement("headCm"),
    d.amount && "₹" + d.amount,
    d.note,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function List({ items, ctx, empty = "No entries yet.", dated = true }) {
  if (!items.length) return <Empty>{empty}</Empty>;
  return (
    <div>
      {items.map((r) => (
        <div className="listLine" key={r.id}>
          <button onClick={() => ctx.log(r.kind, r)}>
            <Badge kind={r.data.icon || r.kind} />
            <span className="grow">
              <b>{r.title}</b>
              <small>
                {dated ? dateLabel(r.at) + " · " : ""}
                {r.data.dateOnly ? "Parent-reported" : clock(r.at)} · {r.author}
              </small>
              {r.noteReaders && (
                <small>
                  {r.noteReaders.length ? "Selected readers" : "Parents only"}
                </small>
              )}
              {details(r, ctx.state.user.preferences.units) && (
                <small>{details(r, ctx.state.user.preferences.units)}</small>
              )}
            </span>
          </button>
          {["task", "reminder"].includes(r.kind) && <Done r={r} ctx={ctx} />}
        </div>
      ))}
    </div>
  );
}
export function Done({ r, ctx }) {
  return (
    <button
      disabled={!ctx.canWrite(r.kind, r)}
      aria-label={
        (r.data.done || r.data.skipped ? "Reopen " : "Complete ") + r.title
      }
      aria-pressed={!!r.data.done}
      className="done"
      onClick={() =>
        ctx.patch(r.id, {
          revision: r.revision,
          data:
            r.kind === "task"
              ? { done: !r.data.done && !r.data.skipped, skipped: false }
              : { done: !r.data.done },
        })
      }
    >
      <span>{r.data.done && <Check size={15} strokeWidth={3} />}</span>
    </button>
  );
}
// These are private views of a preference, never timed tasks or targets.
export function FlexibleFeeds({ ctx, day, preview = false }) {
  const blocks = milkBlocks(ctx, day);
  if (!blocks.length) return null;
  const today = day === ctx.today;
  return (
    <section className="flexFeeds stack" aria-label="Flexible milk feeds">
      <div>
        <b>Flexible milk feeds</b>
        <small>Throughout the day · No set times or targets</small>
      </div>
      {blocks.map((type) => {
        const breast = type === "Breastfeeding";
        const logs = ctx.records.filter(
          (r) =>
            r.kind === "feed" &&
            r.at.startsWith(day) &&
            (r.title === type ||
              (breast && r.title === "Expressed breast milk")),
        );
        return (
          <div className="between wrap" key={type}>
            <span>
              <b>{breast ? "Breastfeed" : "Formula"}</b>
              {logs.length > 0 && (
                <small>Last logged at {clock(logs[0].at)}</small>
              )}
            </span>
            {today && !preview && ctx.canWrite?.("feed") && (
              <button
                className="link"
                onClick={() =>
                  ctx.log("feed", null, undefined, {
                    title: type,
                    flexible: true,
                  })
                }
              >
                {breast ? "Log breastfeed" : "Log formula"}
              </button>
            )}
          </div>
        );
      })}
      {today && !preview && (
        <small>
          Logging is optional. Saved feeds are visible to people with feeding
          access.
        </small>
      )}
    </section>
  );
}
const types = {
  feed: [
    "Milk feed",
    "Breastfeeding",
    "Expressed breast milk",
    "Formula",
    "Solid food",
    "Snack",
  ],
  sleep: ["Nap", "Night sleep"],
  diaper: ["Wet diaper", "Dirty diaper", "Mixed diaper", "Dry diaper"],
  mood: ["Happy", "Curious", "Sleepy", "Fussy", "Calm"],
  wellbeing: ["Content", "Tired", "Overwhelmed", "Hopeful", "Need a break"],
};
import { ActiveSleep, StartSleep } from "./sleep";
function NoteAudience({ ctx, readers, change }) {
  const eligible = ctx.state.family.members.filter(
    (m) =>
      ["caregiver", "viewer"].includes(m.role) &&
      (!m.childIds || m.childIds.includes(ctx.child.id)) &&
      (!m.categories || m.categories.includes("daily")),
  );
  return (
    <fieldset className="categoryFields">
      <legend>Who can see this note?</legend>
      <small>
        Parents always have access. Leave everyone unchecked for parents only.
      </small>
      <label className="categoryOption">
        <input
          type="checkbox"
          checked={readers == null}
          onChange={(e) => change(e.target.checked ? null : [])}
        />
        Everyone with Daily care access, including future members
      </label>
      {readers != null && (
        <>
          {eligible.map((m) => (
            <label key={m.id} className="categoryOption">
              <input
                type="checkbox"
                checked={readers.includes(m.revision)}
                onChange={(e) =>
                  change(
                    e.target.checked
                      ? [...readers, m.revision]
                      : readers.filter((id) => id !== m.revision),
                  )
                }
              />
              {m.name} ({m.role})
            </label>
          ))}
          <small>
            {readers.length
              ? "Changing someone's family access removes them from this selection."
              : "Parents only"}
          </small>
        </>
      )}
    </fieldset>
  );
}
export function VisitReminder({ value = -1, onChange }) {
  return (
    <label className="field">
      In-app visit reminder
      <select
        name="remindBefore"
        {...(onChange
          ? { value, onChange: (e) => onChange(Number(e.target.value)) }
          : { defaultValue: value })}
      >
        {[
          [-1, "No reminder"],
          [0, "At the start"],
          [15, "15 minutes before"],
          [30, "30 minutes before"],
          [60, "1 hour before"],
          [1440, "1 day before"],
        ].map(([n, label]) => (
          <option key={n} value={n}>
            {label}
          </option>
        ))}
      </select>
      <small>
        India time. Shown in Nurtora when open, subject to each adult’s reminder
        settings.
      </small>
    </label>
  );
}
export function Entry({ ctx, entry, onClose }) {
  const { item: r, kind, at, defaults } = entry,
    d = r?.data || defaults || {},
    label = kinds[kind],
    flexible = kind === "feed" && !r && defaults?.flexible,
    choices = flexible
      ? defaults.title === "Breastfeeding"
        ? ["Breastfeeding", "Expressed breast milk"]
        : ["Formula"]
      : types[kind],
    isEvent = upcoming.includes(kind);
  const [busy, setBusy] = useState(false);
  const readOnly = !ctx.canWrite(kind, r);
  const [units] = useState(ctx.state.user.preferences.units);
  const dateOnly = kind === "growth" && d.dateOnly;
  const [noteReaders, setReaders] = useState(undefined);
  const [invalidMeasurement, warn] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)),
      data = flexible ? {} : { ...d };
    if (kind === "appointment" && !d.cancelled)
      data.remindBefore = Number(f.remindBefore);
    if (kind === "growth" && d.dateOnly) f.at += "T00:00";
    if (kind === "growth" && !f.kg && !f.cm && !f.headCm) {
      warn(true);
      e.currentTarget.elements.kg.focus();
      return;
    }
    for (let k of [
      "minutes",
      "ml",
      "cm",
      "kg",
      "headCm",
      "amount",
      "temperature",
    ])
      if (k in f) {
        if (f[k])
          data[k] =
            kind === "growth" && measures[k]
              ? metricMeasure(k, f[k], units, d[k])
              : Number(f[k]);
        else data[k] = null;
      }
    for (let k of ["note", "since", "questions", "assignee", "subtitle"])
      if (k in f) data[k] = f[k].trim();
    const title = f.title?.trim() || label;
    setBusy(true);
    let result = r
      ? await ctx.patch(r.id, {
          title,
          data,
          at: f.at,
          revision: r.revision,
          noteReaders,
        })
      : await ctx.save(kind, title, data, f.at, noteReaders);
    setBusy(false);
    if (result) {
      ctx.toast(label + " saved");
      onClose();
    }
  }
  return (
    <Modal onClose={onClose} title={(r ? "" : "Add ") + label.toLowerCase()}>
      {kind === "sleep" && !r && ctx.timer && (
        <ActiveSleep ctx={ctx} onClose={onClose} />
      )}
      <form className="stack" onSubmit={submit}>
        <fieldset disabled={readOnly} className="stack">
          <div className="row">
            <Badge kind={kind} />
            <b>{ctx.child.name}</b>
            <span className="muted">· India time</span>
          </div>
          <Field
            name="title"
            label={
              choices
                ? "Type"
                : kind === "observation"
                  ? "What did you notice?"
                  : kind === "memory"
                    ? "What should Nora remember?"
                    : label
            }
            options={
              choices
                ? [...new Set([r?.title, ...choices].filter(Boolean))]
                : undefined
            }
            defaultValue={
              r?.title ||
              defaults?.title ||
              (kind === "growth" ? "Growth check" : undefined)
            }
            maxLength={250}
            required
          />
          <Field
            name="at"
            label={
              dateOnly
                ? "Measurement date"
                : kind === "sleep"
                  ? "Start time"
                  : "Date and time"
            }
            type={dateOnly ? "date" : "datetime-local"}
            min={
              dateOnly
                ? ctx.child.dob
                : flexible
                  ? ctx.child.dob + "T00:00"
                  : undefined
            }
            max={dateOnly ? ctx.today : flexible ? now() : undefined}
            required
            defaultValue={dateOnly ? r.at.slice(0, 10) : (r?.at ?? at ?? now())}
          />
          {kind === "growth" && (
            <small>
              Add any measurements you have. Leave the others blank.
            </small>
          )}
          {kind === "appointment" &&
            (d.cancelled ? (
              <strong>Cancelled in Calendar. Reminders are off.</strong>
            ) : (
              <VisitReminder value={d.remindBefore ?? (r ? 0 : -1)} />
            ))}
          {(kind === "appointment" || kind === "reminder") && (
            <small>
              Shared on your family calendar.{" "}
              {d.careType &&
                "Enter the date and time agreed with your clinician."}
            </small>
          )}
          {kind === "sleep" && !r && !ctx.timer && (
            <StartSleep ctx={ctx} onClose={onClose} />
          )}
          {flexible && (
            <small>
              Record a feed that happened. This log is shared with people who
              have feeding access.
            </small>
          )}
          {kind === "feed" && !flexible && (
            <Field
              label="Amount in ml (optional)"
              type="number"
              min={1}
              max={3000}
              name="ml"
              defaultValue={d.ml}
            />
          )}
          {["activity", "sleep"].includes(kind) && (
            <Field
              label="Duration in minutes"
              name="minutes"
              type="number"
              required={kind === "sleep"}
              min={1}
              max={1440}
              defaultValue={d.minutes}
            />
          )}
          {kind === "growth" && (
            <>
              <div className="measurementInputs" onInput={() => warn(false)}>
                {Object.entries(measures).map(([key, { label }]) => {
                  const { unit, value } = displayMeasure(key, d[key], units);
                  return (
                    <Field
                      key={key}
                      name={key}
                      label={label + " (" + unit + ")"}
                      type="number"
                      step="any"
                      min="0.01"
                      defaultValue={value}
                    />
                  );
                })}
              </div>
              {invalidMeasurement && (
                <p role="alert" className="danger">
                  Add at least one measurement.
                </p>
              )}
            </>
          )}
          {kind === "expense" && (
            <Field
              label="Cost (₹)"
              type="number"
              step=".01"
              min=".01"
              name="amount"
              required
              defaultValue={d.amount}
            />
          )}
          {kind === "task" && (
            <>
              {r && !readOnly && !d.done && (
                <button
                  className="link"
                  type="button"
                  onClick={async () => {
                    if (
                      await ctx.patch(r.id, {
                        revision: r.revision,
                        data: { skipped: !d.skipped },
                      })
                    )
                      onClose();
                  }}
                >
                  {d.skipped ? "Reopen task" : "Skip this time"}
                </button>
              )}
              {d.autoPlay ? (
                <p className="muted">
                  Age-matched play · {d.subtitle}. Choose your own activity in
                  Build my own.
                </p>
              ) : d.mealSlot ? (
                <p className="muted">
                  Linked to the {d.mealSlot.toLowerCase()} idea in Nutrition.
                  Change it in your meal planner.
                </p>
              ) : (
                <Field
                  label="Plan details"
                  name="subtitle"
                  maxLength={250}
                  defaultValue={d.subtitle}
                />
              )}
              <Field
                label="Who’s helping?"
                name="assignee"
                options={[
                  "Anyone",
                  ...new Set(ctx.state.family.members.map((x) => x.name)),
                ]}
                defaultValue={d.assignee || "Anyone"}
              />
            </>
          )}
          {kind === "observation" && (
            <>
              <Field
                label="When did it start?"
                name="since"
                defaultValue={d.since}
              />
              <Field
                label="Questions for the doctor"
                name="questions"
                area
                defaultValue={d.questions}
              />
            </>
          )}
          <Field
            label={isEvent ? "Notes or questions" : "Notes (optional)"}
            name="note"
            area
            rows={3}
            maxLength={1200}
            defaultValue={d.note}
          />
          {ctx.owner && kind === "note" && (
            <NoteAudience
              ctx={ctx}
              readers={noteReaders === undefined ? r?.noteReaders : noteReaders}
              change={setReaders}
            />
          )}
          {!readOnly && (
            <button disabled={busy} className="btn">
              <Check size={18} /> Save {label.toLowerCase()}
            </button>
          )}
        </fieldset>
        {r && kind === "appointment" && !readOnly && !d.cancelled && (
          <button
            type="button"
            className="link danger"
            disabled={busy}
            onClick={async () => {
              if (
                !confirm(
                  "Cancel this calendar entry and its reminder for everyone? History will keep the entry. No message will be sent.",
                )
              )
                return;
              setBusy(true);
              const result = await ctx.patch(r.id, {
                revision: r.revision,
                data: { cancelled: true },
              });
              setBusy(false);
              if (result) onClose();
            }}
          >
            Cancel appointment
          </button>
        )}
        {r && !readOnly && (
          <button
            type="button"
            className="danger link"
            onClick={async () => {
              if (
                confirm("Permanently delete this entry?") &&
                (await ctx.remove(r.id, r.revision))
              ) {
                ctx.toast("Entry removed");
                onClose();
              }
            }}
          >
            Delete entry
          </button>
        )}
        {readOnly && <p>Read-only for your family role.</p>}
      </form>
    </Modal>
  );
}
export function Add({ children, onClick }) {
  return (
    <button className="btn" onClick={onClick}>
      <Plus size={18} />
      {children}
    </button>
  );
}
