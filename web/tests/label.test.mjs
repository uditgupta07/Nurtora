import { test } from "node:test";
import assert from "node:assert/strict";
import { ingredientText, labelMatches } from "../label.mjs";

test("Extract a multiline ingredients panel and check declarations outside it", () => {
  const label =
    "Breakfast mix\nINGREDIENTS: Rice, flour (wheat, ragi),\n whey powder. Contains: Soy. May contain traces of groundnuts. Nutrition information";
  assert.equal(ingredientText(label), "Rice, flour (wheat, ragi), whey powder");
  assert.deepEqual(labelMatches(label, ["milk", "peanut", "soya"]), [
    { allergy: "milk", found: "whey", trace: false },
    { allergy: "peanut", found: "groundnuts", trace: true },
    { allergy: "soya", found: "soy", trace: false },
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
    "black pepper",
  );
  assert.deepEqual(labelMatches("anything", [".*", "[x]"]), []);
});
