"use client";

import React, { useState } from "react";
import {
  Apple,
  Baby,
  CalendarDays,
  Check,
  ChevronRight,
  Footprints,
  Heart,
  MessageCircle,
  ShieldCheck,
  Smile,
  Star,
  Users,
} from "lucide-react";
import { Field, Head, Modal, Pending, VisitReminder } from "./ui";
import { activeVisit } from "./reminders.mjs";
import { clock, dateLabel, move, now } from "./model.mjs";

// Synthetic directory. These are fictional service roles, never credentialed individuals.
const experts = [
  [
    "baby",
    "Paediatrician",
    Baby,
    "General care routines and questions to bring to a check-up.",
    "English · Hindi",
    ["09:00", "11:30", "15:00"],
  ],
  [
    "food",
    "Paediatric dietitian",
    Apple,
    "Complementary feeding, family meals and food preferences.",
    "English · Tamil",
    ["10:00", "12:00", "17:00"],
  ],
  [
    "emotions",
    "Child psychologist",
    Heart,
    "Transitions, feelings and family communication.",
    "Hindi · Marathi",
    ["09:30", "14:00", "16:30"],
  ],
  [
    "movement",
    "Development specialist",
    Footprints,
    "Everyday movement, interaction and play.",
    "English · Hindi",
    ["11:00", "15:30", "17:30"],
  ],
  [
    "family",
    "Parenting educator",
    Users,
    "Shared responsibilities, routines and family boundaries.",
    "English · Kannada",
    ["10:30", "13:30", "16:00"],
  ],
  [
    "language",
    "Speech therapist",
    MessageCircle,
    "Questions about language, sound and communication.",
    "English · Bengali",
    ["10:00", "12:30", "16:30"],
  ],
].map(([id, title, Icon, about, languages, hours]) => ({
  id,
  title,
  Icon,
  about,
  languages,
  hours,
}));

const decide = (ctx, booking, action, extra = {}) =>
  ctx.mutate(
    "bookings/" + booking.id,
    { action, revision: booking.revision, ...extra },
    "PATCH",
  );
