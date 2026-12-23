import { useState, useEffect } from "react";
import {
  handoverItems,
  handoverPreview,
  pendingVisitOrReminder,
} from "./planning.mjs";
import { healthKinds, matchesHealth } from "./measurements.mjs";
import { Documents, Growth, VisitSummary } from "./health";
import {
  Plus,
  Printer,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  FolderOpen,
  HandHeart,
  Stethoscope,
  Flower2,
  UsersRound,
  Bell,
  ShieldCheck,
  AlarmClock,
  Download,
  MessageCircleHeart,
  HandCoins,
  Heart,
  Check,
  Copy,
  NotebookPen,
  CalendarPlus,
  Settings,
} from "lucide-react";
import {
  List,
  Head,
  Add,
  Empty,
  LinkRow,
  Modal,
  Field,
  Pending,
  Badge,
  Avatar,
  details,
} from "./ui";
import { Join } from "./account";
import {
  careCategories,
  selectedCategories,
  categoryPayload,
  sharingLabel,
} from "./permissions.mjs";
import {
  dateLabel,
  clock,
  ageLabel,
  kinds,
  summary,
  upcoming,
  move,
  duration,
} from "./model.mjs";

function Pills({ items, onClick, value }) {
  return (
    <div className="pills">
      {Object.entries(items).map(([k, v]) => (
        <button key={k} aria-pressed={k === value} onClick={() => onClick(k)}>
          {v}
        </button>
      ))}
    </div>
  );
}
function Actions({ ctx, items, at, children }) {
  return (
    <div className="pills noPrint">
      {items
        .filter((k) => ctx.canWrite(k))
        .map((k) => (
          <button key={k} onClick={() => ctx.log(k, null, at)}>
            <Plus size={15} />
            {kinds[k]}
          </button>
        ))}
      {children}
    </div>
  );
}
function Print() {
  return (
    <button className="btn secondary" onClick={() => window.print()}>
      <Printer size={17} />
      Print / PDF
    </button>
  );
}
function Why() {
  return (
    <small>
      These summaries reflect entries you’ve saved. Missing days mean no
      entries, and sleep is grouped by its start date.
    </small>
  );
}
export function Timeline(ctx) {
  const [kind, set] = useState(
      ctx.focus && ctx.canRead(ctx.focus) ? ctx.focus : "all",
    ),
    [q, query] = useState(""),
    [max, more] = useState(20),
    [day, date] = useState("");
  const items = ctx.records.filter(
    (r) =>
      Object.hasOwn(kinds, r.kind) &&
      (kind === "all" || r.kind === kind) &&
      r.at.startsWith(day) &&
      (r.title + " " + r.author + " " + details(r))
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <Head title="Care history" sub={"Care logged for " + ctx.child.name}>
        {kind !== "all" && ctx.canWrite(kind) && (
          <Add onClick={() => ctx.log(kind)}>
            Add {kinds[kind].toLowerCase()}
          </Add>
        )}
      </Head>
      <section className="panel stack">
        <div className="historyFilters">
          <Field
            label="Search entries"
            type="search"
            value={q}
            placeholder="Notes, activities or caregiver"
            onChange={(e) => {
              query(e.target.value);
              more(20);
            }}
          />
          <label className="field">
            Type of care
            <select
              value={kind}
              onChange={(e) => {
                set(e.target.value);
                more(20);
              }}
            >
              <option value="all">All entries</option>
              {Object.entries(kinds)
                .filter(
                  ([k]) =>
                    !["memory", "wellbeing"].includes(k) && ctx.canRead(k),
                )
                .map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          <Field
            label="Filter by date"
            type="date"
            value={day}
            onChange={(e) => {
              date(e.target.value);
              more(20);
            }}
          />
        </div>
        <div className="between resultsHead">
          <strong role="status">
            {items.length} {items.length === 1 ? "entry" : "entries"}
          </strong>
          {(q || day || kind !== "all") && (
            <button
              className="link"
              onClick={() => {
                query("");
                set("all");
                date("");
                more(20);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {!items.length && (
          <Empty>
            {q || day || kind !== "all"
              ? "No matches. Clear the filters or try a different date."
              : ctx.viewer
                ? "Your family’s entries will appear here."
                : "Use Quick log on Home to save your first entry."}
          </Empty>
        )}
        {Object.entries(
          items.slice(0, max).reduce((groups, item) => {
            (groups[item.at.slice(0, 10)] ??= []).push(item);
            return groups;
          }, {}),
        ).map(([iso, rows]) => (
          <section key={iso} className="historyDay">
            <h2>
              {iso === ctx.today
                ? "Today"
                : iso === move(ctx.today, -1)
                  ? "Yesterday"
                  : dateLabel(iso, true)}
            </h2>
            <List ctx={ctx} items={rows} dated={false} />
          </section>
        ))}
        {items.length > max && (
          <button className="btn secondary" onClick={() => more(max + 20)}>
            Show more
          </button>
        )}
      </section>
    </>
  );
}
function exportCalendar(items) {
  let rows = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nurtora//Care//EN"];
  for (let x of items) {
    const t =
      new Date(x.at + ":00+05:30")
        .toISOString()
        .replace(/[-:]/g, "")
        .slice(0, 15) + "Z";
    rows.push(
      "BEGIN:VEVENT",
      "UID:" + x.id + "@nurtora.local",
      "DTSTAMP:" +
        new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
        "Z",
      "DTSTART:" + t,
      "DURATION:PT30M",
      "SUMMARY:" + x.title.replace(/[\r\n,;\\]/g, " "),
      "END:VEVENT",
    );
  }
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([[...rows, "END:VCALENDAR", ""].join("\r\n")], {
      type: "text/calendar",
    }),
  );
  a.download = "family.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function Calendar(ctx) {
  const [selected, set] = useState(null),
    day = selected ?? ctx.today,
    [copying, copy] = useState(false);
  if (!ctx.canRead("task"))
    return (
      <>
        <Head title="Family calendar" sub="Shared care" />
        <Empty>Your family hasn’t shared the schedule category with you.</Empty>
      </>
    );
  const week = Array.from({ length: 7 }, (_, i) => move(day, i - 3));
  const all = ctx.records.filter((r) => upcoming.includes(r.kind)).reverse(),
    items = all.filter((r) => r.at.startsWith(day));
  const next = all.filter((r) => !r.data.done && r.at >= ctx.minute);
  return (
    <>
      <Head
        title="Family calendar"
        sub="Shared care, reminders and appointments · India time"
      >
        {next.length > 0 && (
          <button
            className="btn secondary"
            onClick={() => exportCalendar(next)}
          >
            <Download size={17} />
            Export upcoming (.ics)
          </button>
        )}
      </Head>
      <div className="stack">
        <section className="panel stack">
          <div className="row calendarTools wrap">
            <input
              style={{ maxWidth: 185 }}
              type="date"
              aria-label="Choose a date"
              value={day}
              onChange={(e) => e.target.value && set(e.target.value)}
            />
            <button className="link" onClick={() => set(null)}>
              Today
            </button>
            {!ctx.viewer && items.some((r) => r.kind === "task") && (
              <button
                className="link copyRoutine"
                aria-label="Copy routine to another day"
                onClick={() => {
                  set(day);
                  copy(true);
                }}
              >
                <Copy size={15} />
                Copy routine<span> to another day</span>
              </button>
            )}
          </div>
          {copying && (
            <Modal title="Repeat this routine" onClose={() => copy(false)}>
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  let target = e.currentTarget.elements.day.value;
                  if (
                    await ctx.plan(
                      target,
                      items.filter((r) => r.kind === "task"),
                    )
                  ) {
                    set(target);
                    copy(false);
                    ctx.toast("Routine copied");
                  }
                }}
              >
                <p>
                  Copy tasks from {dateLabel(day)} with fresh checkboxes. Linked
                  meal ideas follow the new date. Appointments, reminders and
                  personal notes stay here.
                </p>
                <Field
                  label="Repeat on"
                  name="day"
                  type="date"
                  required
                  min={ctx.today}
                  defaultValue={move(day < ctx.today ? ctx.today : day, 1)}
                />
                <button className="btn">Copy routine</button>
              </form>
            </Modal>
          )}
          <div className="week">
            <button
              aria-label="Previous week"
              onClick={() => set(move(day, -7))}
            >
              <ChevronLeft />
            </button>
            {week.map((d) => (
              <button
                key={d}
                aria-description={
                  dateLabel(d, true) +
                  (all.some((r) => r.at.startsWith(d)) ? ", has plans" : "")
                }
                aria-current={d === ctx.today ? "date" : undefined}
                aria-pressed={d === day}
                onClick={() => set(d)}
              >
                <small>
                  {new Date(d + "T12:00").toLocaleDateString("en", {
                    weekday: "short",
                  })}
                </small>{" "}
                <b>{Number(d.slice(-2))}</b>
                <i
                  className={all.some((r) => r.at.startsWith(d)) ? "event" : ""}
                />
              </button>
            ))}
            <button aria-label="Next week" onClick={() => set(move(day, 7))}>
              <ChevronRight />
            </button>
          </div>
        </section>
        <div className="pair topAlign">
          <section className="panel stack">
            <h2>{dateLabel(day, true)}</h2>
            {!ctx.viewer && (
              <Actions
                ctx={ctx}
                items={["task", "reminder", "appointment"]}
                at={day + "T10:00"}
              />
            )}
            <List
              ctx={ctx}
              items={items}
              dated={false}
              empty="No plans yet for this day."
            />
          </section>
          <section className="panel">
            <h2>Coming up</h2>
            <List
              ctx={ctx}
              items={next.slice(0, 10)}
              empty="No upcoming plans."
            />
          </section>
        </div>
      </div>
    </>
  );
}
export function Notifications(ctx) {
  const reminders = ctx.records
    .filter((r) => pendingVisitOrReminder(r, ctx.today))
    .reverse();
  return (
    <>
      <Head
        title="Notifications"
        sub="Reminders appear here when you open Nurtora. They won’t alert your phone."
      >
        {ctx.canWrite("reminder") && (
          <Add onClick={() => ctx.log("reminder")}>Reminder</Add>
        )}
      </Head>
      <section className="panel">
        <h2>Reminders & visits</h2>
        <List
          ctx={ctx}
          items={reminders}
          empty={
            !ctx.canRead("reminder") ? (
              "Your family hasn’t shared reminders with you."
            ) : (
              <div className="emptyArt">
                <img src="/birds.webp" alt="" width="118" />
                <h3>You’re all caught up</h3>
                <p>
                  Future reminders and visits for {ctx.child.name} will appear
                  here.
                </p>
              </div>
            )
          }
        />
        <LinkRow
          title="View calendar"
          icon={CalendarDays}
          onClick={() => ctx.go("Calendar")}
        />
      </section>
    </>
  );
}
export function Reports(ctx) {
  const [metric, choose] = useState("sleep"),
    [end, setEnd] = useState(ctx.today),
    [span, setSpan] = useState(7),
    [selected, set] = useState(null);
  const labels = Object.fromEntries(
    Object.entries({
      sleep: "Sleep",
      feed: "Feeds",
      diaper: "Diapers",
      activity: "Activities",
      lesson: "Lessons",
      food: "Foods tried",
      ...(ctx.parent ? { growth: "Growth logs", expense: "Expenses" } : {}),
    }).filter(([kind]) => ctx.canRead(kind)),
  );
  const key = Object.hasOwn(labels, metric) ? metric : Object.keys(labels)[0];
  if (!key)
    return (
      <>
        <Head title="Care reports" sub="Shared care" />
        <Empty>
          Your family hasn’t shared any care categories with report totals.
        </Empty>
      </>
    );
  const range = (offset) =>
      Array.from({ length: span }, (_, i) => move(end, 1 + i - span + offset)),
    days = range(0),
    prev = range(-span);
  const forDays = (ds) =>
    ctx.records.filter((r) => ds.includes(r.at.slice(0, 10)));
  const current = forDays(days),
    tot = summary(current),
    before = summary(forDays(prev));
  const points = days.map(
      (d) => summary(current.filter((r) => r.at.startsWith(d)))[key],
    ),
    peak = Math.max(1, ...points);
  const format = (v, k = key) =>
    k === "sleep"
      ? duration(v)
      : k === "expense"
        ? "₹" + v.toLocaleString("en-IN")
        : v;
  const barLabel = (value) =>
    key === "sleep" ? duration(value).replace(" ", "") : format(value);
  const visible = current.filter(
    (r) => r.kind === key && (!selected || r.at.startsWith(selected)),
  );
  return (
    <>
      <Head
        title="Care reports"
        sub={
          ctx.child.name +
          " · " +
          ageLabel(ctx.months) +
          " old · " +
          dateLabel(days[0]) +
          " – " +
          dateLabel(end)
        }
      >
        <Print />
      </Head>
      <div className="stack">
        <section className="panel stack">
          <div className="between wrap noPrint reportRange">
            <Pills
              items={{ 7: "7 days", 14: "14 days", 30: "30 days" }}
              value={String(span)}
              onClick={(v) => {
                setSpan(+v);
                set(null);
              }}
            />
            <Field
              label="End date"
              type="date"
              value={end}
              max={ctx.today}
              onChange={(e) => {
                setEnd(e.target.value || ctx.today);
                set(null);
              }}
            />
          </div>
          <div className="between wrap chartHead" tabIndex={-1}>
            <div>
              <h2>{labels[key]} by day</h2>
              <strong aria-live="polite">{format(tot[key])}</strong>
              <small>
                Previous {span} days · {format(before[key])}
              </small>
            </div>
            <label className="field noPrint">
              Show
              <select
                value={key}
                onChange={(e) => {
                  choose(e.target.value);
                  set(null);
                }}
              >
                {Object.entries(labels).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div
            className="bars"
            role="group"
            aria-label={labels[key] + " by day"}
            key={span + "-" + end + "-" + key}
          >
            {days.map((d, i) => (
              <button
                key={d}
                aria-pressed={selected === d}
                title={dateLabel(d) + " · " + format(points[i])}
                aria-description={
                  dateLabel(d, true) + " · " + format(points[i])
                }
                onClick={() => set(selected === d ? null : d)}
              >
                {span < 15 && <small>{barLabel(points[i])}</small>}{" "}
                <i style={{ height: (points[i] / peak) * 125 + 3 + "px" }} />
                <span>{Number(d.slice(-2))}</span>
              </button>
            ))}
          </div>
          <div className="between wrap chartNote">
            <small>
              {selected ? (
                <button className="link" onClick={() => set(null)}>
                  {dateLabel(selected)} ·{" "}
                  {format(points[days.indexOf(selected)])} ×
                </button>
              ) : points.some(Boolean) ? (
                "Select a day to see its entries."
              ) : (
                "No entries for this period."
              )}
            </small>
            {span > 7 && (
              <small className="scrollHint">Scroll for more dates →</small>
            )}
          </div>
          <Why />
          {key === "growth" && ctx.parent && (
            <button
              className="link noPrint"
              onClick={() => ctx.go("Health", "growth")}
            >
              View measurements over time <ChevronRight size={16} />
            </button>
          )}
        </section>
        <section className="panel stack">
          <h2>Totals for {span} days</h2>
          <div className="metrics">
            {Object.entries(labels).map(([k, l]) => (
              <button
                key={k}
                onClick={() => {
                  choose(k);
                  set(null);
                  const heading = document.querySelector(".chartHead");
                  heading?.focus({ preventScroll: true });
                  heading?.scrollIntoView({ block: "start" });
                }}
                aria-pressed={key === k}
              >
                <small>{l}</small>
                <b>{format(tot[k], k)}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="between">
            <h2>
              {selected ? dateLabel(selected) : labels[key]} · {visible.length}{" "}
              {visible.length === 1 ? "entry" : "entries"}
            </h2>
            {selected && (
              <button className="link" onClick={() => set(null)}>
                All dates
              </button>
            )}
          </div>
          {Object.hasOwn(kinds, key) ? (
            <List
              ctx={ctx}
              items={visible}
              empty="No entries here yet. Choose another day or date range."
            />
          ) : visible.length ? (
            visible.map((r) => (
              <p key={r.id}>
                {dateLabel(r.at)} · {r.title}
              </p>
            ))
          ) : (
            <Empty>No records yet.</Empty>
          )}
        </section>
        {ctx.parent && (
          <LinkRow
            title="Add a household expense"
            icon={HandCoins}
            onClick={() => ctx.log("expense")}
          />
        )}
      </div>
    </>
  );
}
import { ActiveSleep } from "./sleep";
export function Health(ctx) {
  const [all, setAll] = useState(false);
  const [query, search] = useState("");
  const [category, filter] = useState("");
  const [reviewed, review] = useState(null);
  const p = ctx.child.profile,
    logs = ctx.records.filter((r) => healthKinds.includes(r.kind)),
    results = logs.filter(
      (r) => (!category || category === r.kind) && matchesHealth(r, query),
    ),
    observations = logs.filter((r) => r.kind === "observation"),
    checkups = ctx.records
      .filter(
        (r) =>
          pendingVisitOrReminder(r, ctx.today) &&
          (r.kind === "appointment" ||
            (r.kind === "reminder" && r.data.careType === "checkup")),
      )
      .sort((a, b) => a.at.localeCompare(b.at));
  const matchesProfile =
    ctx.parent &&
    !category &&
    query.trim() &&
    p.medical?.toLowerCase().includes(query.trim().toLowerCase());
  const version = JSON.stringify([
    ctx.child.id,
    ctx.child.revision,
    ctx.child.dob,
    ctx.child.name,
    p.medical,
    p.emergency,
    p.allergies,
    p.restrictions,
    logs.map((r) => r.revision),
  ]);
  const preview = reviewed !== null;
  const outdated = preview && reviewed !== version;
  useEffect(() => {
    if (ctx.parent && ["documents", "growth"].includes(ctx.focus)) {
      const target = document.querySelector(
        ctx.focus === "growth" ? ".growthPanel" : ".documents",
      );
      target?.scrollIntoView({ block: "start" });
      (ctx.focus === "documents"
        ? target
        : target?.querySelector("button")
      )?.focus({ preventScroll: true });
    }
  }, [ctx.parent, ctx.focus]);
  return (
    <>
      <Head
        title="Health journal"
        sub={ctx.child.name + " · " + ageLabel(ctx.months) + " old"}
      >
        <button
          className="btn secondary noPrint"
          aria-expanded={preview}
          onClick={() => review(preview ? null : version)}
        >
          {preview ? "Close preview" : "Review visit summary"}
        </button>
      </Head>
      {outdated && (
        <div className="panel stack noPrint" role="alert">
          The saved records changed. Refresh the preview before printing.
          <button className="btn secondary" onClick={() => review(version)}>
            Refresh preview
          </button>
        </div>
      )}
      <VisitSummary
        ctx={ctx}
        logs={logs}
        preview={preview}
        outdated={outdated}
      />
      <div className="stack healthJournal noPrint">
        <section className="emergencyInfo">
          <div className="between wrap">
            <h2>Emergency information</h2>
            <a href="tel:112" className="btn">
              India · Call 112
            </a>
          </div>
          <p>
            In an emergency, call{" "}
            <a href="https://www.mha.gov.in/index.php/nirbhayaerss-section">
              112 in India
            </a>{" "}
            or your local emergency services immediately. Don’t wait for a reply
            from Nora.
          </p>
          <div className="emergencyDetails">
            <p>
              <b>Allergies</b> · {p.allergies.join(", ") || "None recorded"}
            </p>
            {(ctx.parent || p.emergency) && (
              <p>
                <b>Emergency contact</b> · {p.emergency || "Not added"}{" "}
                {ctx.parent &&
                  p.emergency &&
                  (p.shareEmergency
                    ? " · Visible to caregivers"
                    : " · Parents only")}
              </p>
            )}
            <p>
              <b>Dietary restrictions</b> · {p.restrictions || "None recorded"}
            </p>
            {ctx.parent && (
              <p>
                <b>Care notes</b> · {p.medical || "None recorded"}
              </p>
            )}
          </div>
          {ctx.parent && (
            <button className="link" onClick={() => ctx.open("switch")}>
              Manage profile <ChevronRight size={16} />
            </button>
          )}
        </section>
        {!ctx.viewer && (
          <Actions
            ctx={ctx}
            items={
              ctx.parent
                ? [
                    "growth",
                    "observation",
                    "vaccine",
                    "appointment",
                    "reminder",
                  ]
                : ["appointment", "reminder"]
            }
          >
            {ctx.parent && !ctx.state.hosted && (
              <button
                onClick={() => {
                  const folder = document.querySelector(".documents");
                  folder?.scrollIntoView({ block: "start" });
                  folder?.focus({ preventScroll: true });
                }}
              >
                <FolderOpen size={15} />
                Documents
              </button>
            )}
          </Actions>
        )}
        <div className="pair topAlign">
          <div className="stack">
            {ctx.parent && <Growth ctx={ctx} />}
            <section className="panel">
              <h2>Records & visits</h2>
              <Field
                type="search"
                label="Search health records"
                placeholder="Notes, questions or YYYY-MM-DD"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  setAll(false);
                }}
              />
              <label className="field">
                Record type
                <select
                  value={category}
                  onChange={(e) => {
                    filter(e.target.value);
                    setAll(false);
                  }}
                >
                  <option value="">All records</option>
                  {healthKinds.filter(ctx.canRead).map((k) => (
                    <option key={k} value={k}>
                      {kinds[k]}
                    </option>
                  ))}
                </select>
              </label>
              {matchesProfile && (
                <p>
                  <b>Profile care notes</b> {p.medical}
                </p>
              )}
              {(!matchesProfile || results.length > 0) && (
                <List
                  ctx={ctx}
                  items={all ? results : results.slice(0, 4)}
                  empty={
                    query || category
                      ? "No matching records. Try another date or keyword."
                      : "Health entries for " +
                        ctx.child.name +
                        " will appear here."
                  }
                />
              )}
              {results.length > 4 && (
                <button
                  className="link"
                  aria-expanded={all}
                  onClick={() => setAll(!all)}
                >
                  {all
                    ? "Show recent records"
                    : "View all " + results.length + " records"}
                </button>
              )}
            </section>
          </div>
          <div className="stack">
            {ctx.parent && !ctx.state.hosted && <Documents ctx={ctx} />}
            <section className="panel stack">
              <div className="between wrap">
                <h2>Care reminders</h2>
                <button className="link" onClick={() => ctx.go("Calendar")}>
                  <CalendarDays size={17} />
                  Calendar
                </button>
              </div>
              {checkups.length > 0 && <List ctx={ctx} items={checkups} />}
              <p>
                Confirm dates with your clinician. Your family can see reminders
                in Nurtora. They won’t alert your phone.
              </p>
              {ctx.canWrite("reminder") && (
                <div className="checkupList">
                  {["Vaccination visit", "Dental check", "Vision check"].map(
                    (t) => (
                      <button
                        className="between"
                        key={t}
                        onClick={() =>
                          ctx.log("reminder", null, "", {
                            title: t,
                            careType: "checkup",
                          })
                        }
                      >
                        {t}
                        <Plus size={18} />
                      </button>
                    ),
                  )}
                </div>
              )}
              <a href="https://www.mohfw.gov.in/sites/default/files/Routine%20Immunization%20Manual%20For%20Health%20Workers.pdf#page=41">
                India’s national immunisation schedule · Ministry of Health
                (PDF)
              </a>
            </section>
            <section className="panel stack">
              <h2>For the next doctor’s visit</h2>
              <p>
                {ctx.parent ? "Save questions with your observations. " : ""}
                Choose Review visit summary above to check what you share.
              </p>
              {observations.map((r) => (
                <div key={r.id}>
                  <small>{dateLabel(r.at, true)}</small>
                  <p>
                    <b>{r.title}</b>
                  </p>
                  <p>
                    {[r.data.since, r.data.questions]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              ))}
              <small>
                This journal cannot diagnose symptoms or interpret growth
                measurements.
              </small>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}

function CategoryFields({ categories, setCategories }) {
  return (
    <fieldset className="categoryFields">
      <legend>Shared care categories</legend>
      <small>
        Profile basics, dietary restrictions, allergy information and
        family-shared emergency details are handled separately.
      </small>
      {Object.entries(careCategories).map(([id, info]) => (
        <label className="categoryOption" key={id}>
          <input
            type="checkbox"
            checked={categories.includes(id)}
            onChange={(e) =>
              setCategories(
                e.target.checked
                  ? [...categories, id]
                  : categories.filter((key) => key !== id),
              )
            }
          />
          {info.label}
        </label>
      ))}
      {!categories.length && (
        <small>
          Only profile and allowed safety information will be shared.
        </small>
      )}
    </fieldset>
  );
}
function ChildFields({ ctx, ids, select }) {
  return (
    <fieldset className="categoryFields">
      <legend>Children to share</legend>
      <label className="categoryOption allChildren">
        <input
          type="checkbox"
          checked={ids === null}
          onChange={(e) => select(e.target.checked ? null : [ctx.child.id])}
        />
        All current and future children
      </label>
      {ids !== null && (
        <>
          {ctx.state.children.map((c) => (
            <label className="categoryOption" key={c.id}>
              <input
                type="checkbox"
                checked={ids.includes(c.id)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...ids, c.id]
                      : ids.filter((id) => id !== c.id),
                  )
                }
              />
              {c.name}
            </label>
          ))}
          <small aria-live="polite">
            {ids.length
              ? "New children will stay private."
              : "Choose at least one child to continue."}
          </small>
        </>
      )}
    </fieldset>
  );
}

function childLabel(ctx, ids) {
  if (ids == null) return "All current and future children";
  return ctx.state.children
    .filter((c) => ids.includes(c.id))
    .map((c) => c.name)
    .join(", ");
}

function PendingInvitations({ ctx }) {
  const pending = ctx.state.family.invitations;
  if (!pending?.length) return null;
  return (
    <section className="panel stack pendingInvites">
      <h2>Pending invitations ({pending.length})</h2>
      <small>
        Codes work once for up to 24 hours. Cancel any code you no longer want
        someone to use.
      </small>
      {pending.map((i) => {
        const ref = i.id.slice(0, 6);
        const deadline = new Date(i.validUntil * 1000).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
          timeZone: "Asia/Kolkata",
        });
        return (
          <div key={i.id} className="pendingInvite">
            <b>
              {i.role} · #{ref}
            </b>
            <p>{childLabel(ctx, i.childIds)}</p>
            <small>
              {i.role === "parent"
                ? "Full parent access"
                : sharingLabel(i.categories)}
            </small>
            <small>
              Code expires {deadline} IST
              {i.expires
                ? " or when access ends on " +
                  i.expires +
                  ", whichever comes first"
                : ""}
            </small>
            <button
              className="link danger"
              aria-label={"Cancel invitation #" + ref}
              onClick={async () => {
                if (
                  confirm(
                    "Cancel invitation #" +
                      ref +
                      "? Its code will stop working immediately.",
                  ) &&
                  (await ctx.mutate("invitations/" + i.id, {}, "DELETE"))
                )
                  ctx.toast("Invitation cancelled");
              }}
            >
              Cancel invitation
            </button>
          </div>
        );
      })}
    </section>
  );
}

function Invite({ ctx, onClose }) {
  const [code, set] = useState(null),
    [ids, select] = useState([ctx.child.id]),
    [role, choose] = useState("caregiver"),
    [categories, setCategories] = useState(() => selectedCategories(null)),
    [busy, setBusy] = useState(false);
  return (
    <Modal title="Invite to your family" onClose={onClose}>
      {code && !ctx.state.family.invitations?.some((i) => i.id === code.id) ? (
        <p role="status">
          This invitation is no longer pending. Check Family to see who has
          joined.
        </p>
      ) : code ? (
        <div className="stack">
          <p>
            Share this code privately. It works once in Family for up to 24
            hours. To stop it early, cancel invitation #{code.id.slice(0, 6)} in
            Family.
          </p>
          <input aria-label="Invitation code" readOnly value={code.value} />
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code.value);
                ctx.toast("Copied");
              } catch {
                ctx.toast("Select the code to copy it manually.");
              }
            }}
          >
            <Copy size={17} />
            Copy code
          </button>
        </div>
      ) : (
        <form
          className="stack sharingForm"
          onSubmit={async (e) => {
            e.preventDefault();

            let expires = e.currentTarget.expires.value;
            setBusy(true);
            let r = await ctx.mutate("invite", {
              role,
              childIds: role === "parent" ? null : ids,
              expires: expires || null,
              categories:
                role === "parent" ? null : categoryPayload(categories),
            });
            setBusy(false);
            if (r)
              set({
                value: r.inviteCode,
                id: r.family.invitations[0]?.id,
              });
          }}
        >
          <Field
            label="Access level"
            options={["caregiver", "viewer", "parent"]}
            value={role}
            onChange={(e) => choose(e.target.value)}
          />
          <p>
            {
              {
                caregiver:
                  "Can view and contribute to selected care categories.",
                viewer: "Can view selected care categories.",
                parent:
                  "Can edit profiles, see health details and manage care.",
              }[role]
            }{" "}
            {role === "parent" && "Parents have access to all children. "}Nora
            chats, memories and wellbeing entries stay private.
          </p>
          {role !== "parent" && (
            <ChildFields ctx={ctx} ids={ids} select={select} />
          )}
          {role !== "parent" && (
            <CategoryFields
              categories={categories}
              setCategories={setCategories}
            />
          )}
          <Field
            name="expires"
            min={ctx.today}
            type="date"
            label="Access ends (optional)"
          />
          <button
            className="btn"
            disabled={busy || (role !== "parent" && ids?.length === 0)}
          >
            {busy ? "Generating…" : "Generate invite code"}
          </button>
        </form>
      )}
    </Modal>
  );
}

