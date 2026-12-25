import { useState, useRef, useEffect } from "react";
import { ArrowUp, ArrowDown, Copy, Plus } from "lucide-react";
import { Modal, Field, Badge, FlexibleFeeds, VisitReminder } from "./ui";
import { clock, dateLabel } from "./model.mjs";
import { dayMeals, dayPlay } from "./library";
import {
  dayRows,
  draftRow,
  newItem,
  resolveMeals,
  revisions,
  routineTypes,
  suggest,
  swapTimes,
} from "./planning.mjs";

export function RoutineModes({ ctx, day }) {
  const [mode, setMode] = useState("");
  if (!ctx.canWrite("task")) return null;
  return (
    <>
      <FlexibleFeeds ctx={ctx} day={day} />
      <div className="row wrap routineModes">
        {["Suggest a routine", "Build my own"].map((name) => (
          <button
            className="btn secondary"
            key={name}
            onClick={() => setMode(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {mode && (
        <Editor
          key={ctx.child.id + day}
          ctx={ctx}
          day={day}
          mode={mode}
          close={() => setMode("")}
        />
      )}
    </>
  );
}

function payload({
  id,
  kind,
  title,
  time,
  icon,
  subtitle,
  assignee,
  mealSlot,
  remindBefore,
  autoPlay,
}) {
  return {
    id,
    kind,
    ...(kind === "appointment" ? { remindBefore: remindBefore ?? -1 } : {}),
    title: title.trim(),
    time,
    icon,
    subtitle: mealSlot || autoPlay ? "" : subtitle.trim(),
    assignee,
    mealSlot,
    autoPlay,
  };
}
function Editor({ ctx, day, mode, close }) {
  const suggested = mode === "Suggest a routine";
  const live = dayRows(ctx, day);
  const [base, setBase] = useState(live);
  const [rows, setRows] = useState(() => base.map(draftRow));
  const [setup, configure] = useState(suggested);
  const [editing, edit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const serial = useRef(0);
  const active = useRef(null);
  useEffect(() => {
    if (editing) active.current?.scrollIntoView({ block: "nearest" });
  }, [editing]);
  const key = () => "draft-" + ++serial.current;
  const [hours, setHours] = useState({
    start: "08:00",
    end: "19:00",
    helper: "",
    from: "09:00",
    until: "17:00",
  });
  const helpers = ctx.state.family.members.filter(
    (m) =>
      m.role !== "viewer" &&
      (!m.childIds || m.childIds.includes(ctx.child.id)) &&
      (!m.categories || m.categories.includes("schedule")) &&
      (!m.expires || m.expires >= day),
  );
  const names = [...new Set(helpers.map((m) => m.name))];
  const stale =
    conflict ||
    JSON.stringify(revisions(base)) !== JSON.stringify(revisions(live));
  const sorted = [...rows].sort((a, b) => a.time.localeCompare(b.time));
  const movable = sorted.filter((r) => !r.locked);
  const changes = sorted.filter(
    (r) =>
      !r.locked &&
      (!r.id ||
        JSON.stringify(payload(r)) !==
          JSON.stringify(
            payload(draftRow(base.find((old) => old.id === r.id))),
          )),
  );
  const previews = resolveMeals(
    {
      ...ctx,
      records: [
        ...ctx.records.filter(
          (r) => r.kind === "plan" || r.kind === "inventory",
        ),
        ...sorted.map((row) => ({
          id: row.key,
          at: day + "T" + row.time,
          kind: row.kind,
          data: row,
          title: row.title,
        })),
      ],
    },
    dayMeals,
    dayPlay,
  );
  const update = (row, change) =>
    setRows(rows.map((r) => (r === row ? { ...r, ...change } : r)));
  function append(item) {
    const added = { ...item, key: key(), id: undefined };
    setRows([...rows, added]);
    edit(added.key);
  }
  function prepare(e) {
    e.preventDefault();
    const additions = suggest(ctx, day, rows, hours);
    setRows([...rows, ...additions.map((r) => ({ ...r, key: key() }))]);
    configure(false);
  }
  const invalid = rows.some((r) => !r.time || !r.title.trim());
  const collision = changes.some((r) =>
    sorted.some((o) => o !== r && o.time === r.time),
  );
  async function save(e) {
    e.preventDefault();
    if (
      stale ||
      !changes.length ||
      busy ||
      invalid ||
      collision ||
      changes.length > 24
    )
      return;
    setBusy(true);
    const result = await ctx.mutate(
      "routines",
      {
        childId: ctx.child.id,
        day,
        baseline: revisions(base),
        items: changes.map((row) => ({
          ...payload(row),
          playId: row.autoPlay
            ? previews.find((p) => p.id === row.key).data.playId
            : "",
        })),
      },
      "POST",
      () => setConflict(true),
    );
    setBusy(false);
    if (result) {
      close();
      ctx.toast("Routine saved");
    }
  }
  return (
    <Modal title={mode} onClose={close}>
      <div className="stack routineDraft">
        <p>
          <b>{ctx.child.name}</b> · {dateLabel(day, true)} · India time
        </p>
        <FlexibleFeeds ctx={ctx} day={day} preview />
        {stale && (
          <div className="sharingNotice" role="alert">
            This schedule changed. Your draft is still below. Reload to replace
            it with the latest day.
            <button
              className="link"
              type="button"
              onClick={() => {
                setBase(live);
                setRows(live.map(draftRow));
                setConflict(false);
                configure(suggested);
                edit(null);
              }}
            >
              Reload latest day
            </button>
          </div>
        )}
        {setup ? (
          <form className="stack" onSubmit={prepare}>
            <p>
              Choose the part of the day you want to plan. We’ll suggest missing
              activities around saved plans. Adjust any suggestion before
              saving.
            </p>
            <div className="pair">
              {["start", "end"].map((k) => (
                <Field
                  key={k}
                  label={k === "start" ? "Start of day" : "End of day"}
                  type="time"
                  required
                  value={hours[k]}
                  onChange={(e) => setHours({ ...hours, [k]: e.target.value })}
                />
              ))}
            </div>
            <label className="field">
              Available caregiver
              <select
                value={hours.helper}
                onChange={(e) => setHours({ ...hours, helper: e.target.value })}
              >
                <option value="">Anyone</option>
                {names.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            {hours.helper && (
              <>
                <div className="pair">
                  {["from", "until"].map((k) => (
                    <Field
                      key={k}
                      type="time"
                      label={
                        k === "from" ? "Available from" : "Available until"
                      }
                      required
                      value={hours[k]}
                      onChange={(e) =>
                        setHours({ ...hours, [k]: e.target.value })
                      }
                    />
                  ))}
                </div>
                <small>
                  Outside this window, suggestions stay open to anyone.
                </small>
              </>
            )}
            {hours.start >= hours.end ||
            (hours.helper && hours.from >= hours.until) ? (
              <p role="alert">Choose an end time after the start time.</p>
            ) : (
              <button className="btn" disabled={stale}>
                Preview routine
              </button>
            )}
          </form>
        ) : (
          <form className="stack" onSubmit={save}>
            <small>
              Shared with people who can see this schedule. Arrows swap times.
              Edit saved appointments in Calendar. Only published meal ideas
              appear here. Follow your family’s feeding plan.
            </small>
            {suggested && sorted.length > 0 && !rows.some((r) => !r.id) && (
              <p>
                There’s nothing to add automatically. Edit a saved task or add
                an item below.
              </p>
            )}
            {sorted.length === 0 && (
              <p>Start with one activity. Add others when you’re ready.</p>
            )}
            {sorted.map((row) => {
              const position = movable.indexOf(row);
              const isOpen = editing === row.key;
              const preview = previews.find((p) => p.id === row.key);
              return (
                <div
                  ref={isOpen ? active : null}
                  key={row.key}
                  className="draftItem"
                >
                  <div className="row">
                    <button
                      type="button"
                      className="row grow draftLabel"
                      disabled={row.locked}
                      onClick={() => edit(isOpen ? null : row.key)}
                      aria-expanded={isOpen}
                    >
                      <Badge kind={row.icon} />
                      <span>
                        <small>
                          {row.time ? clock(day + "T" + row.time) : "Set time"}{" "}
                          ·{" "}
                          {row.status ||
                            (row.kind === "appointment"
                              ? "Appointment"
                              : row.id
                                ? "Saved"
                                : "New")}
                        </small>
                        <b>{row.title || "Untitled"}</b>
                        <small>
                          {[preview?.data.subtitle, row.assignee]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                    </button>
                    {!row.locked && (
                      <div className="row">
                        {[-1, 1].map((delta) => {
                          const other = movable[position + delta];
                          return (
                            <button
                              className="iconBtn"
                              type="button"
                              key={delta}
                              aria-label={
                                "Move " +
                                row.title +
                                (delta < 0 ? " earlier" : " later")
                              }
                              disabled={!other || other.time === row.time}
                              onClick={() =>
                                setRows(swapTimes(rows, row, other))
                              }
                            >
                              {delta < 0 ? (
                                <ArrowUp size={17} />
                              ) : (
                                <ArrowDown size={17} />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {!row.locked && isOpen && (
                    <div className="stack">
                      <div className="pair">
                        <label className="field">
                          Activity
                          <select
                            value={row.type}
                            onChange={(e) => {
                              const next = newItem(
                                e.target.value,
                                row.time,
                                row.assignee,
                              );
                              update(row, {
                                ...next,
                                title:
                                  !row.title ||
                                  row.title === routineTypes[row.type][0] ||
                                  row.title === "Wind down"
                                    ? next.title
                                    : row.title,
                                subtitle: row.subtitle,
                              });
                            }}
                          >
                            {Object.entries(routineTypes)
                              .filter(
                                ([type]) => !row.id || type !== "appointment",
                              )
                              .map(([type, [label]]) => (
                                <option key={type} value={type}>
                                  {label}
                                </option>
                              ))}
                          </select>
                        </label>
                        <Field
                          label="Time"
                          type="time"
                          required
                          value={row.time}
                          onChange={(e) =>
                            update(row, { time: e.target.value })
                          }
                        />
                      </div>
                      <Field
                        label="Title"
                        required
                        maxLength={250}
                        value={row.title}
                        onChange={(e) => update(row, { title: e.target.value })}
                      />
                      {row.type === "appointment" && (
                        <VisitReminder
                          value={row.remindBefore}
                          onChange={(remindBefore) =>
                            update(row, { remindBefore })
                          }
                        />
                      )}
                      {row.type === "feed" && ctx.canRead("feed") && (
                        <label className="field">
                          Meal planner
                          <select
                            value={row.mealSlot}
                            onChange={(e) =>
                              update(row, { mealSlot: e.target.value })
                            }
                          >
                            <option value="">Use my own plan</option>
                            {["Breakfast", "Lunch", "Dinner"].map((slot) => (
                              <option key={slot}>{slot}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      {row.type === "play" && (
                        <label className="row">
                          <input
                            type="checkbox"
                            checked={row.autoPlay}
                            onChange={(e) =>
                              update(row, { autoPlay: e.target.checked })
                            }
                          />
                          Use age-matched play
                        </label>
                      )}
                      {!row.mealSlot && !row.autoPlay && (
                        <Field
                          label="Plan details"
                          value={row.subtitle}
                          maxLength={250}
                          onChange={(e) =>
                            update(row, { subtitle: e.target.value })
                          }
                        />
                      )}
                      <Field
                        label="Who’s helping?"
                        options={[
                          ...new Set(
                            ["Anyone", ...names, row.assignee].filter(Boolean),
                          ),
                        ]}
                        value={row.assignee || "Anyone"}
                        onChange={(e) =>
                          update(row, { assignee: e.target.value })
                        }
                      />
                      <div className="between wrap">
                        {row.kind === "task" && (
                          <button
                            type="button"
                            className="link"
                            onClick={() => append({ ...row, time: "" })}
                          >
                            <Copy size={15} /> Repeat item
                          </button>
                        )}
                        {!row.id && (
                          <button
                            type="button"
                            className="link danger"
                            onClick={() =>
                              setRows(rows.filter((r) => r !== row))
                            }
                          >
                            Remove
                          </button>
                        )}
                        <button
                          className="link"
                          type="button"
                          onClick={() => edit(null)}
                        >
                          Close item
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              className="btn secondary"
              onClick={() =>
                append({ ...newItem("other", "", "Anyone"), title: "" })
              }
            >
              <Plus size={16} /> Add item
            </button>
            {invalid ? (
              <p role="alert">Give each item a time and title.</p>
            ) : collision ? (
              <p role="alert">
                Two items have the same time. Choose a different time.
              </p>
            ) : changes.length > 24 ? (
              <p role="alert">Save up to 24 changes at a time.</p>
            ) : (
              <button
                className="btn"
                disabled={!changes.length || busy || stale}
              >
                {busy ? "Saving…" : "Save day plan"}
              </button>
            )}
          </form>
        )}
      </div>
    </Modal>
  );
}