function Schedule({ ctx, expert, booking, close }) {
  const [day, setDay] = useState(
    booking?.at.slice(0, 10) || move(ctx.today, 1),
  );
  const [time, setTime] = useState(booking?.at.slice(11, 16) || "");
  const [topic, setTopic] = useState(booking?.data.topic || "");
  const [lead, setLead] = useState(-1);
  const occupied = ctx.state.records.filter(
    (r) =>
      r.kind === "booking" &&
      activeVisit(r) &&
      (r.childId === ctx.child.id || r.data.expert === expert.id),
  );
  const slots = expert.hours.filter(
    (hour) =>
      !occupied.some((r) =>
        [r.at, r.data.proposed].includes(day + "T" + hour),
      ) && day + "T" + hour > now(),
  );
  const at = day + "T" + time;
  async function reserve() {
    if (!slots.includes(time) || at <= now()) {
      ctx.toast("Please choose a future slot");
      return;
    }
    const data = {
      expert: expert.id,
      topic: topic.trim(),
      demo: true,
      remindBefore: lead,
    };
    const result = booking
      ? await decide(ctx, booking, "request", { at })
      : await ctx.save(
          "booking",
          "Simulated booking · " + expert.title,
          data,
          at,
        );
    if (result) {
      close();
      ctx.toast("Simulated request saved");
    }
  }
  return (
    <Modal title={expert.title} onClose={close}>
      <div className="stack commercial">
        <strong>Demo profile · Simulated booking</strong>
        <p>
          {expert.about} {expert.languages}
        </p>
        <p className="commercial-note">
          Local scheduling demo only. No professional is contacted, no call will
          take place and there is no charge.
        </p>
        <h3>Sample availability · IST</h3>
        <div className="commercial-dates">
          {Array.from({ length: 7 }, (_, i) => move(ctx.today, i + 1)).map(
            (d) => (
              <button
                key={d}
                aria-pressed={day === d}
                onClick={() => {
                  setDay(d);
                  setTime("");
                }}
              >
                {dateLabel(d)}
              </button>
            ),
          )}
        </div>
        <strong>{dateLabel(day, true)}</strong>
        <div className="commercial-dates">
          {slots.length ? (
            slots.map((hour) => (
              <button
                key={hour}
                aria-pressed={time === hour}
                onClick={() => setTime(hour)}
              >
                {clock(day + "T" + hour)}
              </button>
            ))
          ) : (
            <small>No slots left on this date. Pick another day.</small>
          )}
        </div>
        {!booking && <VisitReminder value={lead} onChange={setLead} />}
        {!booking && (
          <Field
            label="Question for your visit (optional)"
            area
            maxLength={300}
            placeholder="Use a fictional example"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
        )}
        <Pending disabled={!slots.includes(time)} onClick={reserve}>
          {booking ? "Request different time" : "Request demo slot"}
        </Pending>
      </div>
    </Modal>
  );
}
function Visit({ ctx, booking, choose }) {
  const expert = experts.find((item) => item.id === booking.data.expert);
  const status = booking.data.status || "requested";
  const [feedback, setFeedback] = useState(booking.data.feedback || "");
  const [cancel, setCancel] = useState(false);
  return (
    <div className="commercial-visit">
      <h3>{booking.title}</h3>
      <strong>Simulated booking · {status}</strong>
      {status === "reschedule proposed" && (
        <div className="stack">
          <p>
            Proposed time: {dateLabel(booking.data.proposed, true)} at{" "}
            {clock(booking.data.proposed)} IST. Your calendar stays at the
            original time until you accept.
          </p>
          <Pending onClick={() => decide(ctx, booking, "confirm")}>
            Accept proposed time
          </Pending>
        </div>
      )}
      <p>
        {dateLabel(booking.at, true)} · {clock(booking.at)} IST
      </p>
      {booking.data.topic && <small>{String(booking.data.topic)}</small>}
      {status === "completed" ? (
        <div className="stack">
          <Field
            label="How was the booking demo?"
            area
            maxLength={300}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
          <Pending
            className="link"
            disabled={!feedback.trim() || feedback === booking.data.feedback}
            onClick={async () => {
              if (
                await decide(ctx, booking, "feedback", {
                  feedback: feedback.trim(),
                })
              ) {
                setFeedback(feedback.trim());
                ctx.toast("Demo feedback saved locally");
              }
            }}
          >
            {booking.data.feedback === feedback
              ? "Feedback saved"
              : "Save local feedback"}
          </Pending>
        </div>
      ) : !activeVisit(booking) ? null : cancel ? (
        <div className="row">
          <Pending
            className="link danger"
            onClick={async () => {
              if (await decide(ctx, booking, "cancel"))
                ctx.toast("Demo booking cancelled");
            }}
          >
            Confirm cancellation
          </Pending>
          <button className="link" onClick={() => setCancel(false)}>
            Keep booking
          </button>
        </div>
      ) : (
        <div className="row">
          {expert && (
            <button
              className="link"
              onClick={() => choose({ expert, booking })}
            >
              Reschedule
            </button>
          )}
          <button className="link danger" onClick={() => setCancel(true)}>
            Cancel booking
          </button>
        </div>
      )}
    </div>
  );
}
export function Experts(ctx) {
  const [slot, choose] = useState(null);
  const bookings = ctx.records
    .filter((r) => r.kind === "booking")
    .sort((a, b) => a.at.localeCompare(b.at));
  const upcoming = bookings.filter(activeVisit);
  const history = bookings.filter((r) => !activeVisit(r)).reverse();
  return (
    <div className="commercial">
      <Head
        title="Expert consultations"
        sub={"Plan a visit for " + ctx.child.name}
      />
      <p className="commercial-note">
        Demo profiles and simulated bookings only. No request reaches a
        professional and no consultation takes place. For immediate danger, call
        local emergency services, including <a href="tel:112">112 in India</a>.
      </p>
      {ctx.parent && upcoming.length > 0 && (
        <section className="panel">
          <div className="between">
            <h2>Open simulated bookings</h2>
            <button className="link" onClick={() => ctx.go("Calendar")}>
              <CalendarDays size={17} />
              Calendar
            </button>
          </div>
          {upcoming.map((booking) => (
            <Visit key={booking.id} {...{ ctx, booking, choose }} />
          ))}
        </section>
      )}
      <h2>Browse demo profiles</h2>
      {!ctx.parent && <p>Parents and family owners can schedule a demo.</p>}
      <div className="commercial-grid">
        {experts.map((expert) => (
          <section key={expert.id} className="panel">
            <span className="commercial-icon">
              <expert.Icon size={23} />
            </span>
            <h3>{expert.title}</h3>
            <small>Demo profile · {expert.languages}</small>
            <p>Format · Simulated video appointment</p>
            <small>Sample times in India · {expert.hours.join(", ")}</small>
            <p>{expert.about}</p>
            {ctx.parent && (
              <button className="link" onClick={() => choose({ expert })}>
                View times <ChevronRight size={17} />
              </button>
            )}
          </section>
        ))}
      </div>
      {ctx.parent && history.length > 0 && (
        <section className="panel">
          <h2>Past demo bookings</h2>
          {history.map((booking) => (
            <Visit key={booking.id} {...{ ctx, booking, choose }} />
          ))}
        </section>
      )}
      {slot && <Schedule {...slot} ctx={ctx} close={() => choose(null)} />}
    </div>
  );
}

