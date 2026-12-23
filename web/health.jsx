import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Download,
  FileText,
  LockKeyhole,
  Plus,
  Trash2,
} from "lucide-react";
import { api, dateLabel, clock } from "./model.mjs";
import { historyFor, measures, plot } from "./measurements.mjs";
import { Field, Modal, details } from "./ui";

function day(at) {
  return dateLabel(at) + " " + at.slice(0, 4);
}

export function Growth({ ctx }) {
  const [key, select] = useState(
    () =>
      Object.keys(measures).find((k) => historyFor(ctx.records, k).length) ||
      "kg",
  );
  const history = historyFor(ctx.records, key);
  const first = history[0],
    last = history.at(-1);
  const chart = plot(history, key);
  const { label, unit } = measures[key];
  const [expanded, expand] = useState(false);
  return (
    <section className="panel stack growthPanel" aria-label="Growth history">
      <div className="between wrap">
        <h2>Growth history</h2>
        <button className="link" onClick={() => ctx.log("growth")}>
          <Plus size={17} />
          Measure
        </button>
      </div>
      <div className="measureTabs" role="group" aria-label="Measurement">
        {Object.entries(measures).map(([id, metric]) => (
          <button
            key={id}
            aria-pressed={key === id}
            aria-label={metric.label}
            onClick={() => {
              select(id);
              expand(false);
            }}
          >
            {id === "cm" ? "Length" : id === "headCm" ? "Head" : metric.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <small>
          {label} · {last ? day(last.record.at) : unit}
        </small>
        {last ? (
          <div className="latestReading">
            <strong>{last.value}</strong> {unit}
          </div>
        ) : (
          <p className="measureHint">
            No {label.toLowerCase()} recorded yet. Add a measurement from{" "}
            {ctx.child.name}’s next check-up.
          </p>
        )}
      </div>
      {history.length > 1 && (
        <div className="plotArea" aria-hidden="true">
          <div className="scale">
            <small>{chart.top}</small>
            <small>{chart.bottom}</small>
          </div>
          <div className="plotLine">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <polyline
                points={chart.points.map(({ x, y }) => x + "," + y).join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            </svg>
            {chart.points.map(({ x, y }, i) => (
              <i
                key={history[i].record.id}
                style={{ left: x + "%", top: y + "%" }}
              />
            ))}
          </div>
          <div className="between plotDates">
            <small>{day(first.record.at)}</small>
            <small>{day(last.record.at)}</small>
          </div>
        </div>
      )}
      {history.length === 1 && (
        <small>A chart will appear after the next measurement.</small>
      )}
      {last && (
        <div>
          <button
            className="between historyToggle"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            {expanded ? "Hide" : "View"} {history.length}{" "}
            {history.length === 1 ? "measurement" : "measurements"}
            <ChevronRight size={18} />
          </button>
          {expanded && (
            <ul className="measureList">
              {history
                .slice()
                .reverse()
                .map(({ record: r, value }) => (
                  <li key={r.id}>
                    <button
                      className="between"
                      aria-label={
                        "Edit " +
                        label +
                        " " +
                        value +
                        " " +
                        unit +
                        " on " +
                        day(r.at) +
                        " at " +
                        clock(r.at)
                      }
                      onClick={() => ctx.log("growth", r)}
                    >
                      <span>
                        {day(r.at)} · {clock(r.at)}
                      </span>
                      <strong>
                        {value} {unit}
                      </strong>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
      <small>
        Only the measurements you enter are shown. Ask your clinician how to
        read them.{" "}
        {ctx.months > 60 ? (
          <a href="https://www.who.int/tools/growth-reference-data-for-5to19-years">
            WHO growth reference · 5 to 19 years
          </a>
        ) : (
          <a
            href={
              "https://www.who.int/tools/child-growth-standards/standards/" +
              {
                kg: "weight-for-age",
                cm: "length-height-for-age",
                headCm: "head-circumference-for-age",
              }[key]
            }
          >
            WHO chart · {label.toLowerCase()} for age
          </a>
        )}
      </small>
    </section>
  );
}

function ArchiveArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 84 72" width="74" height="64">
      <path
        fill="#8fbba2"
        d="M7 18Q7 12 13 12H30L38 20H71Q78 20 77 27L73 61H8Z"
      />
      <g transform="rotate(9 47 36)">
        <rect
          x="23"
          y="6"
          width="44"
          height="49"
          rx="5"
          fill="#ffefcd"
          stroke="#bc8957"
          strokeWidth="1.5"
        />
        <path
          d="M33 17H56M33 23H49"
          fill="none"
          stroke="#bd8c5f"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M6 34Q5 29 11 29H74Q80 29 79 34L75 58Q74 64 68 64H16Q10 64 10 58Z"
        fill="#cde6d1"
        stroke="#477a61"
        strokeWidth="1.6"
      />
      <path
        d="M43 55C37 51 29 45 34 40C37 37 41 39 43 42C46 37 51 37 53 41Q56 47 43 55Z"
        fill="#36715b"
      />
      <path
        d="M13 5V10M10.5 7.5H15.5M77 7V14M73.5 10.5H80.5"
        stroke="#d49960"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function bytes(n) {
  return n < 1024 * 1024
    ? Math.max(1, Math.round(n / 1024)) + " KB"
    : Number((n / 1048576).toFixed(1)) + " MB";
}

function encode(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () =>
      reject(new Error("Couldn’t read the file. Choose it again."));
    reader.readAsDataURL(file);
  });
}

export function Documents({ ctx }) {
  const path = "children/" + ctx.child.id + "/documents";
  const [folder, setFolder] = useState(null),
    [dialog, open] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [warning, setWarning] = useState("");
  const version = useRef(0);
  async function refresh() {
    const id = ++version.current;
    setError("");
    try {
      const result = await api(path);
      if (id === version.current) setFolder(result);
    } catch (e) {
      if (id === version.current) {
        setFolder(null);
        if ([401, 403, 404].includes(e.status)) open(null);
        setError(e.message);
      }
    }
  }
  useEffect(() => {
    refresh();
    function sync() {
      if (!document.hidden) refresh();
    }
    const timer = setInterval(sync, 30000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      version.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [path]);

  function show(value) {
    if (!busy) {
      ctx.toast("");
      setWarning("");
      open(value);
    }
  }
  async function save(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("file");
    if (!file.size || file.size > 4 * 1024 * 1024) {
      setWarning("Choose a non-empty file up to 4 MB.");
      return;
    }
    setBusy(true);
    setWarning("");
    try {
      const content = await encode(file);
      const result = await ctx.mutate(path, {
        content,
        title: form.get("title"),
        category: form.get("category"),
        date: form.get("date"),
      });
      if (result) {
        version.current++;
        setFolder(result);
        open(null);
        ctx.toast("Document saved");
      }
    } catch (e) {
      setWarning(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      const result = await ctx.mutate(path + "/" + dialog.id, {}, "DELETE");
      if (result) {
        version.current++;
        setFolder(result);
        open(null);
        ctx.toast("Document removed");
      }
    } finally {
      setBusy(false);
    }
  }
  async function download(item) {
    setBusy(true);
    setWarning("");
    try {
      const response = await fetch(
        "/api/" + path + "/" + (item?.id || "export"),
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error((await response.json()).error);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = item
        ? "nurtora-" + item.id + "." + item.format
        : "nurtora-documents.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      open(null);
    } catch (e) {
      setWarning(e.message || "Download failed. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const items = folder?.items || [];
  return (
    <section
      className="panel stack documents"
      tabIndex={-1}
      aria-label="Health documents"
    >
      <div className="row">
        <ArchiveArt />
        <div>
          <h2>Health documents</h2>
          <small>
            <LockKeyhole size={13} /> Parents only · Encrypted copies
          </small>
        </div>
      </div>
      {error ? (
        <div role="alert">
          {error}{" "}
          <button className="link" onClick={refresh}>
            Try again
          </button>
        </div>
      ) : !folder ? (
        <p role="status">Opening folder…</p>
      ) : (
        <>
          {items.length ? (
            <div className="docsList">
              {items.map((item) => (
                <div key={item.id} className="row docItem">
                  <button
                    className="row grow"
                    aria-label={
                      "Download " +
                      item.title +
                      " · " +
                      item.category +
                      " · " +
                      day(item.date) +
                      " · " +
                      item.format.toUpperCase() +
                      " · " +
                      bytes(item.size)
                    }
                    onClick={() => show({ view: "download", item })}
                  >
                    <FileText size={20} />
                    <span className="grow">
                      <b>{item.title}</b>
                      <small>
                        {item.category} · {day(item.date)}
                      </small>
                      <small>
                        {item.format.toUpperCase()} · {bytes(item.size)}
                      </small>
                    </span>
                    <Download size={18} />
                  </button>
                  <button
                    className="iconBtn"
                    aria-label={"Delete " + item.title}
                    onClick={() => show({ view: "delete", ...item })}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p>
              Keep {ctx.child.name}’s visit notes, vaccination cards and test
              results together. Use fictional samples only.
            </p>
          )}
          {items.length > 0 && (
            <small>
              {bytes(folder.used)} of {bytes(folder.capacity)} · {items.length}{" "}
              of {folder.limit} files
            </small>
          )}
          <div className="between wrap">
            <button
              className="btn secondary"
              onClick={() => show({ view: "add" })}
            >
              <Plus size={17} />
              Add document
            </button>
            {items.length > 0 && (
              <button
                className="link"
                onClick={() => show({ view: "download" })}
              >
                Download all
              </button>
            )}
          </div>
        </>
      )}
      {dialog && (
        <Modal
          onClose={() => show(null)}
          title={
            dialog.view === "add"
              ? "Add document"
              : dialog.view === "delete"
                ? "Delete document?"
                : "Download a copy?"
          }
        >
          {dialog.view === "add" ? (
            <form className="stack" onSubmit={save}>
              <small>
                Use fictional files only. {ctx.child.name}’s parents can open
                and delete these documents. They stay out of the visit summary.
              </small>
              <Field
                required
                name="file"
                label="PDF, JPEG or PNG · Up to 4 MB"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={() => setWarning("")}
              />
              <small>
                We save a flat copy. PDFs can have up to 6 pages. Forms,
                signatures and searchable text may be lost. Keep the original
                and check your copy.
              </small>
              <Field
                label="Document title"
                name="title"
                placeholder="e.g. December check-up"
                maxLength={100}
                required
              />
              <div className="pair">
                <Field
                  label="Category"
                  name="category"
                  options={[
                    "Visit note",
                    "Vaccination card",
                    "Test result",
                    "Prescription",
                    "Other",
                  ]}
                />
                <Field
                  label="Document date"
                  name="date"
                  type="date"
                  min="1900-01-01"
                  max={ctx.today}
                  defaultValue={ctx.today}
                  required
                />
              </div>
              {warning && (
                <p className="danger" role="alert">
                  {warning}
                </p>
              )}
              <button className="btn" disabled={busy}>
                {busy ? "Preparing copy…" : "Save document"}
              </button>
            </form>
          ) : dialog.view === "delete" ? (
            <div className="stack">
              <p>
                Remove <b>{dialog.title}</b> from {ctx.child.name}’s folder for
                all parents? This can’t be undone. Downloaded copies will
                remain.
              </p>
              <button
                className="btn deleteCopy"
                disabled={busy}
                onClick={remove}
              >
                {busy ? "Deleting…" : "Delete document"}
              </button>
              <button
                className="link"
                disabled={busy}
                onClick={() => show(null)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="stack">
              <p>
                <b>
                  {dialog.item?.title || "All documents for " + ctx.child.name}
                </b>{" "}
                will be saved unencrypted on this device. Only continue on a
                device you trust.
              </p>
              {warning && (
                <p className="danger" role="alert">
                  {warning}
                </p>
              )}
              <button
                className="btn"
                disabled={busy}
                onClick={() => download(dialog.item)}
              >
                {busy
                  ? "Preparing…"
                  : dialog.item
                    ? "Download " + dialog.item.format.toUpperCase()
                    : "Download ZIP"}
              </button>
              <button
                className="link"
                disabled={busy}
                onClick={() => show(null)}
              >
                Cancel
              </button>
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}

export function VisitSummary({ ctx, logs, preview, outdated }) {
  const [excluded, setExcluded] = useState([]);
  const sections = [
    ["observation", "Observations and questions"],
    ["growth", "Growth measurements"],
    ["vaccine", "Vaccinations"],
    ["appointment", "Appointments"],
  ];
  const p = ctx.child.profile;
  if (outdated)
    return (
      <article className="visitPrint">
        Refresh the visit summary to review recent changes.
      </article>
    );
  return (
    <article
      className={preview ? "visitPrint panel stack reviewing" : "visitPrint"}
    >
      {preview && (
        <div className="noPrint stack">
          <b>Choose what to include</b>
          <small>
            Review the saved details below. Journal search filters do not apply.
            Documents are excluded. The name and birth date are always included.
          </small>
          <div className="row wrap">
            {[
              [
                "profile",
                "Profile notes, allergies, restrictions and emergency contact",
              ],
              ...sections.filter(([kind]) => logs.some((r) => r.kind === kind)),
            ].map(([kind, title]) => (
              <label key={kind} className="row">
                <input
                  type="checkbox"
                  checked={!excluded.includes(kind)}
                  onChange={() =>
                    setExcluded((old) =>
                      old.includes(kind)
                        ? old.filter((x) => x !== kind)
                        : [...old, kind],
                    )
                  }
                />
                {title}
              </label>
            ))}
          </div>
        </div>
      )}
      <h2>Visit summary · {day(ctx.today)}</h2>
      <p>
        <b>{ctx.child.name}</b> - Born {day(ctx.child.dob)} · Family entries in
        India time
      </p>
      {!excluded.includes("profile") && (
        <p>
          <b>Allergies</b> · {p.allergies.join(", ") || "None recorded"}
          <br />
          <b>Dietary restrictions</b> · {p.restrictions || "None recorded"}
          {ctx.parent && p.medical && (
            <>
              <br />
              <b>Care notes</b> · {p.medical}
            </>
          )}
          {p.emergency && (
            <>
              <br />
              <b>Emergency contact</b> · {p.emergency}
            </>
          )}
        </p>
      )}
      {sections.map(([kind, title]) => {
        if (excluded.includes(kind)) return null;
        const group = logs.filter((r) => r.kind === kind);
        return group.length ? (
          <section key={kind}>
            <h3>{title}</h3>
            {group.map((r) => (
              <div className="printEntry" key={r.id}>
                <b>
                  {day(r.at)} · {clock(r.at)} · {r.title}
                </b>
                {r.data.since && <p>First noticed · {r.data.since}</p>}
                {r.data.questions && <p>Questions · {r.data.questions}</p>}
                {details(r) && <p>{details(r)}</p>}
              </div>
            ))}
          </section>
        ) : null;
      })}
      <small>
        This summary contains family observations. A clinician can help
        interpret the measurements.
      </small>
      {preview && (
        <button className="btn noPrint" onClick={() => window.print()}>
          Print / PDF
        </button>
      )}
    </article>
  );
}
