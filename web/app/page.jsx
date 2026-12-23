"use client";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  House,
  Utensils,
  Sprout,
  MessageCircleHeart,
  UsersRound,
  HeartPulse,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Settings,
  Ellipsis,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  HeartHandshake,
  Flower2,
  BadgeCheck,
  Headphones,
  WalletCards,
  History,
  ShieldQuestion,
  LogIn,
} from "lucide-react";
import { api, ageLabel, monthsOld, now, dateLabel } from "../model.mjs";
import { quickSaver } from "../quick-save.mjs";
import { healthKinds } from "../measurements.mjs";
import { canSee, canEdit, sharingLabel } from "../permissions.mjs";
import { Brand, Entry, Modal, Avatar, LinkRow } from "../ui";
import { Auth, Onboard, Switcher, SettingsPage } from "../account";
import { Home } from "../home";
import { Nutrition, Development, Learning, Advice, dayMeals } from "../library";
import {
  resolveMeals,
  planItems,
  pendingVisitOrReminder,
} from "../planning.mjs";
import { Nora } from "../nora";
import {
  Health,
  Calendar,
  Reports,
  Family,
  Wellbeing,
  Timeline,
  Notifications,
} from "../care";
import { Experts, Subscription } from "../commercial";
import "../nora.css";
import "../commercial.css";
import "./refinements.css";
const main = {
  Home: House,
  Nutrition: Utensils,
  Development: Sprout,
  "Ask AI": MessageCircleHeart,
  Family: UsersRound,
};
const extra = {
  Health: HeartPulse,
  Learning: BookOpen,
  Calendar: CalendarDays,
  Reports: ChartNoAxesColumn,
};
const more = {
  Advice: HeartHandshake,
  "Myth checker": ShieldQuestion,
  History,
  Wellbeing: Flower2,
  Experts: Headphones,
  Subscription: WalletCards,
  Notifications: Bell,
  Settings,
};
const pages = {
  Home,
  Nutrition,
  Development,
  "Ask AI": Nora,
  Family,
  Health,
  Learning,
  Calendar,
  Reports,
  Advice,
  "Myth checker": Nora,
  History: Timeline,
  Wellbeing,
  Experts,
  Subscription,
  Notifications,
  Settings: SettingsPage,
};
function Nav({ items, ctx, cls }) {
  return (
    <nav className={cls} aria-label={items === main ? "Main" : "Explore"}>
      {Object.entries(items).map(([title, Icon]) => (
        <button
          key={title}
          aria-current={ctx.page === title ? "page" : undefined}
          onClick={() => ctx.go(title)}
        >
          <Icon size={21} />
          {title}
        </button>
      ))}
    </nav>
  );
}
function Frame({ ctx, children }) {
  const {
    state: { user },
    child,
    months,
    today,
    go,
    modal,
    open,
    records,
    close,
  } = ctx;
  useEffect(() => {
    document.title =
      (ctx.page === "Ask AI" ? "Ask Nora" : ctx.page) + " · Nurtora";
    if (!document.querySelector("dialog[open]"))
      document.getElementById("content")?.focus({ preventScroll: true });
    return () => {
      document.title = "Nurtora • Growing together";
    };
  }, [ctx.page, ctx.nonce, child.id]);
  const unread = records.some((r) => pendingVisitOrReminder(r, today));
  return (
    <div className="shell">
      <a
        href="#content"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to content
      </a>
      <aside className="rail">
        <button className="brandLink" onClick={() => go("Home")}>
          <Brand />
        </button>
        <Nav items={main} ctx={ctx} cls="sideNav" />
        <div className="divider" />
        <div className="eyebrow">Explore</div>
        <Nav items={extra} ctx={ctx} cls="sideNav" />
        <nav className="sideNav">
          <button
            aria-haspopup="dialog"
            className={
              Object.hasOwn(more, ctx.page) && ctx.page !== "Settings"
                ? "moreActive"
                : ""
            }
            onClick={() => open("more")}
          >
            <Ellipsis size={21} />
            More
          </button>
        </nav>
        <div className="railFooter">
          <nav className="sideNav">
            <button
              onClick={() => go("Settings")}
              aria-current={ctx.page === "Settings" ? "page" : undefined}
            >
              <Settings size={20} />
              Settings
            </button>
          </nav>
          <button className="parent" onClick={() => open("switch")}>
            <Avatar adult demo={user.demo} person={user} />
            <span className="grow">
              <b>{user.name}</b>
              <small>{user.demo ? "Demo family" : ctx.state.family.role}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>
      <div className="stage">
        <header className="topbar between">
          <button
            className="mobile iconBtn"
            onClick={() => open("more")}
            aria-label="Menu"
          >
            <Menu />
          </button>
          <button className="mobile" onClick={() => go("Home")}>
            <Brand />
          </button>
          <button className="date row" onClick={() => go("Calendar")}>
            <CalendarDays size={19} />
            {dateLabel(today, true)}
            <ChevronDown size={15} />
          </button>
          <div className="row tools">
            {user.demo && (
              <button className="demoTag" onClick={() => open("switch")}>
                Demo
              </button>
            )}
            <button
              aria-label="Notifications"
              aria-description={
                unread ? "Pending reminders or visits" : undefined
              }
              className="iconBtn bell"
              onClick={() => go("Notifications")}
            >
              <Bell size={21} />
              {unread && <i />}
            </button>
            <button
              className="childSwitch row"
              onClick={() => open("switch")}
              aria-haspopup="dialog"
            >
              <span aria-hidden="true" className="profilePortrait">
                <Avatar person={child} demo={user.demo} />
              </span>
              <span className="childInfo">
                <span className="srOnly">Switch child or account · </span>
                <b>{child.name}</b> <small>{ageLabel(months)} old</small>
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
        </header>
        <main
          id="content"
          tabIndex={-1}
          aria-label={ctx.page}
          key={ctx.page + child.id + ctx.nonce}
          className="fade"
        >
          {children}
        </main>
      </div>
      <Nav items={main} ctx={ctx} cls="bottomNav" />
      {modal === "more" && (
        <Modal title="Explore Nurtora" onClose={close}>
          {[
            ["Daily care", ["History", "Calendar", "Health", "Reports"]],
            ["Parenting", ["Learning", "Advice", "Myth checker", "Wellbeing"]],
            [
              "Your account",
              ["Experts", "Subscription", "Notifications", "Settings"],
            ],
          ].map(([heading, links]) => (
            <section className="menuGroup" key={heading}>
              <h3>{heading}</h3>
              <div className="menuList">
                {links.map((title) => (
                  <LinkRow
                    key={title}
                    icon={extra[title] || more[title]}
                    title={title === "Advice" ? "Parenting advice" : title}
                    onClick={() => go(title)}
                    current={title === ctx.page}
                  />
                ))}
              </div>
            </section>
          ))}
          <LinkRow
            icon={LogIn}
            title={
              ctx.state.hosted
                ? "End demo"
                : user.demo
                  ? "Sign in or create account"
                  : "Sign out"
            }
            onClick={() => ctx.logout()}
          />
        </Modal>
      )}
      {modal === "switch" && <Switcher {...ctx} />}
      {modal?.kind && modal.childId === child.id && (
        <Entry ctx={ctx} entry={modal} onClose={close} />
      )}
    </div>
  );
}
function Notice({ msg }) {
  const [target, setTarget] = useState(null);
  useEffect(() => {
    function anchor() {
      setTarget(
        Array.from(document.querySelectorAll("dialog[open]")).at(-1) ||
          document.body,
      );
    }
    anchor();
    const observer = new MutationObserver(anchor);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, []);
  return target
    ? createPortal(
        <div className="toast" role="status" aria-live="polite">
          {msg}
        </div>,
        target,
      )
    : null;
}
function sharingChanged(previous, next) {
  return (
    previous.user.id !== next.user.id ||
    previous.family.id !== next.family.id ||
    previous.family.role !== next.family.role ||
    JSON.stringify(previous.family.childIds) !==
      JSON.stringify(next.family.childIds) ||
    JSON.stringify(previous.family.categories) !==
      JSON.stringify(next.family.categories)
  );
}

export default function App() {
  const [saveQuick] = useState(() => quickSaver());
  const [retry, setRetry] = useState(null);
  const [state, setState] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [msg, setMsg] = useState(""),
    [modal, open] = useState(null),
    [active, select] = useState(null),
    [offline, setOffline] = useState(false),
    [connection, setConnection] = useState("");
  const [route, routeTo] = useState({ page: "Home", nonce: 0 }),
    [minute, setMinute] = useState(now);
  const today = minute.slice(0, 10);
  useEffect(() => {
    let tick;
    function updateClock() {
      clearTimeout(tick);
      setMinute(now());
      tick = setTimeout(updateClock, 60000 - (Date.now() % 60000));
    }
    updateClock();
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      clearTimeout(tick);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, []);
  const timer = useRef(),
    init = useRef(false),
    generation = useRef(0),
    writes = useRef(Promise.resolve());
  const toast = (t) => {
    setMsg(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), 3700);
  };
  function go(page, focus, push = true) {
    if (!Object.hasOwn(pages, page)) page = "Home";
    if (push && route.page !== page)
      window.history.pushState(null, "", "#" + encodeURIComponent(page));
    if (route.page !== page) setMsg("");
    routeTo((r) => ({ page, focus, nonce: r.nonce + 1 }));
    open(null);
    window.scrollTo(0, 0);
  }
  function signedOut() {
    setState(null);
    select(null);
    open(null);
    localStorage.setItem("nurtora.auth", "out");
    window.history.replaceState(null, "", "/");
    go("Home", undefined, false);
  }
  function connectionFailed(e) {
    if (!e.status || e.status >= 500 || e.status === 200)
      setConnection(
        "Cannot reach Nurtora. Records may be out of date. Retrying automatically.",
      );
  }
  function mutate(path, data, method, onConflict, onFailure) {
    const send = async () => {
      ++generation.current;
      try {
        let result = await api(path, data, method);
        if (result.user) {
          setConnection("");
          if (state && sharingChanged(state, result)) {
            open(null);
            routeTo((r) => ({ ...r, nonce: r.nonce + 1 }));
          }
          // Keep the one-time code in the invitation dialog only.
          const { inviteCode, ...snapshot } = result;
          setState(snapshot);
          localStorage.setItem("nurtora.auth", "active");
        }
        return result;
      } catch (e) {
        connectionFailed(e);
        onFailure?.(e);
        if (e.status === 401 && state) signedOut();
        if (
          state &&
          ((e.status === 409 &&
            (path === "handover" ||
              path === "nora" ||
              path === "user" ||
              path === "subscription" ||
              path.startsWith("messages/") ||
              path === "records" ||
              path.startsWith("records/") ||
              path.startsWith("children/") ||
              path.startsWith("members/"))) ||
            ([403, 404].includes(e.status) &&
              (path === "handover" ||
                path === "records" ||
                path.startsWith("records/") ||
                path.startsWith("messages/") ||
                path === "subscription" ||
                path.startsWith("invitations/") ||
                path.startsWith("members/") ||
                path.startsWith("children/") ||
                path.startsWith("sleep/") ||
                path === "routines")))
        ) {
          if (
            e.status === 409 &&
            path.startsWith("records/") &&
            !healthKinds.includes(modal?.kind)
          )
            open(null);
          try {
            const latest = await api("state");
            if (sharingChanged(state, latest)) {
              open(null);
              routeTo((r) => ({ ...r, nonce: r.nonce + 1 }));
            }
            setState(latest);
            if (e.status === 409) onConflict?.();
          } catch (refreshError) {
            if (refreshError.status === 401) signedOut();
            else if ((path === "handover" || onFailure) && e.status === 409) {
              connectionFailed(refreshError);
              onFailure?.(refreshError);
            } else if (state) location.reload();
          }
        }
        toast(e.message);
        return null;
      } finally {
        ++generation.current;
      }
    };
    writes.current = writes.current.then(send, send);
    return writes.current;
  }
  async function logout(remove = false) {
    let r = await mutate(
      remove ? "account" : "logout",
      {},
      remove ? "DELETE" : "POST",
    );
    if (r && state?.hosted) location.replace("/");
    else if (r) signedOut();
  }
  async function start() {
    setError("");
    setLoading(true);
    try {
      setState(await api("state"));
      setConnection("");
    } catch (e) {
      if (e.status === 401) {
        if (
          !localStorage.getItem("nurtora.auth") &&
          !(await mutate("demo", {}))
        )
          setError(
            "Could not open the demo. Check your connection and try again.",
          );
      } else setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (!init.current) {
      init.current = true;
      start();
    }
    function back() {
      if (location.hash === "#content") return;
      let page;
      try {
        page = decodeURIComponent(location.hash.slice(1));
      } catch {}
      go(page || "Home", undefined, false);
    }
    function monitor() {
      setOffline(!navigator.onLine);
    }
    monitor();
    back();
    window.addEventListener("popstate", back);
    window.addEventListener("online", monitor);
    window.addEventListener("offline", monitor);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("online", monitor);
      window.removeEventListener("offline", monitor);
    };
  }, []);
  useEffect(() => {
    if (!state) return;
    let activeRead;
    async function refresh() {
      if (document.hidden || generation.current % 2) return;
      const read = new AbortController();
      activeRead = read;
      const slow = setTimeout(() => {
        if (activeRead === read && version === generation.current)
          setConnection("Still refreshing. Records may be out of date.");
      }, 5000);
      const timeout = setTimeout(() => read.abort(), 90000);
      const version = generation.current;
      try {
        const r = await api("state", undefined, "GET", read.signal);
        if (
          activeRead === read &&
          !read.signal.aborted &&
          version === generation.current
        ) {
          setConnection("");
          if (sharingChanged(state, r)) location.reload();
          else if (JSON.stringify(r) !== JSON.stringify(state)) setState(r);
        }
      } catch (e) {
        if (activeRead === read && version === generation.current) {
          if (e.status === 401) signedOut();
          else connectionFailed(e);
        }
      } finally {
        clearTimeout(slow);
        clearTimeout(timeout);
        if (activeRead === read) activeRead = null;
      }
    }
    // Routine polls wait for slow reads. Reconnect and resume take priority.
    const t = setInterval(() => {
      if (!activeRead) refresh();
    }, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      activeRead = null;
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [state]);
  useEffect(() => {
    if (
      modal?.kind &&
      (!state?.children.some((c) => c.id === modal.childId) ||
        (modal.item && !state?.records.some((r) => r.id === modal.item.id)))
    ) {
      if (healthKinds.includes(modal.kind) && modal.item && state)
        toast("This record is no longer available. The editor was closed.");
      open(null);
    }
  }, [state, modal]);
  const hosted = state?.hosted;
  const ready = !!state;
  useEffect(() => {
    if (
      ready &&
      !hosted &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    )
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [ready, hosted]);
  const p = state?.user.preferences;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = p?.dark ? "dark" : "light";
    root.classList.toggle("large", !!p?.large);
    root.classList.toggle("reduce", !!p?.reduce);
  }, [p]);
  const child =
      state?.children.find((c) => c.id === active) || state?.children[0],
    role = state?.family.role,
    allowed = (kind) => canSee(state?.family, kind),
    editable = (kind, item) => canEdit(state?.family, kind, item);
  const scope = JSON.stringify([
    state?.user.id,
    state?.family.id,
    child?.id,
    state?.family.role,
    state?.family.categories,
    route.nonce,
  ]);
  useEffect(() => {
    if (retry && retry.scope !== scope) {
      retry.resolve(null);
      setRetry(null);
    }
  }, [scope, retry]);
  function decide(choice) {
    retry.resolve(choice);
    setRetry(null);
  }
  const ctx = {
    state,
    ...route,
    go,
    toast,
    mutate,
    logout,
    today,
    minute,
    modal,
    open,
    close: () => open(null),
    child,
    select,
    low: p?.lowDay === today,
    months: child ? monthsOld(child.dob, today) : 0,
    owner: role === "owner",
    parent: ["owner", "parent"].includes(role),
    viewer: role === "viewer",
    canRead: allowed,
    canWrite: editable,
    records: state?.records.filter((r) => r.childId === child?.id) || [],
    prefs: (preferences) =>
      mutate("user", { preferences, revision: state.user.revision }, "PATCH"),
    ask: (q) => go("Ask AI", q),
    save: (kind, title, data = {}, at, noteReaders, requestId, onFailure) => {
      if (!editable(kind)) {
        toast("Your family has limited access to this care category.");
        return Promise.resolve(null);
      }
      const payload = { childId: child.id, kind, title, data, at, noteReaders };
      const write = (id, failed) =>
        mutate(
          "records",
          { ...payload, requestId: id },
          "POST",
          undefined,
          failed,
        );
      if (requestId) return write(requestId, onFailure);
      return saveQuick(
        state.user.id,
        state.family.id,
        payload,
        () => new Promise((resolve) => setRetry({ scope, resolve })),
        write,
      );
    },
    patch: (id, body, onFailure) =>
      mutate(
        "records/" + id,
        { revision: state.records.find((r) => r.id === id)?.revision, ...body },
        "PATCH",
        undefined,
        onFailure,
      ),
    remove: (id, rev) =>
      mutate(
        "records/" +
          id +
          "?revision=" +
          (rev || state.records.find((r) => r.id === id)?.revision || ""),
        {},
        "DELETE",
      ),
    log: (kind, item, at, defaults) => {
      if (!(item ? allowed(kind) : editable(kind))) {
        toast("Your family has limited access to this care category.");
        return;
      }
      setMsg("");
      open({ kind, item, at, defaults, childId: child.id });
    },
  };
  if (child) {
    ctx.timer = state.timers?.find((t) => t.childId === child.id);
    ctx.records = resolveMeals(ctx, dayMeals);
    ctx.plan = (day, rows) => {
      if (!editable("task")) {
        toast("Your family has limited access to the shared schedule.");
        return Promise.resolve(null);
      }
      return mutate("routines", {
        day,
        childId: child.id,
        items: planItems(rows),
      });
    };
  }
  const Screen = pages[route.page] || Home;
  return (
    <>
      {loading || error ? (
        <div className="splash stack" role={error ? "alert" : "status"}>
          <Brand />
          {error ? (
            <>
              <h1>We couldn’t open your day</h1>
              <p>{error}</p>
            </>
          ) : (
            <>
              <div className="loadingLine" aria-hidden="true" />
              <p>Getting your family’s day ready…</p>
            </>
          )}
          {error && (
            <button className="btn" onClick={start}>
              Retry
            </button>
          )}
        </div>
      ) : !state ? (
        <Auth mutate={mutate} />
      ) : !child ? (
        <Onboard {...ctx} />
      ) : (
        <Frame ctx={ctx}>
          {(offline || connection) && (
            <div role="status" className="offline">
              {offline
                ? "Offline. Records may be out of date. Reconnect before saving."
                : connection}
            </div>
          )}
          {state.hosted && (
            <div className="sharingNotice" role="note">
              <b>Private demo</b>
              <span>
                Use fictional details only. Sample data can reset at any time.
              </span>
              <button className="link" onClick={() => logout()}>
                End demo
              </button>
            </div>
          )}
          {state.family.categories != null && (
            <div className="sharingNotice" role="note">
              <b>Shared access</b>
              <span>
                {sharingLabel(state.family.categories)}. Other care records are
                private.
              </span>
            </div>
          )}
          <Screen {...ctx} />
        </Frame>
      )}
      {retry && retry.scope === scope && (
        <Modal
          title="Did you mean to save this again?"
          onClose={() => decide(null)}
        >
          <div className="stack">
            <p>
              We couldn't confirm an earlier save with the same details for{" "}
              {child.name}. Retrying will keep just one entry. Choose a separate
              entry only if this happened again.
            </p>
            <button className="btn" onClick={() => decide("retry")}>
              Retry previous save
            </button>
            <button
              className="btn secondary"
              onClick={() => decide("separate")}
            >
              Save a separate entry
            </button>
            <button className="link" onClick={() => decide(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
      {msg && <Notice msg={msg} />}
    </>
  );
}
