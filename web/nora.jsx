"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Blocks,
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Heart,
  History,
  LockKeyhole,
  MessageCircle,
  Mic,
  Moon,
  Plus,
  Search,
  Settings2,
  Share2,
  ShieldCheck,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Utensils,
  Volume2,
} from "lucide-react";
import { Modal, Toggle, Empty } from "./ui";
import { ageLabel, dateLabel, clock } from "./model.mjs";
import { NoraMark } from "./mark";

const styles = [
  "Quick answer",
  "Detailed explanation",
  "Scientific explanation",
  "Explain in simple language",
  "Explain to my family",
];
const languages = ["English", "Hindi", "Hinglish"];
const speechLocale = (lang) => (lang === "Hindi" ? "hi-IN" : "en-IN");

function examples(myth, months) {
  if (myth)
    return [
      [Utensils, "Honey is safe for babies"],
      [Moon, "Babies should sleep on their backs"],
      [Blocks, "Screens make babies smarter"],
      [MessageCircle, "All babies sleep through the night"],
    ];
  return [
    [
      Moon,
      months < 12
        ? "How can we make naps easier?"
        : "How many hours of sleep are typical?",
    ],
    [
      Blocks,
      months < 24
        ? "What can we play today?"
        : "How can I set a calm boundary?",
    ],
    months < 12
      ? [
          Utensils,
          months < 6
            ? "When can we start solids?"
            : "What can I offer for lunch?",
        ]
      : [MessageCircle, "How do I handle a tantrum?"],
    [Heart, "I’m feeling overwhelmed"],
  ];
}

function Action({ icon: Icon, label, on, ...props }) {
  return (
    <button
      className="iconBtn"
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      {...props}
    >
      <Icon size={19} fill={on ? "currentColor" : "none"} />
    </button>
  );
}

function MyHistory({ messages, select, active, busy }) {
  const [saved, setSaved] = useState(false);
  const [search, setSearch] = useState("");
  const rows = messages.filter(
    (m) =>
      (!saved || m.saved) &&
      (m.question + " " + m.answer.text)
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <div className="stack nrHistory">
      <div className="between">
        <h3>History</h3>
        <button
          className="row nrChip"
          disabled={busy}
          onClick={() => select(null)}
        >
          <Plus size={16} /> New
        </button>
      </div>
      <label className="nrFilter row">
        <Search size={17} />
        <input
          type="search"
          aria-label="Search questions and answers"
          placeholder="Search answers"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="nrTabs">
        <button aria-pressed={!saved} onClick={() => setSaved(false)}>
          All
        </button>
        <button aria-pressed={saved} onClick={() => setSaved(true)}>
          Saved
        </button>
      </div>
      <div className="nrRecent">
        {rows.length ? (
          rows.map((m) => (
            <button
              className="nrRecentItem"
              key={m.id}
              disabled={busy}
              aria-current={active === m.id ? "true" : undefined}
              onClick={() => select(m)}
            >
              <span>{m.question}</span>
              <small>
                {dateLabel(m.at)} · {clock(m.at)}{" "}
                {m.saved && <Bookmark size={13} fill="currentColor" />}
              </small>
            </button>
          ))
        ) : (
          <Empty>
            {search
              ? "No matching answers."
              : saved
                ? "Bookmark an answer to find it here."
                : "Your questions will appear here."}
          </Empty>
        )}
      </div>
    </div>
  );
}

