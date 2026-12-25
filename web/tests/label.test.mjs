import { test } from "node:test";
import assert from "node:assert/strict";
import { ingredientText, labelMatches, assessLabel } from "../label.mjs";

test("Extract a multiline ingredients panel and check declarations outside it", () => {
  const label =
    "Breakfast mix\nINGREDIENTS: Rice, flour (wheat, ragi),\n whey powder. Contains: Soy. May contain traces of groundnuts. Nutrition information";
  assert.equal(ingredientText(label), "Rice, flour (wheat, ragi), whey powder");
  assert.deepEqual(labelMatches(label, ["milk", "peanut", "soya"]), [
    { allergy: "milk", found: "whey", trace: false },
    { allergy: "peanut", found: "groundnuts", trace: true },
    { allergy: "soya", found: "Soy", trace: false },
  ]);
});
test("Profile changes and corrections re-evaluate the complete text", () => {
  const raw = "CONTAINS: caseinate. May contain KAJU and til";
  assert.equal(ingredientText(raw), "");
  assert.deepEqual(
    labelMatches(raw, ["cashew", "sesame"]).map((x) => x.trace),
    [true, true],
  );
  assert.equal(labelMatches(raw, ["dairy"])[0].found, "caseinate");
  assert.deepEqual(
    labelMatches(raw.replace("caseinate", "rice"), ["milk"]),
    [],
  );
  assert.deepEqual(labelMatches(raw, []), []);
  assert.deepEqual(
    labelMatches("सामग्री: दूध, मूंगफली", ["milk", "peanuts"]).map((x) => x.found),
    ["दूध", "मूंगफली"],
  );
});
test("Whole tokens prevent accidental matches and support literal custom entries", () => {
  assert.deepEqual(
    labelMatches("eggplant, nutmeg, coconut, millet", ["egg", "nut", "milk"]),
    [],
  );
  assert.equal(
    labelMatches("Spices, black-pepper", ["black pepper"])[0].found,
    "black-pepper",
  );
  assert.deepEqual(labelMatches("anything", [".*", "[x]"]), []);
});

const assess = (text, options = {}) =>
  assessLabel({ text, months: 10, complete: true, ...options });
const known = "Known concern",
  needs = "Needs more information",
  none = "No matched concern in the entered text.";
test("Exact label quotes and alias explanations follow the selected profile", () => {
  for (const [allergy, word] of [
    ["milk", "WHEY"],
    ["milk", "Sodium Caseinate"],
    ["peanut", "groundnut"],
    ["sesame", "Til"],
    ["wheat", "maida"],
    ["egg", "ovalbumin"],
    ["cashew", "KAJU"],
  ]) {
    const result = assess("Rice, " + word, { allergies: [allergy] });
    assert.equal(result.status, known);
    assert.equal(result.concerns[0].found, word);
    assert.ok(result.concerns[0].reason.includes(allergy));
  }
  assert.equal(assess("Rice, milk", { allergies: ["peanut"] }).status, none);
  assert.equal(assess("Rice, milk", { allergies: ["milk"] }).status, known);
});
test("Advisory wording is distinct from direct ingredients", () => {
  for (const warning of [
    "May contain peanuts",
    "Traces of peanuts",
    "Processed in a facility that handles peanuts",
    "Made on shared equipment with peanuts",
  ]) {
    const result = assess("Ingredients: rice. " + warning, {
      allergies: ["peanut"],
    });
    assert.equal(result.status, needs);
    assert.equal(result.concerns[0].trace, true);
  }
  const result = assess("Rice, whey. May contain groundnut", {
    allergies: ["milk", "peanuts"],
  });
  assert.deepEqual(
    result.concerns.map((c) => c.trace),
    [false, true],
  );
  assert.equal(result.status, known);
  assert.equal(assess("Milk-free rice", { allergies: ["milk"] }).status, needs);
});
test("Unverified or unsupported text cannot produce a reassuring result", () => {
  for (const text of [
    "",
    "Ingredients:",
    "Nutrition information",
    "Rice, ...",
    "rice,",
    "rice, blend X",
    "rice (water",
    "Rice, ??",
    "Contains: soy",
  ])
    assert.equal(assess(text).status, needs, text);
  assert.equal(assess("rice", { complete: false }).status, needs);
  assert.equal(assess("rice", { months: 5 }).status, needs);
  assert.equal(assess("rice", { months: 6 }).status, none);
  assert.equal(assess("rice", { allergies: ["unknown"] }).status, needs);
  assert.equal(assess("honey, ...", { complete: false }).status, known);
});
test("First and second birthdays change age-specific checks", () => {
  for (const text of ["honey", "shahad", "salt", "namak", "sodium chloride"]) {
    assert.equal(assess(text, { months: 11 }).status, known);
    assert.equal(assess(text, { months: 12 }).status, none);
  }
  for (const text of ["jaggery", "sucrose", "dextrose"]) {
    assert.equal(assess(text, { months: 23 }).status, known);
    assert.equal(assess(text, { months: 24 }).status, none);
  }
});
test("Panel values use solid food units per 100 g and reject invalid values", () => {
  assert.equal(assess("rice", { addedSugar: "0.1", months: 23 }).status, known);
  assert.equal(assess("rice", { addedSugar: "0.1", months: 24 }).status, none);
  assert.equal(assess("rice", { sodium: "600" }).status, none);
  assert.equal(assess("rice", { sodium: "601" }).status, known);
  for (const options of [
    { addedSugar: "101" },
    { sodium: "-10" },
    { sodium: "NaN" },
    { sodium: "0.2 g" },
  ])
    assert.equal(assess("rice", options).status, needs);
  assert.equal(
    assess("rice. Nutrition information: total sugars 3 g").concerns.length,
    0,
  );
});

test("Claims, headings and unknown declarations do not conceal separate concerns", () => {
  assert.equal(
    assess("Sugar-free. Ingredients: rice, whey", { allergies: ["milk"] })
      .status,
    known,
  );
  assert.equal(
    assess("Nutrition information. Ingredients: rice, honey").status,
    known,
  );
  assert.equal(assess("Ingredients: rice. Contains: mystery").status, needs);
  assert.equal(
    assess("Rice, coconut milk", { allergies: ["milk"] }).status,
    needs,
  );
  assert.equal(
    assess("Rice, coconut milk, milk", { allergies: ["milk"] }).status,
    known,
  );
  assert.equal(assess("Ingredients: rice. May contain honey").status, needs);
});
