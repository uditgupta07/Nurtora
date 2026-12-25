import React from "react";
import { Toggle, Field } from "./ui";

const goals = {
  Language: "Describe a familiar object and wait for a sound, word or gesture.",
  Movement: "Mirror a small movement together, seated if preferred.",
  "Social interaction": "Take turns choosing a favourite song.",
  "Sensory exploration": "Compare the feel of two clean towels together.",
  "Problem solving": "Plan the steps for tidying a shelf together.",
  "Daily living": "Pair clean socks and put them away together.",
};

export function VideoPreferences({ ctx }) {
  const { child, months, parent } = ctx;
  const p = child.profile;
  const goal = Object.hasOwn(goals, p.videoGoal) ? p.videoGoal : "Language";
  const save = (profile) =>
    ctx.mutate(
      "children/" + child.id,
      { revision: child.revision, profile },
      "PATCH",
    );
  return (
    <section className="panel stack">
      <h2>Learning Videos</h2>
      {months < 24 ? (
        <p>
          Under two · Videos are off. Try an off-screen activity with{" "}
          {child.name}, such as taking turns making a gentle sound.
        </p>
      ) : !parent ? (
        <p>
          A parent manages this child’s screen preferences. Try a shared
          activity instead.
        </p>
      ) : (
        <>
          <p>
            Optional for {child.name}. Watch together and take breaks. These
            choices do not enable autoplay or a recommendation feed.
          </p>
          <Toggle
            label="Allow reviewed videos"
            on={p.videoConsent === true}
            onChange={(videoConsent) => save({ videoConsent })}
          />
          {p.videoConsent === true && (
            <>
              <Field
                label="Learning goal"
                options={Object.keys(goals)}
                value={goal}
                onChange={(e) => save({ videoGoal: e.target.value })}
              />
              <Field
                label="Video language"
                options={[
                  "English",
                  "Hindi",
                  "Tamil",
                  "Bengali",
                  "Marathi",
                  "Kannada",
                ]}
                value={p.videoLanguage || "English"}
                onChange={(e) => save({ videoLanguage: e.target.value })}
              />
              <Field
                label="Viewing limit (minutes per session)"
                options={[5, 10, 15, 20]}
                value={p.videoMinutes || 5}
                onChange={(e) => save({ videoMinutes: Number(e.target.value) })}
              />
              <strong>{goal} · Videos unavailable</strong>
              <small>
                No manually reviewed YouTube links are available. The limit is a
                saved preference. There is no active player or timer.
              </small>
              <p>Off-screen idea · {goals[goal]}</p>
            </>
          )}
        </>
      )}
      <button className="link" onClick={() => ctx.go("Development")}>
        Explore off-screen activities
      </button>
    </section>
  );
}