function ShareAnswer({ message, close, toast }) {
  const { answer } = message;
  const [text, setText] = useState(
    [
      answer.verdict,
      answer.text,
      "Nurtora · Educational demo. No clinical review.",
      ...answer.sources.map((s) => s.organization + " · " + s.url),
    ]
      .filter(Boolean)
      .join("\n\n"),
  );
  return (
    <Modal title="Share an answer" onClose={close}>
      <div className="stack">
        <p className="muted">
          Review the text and remove private details before sending. Only the
          text below will be shared.
        </p>
        <textarea
          aria-label="Text to share"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          className="btn"
          disabled={!text.trim()}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              toast("Copied to clipboard");
              close();
            } catch {
              toast("Clipboard unavailable. Select the text above to copy.");
            }
          }}
        >
          <Copy size={18} /> Copy answer
        </button>
        {navigator.share && (
          <button
            className="btn secondary"
            disabled={!text.trim()}
            onClick={async () => {
              try {
                await navigator.share({ text });
                close();
              } catch (e) {
                if (e.name !== "AbortError")
                  toast("Could not open your share menu.");
              }
            }}
          >
            <Share2 size={18} /> Share with an app
          </button>
        )}
        <button
          className="link"
          disabled={!text.trim()}
          onClick={() =>
            window.open(
              "https://wa.me/?text=" + encodeURIComponent(text),
              "_blank",
              "noopener,noreferrer",
            )
          }
        >
          Open in WhatsApp
        </button>
      </div>
    </Modal>
  );
}

