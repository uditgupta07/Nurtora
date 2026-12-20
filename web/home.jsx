import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  ChevronRight,
  Plus,
  Leaf,
  MoonStar,
  CalendarDays,
  History,
  Lightbulb,
  Heart,
  ShieldCheck,
} from "lucide-react";
import { Badge, Toggle, Done, Empty, List, LinkRow, Modal } from "./ui";
import { nextStep, routineWindow } from "./planning.mjs";
import { ActiveSleep } from "./sleep";
import { NoraMark } from "./mark";
import { dayMeals, dayPlay } from "./library";
import {
  ageLabel,
  kinds,
  clock,
  now,
  summary,
  duration,
  move,
} from "./model.mjs";

const quick = ["feed", "sleep", "diaper", "activity", "mood", "growth", "note"];
function Routine({ ctx, meals, activity, at }) {
  const { today, records, go, log, viewer, low } = ctx;
  const [expanded, set] = useState(false);
  let rows = records
    .filter((r) => r.kind === "task" && r.at.startsWith(today))
    .reverse();
  const samples = [
    ["09:00", "Morning check-in", "mood", "How is everyone feeling?"],
    ["11:00", activity.title, "activity", activity.minutes + " min together"],
    [
      "13:00",
      "Lunch break",
      "feed",
      meals.find((m) => m.slot === "Lunch")?.title ||
        "Follow your family’s plan",
    ],
    [
      "19:00",
      "Wind down",
      "sleep",
      ctx.child.profile.sleep || "A quiet story together",
    ],
  ];
  const preview = !rows.length;
  if (preview)
    rows = samples.map(([hr, title, icon, subtitle]) => ({
      at: today + "T" + hr,
      title,
      data: { icon, subtitle, mealSlot: icon === "feed" ? "Lunch" : "" },
    }));
  const done = rows.filter((r) => r.data.done).length;
  const { display, next } = routineWindow(rows, at, low && !expanded);
  const [pending, busy] = useState(false);
  async function add() {
    busy(true);
    if (await ctx.plan(today, rows)) ctx.toast("Routine added");
    busy(false);
  }
  return (
    <section className="panel routine">
      <div className="between">
        <h2>Today’s routine</h2>
        <button className="link" onClick={() => go("Calendar")}>
          Calendar <ChevronRight size={16} />
        </button>
      </div>
      {preview ? (
        <p className="muted">A sample plan. Pick times that work for you.</p>
      ) : (
        <div className="row progress">
          <div className="track" aria-hidden="true">
            <i style={{ width: (100 * done) / rows.length + "%" }} />
          </div>
          <small>
            {done} of {rows.length} done
          </small>
        </div>
      )}
      {display.length === 0 && (
        <Empty>All done for now. Take a breather.</Empty>
      )}
      {display.map((r, i) => (
        <div
          key={r.id || r.at}
          className={
            "routineItem" +
            (r.data.done
              ? " finished"
              : r === next && !preview
                ? " nextTask"
                : "")
          }
        >
          <time>{clock(r.at)}</time>
          <button
            disabled={preview}
            onClick={() => log("task", r)}
            className="row grow"
          >
            <Badge kind={r.data.icon || "task"} />
            <span>
              <b>{r.title}</b>
              {next === r && !preview && <em>Up next</em>}
              <small>
                {[r.data.subtitle, r.data.assignee].filter(Boolean).join(" · ")}
              </small>
            </span>
          </button>
          {!preview && <Done r={r} ctx={ctx} />}
        </div>
      ))}
      <div className="between routineFooter">
        {ctx.canWrite("task") && (
          <button
            className="link"
            disabled={pending}
            onClick={preview ? add : () => log("task")}
          >
            <Plus size={17} />
            {preview ? "Use this plan" : "Add to routine"}
          </button>
        )}
        {low && (
          <button className="link" onClick={() => set(!expanded)}>
            {expanded ? "Show less" : "View all"}
          </button>
        )}
      </div>
    </section>
  );
}
function AskBox({ go, child, months }) {
  const question =
    months < 24
      ? "How can we make naps easier?"
      : "What can we play together today?";
  const [q, set] = useState("");
  return (
    <section className="noraPanel">
      <div className="row">
        <NoraMark size={43} />
        <div>
          <h2>Ask Nora</h2>
          <span>AI help with everyday questions</span>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go("Ask AI", q.trim() ? { send: q.trim() } : undefined);
        }}
        className="compose"
      >
        <input
          aria-label="Ask Nora"
          maxLength={1000}
          placeholder={"Ask about " + child.name + "…"}
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label="Open Nora">
          <ArrowUp size={19} />
        </button>
      </form>
      <button
        className="prompt"
        onClick={() => go("Ask AI", { send: question })}
      >
        {question} <ChevronRight size={15} />
      </button>
    </section>
  );
}
export function Home(ctx) {
  const [help, setHelp] = useState(false);
  const { child, go, state, log, records, today, months, low, prefs, viewer } =
    ctx;
  const [at, setAt] = useState(now);
  useEffect(() => {
    const update = () => setAt(now());
    const clockTick = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(clockTick);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const hour = Number(at.slice(11, 13)),
    greeting = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const entries = records.filter((r) => r.at.startsWith(today)),
    totals = summary(entries);
  const week = summary(
    records.filter(
      (r) => r.at.slice(0, 10) >= move(today, -6) && r.at.slice(0, 10) <= today,
    ),
  );
  const meals = dayMeals(ctx),
    activity = dayPlay(ctx),
    meal =
      meals.find(
        (m) =>
          m.slot === (hour < 10 ? "Breakfast" : hour < 15 ? "Lunch" : "Dinner"),
      ) || meals[0];
  const upcoming = records
    .filter(
      (r) =>
        ["reminder", "appointment", "booking"].includes(r.kind) &&
        !r.data.done &&
        r.at.slice(0, 10) >= today,
    )
    .reverse()
    .slice(0, 3);
  const tips = [
    "Pause after a sound or a look. Give " +
      child.name +
      " time to answer in their own way.",
    "Try singing the same short song in two languages during a familiar routine.",
    "Name something you can see on a walk together. Follow what catches " +
      child.name +
      "’s attention.",
  ];
  const suggestion = nextStep(ctx, activity, at);
  return (
    <div className="home">
      <section className="hero">
        <svg
          aria-hidden="true"
          className="meadow"
          viewBox="0 0 900 170"
          preserveAspectRatio="none"
        >
          <path
            d="M0 170 Q110 122 200 141 T440 123 Q684 20 900 66 V170Z"
            fill="currentColor"
          />
          <path
            d="M240 170 Q380 126 530 145 T733 116 Q824 71 900 86 V170Z"
            fill="currentColor"
          />
        </svg>
        <img
          fetchPriority="high"
          src="/family.webp"
          className="heroArt"
          alt=""
        />
        <div className="welcome">
          <h1>
            Good {greeting},{" "}
            <span>
              <em>{state.user.name.trim().split(/\s+/)[0]}</em>{" "}
              {hour >= 18 || hour < 5 ? (
                <MoonStar className="sun" />
              ) : (
                <svg className="sun" viewBox="0 0 40 40" aria-hidden="true">
                  <path d="M10 21C9 9 29 6 30 20S11 35 10 21Z" />
                  <path
                    fill="none"
                    strokeLinecap="round"
                    d="M20 2l.3 5M8 7l3 3.8M2 21l5-1M8 33l3.5-4M21 38l-.3-5.3M34 32l-4-3M38 19l-5 1M32 6l-3 4"
                  />
                </svg>
              )}
            </span>
          </h1>
          <p>
            {low ? (
              <>
                A lighter day with <strong>{child.name}</strong>
              </>
            ) : (
              <>
                <strong>{child.name}</strong> · {ageLabel(months)} old
              </>
            )}
          </p>
          <div className="heroActions">
            <button className="btn nowLink" onClick={() => setHelp(true)}>
              What can I do now? <ArrowRight size={16} />
            </button>
            <Toggle
              label={
                <>
                  <Leaf size={17} /> Low energy day
                </>
              }
              on={low}
              onChange={(v) => prefs({ lowDay: v ? today : "" })}
            />
          </div>
        </div>
      </section>
      {ctx.timer && <ActiveSleep ctx={ctx} />}
      <div className="between quickHead">
        <h2>{viewer ? "Care history" : "Quick log"}</h2>
        <button className="link" onClick={() => go("History")}>
          <History size={17} />
          View history
        </button>
      </div>
      <div className="quick">
        {quick.filter(ctx.canRead).map((k) => (
          <button key={k} onClick={() => (viewer ? go("History", k) : log(k))}>
            <Badge kind={k} size={25} />
            {kinds[k]}
          </button>
        ))}
      </div>
      {help && (
        <Modal title="One thing for now" onClose={() => setHelp(false)}>
          <div className="stack">
            <h3>
              {suggestion.r
                ? clock(suggestion.r.at) + " · " + suggestion.r.title
                : activity.title}
            </h3>
            <p>
              {suggestion.r?.data.subtitle ||
                suggestion.r?.data.note ||
                (!suggestion.r ? activity.minutes + " minutes together" : "")}
            </p>
            <p className="muted">{suggestion.why}</p>
            <button
              className="btn"
              onClick={() => {
                setHelp(false);
                if (suggestion.r) log(suggestion.r.kind, suggestion.r);
                else go("Development", activity.id);
              }}
            >
              {suggestion.r ? "View plan" : "Try this activity"}
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      <div className="homeGrid">
        {ctx.canRead("task") && (
          <Routine ctx={ctx} meals={meals} activity={activity} at={at} />
        )}
        <div className="stack asideCards">
          <section className="panel totals">
            <div className="between">
              <h2>Today so far</h2>
              <button className="link" onClick={() => go("Reports")}>
                Reports <ChevronRight size={16} />
              </button>
            </div>
            {["feed", "sleep", "diaper"].some(ctx.canRead) &&
              !totals.feed &&
              !totals.sleep &&
              !totals.diaper && (
                <small className="summaryHint">
                  Shared care entries will appear here as they are logged.
                </small>
              )}
            <div className="row stats">
              {["feed", "sleep", "diaper"].filter(ctx.canRead).map((k) => (
                <button key={k} onClick={() => go("History", k)}>
                  <Badge kind={k} />
                  <b>{k === "sleep" ? duration(totals[k]) : totals[k]}</b>
                  <small>
                    {{ feed: "Feeds", sleep: "Sleep", diaper: "Diapers" }[k]}
                  </small>
                </button>
              ))}
              {!["feed", "sleep", "diaper"].some(ctx.canRead) && (
                <small>No daily care totals shared.</small>
              )}
            </div>
          </section>
          <AskBox go={go} child={child} months={months} />
        </div>
      </div>
      {!low && (
        <>
          <div className="between quickHead">
            <h2>Picked for {child.name}</h2>
            <span className="muted">{ageLabel(months)} old</span>
          </div>
          <div className="pair picks">
            {[meal, activity].map((x, i) => (
              <button
                key={i}
                className="pick"
                onClick={() => go(i ? "Development" : "Nutrition", x?.id)}
              >
                <span>
                  <small>
                    {i
                      ? "Play together"
                      : !x
                        ? "Nutrition"
                        : x.published
                          ? "Published meal"
                          : "Sample meal · pending review"}
                  </small>
                  <h2>{x?.title || "Open meal planner"}</h2>
                  <span className="link">
                    {x ? x.minutes + " min" : "Preferences"}
                    <ArrowRight size={16} />
                  </span>
                </span>
                <img src={i ? "/play.webp" : "/bowl.webp"} alt="" />
              </button>
            ))}
          </div>
        </>
      )}
      <div className="pair bottomGrid">
        {ctx.canRead("task") && (
          <section className="panel">
            <div className="between">
              <h2>Coming up</h2>
              <button className="link" onClick={() => go("Calendar")}>
                Calendar <ChevronRight size={16} />
              </button>
            </div>
            <List
              items={upcoming}
              ctx={ctx}
              empty="Nothing coming up. Add a reminder or visit in Calendar."
            />
          </section>
        )}
        <section className="panel">
          <div className="row">
            <Lightbulb size={20} />
            <h2>Tip of the day</h2>
          </div>
          <p>
            {months > 36
              ? "Ask about one thing that surprised them today. Listen before offering a solution."
              : tips[Number(today.slice(-2)) % 3]}
          </p>
          <LinkRow
            icon={Heart}
            title="Learn together"
            sub="Explore a screen-free activity"
            onClick={() => go("Learning")}
          />
        </section>
      </div>
      <LinkRow
        icon={CalendarDays}
        title="The last seven days"
        sub={
          [
            ctx.canRead("feed") && week.feed + " feeds",
            ctx.canRead("activity") && week.activity + " activities",
            ctx.canRead("sleep") && duration(week.sleep) + " of sleep logged",
          ]
            .filter(Boolean)
            .join(" · ") || "No care totals shared"
        }
        onClick={() => go("Reports")}
      />
      <LinkRow
        icon={ShieldCheck}
        title="Safety & emergency contacts"
        sub="India emergency number 112"
        onClick={() => go("Health")}
      />
    </div>
  );
}