// Public pricing experiment. Actual payment amounts must always come from a billing server.
function price(value, fallback) {
  const rupees = Number(value);
  return Number.isInteger(rupees) && rupees > 0 && rupees < 100000
    ? rupees
    : fallback;
}
const plans = [
  {
    plan: "Free",
    Icon: Smile,
    monthly: 0,
    benefits: [
      "Basic profile and daily tracking",
      "Basic meal and play ideas",
      "Limited routine conversations",
    ],
  },
  {
    plan: "Premium",
    Icon: Star,
    monthly: price(process.env.NEXT_PUBLIC_PREMIUM_INR, 199),
    benefits: [
      "More conversations with Nora",
      "Weekly meals and grocery lists",
      "Learning library and detailed reports",
    ],
  },
  {
    plan: "Family",
    Icon: Users,
    monthly: price(process.env.NEXT_PUBLIC_FAMILY_INR, 399),
    benefits: [
      "All Premium features",
      "Multiple children and caregivers",
      "Shared schedules and family tools",
    ],
  },
];
function amount(plan, cycle, coupon) {
  const base = plan.monthly * (cycle === "annual" ? 10 : 1);
  const charge = coupon === "GROW20" ? Math.round(base * 80) / 100 : base;
  return "₹" + charge.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
function ConfirmPlan({ ctx, plan, cycle, close, usedTrial, initialRevision }) {
  const current = ctx.state.subscription;
  const [revision, review] = useState(initialRevision);
  const stale = revision !== current.revision;
  const [code, setCode] = useState("");
  const [trial, setTrial] = useState(false);
  const coupon = code.trim().toUpperCase();
  const invalid = coupon !== "" && coupon !== "GROW20";
  const free = plan.plan === "Free";
  const period = free ? "monthly" : cycle;
  async function confirm() {
    const result = await ctx.mutate("subscription", {
      revision,
      plan: plan.plan,
      cycle: period,
      ...(coupon && !trial ? { coupon } : {}),
      trial,
    });
    if (result) {
      ctx.toast("Demo subscription updated");
      close();
    }
  }
  return (
    <Modal
      title={free ? "Cancel demo plan?" : plan.plan + " · " + cycle}
      onClose={close}
    >
      <div className="stack commercial">
        <p>
          {free
            ? "Your family will move to the Free plan immediately. Saved entries stay in your account."
            : "Your whole family will switch to this demo plan immediately. No payment will be taken."}
        </p>
        {!free && (
          <>
            {!usedTrial && (
              <label className="commercial-check">
                <input
                  type="checkbox"
                  checked={trial}
                  onChange={(e) => setTrial(e.target.checked)}
                />
                Start a 14-day demo trial
              </label>
            )}
            {trial ? (
              <small>
                The demo returns to Free when the trial expires. No automatic
                payment.
              </small>
            ) : (
              <>
                <Field
                  label="Preview a coupon"
                  placeholder="Try GROW20"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={25}
                />
                {invalid ? (
                  <small role="alert">
                    Unknown demo code. Clear it or use GROW20.
                  </small>
                ) : (
                  coupon && <small>20% off the displayed price</small>
                )}
              </>
            )}
            <h2>
              {trial
                ? "₹0 for 14 days"
                : amount(plan, cycle, coupon) +
                  (cycle === "annual" ? " per year" : " per month")}
            </h2>
          </>
        )}
        {stale && (
          <div className="panel stack" role="alert">
            <b>The family plan changed.</b>
            <p>
              Current plan: {current.plan} · {current.cycle}
              {current.trialEnds && " · trial ends " + current.trialEnds}
              {current.coupon && " · " + current.coupon}. Your selection has not
              been saved.
            </p>
            {trial && usedTrial && (
              <p>
                The family trial has already been used. Review the price before
                confirming.
              </p>
            )}
            <button
              className="btn secondary"
              onClick={() => {
                if (usedTrial) setTrial(false);
                review(current.revision);
              }}
            >
              Review my selection
            </button>
          </div>
        )}
        <Pending
          disabled={stale || (trial && usedTrial) || (!trial && invalid)}
          onClick={confirm}
        >
          {free
            ? "Switch to Free"
            : trial
              ? "Start demo trial"
              : "Confirm demo plan"}
        </Pending>
      </div>
    </Modal>
  );
}
export function Subscription(ctx) {
  const current = ctx.state.subscription;
  const [selection, setSelection] = useState(null);
  const cycle = selection?.cycle ?? current.cycle;
  function choose(plan) {
    ctx.toast("");
    setPending({
      plan,
      cycle,
      revision: selection?.revision ?? current.revision,
    });
  }
  const [pending, setPending] = useState(null);
  const history = current.history || [];
  const usedTrial =
    Boolean(current.trialEnds) || history.some((item) => item.trialEnds);
  const active = plans.find((p) => p.plan === current.plan) || plans[0];
  return (
    <div className="commercial">
      <Head title="Subscription" sub="Explore plans for your family" />
      <section className="panel">
        <div className="between">
          <h2>
            {current.plan} ·{" "}
            {current.trialEnds
              ? "Trial"
              : current.plan === "Free"
                ? "Current plan"
                : current.cycle}
          </h2>
          {ctx.owner && current.plan !== "Free" && (
            <button className="link" onClick={() => choose(plans[0])}>
              Cancel plan
            </button>
          )}
        </div>
        <p>
          {current.trialEnds
            ? "Trial ends " +
              dateLabel(current.trialEnds, true) +
              ". Your family will return to Free."
            : "Preview price " +
              amount(active, current.cycle, current.coupon) +
              (current.coupon ? " with " + current.coupon : "") +
              "."}{" "}
          This local demo has no payments or automatic billing. All demo
          features remain available.
        </p>
        {!ctx.owner && (
          <small>Only the owner can change this family’s plan.</small>
        )}
      </section>
      <div className="between">
        <h2>Compare plans</h2>
        <div className="commercial-dates">
          {["monthly", "annual"].map((period) => (
            <button
              key={period}
              aria-pressed={cycle === period}
              onClick={() =>
                setSelection({ cycle: period, revision: current.revision })
              }
            >
              {period === "monthly" ? "Monthly" : "Annual"}
            </button>
          ))}
        </div>
      </div>
      <div className="commercial-grid">
        {plans.map((plan) => {
          const selected =
            plan.plan === current.plan &&
            (plan.plan === "Free" || current.cycle === cycle);
          return (
            <section
              className={"panel" + (selected ? " selected" : "")}
              key={plan.plan}
            >
              <span className="commercial-icon">
                <plan.Icon size={23} />
              </span>
              <h3>{plan.plan}</h3>
              <div className="commercial-price">
                {amount(plan, cycle)}{" "}
                <small>
                  {plan.monthly
                    ? cycle === "annual"
                      ? "/ year"
                      : "/ month"
                    : "No charge"}
                </small>
              </div>
              <ul>
                {plan.benefits.map((text) => (
                  <li key={text}>
                    <Check size={17} />
                    {text}
                  </li>
                ))}
              </ul>
              {ctx.owner && (
                <button
                  className={"btn" + (selected ? " secondary" : "")}
                  disabled={selected}
                  onClick={() => choose(plan)}
                >
                  {selected
                    ? "Current plan"
                    : current.plan === plan.plan
                      ? "Switch cycle"
                      : "Choose " + plan.plan}
                </button>
              )}
            </section>
          );
        })}
      </div>
      <p className="row">
        <ShieldCheck size={21} />
        Essential safety information is always free.
      </p>
      <section className="panel">
        <h2>Billing history</h2>
        <p>No payments collected. Plan changes below are local simulations.</p>
        {history.map((item, index) => (
          <div className="commercial-visit" key={index}>
            <strong>
              {item.plan} · {item.cycle}
              {item.coupon ? " · " + item.coupon : ""}
              {item.trialEnds ? " · Trial" : ""}
            </strong>
            <small>
              {dateLabel(item.at, true)} · {clock(item.at)} IST
            </small>
          </div>
        ))}
      </section>
      {pending && (
        <ConfirmPlan
          ctx={ctx}
          plan={pending.plan}
          initialRevision={pending.revision}
          cycle={pending.cycle}
          usedTrial={usedTrial}
          close={() => {
            setPending(null);
            setSelection(null);
          }}
        />
      )}
    </div>
  );
}