function Memory({ ctx, close }) {
  const prefs = ctx.state.user.preferences;
  const gemini = ctx.state.playProvider === "gemini";
  const consent = gemini ? "allowGemini" : "allowRemote";
  const notes = ctx.records.filter((r) => r.kind === "memory" && r.mine);
  const toggle = (key, on) => ctx.prefs({ [key]: on });
  return (
    <Modal title="Nora preferences" onClose={close}>
      <div className="stack">
        <Toggle
          label="Use my history and memories"
          on={prefs.memoryEnabled}
          onChange={(on) => toggle("memoryEnabled", on)}
        />
        <p className="muted">
          Nora can follow recent topics and use saved interests to suggest play
          ideas. Turning this off keeps your notes and past answers. Delete each
          item to remove it.
        </p>
        <div className="between">
          <h3>Notes for {ctx.child.name}</h3>
          <button
            className="row nrChip"
            onClick={() => {
              close();
              ctx.log("memory");
            }}
          >
            <Plus size={16} /> Add
          </button>
        </div>
        {notes.length ? (
          notes.map((r) => (
            <button
              className="between nrNote"
              key={r.id}
              onClick={() => {
                close();
                ctx.log("memory", r);
              }}
            >
              {r.title}
              <ChevronRight size={18} />
            </button>
          ))
        ) : (
          <p className="muted">
            For example, “Loves songs and picture books.” Keep sensitive
            information out of notes.
          </p>
        )}
        {ctx.parent && !ctx.state.hosted && (
          <>
            <Toggle
              label="Allow online play planning"
              on={prefs[consent]}
              onChange={(on) => toggle(consent, on)}
            />
            <p className="muted">
              If enabled, {gemini ? "Google Gemini" : "OpenAI"} can rank and
              arrange play steps using theme tags and a list of eligible games.
              Your question, name, and chat history stay on this server. Other
              answers use local guidance.
            </p>
          </>
        )}
        <button className="btn secondary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}

function spokenAnswer(message) {
  return [message.answer.verdict, message.answer.text]
    .filter(Boolean)
    .join(". ");
}

export function Nora(ctx) {
  const { page, focus, state, child, months, go, toast, mutate } = ctx;
  const prefs = state.user.preferences;
  const myth = page === "Myth checker";
  const mode = myth ? "myth" : "chat";
  const messages = state.messages.filter(
    (m) => m.childId === child.id && m.mode === mode,
  );
  const [language, setLanguage] = useState(
    languages.includes(prefs.language) ? prefs.language : "English",
  );
  const [style, setStyle] = useState(styles[0]);
  const [draft, setDraft] = useState(typeof focus === "string" ? focus : "");
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [dialog, setDialog] = useState(null);
  const [speech, setSpeech] = useState({ listen: false, read: false });
  const [listening, setListening] = useState(false);
  const [reading, setReading] = useState(false);
  const queued = useRef(false),
    sending = useRef(false),
    mic = useRef(null);
  const input = useRef(null),
    answerBox = useRef(null);
  const [reportRevision, reviewReport] = useState(null);
  const [conflict, setConflict] = useState(null);
  const message = messages.find((m) => m.id === active);
  const status = message && (
    <p style={{ overflowWrap: "anywhere" }}>
      Latest bookmark: {message.saved ? "Saved" : "Not saved"}. Feedback:{" "}
      {message.feedback || "None"}.
    </p>
  );
  const a = message?.answer;

  useEffect(() => {
    setSpeech({
      listen:
        !state.hosted &&
        !!(window.SpeechRecognition || window.webkitSpeechRecognition),
      read: !state.hosted && !!window.speechSynthesis,
    });
    if (focus?.send && !queued.current) {
      queued.current = true;
      send(focus.send);
    }
    return stopSpeech;
  }, []);

  useEffect(() => {
    if (message) answerBox.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function stopSpeech() {
    if (mic.current) {
      mic.current.onresult = null;
      mic.current.abort();
      mic.current = null;
    }
    window.speechSynthesis?.cancel();
    setReading(false);
    setListening(false);
  }
  function dictate() {
    if (listening) {
      stopSpeech();
      return;
    }
    if (
      !window.confirm(
        "Your browser may send audio to its speech service. Avoid sensitive details. Continue with dictation?",
      )
    )
      return;
    stopSpeech();
    try {
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new Speech();
      mic.current = recognition;
      recognition.lang = speechLocale(language);
      recognition.onresult = (e) =>
        setDraft((old) =>
          (old + " " + e.results[0][0].transcript).trim().slice(0, 4000),
        );
      recognition.onend = () => {
        setListening(false);
        mic.current = null;
      };
      recognition.onerror = (e) => {
        if (e.error !== "aborted")
          toast("Dictation unavailable. Please type your question.");
      };
      recognition.start();
      setListening(true);
    } catch {
      toast("Could not start dictation. Please type instead.");
    }
  }
  function read() {
    if (reading) {
      stopSpeech();
      return;
    }
    stopSpeech();
    const voice = new SpeechSynthesisUtterance(spokenAnswer(message));
    voice.lang = speechLocale(message.language);
    const local = window.speechSynthesis
      .getVoices()
      .find(
        (v) => v.localService && v.lang.slice(0, 2) === voice.lang.slice(0, 2),
      );
    if (local) voice.voice = local;
    else if (
      !window.confirm(
        "A local voice is unavailable. Your browser may send this answer to a speech provider. Continue?",
      )
    )
      return;
    voice.onend = () => setReading(false);
    voice.onerror = (e) => {
      setReading(false);
      if (!["interrupted", "canceled"].includes(e.error))
        toast("This voice is unavailable.");
    };
    window.speechSynthesis.speak(voice);
    setReading(true);
  }

  async function send(question, requestedStyle = style) {
    question = question.trim();
    if (!question || sending.current) return;
    sending.current = true;
    stopSpeech();
    setBusy(true);
    setPending(question);
    try {
      const data = await mutate("nora", {
        childId: child.id,
        question,
        mode,
        language,
        style: requestedStyle,
        allowRemote: !!(
          ctx.parent &&
          prefs[state.playProvider === "gemini" ? "allowGemini" : "allowRemote"]
        ),
      });
      const latest = data?.messages.find(
        (m) =>
          m.childId === child.id && m.mode === mode && m.question === question,
      );
      if (latest) {
        setActive(latest.id);
        setDraft("");
      } else setDraft(question);
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }
  function select(m) {
    stopSpeech();
    setActive(m?.id ?? null);
    setDraft("");
    setDialog(null);
    if (!m) input.current?.focus();
  }
  async function update(data, revision = message.revision) {
    const result = await mutate(
      "messages/" + message.id,
      { ...data, revision },
      "PATCH",
      () => setConflict(message.id),
    );
    if (result) setConflict(null);
    return result;
  }
  const history = (
    <MyHistory
      messages={messages}
      active={active}
      select={select}
      busy={busy}
    />
  );
  return (
    <div className="nrRoot stack">
      <header className="between nrTitle">
        <div>
          <h1>{myth ? "Myth checker" : "Ask Nora"}</h1>
          <p className="muted">
            {child.name} · {ageLabel(months)}
          </p>
        </div>
        <div className="row">
          <button
            className="row nrChip"
            onClick={() => go(myth ? "Ask AI" : "Myth checker")}
          >
            {myth ? <MessageCircle size={17} /> : <ShieldCheck size={17} />}{" "}
            {myth ? "Ask Nora" : "Myth checker"}
          </button>
          <div className="nrMobile">
            <Action
              label="View history"
              icon={History}
              onClick={() => setDialog("history")}
            />
          </div>
          <Action
            label="Nora preferences"
            icon={Settings2}
            onClick={() => setDialog("memory")}
          />
        </div>
      </header>
      <div className="nrGrid">
        <section aria-label="Nora conversation" className="panel nrThread">
          {busy ? (
            <div className="nrBusy" role="status">
              <p className="nrQuestion">{pending}</p>
              <span className="row">
                <NoraMark size={36} /> Checking guidance…
              </span>
            </div>
          ) : !message ? (
            <div className="nrWelcome">
              <div className="nrGlow">
                <img
                  alt=""
                  width="128"
                  src={myth ? "/book.webp" : "/birds.webp"}
                />
              </div>
              <h2>
                {myth
                  ? "Heard something you’re unsure about?"
                  : "What’s on your mind, " +
                    state.user.name.split(" ")[0] +
                    "?"}
              </h2>
              <p className="muted">
                {myth
                  ? "Check one claim at a time against a small library of public guidance."
                  : "Ask about sleep, meals, play or how you’re doing."}
              </p>
              <div className="nrPrompts">
                {examples(myth, months).map(([Icon, q], index) => (
                  <button key={q} onClick={() => send(q)}>
                    <span className={"nrTone nrTone" + index}>
                      <Icon size={19} />
                    </span>
                    <span className="grow">{q}</span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <article className="nrReply" aria-live="polite" ref={answerBox}>
              <p className="nrQuestion">{message.question}</p>
              <div className="between nrLabel">
                <span className="row">
                  <NoraMark size={36} />
                  <b>Nora</b>
                  <small className="muted">
                    {["openai", "gemini"].includes(a.provider)
                      ? "AI-assisted play"
                      : "Local guide"}
                  </small>
                </span>
                <Action
                  label={message.saved ? "Remove bookmark" : "Save answer"}
                  on={message.saved}
                  icon={Bookmark}
                  onClick={() => update({ saved: !message.saved })}
                />
              </div>
              {conflict === message.id && (
                <div className="panel" role="alert">
                  <b>This answer changed elsewhere.</b>
                  {status}
                  <button className="link" onClick={() => setConflict(null)}>
                    Continue with latest answer
                  </button>
                </div>
              )}
              {a.verdict && <strong className="nrVerdict">{a.verdict}</strong>}
              <div
                className={"nrText " + a.risk}
                lang={message.language === "Hindi" ? "hi" : "en"}
              >
                {a.text}
              </div>
              {a.risk === "urgent" && (
                <a href="tel:112" className="btn">
                  Call 112 in India
                </a>
              )}
              {["fallback", "unconfigured"].includes(a.providerStatus) && (
                <small className="muted">
                  Online planning unavailable. Local suggestions shown.
                </small>
              )}
              {a.sources.length > 0 && (
                <>
                  <small className="muted">
                    Public references. This guidance has not been clinically
                    reviewed.
                  </small>
                  <div className="nrSources">
                    {a.sources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {s.organization} · {s.title} <ArrowUpRight size={14} />
                      </a>
                    ))}
                  </div>
                </>
              )}
              <div className="between nrTools">
                <div className="row">
                  {speech.read && (
                    <Action
                      icon={reading ? Square : Volume2}
                      on={reading}
                      label={reading ? "Stop audio" : "Read aloud"}
                      onClick={read}
                    />
                  )}
                  <Action
                    icon={Share2}
                    label="Share answer"
                    onClick={() => setDialog("share")}
                  />
                  <Action
                    icon={ThumbsUp}
                    label="Helpful"
                    on={message.feedback === "helpful"}
                    onClick={() =>
                      update({
                        feedback:
                          message.feedback === "helpful" ? "" : "helpful",
                      })
                    }
                  />
                  <Action
                    icon={ThumbsDown}
                    label="Report an issue"
                    on={!!message.feedback && message.feedback !== "helpful"}
                    onClick={() => {
                      toast("");
                      reviewReport(message.revision);
                      setDialog("report");
                    }}
                  />
                  <Action
                    icon={Trash2}
                    label="Delete answer"
                    onClick={async () => {
                      if (
                        confirm(
                          "Permanently delete this question and answer?",
                        ) &&
                        (await mutate(
                          "messages/" +
                            message.id +
                            "?revision=" +
                            message.revision,
                          null,
                          "DELETE",
                          () => setConflict(message.id),
                        ))
                      )
                        select(null);
                    }}
                  />
                </div>
                {a.risk === "routine" && message.style !== styles[4] && (
                  <button
                    className="link"
                    onClick={() => send(message.question, styles[4])}
                  >
                    Explain to my family
                  </button>
                )}
              </div>
            </article>
          )}
          <form
            className="nrComposer"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <div className="nrOptions">
              <select
                aria-label="Answer style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
              >
                {styles.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Answer language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {languages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="nrAsk">
              <textarea
                aria-label={myth ? "Claim to check" : "Question for Nora"}
                rows={2}
                ref={input}
                placeholder={
                  listening
                    ? "Listening…"
                    : myth
                      ? "Paste a short claim…"
                      : "Ask Nora a question…"
                }
                maxLength={4000}
                value={draft}
                disabled={busy}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
              />
              {speech.listen && (
                <Action
                  icon={listening ? Square : Mic}
                  label={listening ? "Stop listening" : "Dictate question"}
                  on={listening}
                  disabled={busy}
                  onClick={dictate}
                />
              )}
              <button
                type="submit"
                className="nrSend"
                disabled={!draft.trim() || busy}
                aria-label={myth ? "Check claim" : "Send question"}
              >
                <ArrowUp size={22} />
              </button>
            </div>
            <div className="nrFoot">
              <button type="button" onClick={() => setDialog("memory")}>
                <LockKeyhole size={13} /> Memory{" "}
                {prefs.memoryEnabled ? "on" : "off"}
              </button>
              <small>
                Educational demo · No clinical review. Emergency in India?{" "}
                <a href="tel:112">Call 112</a>
              </small>
            </div>
          </form>
        </section>
        <aside className="panel nrDesktop">{history}</aside>
      </div>

      {dialog === "history" && (
        <Modal title="Your questions" onClose={() => setDialog(null)}>
          {history}
        </Modal>
      )}
      {dialog === "memory" && (
        <Memory ctx={ctx} close={() => setDialog(null)} />
      )}
      {dialog === "share" && message && (
        <ShareAnswer
          message={message}
          close={() => setDialog(null)}
          toast={toast}
        />
      )}
      {dialog === "report" && message && (
        <Modal title="What could be better?" onClose={() => setDialog(null)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const feedback = new FormData(e.currentTarget).get("reason");
              if (
                reportRevision === message.revision &&
                (await update({ feedback }, reportRevision))
              ) {
                setDialog(null);
                toast("Feedback saved");
              }
            }}
          >
            <p className="muted">
              Flag this answer for review. For urgent concerns contact emergency
              services directly.
            </p>
            <select aria-label="Feedback reason" name="reason">
              <option>Potentially unsafe</option>
              <option>Incorrect guidance</option>
              <option>Unclear answer</option>
              <option>Not relevant</option>
            </select>
            {reportRevision !== message.revision && (
              <div className="panel stack" role="alert">
                <b>This answer changed. Your feedback is still a draft.</b>
                {status}
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    reviewReport(message.revision);
                    setConflict(null);
                  }}
                >
                  Review my feedback
                </button>
              </div>
            )}
            <button
              className="btn"
              disabled={reportRevision !== message.revision}
            >
              <Check size={18} /> Save feedback
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
