import { createRequire, registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import renderer from "react-dom/server";

// Reuse the Next compiler to load local JSX only. No DOM, network or transpiled files.
const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const components = new Set(
  ["ui", "commercial", "library", "sleep"].map(
    (key) => new URL("../" + key + ".jsx", import.meta.url).href,
  ),
);
const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(
      ["./ui", "./sleep"].includes(id) && components.has(ctx.parentURL)
        ? id + ".jsx"
        : id,
      ctx,
    );
  },
  load(url, ctx, next) {
    if (!components.has(url)) return next(url, ctx);
    const source = readFileSync(fileURLToPath(url), "utf8");
    const compiled = transformSync(source, {
      jsc: {
        parser: { syntax: "ecmascript", jsx: true },
        target: "es2022",
        transform: { react: { runtime: "automatic" } },
      },
      module: { type: "commonjs" },
    });
    return { source: compiled.code, format: "commonjs", shortCircuit: true };
  },
});
const lib = require("../library.jsx"),
  commercial = require("../commercial.jsx");
hooks.deregister();
function model(months = 8, prefs = {}, settings = {}) {
  const child = {
    id: "A",
    name: "Mira",
    dob: "2026-04-20",
    profile: { diet: "Vegetarian", interests: "Music and peekaboo", ...prefs },
  };
  const records = [];
  const state = {
    recipes: JSON.parse(
      readFileSync(
        new URL("../../server/recipes.json", import.meta.url),
        "utf8",
      ),
    ).recipes.map((r) => ({ ...r, version: "v1", published: false })),
    user: { demo: true, preferences: settings },
    family: { role: "owner" },
    records,
    subscription: { plan: "Free", cycle: "monthly" },
  };
  return {
    child,
    months,
    records,
    today: "2026-12-20",
    state,
    owner: true,
    parent: true,
  };
}
test("Six screens render for ages 0–18 and play ideas fit each age", () => {
  for (let months of [
    0, 1, 5, 6, 8, 12, 13, 14, 18, 24, 36, 72, 96, 150, 215, 220,
  ]) {
    const p = model(months);
    for (const key of [
      "Nutrition",
      "Development",
      "Learning",
      "Advice",
      "Experts",
      "Subscription",
    ]) {
      const html = renderer.renderToStaticMarkup(
        React.createElement(lib[key] || commercial[key], p),
      );
      assert.ok(html.length > 500, key);
    }
    assert.ok(lib.dayPlay(p).min <= months && lib.dayPlay(p).max >= months);
  }
});
test("Demo planner and age boundaries", () => {
  const p = model();
  assert.deepEqual(
    lib.dayMeals(p).map((x) => x.id),
    ["banana", "khichdi", "roots"],
  );
  assert.equal(lib.dayPlay(p).title, "Peekaboo together");
  assert.deepEqual(lib.dayMeals(p, "2026-10-19"), []);
  assert.deepEqual(lib.dayMeals(p, "2027-05-20"), []);
});
test("Recorded allergies and unsupported restrictions are respected across days", () => {
  for (const [term, ingredient] of [
    ["banana", "banana"],
    ["moong", "dal"],
    ["palak", "spinach"],
    ["peanuts", "dal"],
    ["carrot", "carrot"],
    ["rice", "rice"],
  ]) {
    for (let i = 0; i < 25; i++)
      assert.ok(
        !JSON.stringify(
          lib.dayMeals(
            model(8, { allergies: [term] }),
            "2026-11-" + String(i + 1).padStart(2, "0"),
          ),
        )
          .toLowerCase()
          .includes(ingredient),
      );
  }
  assert.deepEqual(lib.dayMeals(model(8, { allergies: ["unknown"] })), []);
  assert.deepEqual(lib.dayMeals(model(8, { restrictions: "clinical" })), []);
});
test("Meal swaps persist and new allergies invalidate old choices", () => {
  const p = model();
  p.records.push({
    kind: "plan",
    data: { day: p.today, slot: "Lunch", recipe: "palak" },
  });
  assert.equal(lib.dayMeals(p)[1].id, "palak");
  p.child.profile.allergies = ["spinach"];
  assert.ok(!lib.dayMeals(p).some((x) => x.id === "palak"));
});

test("Planner honours catalogue removals, changed versions, sparse slots and the empty library", () => {
  const p = model();
  const only = p.state.recipes.find((r) => r.id === "khichdi");
  p.records.push({
    kind: "plan",
    data: { day: p.today, slot: "Lunch", recipe: only.id, recipeVersion: "v1" },
  });
  p.state.recipes = [{ ...only, published: true }];
  assert.deepEqual(
    lib.dayMeals(p).map((item) => item.slot),
    ["Lunch"],
  );
  assert.ok(lib.dayMeals(p)[0].published);
  p.state.recipes = [];
  assert.deepEqual(lib.dayMeals(p), []);
  delete p.state.recipes;
  assert.deepEqual(lib.dayMeals(p), []);
  const q = model();
  q.records.push({
    kind: "plan",
    data: {
      day: q.today,
      slot: "Lunch",
      recipe: "palak",
      recipeVersion: "old",
    },
  });
  assert.equal(lib.dayMeals(q)[1].id, "khichdi");
  q.state.recipes = q.state.recipes.filter((r) => r.id !== "khichdi");
  assert.equal(lib.dayMeals(q)[1].id, "palak");
  q.child.profile.allergies = ["dal"];
  assert.ok(!lib.dayMeals(q).some((x) => x.id === "palak"));
});