function EditAccess({ ctx, member, onClose }) {
  const [ids, select] = useState(member.childIds);
  const [categories, setCategories] = useState(() =>
    selectedCategories(member.categories),
  );
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const result = await ctx.mutate(
      "members/" + member.id + "/access",
      {
        childIds: ids,
        categories: categoryPayload(categories),
        revision: member.revision,
      },
      "PATCH",
    );
    setBusy(false);
    if (result) {
      ctx.toast("Sharing permissions updated");
      onClose();
    }
  }
  return (
    <Modal title={"Sharing with " + member.name} onClose={onClose}>
      <form className="stack sharingForm" onSubmit={submit}>
        <p>
          {member.role === "viewer"
            ? "Can view selected records."
            : "Can view and contribute to selected care categories."}{" "}
          {member.expires && "Access ends on " + member.expires + "."}
        </p>
        <ChildFields ctx={ctx} ids={ids} select={select} />
        <CategoryFields categories={categories} setCategories={setCategories} />
        <button className="btn" disabled={busy || ids?.length === 0}>
          {busy ? "Saving…" : "Save access"}
        </button>
      </form>
    </Modal>
  );
}
function HandoverNote({ ctx }) {
  const saved = ctx.state.handovers.find((h) => h.childId === ctx.child.id);
  const revision = saved?.revision ?? null;
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changed = draft && draft.revision !== revision;
  async function submit(e) {
    e.preventDefault();
    if (busy || changed) return;
    setBusy(true);
    setError("");
    const result = await ctx.mutate(
      "handover",
      { childId: ctx.child.id, text: draft.text, revision: draft.revision },
      "POST",
      undefined,
      (e) =>
        setError(
          e.status === 409
            ? ""
            : "Save unconfirmed. Keep this draft open and try again when connected.",
        ),
    );
    setBusy(false);
    if (result) {
      setDraft(null);
      ctx.toast("Handover saved");
    }
  }
  return (
    <div className="stack handoverNote">
      <h3>Handover note</h3>
      <div aria-live="polite">
        {saved?.text ? (
          <p>{saved.text}</p>
        ) : (
          <p>No handover note for {ctx.child.name} yet.</p>
        )}
        {saved && (
          <small>
            {saved.text ? "Updated" : "Cleared"} by {saved.author} ·{" "}
            {dateLabel(saved.at, true)} · {clock(saved.at)} IST
          </small>
        )}
      </div>
      {ctx.canWrite("task") &&
        (!draft ? (
          <button
            className="btn secondary"
            onClick={() => setDraft({ revision, text: saved?.text || "" })}
          >
            {saved?.text ? "Edit handover" : "Add handover"}
          </button>
        ) : (
          <form className="stack noPrint" onSubmit={submit}>
            <small>
              Everyone with Schedule &amp; handover access for {ctx.child.name}{" "}
              can read this note. Leave out private details.
            </small>
            <Field
              area
              rows={4}
              autoFocus
              label="Your handover note"
              maxLength={1200}
              value={draft.text}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            />
            {changed && (
              <div role="alert" className="stack">
                <p>
                  The note changed while you were editing. Your draft is still
                  here. Compare it with the latest note above before saving.
                </p>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setDraft({ ...draft, revision });
                    setError("");
                  }}
                >
                  I reviewed the latest note
                </button>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="row wrap">
              <button
                className="btn"
                disabled={
                  busy || changed || draft.text.trim() === (saved?.text || "")
                }
              >
                {busy
                  ? "Saving..."
                  : draft.text.trim()
                    ? "Save handover"
                    : "Clear handover"}
              </button>
              <button
                className="link"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setDraft(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ))}
    </div>
  );
}

export function Family(ctx) {
  const [action, set] = useState(""),
    [editingMember, editMember] = useState(null),
    {
      state: { family, user },
      go,
      records,
      child,
      today,
      log,
      owner,
      viewer,
      parent,
    } = ctx;
  const tot = summary(
    records.filter((r) => r.at.startsWith(today) && r.at <= ctx.minute),
  );
  const { recent, pending } = handoverItems(records, ctx.minute);
  const [expanded, expand] = useState(false);
  return (
    <>
      <Head
        title={family.name || "My family"}
        sub={
          user.demo
            ? "Fictional demo family · Use sample data only"
            : "Shared care for " + child.name
        }
      >
        {owner && <Add onClick={() => set("invite")}>Invite caregiver</Add>}
      </Head>
      <div className="pair topAlign familyOverview">
        <div className="stack">
          <section className="panel">
            <div className="between">
              <h2>Child profiles</h2>
              <button className="link" onClick={() => ctx.open("switch")}>
                {parent ? "Manage" : "Switch"}
              </button>
            </div>
            {ctx.state.children.map((c) => (
              <LinkRow
                key={c.id}
                icon={() => <Avatar person={c} demo={user.demo} />}
                title={c.name}
                sub={
                  c.id === child.id ? "Current profile" : "Switch to this child"
                }
                onClick={() => {
                  ctx.select(c.id);
                  go("Home");
                }}
              />
            ))}
          </section>
          {owner && <PendingInvitations ctx={ctx} />}
          <section className="panel stack">
            <h2>Family members</h2>
            {family.members.map((m) => (
              <div key={m.id} className="between">
                <div>
                  <b>
                    {m.name}
                    {m.id === user.id ? " (you)" : ""}
                  </b>
                  <p className="muted">
                    {m.role}
                    {" · " + childLabel(ctx, m.childIds)}
                    {m.expires ? " · through " + m.expires : ""}
                  </p>
                  {["caregiver", "viewer"].includes(m.role) &&
                    (owner || m.id === user.id) && (
                      <small className="memberCategories">
                        {sharingLabel(m.categories)}
                      </small>
                    )}
                </div>
                {owner && m.id !== user.id && (
                  <div className="memberActions">
                    {["caregiver", "viewer"].includes(m.role) && (
                      <button
                        className="link"
                        aria-label={"Edit access for " + m.name}
                        onClick={() => editMember(m)}
                      >
                        Edit access
                      </button>
                    )}
                    <button
                      className="link danger"
                      onClick={() => {
                        if (confirm("Revoke access now?"))
                          ctx.mutate(
                            "members/" + m.id + "?revision=" + m.revision,
                            {},
                            "DELETE",
                          );
                      }}
                    >
                      Revoke
                    </button>
                  </div>
                )}
              </div>
            ))}
            {owner ? (
              <details>
                <summary>Join another family</summary>
                <Join ctx={ctx} />
              </details>
            ) : (
              <button
                className="link danger"
                onClick={async () => {
                  if (
                    confirm("Leave this family?") &&
                    (await ctx.mutate("leave", {}))
                  )
                    go("Home");
                }}
              >
                Leave family
              </button>
            )}
          </section>
          {ctx.canRead("announcement") && (
            <section className="panel">
              <div className="between">
                <h2>Announcements</h2>
                {ctx.canWrite("announcement") && (
                  <button className="link" onClick={() => log("announcement")}>
                    Add post
                  </button>
                )}
              </div>
              <List
                ctx={ctx}
                empty="Messages for everyone who shares care will appear here."
                items={records.filter((r) => r.kind === "announcement")}
              />
            </section>
          )}
          <section className="panel">
            {[
              ["Wellbeing", Flower2],
              ["Experts", Stethoscope],
              ["Subscription", HandCoins],
              ["Settings", Settings],
            ].map(([title, icon]) => (
              <LinkRow
                key={title}
                icon={icon}
                title={title}
                onClick={() => go(title)}
              />
            ))}
          </section>
        </div>
        <div className="stack">
          <section className="panel stack handover">
            <div className="between">
              <h2>Today’s handover</h2>
              <Print />
            </div>
            {ctx.timer && <ActiveSleep ctx={ctx} />}
            <p>
              {child.name} ·{" "}
              {[
                ctx.canRead("feed") && tot.feed + " feeds",
                ctx.canRead("sleep") && duration(tot.sleep) + " of sleep",
                ctx.canRead("diaper") && tot.diaper + " diaper changes",
              ]
                .filter(Boolean)
                .join(" · ") || "No daily care categories shared"}
            </p>
            {ctx.canRead("task") && <HandoverNote ctx={ctx} />}
            <h3>Recent care in the last 24 hours</h3>
            {!recent.length && (
              <Empty>No recent care entries shared with you.</Empty>
            )}
            {recent.map((r) => (
              <div key={r.id} className="row">
                <Badge kind={r.kind} />
                <div className="grow">
                  <b>{r.title}</b>
                  <br />
                  <small>
                    {r.at.startsWith(today) ? "Today" : "Yesterday"} at{" "}
                    {clock(r.at)} · {r.author}
                  </small>
                </div>
              </div>
            ))}
            {ctx.canRead("task") && (
              <>
                <h3>Pending tasks, reminders &amp; visits</h3>
                <List
                  ctx={ctx}
                  items={
                    expanded ? pending : handoverPreview(pending, ctx.minute)
                  }
                  empty="No upcoming plans or open reminders."
                />
                {pending.length > 5 && (
                  <button
                    className="link noPrint"
                    aria-expanded={expanded}
                    onClick={() => expand(!expanded)}
                  >
                    {expanded
                      ? "Show fewer"
                      : "Show all " + pending.length + " plans"}
                  </button>
                )}
                <LinkRow
                  title="Family calendar"
                  icon={CalendarDays}
                  onClick={() => go("Calendar")}
                />
              </>
            )}
          </section>
          {parent && (
            <section className="panel stack">
              <h2>Little moments</h2>
              <Actions ctx={ctx} items={["journal", "milestone", "expense"]} />
              <List
                ctx={ctx}
                items={records
                  .filter((r) =>
                    ["milestone", "journal", "expense"].includes(r.kind),
                  )
                  .slice(0, 6)}
                empty="Collect memories and milestones here."
              />
            </section>
          )}
          <LinkRow
            title="Check conflicting advice"
            sub="Explore a claim together"
            icon={MessageCircleHeart}
            onClick={() => go("Myth checker")}
          />
        </div>
      </div>
      {action === "invite" && <Invite ctx={ctx} onClose={() => set("")} />}
      {editingMember && (
        <EditAccess
          ctx={ctx}
          member={editingMember}
          onClose={() => editMember(null)}
        />
      )}
    </>
  );
}
export function Wellbeing(ctx) {
  const [prompt, set] = useState(0);
  const ideas = [
    "Pick one thing that can wait until tomorrow. Who could help with another?",
    "Name one moment today that felt like your own. How could you make room for it again?",
    "Try asking your partner, “Can you take over one task while I take a break?”",
  ];
  return (
    <>
      <Head
        title="A moment for you"
        sub={ctx.state.user.name.split(" ")[0] + ", how are you feeling today?"}
      />
      <div className="pair topAlign">
        <div className="panel stack">
          <h2>Private check-in</h2>
          <p>
            Only you can see these entries in Nurtora. There’s no score to keep
            up with.
          </p>
          <Add onClick={() => ctx.log("wellbeing")}>Check in</Add>
          <List
            ctx={ctx}
            empty="Your private check-ins will appear here whenever you’re ready."
            items={ctx.records.filter((r) => r.kind === "wellbeing")}
          />
        </div>
        <div className="panel stack reflection">
          <div className="row">
            <div>
              <h2>A small pause</h2>
              <p key={prompt} aria-live="polite" className="fade">
                {ideas[prompt]}
              </p>
            </div>
            <img alt="" width="142" src="/pause.webp" />
          </div>
          <button
            className="link"
            onClick={() => set((prompt + 1) % ideas.length)}
          >
            Another reflection
          </button>
          {ctx.canWrite("task") && (
            <button
              className="btn secondary"
              onClick={() =>
                ctx.log("task", null, undefined, { title: "A break for me" })
              }
            >
              Plan a break together
            </button>
          )}
          <small>
            If you’re struggling, consider speaking to a trusted person or a
            qualified mental health professional. For immediate danger, contact
            emergency services.
          </small>
        </div>
      </div>
    </>
  );
}
