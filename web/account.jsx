import { VideoPreferences } from "./videos.jsx";
import { useState, useEffect, useRef } from "react";
import { Relationship, Measurement, CareDetails } from "./profileFields";
import { currentMilk, milkChoices } from "./feeding.mjs";
import { api } from "./model.mjs";
import {
  ArrowRight,
  ArrowLeft,
  LockKeyhole,
  UserPlus,
  Settings,
  LogOut,
  ChevronRight,
} from "lucide-react";
import {
  Brand,
  Modal,
  Field,
  Avatar,
  LinkRow,
  Pending,
  Toggle,
  Head,
} from "./ui";
import { ageLabel, monthsOld } from "./model.mjs";

function GoogleSignIn({ mutate }) {
  const [enabled, setEnabled] = useState(false),
    [ready, setReady] = useState(false),
    [retry, setRetry] = useState(false);
  const target = useRef(null);
  useEffect(() => {
    api("auth/options")
      .then((r) => setEnabled(r.google))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!ready) return;
    let stopped = false;
    const script = document.createElement("script");
    async function initialize() {
      const challenge = await mutate("auth/google/start", {});
      if (stopped) return;
      if (!challenge || !window.google?.accounts?.id) {
        setRetry(true);
        return;
      }
      const identity = window.google.accounts.id;
      identity.initialize({
        client_id: challenge.clientId,
        nonce: challenge.nonce,
        auto_select: false,
        callback: async ({ credential }) => {
          if (stopped) return;
          const result = await mutate("auth/google", {
            credential,
            nonce: challenge.nonce,
            consent: true,
          });
          if (result) window.location.replace("/");
          else setRetry(true);
        },
      });
      identity.renderButton(target.current, {
        theme: "outline",
        size: "large",
      });
    }
    if (window.google?.accounts?.id) initialize();
    else {
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = initialize;
      script.onerror = () => setRetry(true);
      document.head.appendChild(script);
    }
    return () => {
      stopped = true;
      script.remove();
    };
  }, [ready]);
  if (!enabled) return null;
  return (
    <details>
      <summary>Use Google sign-in</summary>
      <label className="row">
        <input
          type="checkbox"
          checked={ready}
          onChange={(e) => {
            setReady(e.target.checked);
            setRetry(false);
          }}
        />
        <small>
          I’m an adult parent or legal guardian. I consent to storing my account
          and family records for care planning and loading Google sign-in. I can
          delete my data in Settings.
        </small>
      </label>
      {ready &&
        (retry ? (
          <button
            className="link"
            onClick={() => {
              setReady(false);
              setRetry(false);
            }}
          >
            Sign-in unavailable. Start again
          </button>
        ) : (
          <div ref={target} style={{ marginTop: 12 }} />
        ))}
    </details>
  );
}
export function Auth({ mutate, initial = "login" }) {
  const [mode, setMode] = useState(initial),
    [email, setEmail] = useState(""),
    [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false);
  const [invited, setInvited] = useState(false);
  const verify = mode === "verify" || mode === "reset";
  const labels = {
    login: "Sign in",
    register: "Create account",
    forgot: "Get reset code",
    reset: "Set new password",
    verify: "Verify email",
  };
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    let data = Object.fromEntries(new FormData(e.currentTarget));
    if (data.consent) data.consent = true;
    if (mode === "register") data.inviteOnly = invited;
    let r = await mutate(mode, { ...data, email });
    setBusy(false);
    if (r?.delivery) {
      setPreview(r);
      setMode(mode === "forgot" ? "reset" : "verify");
    }
  }
  return (
    <div className="auth">
      <div className="authArt">
        <Brand />
        <p>
          Growing together,
          <br />
          one day at a time.
        </p>
        <img src="/family.webp" alt="" />
      </div>
      <div className="authBody stack">
        <div className="mobile authMast">
          <Brand />
          <img src="/family.webp" alt="" />
        </div>
        <h1>{labels[mode]}</h1>
        <form className="stack" key={mode} onSubmit={submit}>
          {mode === "register" && (
            <Field
              name="name"
              autoComplete="given-name"
              label="Preferred name"
              maxLength={64}
              required
            />
          )}
          {!verify ? (
            <Field
              type="email"
              label="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          ) : (
            <>
              <p>
                {preview?.delivery === "local"
                  ? preview.code
                    ? "Local demo inbox · " + preview.code + " (no email sent)"
                    : "Local mode · Check the server terminal for a code if this account exists."
                  : "Check your inbox for a code."}
              </p>
              <Field
                label={"Code for " + email}
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                minLength={6}
                required
              />
            </>
          )}
          {!["forgot", "verify"].includes(mode) && (
            <Field
              name="password"
              label={mode === "login" ? "Password" : "Password · 8+ characters"}
              type="password"
              minLength={8}
              maxLength={256}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
            />
          )}
          {mode === "register" && (
            <>
              <label className="field">
                How will you use Nurtora?
                <select
                  value={invited ? "invite" : "guardian"}
                  onChange={(e) => setInvited(e.target.value === "invite")}
                >
                  <option value="guardian">Parent or legal guardian</option>
                  <option value="invite">
                    Invited adult caregiver or viewer
                  </option>
                </select>
              </label>
              <label className="row" key={String(invited)}>
                <input type="checkbox" name="consent" required />
                <small>
                  {invited
                    ? "I’m an adult invited by the family. I consent to local storage of my account and care entries. I’ll need their invitation code after verification."
                    : "I’m an adult parent or legal guardian and consent to local storage of my account, child profiles and logs for care planning."}{" "}
                  I can export or delete my account in Settings.
                </small>
              </label>
            </>
          )}
          <button disabled={busy} className="btn">
            {busy ? "One moment…" : labels[mode]}
            <ArrowRight size={17} />
          </button>
        </form>
        {mode === "login" ? (
          <div className="between">
            <button className="link" onClick={() => setMode("register")}>
              Create account
            </button>
            <button className="link" onClick={() => setMode("forgot")}>
              Forgot password?
            </button>
          </div>
        ) : (
          <button className="link" onClick={() => setMode("login")}>
            <ArrowLeft size={15} />
            Back to sign in
          </button>
        )}
        {mode === "login" && <GoogleSignIn mutate={mutate} />}
        <Pending className="btn secondary" onClick={() => mutate("demo", {})}>
          Explore demo family
        </Pending>
        <small>
          Local preview · Use fictional data only. For emergencies in India,
          call <a href="tel:112">112</a>.
        </small>
      </div>
    </div>
  );
}
export function Preferences({ ctx, onDone, setup = false }) {
  const [draft, setDraft] = useState(null);
  const user = draft || ctx.state.user;
  const p = user.preferences;
  const stale = user.revision !== ctx.state.user.revision;
  return (
    <form
      key={user.revision}
      onChange={() => setDraft(user)}
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        let { name, ...preferences } = Object.fromEntries(
          new FormData(e.currentTarget),
        );
        if ("time" in preferences) preferences.time = Number(preferences.time);
        const result = await ctx.mutate(
          "user",
          { name, preferences, revision: user.revision },
          "PATCH",
        );
        if (result) {
          setDraft(null);
          onDone();
        }
      }}
    >
      {!setup && (
        <Field
          label="Preferred name"
          name="name"
          defaultValue={user.name}
          required
          maxLength={64}
        />
      )}
      {setup && (
        <small>Choose how Nora replies. You can change this in Settings.</small>
      )}
      <div className="pair">
        <Field
          label="Nora’s language"
          name="language"
          options={["English", "Hindi", "Hinglish"]}
          defaultValue={p.language}
        />
        {!setup && (
          <Field
            label="Time for play (min/day)"
            name="time"
            type="number"
            min={1}
            max={180}
            defaultValue={p.time || 15}
          />
        )}
      </div>
      {!setup && (
        <>
          <div className="pair">
            <Field
              label="Country"
              name="country"
              defaultValue={p.country || "India"}
            />
            <Field label="Region" name="region" defaultValue={p.region} />
          </div>
          <Field
            label="Growth measurement units"
            name="units"
            options={["Metric", "Imperial"]}
            defaultValue={p.units || "Metric"}
          />
          <small>
            Metric uses kilograms and centimetres. Imperial uses pounds and
            inches.
          </small>
          <Field
            label="Budget"
            name="budget"
            options={["Flexible", "Budget-friendly"]}
            defaultValue={p.budget}
          />
          <Field
            label="Family & support"
            name="family"
            defaultValue={p.family}
            placeholder="Who shares care?"
          />
          <Field
            label="Parenting goals and preferences"
            name="goals"
            defaultValue={p.goals}
            placeholder="What would make life easier?"
          />
        </>
      )}
      {stale && (
        <div role="alert">
          Settings changed since you opened this form. Copy any edits you want
          to keep before reloading.
          <button type="button" className="link" onClick={() => setDraft(null)}>
            Reload latest settings
          </button>
        </div>
      )}
      <button className="btn" disabled={stale}>
        {setup ? "Continue" : "Save preferences"}
      </button>
    </form>
  );
}
export function Profile({ ctx, person, onDone }) {
  const p = person?.profile || {};
  const [busy, set] = useState(false);
  const [birth, setBirth] = useState(person?.dob || "");
  async function submit(e) {
    e.preventDefault();
    set(true);
    let {
      name,
      dob,
      relationship,
      height,
      heightUnit,
      heightDate,
      weight,
      weightUnit,
      weightDate,
      ...profile
    } = Object.fromEntries(new FormData(e.currentTarget));
    profile.shareEmergency = profile.shareEmergency === "on";
    profile.allergies = profile.allergies
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const extra = {};
    if (relationship && relationship !== person?.relationship) {
      extra.relationship = relationship;
      if (person) extra.relationshipRevision = person.relationshipRevision;
    }
    if (height)
      extra.height = {
        value: Number(height),
        unit: heightUnit,
        date: heightDate,
      };
    if (weight)
      extra.weight = {
        value: Number(weight),
        unit: weightUnit,
        date: weightDate,
      };
    for (const key of Object.keys(profile)) {
      if (typeof profile[key] === "string") profile[key] = profile[key].trim();
      if (!profile[key] && !Object.hasOwn(p, key)) delete profile[key];
    }
    const r = await ctx.mutate(
      "children" + (person ? "/" + person.id : ""),
      {
        name,
        dob,
        profile,
        ...extra,
        ...(person ? { revision: person.revision } : {}),
      },
      person ? "PATCH" : "POST",
    );
    set(false);
    if (r) {
      ctx.select(person?.id || r.children.at(-1).id);
      onDone();
    }
  }
  return (
    <form onSubmit={submit} className="stack">
      <div className="pair">
        <Field
          label="Nickname or first name"
          name="name"
          defaultValue={person?.name}
          maxLength={64}
          required
        />
        <Field
          label="Date of birth"
          type="date"
          max={ctx.today}
          name="dob"
          value={birth}
          onChange={(e) => setBirth(e.target.value)}
          required
        />
      </div>
      <Relationship value={person?.relationship} required={!person} />
      <h2>Optional details</h2>
      <small>
        Use fictional details only. Skip any section and come back through the
        child switcher. Measurements can be added or changed in Health.
      </small>
      {!person && (
        <details>
          <summary>Height & weight</summary>
          <div className="stack">
            <small>
              Parents only · Saved as parent-reported measurements in Health, in
              cm and kg.
            </small>
            <Measurement
              name="height"
              label="Height"
              units={
                ctx.state.user.preferences.units === "Imperial"
                  ? ["in", "cm"]
                  : ["cm", "in"]
              }
              dob={birth}
              today={ctx.today}
            />
            <Measurement
              name="weight"
              label="Weight"
              units={
                ctx.state.user.preferences.units === "Imperial"
                  ? ["lb", "kg"]
                  : ["kg", "lb"]
              }
              dob={birth}
              today={ctx.today}
            />
          </div>
        </details>
      )}
      <label className="field">
        What does your child currently receive?
        <select
          name="feedingMethod"
          defaultValue={currentMilk(p.feedingMethod) || p.feedingMethod || ""}
        >
          <option value="">Skip for now</option>
          {p.feedingMethod && !currentMilk(p.feedingMethod) && (
            <option value={p.feedingMethod}>
              Previously {p.feedingMethod} · milk not specified
            </option>
          )}
          {milkChoices.map((choice) => (
            <option key={choice}>{choice}</option>
          ))}
        </select>
      </label>
      <small>
        Parents only · Choose both for breast milk and formula, even if your
        child also eats solids. This updates flexible options in the routine and
        meal planner.
      </small>
      <details open={!!person}>
        <summary>Food, allergies & feeding</summary>
        <div className="stack">
          <small>
            Everyone with access to this child can see food preferences,
            allergies and restrictions. These parent-reported details help
            filter meal ideas.
          </small>
          <label className="field">
            Food preference
            <select name="diet" defaultValue={p.diet || ""}>
              <option value="">No preference recorded</option>
              <option>Vegetarian</option>
              <option>Non-vegetarian</option>
              <option>Vegan</option>
            </select>
          </label>
          <Field
            label="Known allergies (comma-separated)"
            name="allergies"
            placeholder="e.g. Milk, peanuts"
            defaultValue={p.allergies?.join(", ")}
          />
          <Field
            label="Dietary restrictions"
            name="restrictions"
            maxLength={500}
            defaultValue={p.restrictions}
          />
        </div>
      </details>
      <CareDetails profile={p} editing={!!person} />
      <button className="btn" disabled={busy}>
        {person ? "Save profile" : "Add child"}
      </button>
      {person && ctx.owner && (
        <button
          type="button"
          className="link danger"
          onClick={async () => {
            if (
              confirm(
                "Delete this child and all associated records permanently?",
              ) &&
              (await ctx.mutate(
                "children/" + person.id + "?revision=" + person.revision,
                {},
                "DELETE",
              ))
            )
              onDone();
          }}
        >
          Delete child profile
        </button>
      )}
    </form>
  );
}
export function Join({ ctx }) {
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await ctx.mutate("join", {
            code: e.currentTarget.code.value.trim(),
            relationship:
              e.currentTarget.elements.relationship.value || undefined,
          })
        )
          ctx.go("Home");
      }}
    >
      <Field label="One-time family invitation" name="code" required />
      <Relationship />
      <small>
        Applies to each child in this invitation. You can change it separately
        for each child.
      </small>
      <button className="btn">Join family</button>
    </form>
  );
}
function DeleteAccount({ logout }) {
  return (
    <button
      className="link danger"
      onClick={() => {
        if (
          confirm(
            "Withdraw consent and permanently delete your account and all data in the family you own? Shared entries in other families may remain.",
          )
        )
          logout(true);
      }}
    >
      Withdraw consent & delete account
    </button>
  );
}
export function Onboard(ctx) {
  const setup = ctx.parent && !(ctx.owner && ctx.state.user.inviteOnly);
  const [step, set] = useState(setup ? 0 : 2);
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  return (
    <main className="onboard stack">
      <Brand />
      <section className="panel stack">
        <div className="between wrap">
          <small>Welcome, {ctx.state.user.name}</small>
          {step < 2 && <small>Step {step + 1} of 2</small>}
        </div>
        {step < 2 && (
          <div className="track" aria-hidden="true">
            <i style={{ width: step === 0 ? "50%" : "100%" }} />
          </div>
        )}
        <h1 tabIndex={-1} ref={heading}>
          {
            [
              "Which language do you prefer?",
              "Meet your little one",
              "Family access",
            ][step]
          }
        </h1>
        {step === 0 ? (
          <>
            <Preferences ctx={ctx} onDone={() => set(1)} setup />
            <div className="between">
              <button className="link" onClick={() => set(1)}>
                Skip for now
              </button>
              <button className="link" onClick={() => set(2)}>
                Use an invite
              </button>
            </div>
          </>
        ) : step === 1 ? (
          <Profile ctx={ctx} onDone={() => ctx.go("Home")} />
        ) : ctx.owner ? (
          <Join ctx={ctx} />
        ) : (
          <>
            <p>Ask a parent to create a child profile first.</p>
            <button className="btn" onClick={() => ctx.mutate("leave", {})}>
              Leave family
            </button>
          </>
        )}
        {step !== 0 && setup && (
          <button className="link" onClick={() => set(0)}>
            Back
          </button>
        )}
      </section>
      {!ctx.state.hosted && !ctx.state.user.demo && (
        <details className="panel">
          <summary>Account & privacy</summary>
          <div className="stack">
            <a className="link" href="/api/export" download>
              Export my data (JSON)
            </a>
            <DeleteAccount logout={ctx.logout} />
          </div>
        </details>
      )}
      <button className="link" onClick={() => ctx.logout()}>
        Sign out
      </button>
    </main>
  );
}
export function Switcher(ctx) {
  const [edit, set] = useState(ctx.editChild || null);
  return (
    <Modal
      title={
        edit
          ? !ctx.parent
            ? "Your relationship"
            : edit.id
              ? "Edit profile"
              : "Add child"
          : "Your family"
      }
      onClose={ctx.close}
    >
      {edit && !ctx.parent ? (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await ctx.mutate(
                "children/" + edit.id + "/relationship",
                {
                  relationship: e.currentTarget.elements.relationship.value,
                  relationshipRevision: edit.relationshipRevision,
                },
                "PATCH",
              )
            )
              ctx.close();
          }}
        >
          <h2>{edit.name}</h2>
          <Relationship value={edit.relationship} required />
          <button className="btn">Save relationship</button>
        </form>
      ) : edit ? (
        <Profile ctx={ctx} onDone={ctx.close} person={edit.id ? edit : null} />
      ) : (
        <>
          {ctx.state.children.map((c) => (
            <div className="row" key={c.id}>
              <button
                className="linkRow grow"
                onClick={() => {
                  ctx.select(c.id);
                  ctx.go("Home");
                }}
              >
                <Avatar person={c} demo={ctx.state.user.demo} />
                <span>
                  <b>{c.name}</b>
                  <small>
                    {ageLabel(monthsOld(c.dob, ctx.today))} old{" "}
                    {ctx.child.id === c.id ? " · Selected" : ""}
                    {c.relationship && " · " + c.relationship}
                  </small>
                </span>
              </button>
              <button className="link" onClick={() => set(c)}>
                {ctx.parent ? "Edit" : "Relationship"}
              </button>
            </div>
          ))}
          {ctx.parent && !(ctx.owner && ctx.state.user.inviteOnly) && (
            <LinkRow
              icon={UserPlus}
              title="Add child"
              onClick={() => set({})}
            />
          )}
          <LinkRow
            icon={Settings}
            title="Account & settings"
            onClick={() => ctx.go("Settings")}
          />
          {ctx.state.user.demo && (
            <p className="muted">
              This is a fictional family. Signing out ends access to this demo.
              Enter only synthetic details.
            </p>
          )}
          <LinkRow
            icon={LogOut}
            title={
              ctx.state.hosted
                ? "End demo"
                : ctx.state.user.demo
                  ? "Sign in or create account"
                  : "Sign out"
            }
            onClick={() => ctx.logout()}
          />
        </>
      )}
    </Modal>
  );
}
export function SettingsPage(ctx) {
  const [editing, setEditing] = useState(null);
  const gemini = ctx.state.playProvider === "gemini";
  const consent = gemini ? "allowGemini" : "allowRemote";
  const {
      state: { user },
      prefs,
      go,
      logout,
    } = ctx,
    p = user.preferences;
  return (
    <>
      <Head
        title="Settings"
        sub="Account preferences apply to you across children."
      />
      {editing && (
        <Switcher {...ctx} editChild={editing} close={() => setEditing(null)} />
      )}
      <div className="pair topAlign">
        <section className="panel stack">
          <h2>Child settings · {ctx.child.name}</h2>
          <p>
            {ageLabel(ctx.months)} old · Your relationship:{" "}
            {ctx.child.relationship || "Not set"}
          </p>
          {ctx.parent && (
            <small>
              Current feeding: {ctx.child.profile.feedingMethod || "Not set"}.
              Edit birth date, feeding, diet and allergies for this child. Your
              relationship is private to you.
            </small>
          )}
          <button
            className="btn secondary"
            onClick={() => setEditing(ctx.child)}
          >
            {ctx.parent
              ? "Edit child and relationship"
              : "Edit my relationship"}
          </button>
        </section>
        <VideoPreferences ctx={ctx} />
      </div>
      <h2>Account settings</h2>
      <div className="pair topAlign">
        <div className="panel stack">
          <h2>Adult profile</h2>
          <small>{user.demo ? "Fictional demo family" : user.email}</small>
          <Preferences
            ctx={ctx}
            onDone={() => ctx.toast("Preferences saved")}
          />
        </div>
        <div className="stack">
          <div className="panel stack">
            <h2>In-app reminders</h2>
            <small>
              Applies to your account. Check Nurtora while open, in India time.
              Turning a category off keeps the calendar entries.
            </small>
            {Object.entries({
              taskNotices: "Routine tasks",
              visitNotices: "Appointments and simulated bookings",
              careNotices: "Other reminders",
            }).map(([k, label]) => (
              <Toggle
                key={k}
                label={label}
                on={p[k] !== false}
                onChange={(v) => prefs({ [k]: v })}
              />
            ))}
          </div>
          <div className="panel stack">
            <h2>Appearance</h2>
            {Object.entries({
              dark: "Dark mode",
              large: "Larger text",
              reduce: "Reduce motion",
            }).map(([k, label]) => (
              <Toggle
                key={k}
                label={label}
                on={p[k]}
                onChange={(v) => prefs({ [k]: v })}
              />
            ))}
          </div>
          <div className="panel stack">
            <h2>Data & consent</h2>
            <p>
              {ctx.state.hosted
                ? "This temporary demo can reset at any time. Use fictional details only. Documents and online AI are disabled."
                : "The local server stores family details and care logs until deleted. Control who sees shared care in Family. Use fictional data only."}
            </p>
            <Toggle
              label="Let Nora use my history & memory"
              on={p.memoryEnabled}
              onChange={(v) => prefs({ memoryEnabled: v })}
            />
            {!ctx.state.hosted && (
              <>
                <Toggle
                  label="Allow optional AI play suggestions"
                  on={p[consent]}
                  onChange={(v) => prefs({ [consent]: v })}
                />
                <small>
                  If a provider is configured, eligible play requests can send
                  activity tags and public game text to{" "}
                  {gemini ? "Google Gemini" : "OpenAI"}. Health responses stay
                  local. Turn off access here to withdraw it.
                </small>
              </>
            )}
            <button className="link" onClick={() => go("Ask AI")}>
              Manage chats & memories <ChevronRight size={16} />
            </button>
            <a className="link" href="/api/export" download>
              Export my data (JSON)
            </a>
            {ctx.parent && !ctx.state.hosted && (
              <small>
                Health documents are separate.{" "}
                <button
                  className="link"
                  onClick={() => go("Health", "documents")}
                >
                  Open health documents
                </button>
              </small>
            )}
            <LinkRow
              icon={LockKeyhole}
              title="Subscription"
              onClick={() => go("Subscription")}
            />
            <button className="btn secondary" onClick={() => logout()}>
              {ctx.state.hosted
                ? "End demo"
                : user.demo
                  ? "Sign in or create account"
                  : "Sign out"}
            </button>
            <DeleteAccount logout={logout} />
          </div>
        </div>
      </div>
    </>
  );
}
