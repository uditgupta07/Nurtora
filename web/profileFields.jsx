import { useState } from "react";
import { Field } from "./ui";

const roles = ["Mother", "Father", "Nanny", "Grandparent"];
export function Relationship({ value = "", required = false }) {
  const [choice, choose] = useState(
    value && !roles.includes(value) ? "Custom" : value,
  );
  return (
    <>
      <label className="field">
        Your relationship to the child
        <select
          required={required}
          value={choice}
          name={choice === "Custom" ? undefined : "relationship"}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="" disabled={!!value}>
            {required ? "Choose a relationship" : "Skip for now"}
          </option>
          {[...roles, "Custom"].map((role) => (
            <option key={role}>{role}</option>
          ))}
        </select>
      </label>
      {choice === "Custom" && (
        <Field
          label="Custom relationship"
          name="relationship"
          defaultValue={roles.includes(value) ? "" : value}
          maxLength={64}
          pattern=".*\S.*"
          required
        />
      )}
      <small>Only you see this label. It doesn’t change your access.</small>
    </>
  );
}

export function Measurement({ name, label, units, dob, today }) {
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  return (
    <div className="stack">
      <div className="pair">
        <Field
          label={label}
          name={name}
          type="number"
          min="0.01"
          step="any"
          required={!!date}
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
        <Field label={label + " unit"} name={name + "Unit"} options={units} />
      </div>
      <Field
        type="date"
        name={name + "Date"}
        label={label + " measurement date"}
        min={dob}
        max={today}
        required={!!number}
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
    </div>
  );
}

export function CareDetails({ profile: p, editing }) {
  return (
    <>
      <details>
        <summary>Health & emergency contact</summary>
        <div className="stack">
          <small>
            Parents only. These details are parent-reported. Nurtora cannot
            verify clinician confirmation.
          </small>
          <Field
            label="Relevant health conditions"
            name="conditions"
            defaultValue={p.conditions}
            maxLength={500}
          />
          <Field
            label="Current medications"
            name="medications"
            defaultValue={p.medications}
            maxLength={500}
          />
          <Field
            label="Care notes for parents"
            name="medical"
            defaultValue={p.medical}
            maxLength={500}
          />
          <Field
            label="What a clinician confirmed, as reported by you"
            name="clinicianNotes"
            defaultValue={p.clinicianNotes}
            maxLength={500}
            area
          />
          <Field
            label="Emergency contact"
            name="emergency"
            defaultValue={p.emergency}
            maxLength={500}
            placeholder="Name and phone number"
          />
          <label className="row">
            <input
              type="checkbox"
              name="shareEmergency"
              defaultChecked={p.shareEmergency === true}
            />
            <small>
              Also show this contact to caregivers. Viewers cannot see it.
            </small>
          </label>
        </div>
      </details>
      <details>
        <summary>Home language & daily care</summary>
        <div className="stack">
          <small>
            Family members can see home languages. Other details follow their
            care permissions.
          </small>
          {Object.entries({
            languages: "Home languages",
            foods: "Foods they enjoy",
            interests: "Interests",
            sleep: "Sleep routine",
            ...(editing ? { stage: "Current skills" } : {}),
          }).map(([key, label]) => (
            <Field
              key={key}
              name={key}
              label={label}
              defaultValue={p[key]}
              maxLength={500}
            />
          ))}
        </div>
      </details>
    </>
  );
}
