import { identifyIngredients, ingredientFilter } from "../ingredients.mjs";
import { milkBlocks } from "../feeding.mjs";
import { resolveMeals, planItems, suggest } from "../planning.mjs";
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
  ["ui", "commercial", "library", "sleep", "label-scan", "videos"].map(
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
    dob: new Date(Date.UTC(2026, 11 - months, 20)).toISOString().slice(0, 10),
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

test("Routine links require exact published meals and recalculate play by date and corrected age", () => {
  const p = model();
  const task = {
    kind: "task",
    at: p.today + "T12:00",
    title: "Our lunch",
    data: { mealSlot: "Lunch" },
  };
  const play = {
    kind: "task",
    at: p.today + "T14:00",
    title: "Family game",
    data: { autoPlay: true },
  };
  const manual = {
    kind: "task",
    at: p.today + "T15:00",
    title: "Read",
    data: { subtitle: "Our story" },
  };
  const pin = {
    kind: "plan",
    data: { day: p.today, slot: "Lunch", recipe: "palak", recipeVersion: "v1" },
  };
  p.records.push(task, play, manual, pin);
  const resolve = () => resolveMeals(p, lib.dayMeals, lib.dayPlay);
  const fallback = "Follow your family’s plan";
  assert.equal(resolve()[0].data.subtitle, fallback);
  p.state.recipes = p.state.recipes.map((r) => ({ ...r, published: true }));
  const title = (id) =>
    p.state.recipes.find((r) => r.id === id).title + " · Published";
  assert.equal(resolve()[0].data.subtitle, title("palak"));
  pin.data.recipe = "khichdi";
  assert.equal(resolve()[0].data.subtitle, title("khichdi"));
  pin.data.recipeVersion = "old";
  assert.equal(resolve()[0].data.subtitle, fallback);
  pin.data.recipeVersion = "v1";
  p.canRead = () => false;
  assert.equal(resolve()[0].data.subtitle, fallback);
  p.canRead = () => true;
  p.child.profile.allergies = ["unknown"];
  assert.equal(resolve()[0].data.subtitle, fallback);
  p.child.profile.allergies = [];
  const original = resolve()[1];
  assert.equal(planItems([original])[0].subtitle, "");
  play.data.playId = original.data.playId;
  assert.ok(play.data.playId);
  p.state.user.demo = false;
  p.state.user.preferences.time = 3;
  assert.equal(resolve()[1].data.subtitle, original.data.subtitle);
  p.child.dob = "2026-11-20";
  p.months = 1;
  assert.equal(resolve()[0].data.subtitle, fallback);
  assert.notEqual(resolve()[1].data.subtitle, original.data.subtitle);
  assert.ok(resolve()[1].data.subtitle.startsWith(lib.dayPlay(p).title));
  play.at = "2029-11-20T11:00";
  assert.ok(
    resolve()[1].data.subtitle.startsWith(
      lib.dayPlay({ ...p, months: 36, today: "2029-11-20" }).title,
    ),
  );
  assert.deepEqual(resolve()[2], manual);
});

test("Milk preferences stay flexible across ages, including beyond two years", () => {
  const methods = [
    ["Breast milk", true, false],
    ["Formula", false, true],
    ["Both", true, true],
    ["Neither", false, false],
    ["", false, false],
    ["Breastfeeding", true, false],
    ["Mixed feeding", true, true],
    ["Solid foods", false, false],
    ["Other", false, false],
  ];
  for (const [months, dob] of [
    [0, "2026-12-20"],
    [5, "2026-06-21"],
    [6, "2026-06-20"],
    [12, "2025-12-20"],
    [13, "2025-11-20"],
    [30, "2024-06-20"],
  ]) {
    for (const [feedingMethod, breast, formula] of methods) {
      const p = model(months, { feedingMethod });
      p.child.dob = dob;
      p.canRead = p.canWrite = () => true;
      const html = renderer.renderToStaticMarkup(
        React.createElement(lib.Nutrition, p),
      );
      assert.equal(html.includes("Log breastfeed"), breast);
      assert.equal(html.includes("Log formula"), formula);
      const solids = months >= 6 && months <= 227;
      assert.equal(lib.dayMeals(p).length > 0, solids);
      const items = suggest(p, p.today, [], { start: "08:00", end: "20:00" });
      assert.equal(
        items.some((item) => item.type === "feed"),
        solids,
      );
      assert.ok(!items.some((item) => /breast|formula|milk/i.test(item.title)));
      assert.equal(p.records.length, 0);
    }
  }
});
test("A private feeding method never creates shared prompts or backfills history", () => {
  const p = model(8, { feedingMethod: "Both" });
  assert.deepEqual(milkBlocks(p, "2026-12-19"), []);
  assert.deepEqual(milkBlocks({ ...p, parent: false }, p.today), []);
  assert.deepEqual(milkBlocks({ ...p, canRead: () => false }, p.today), []);
  assert.deepEqual(milkBlocks(p, "2029-12-20"), ["Breastfeeding", "Formula"]);
  p.child.profile.allergies = ["unknown"];
  assert.deepEqual(lib.dayMeals(p), []);
  assert.deepEqual(milkBlocks(p, p.today), ["Breastfeeding", "Formula"]);
});
test("Feeding Basics uses profile age, always labels review status and links each topic", () => {
  const p = model();
  for (const [dob, topic] of [
    ["2026-09-12", "Hunger and fullness cues"],
    ["2026-06-20", "Starting solids"],
    ["2024-06-20", "Milk transitions"],
  ]) {
    p.child.dob = dob;
    const html = renderer.renderToStaticMarkup(
      React.createElement(lib.Safety, { p }),
    );
    assert.match(html, /Pending professional review/);
    assert.match(html, /nhm.gov.in/);
    assert.match(html, /www.who.int/);
    const topics = html.match(/<details.*?<\/details>/g);
    assert.equal(topics.length, 7);
    assert.ok(topics.every((t) => t.includes('href="https://')));
    assert.ok(
      topics.find((t) => t.startsWith("<details open")).includes(topic),
    );
  }
});

test("Family plans cover older profiles and respect both dates of an edition", () => {
  for (const months of [13, 23, 35, 36, 71, 72, 143, 144, 227]) {
    const p = model(months, { diet: "Vegan" });
    const ideas = lib.dayMeals(p);
    assert.deepEqual(
      ideas.map((x) => x.slot),
      ["Breakfast", "Lunch", "Dinner"],
    );
    assert.equal(new Set(ideas.map((x) => x.id)).size, 3);
    assert.ok(
      ideas.every((x) => x.minMonths <= months && months <= x.maxMonths),
    );
  }
  assert.deepEqual(lib.dayMeals(model(228)), []);
  const p = model(35);
  assert.equal(lib.dayMeals(model(23))[0].id, "ragi");
  assert.ok(
    lib
      .dayMeals(p, "2027-01-20")
      .every((x) => x.minMonths <= 35 && x.maxMonths >= 36),
  );
  assert.deepEqual(lib.dayMeals(model(12), "2026-12-19"), []);
});
test("Every ingredient is classified and family exclusions apply to pinned recipes", () => {
  const p = model(80, { diet: "Non-vegetarian" });
  const ingredients = p.state.recipes.flatMap((x) => x.ingredients);
  assert.ok(ingredients.every(ingredientFilter("non-vegetarian", [], [])));
  assert.equal(ingredientFilter("vegan", [], [])("Unknown flour"), false);
  const pin = {
    kind: "plan",
    data: { slot: "Lunch", day: p.today, recipeVersion: "v1" },
  };
  p.records.push(pin);
  for (const [id, changes] of [
    ["paneer", { diet: "Vegan" }],
    ["egg-rice", { diet: "Vegetarian" }],
    ["egg-rice", { allergies: ["anda"] }],
    ["dahi", { allergies: ["paneer"] }],
    ["poha", { allergies: ["chawal"] }],
    ["chilla", { allergies: ["peanut"] }],
    ["dalia", { restrictions: "gluten-free" }],
    ["upma", { allergies: ["wheat"] }],
    ["paneer", { restrictions: "no dairy" }],
  ]) {
    p.child.profile = { diet: "Non-vegetarian" };
    pin.data.recipe = id;
    assert.equal(lib.dayMeals(p).find((x) => x.slot === "Lunch").id, id);
    Object.assign(p.child.profile, changes);
    assert.ok(!lib.dayMeals(p).some((x) => x.id === id), id);
  }
  p.child.profile.restrictions = "special diet";
  assert.deepEqual(lib.dayMeals(p), []);
});
test("Pantry aliases rank full then partial matches without overriding swaps or publication", () => {
  const p = model(40);
  const stock = identifyIngredients("chawal, dahi, gajar", [
    "Rice",
    "Pasteurised curd",
    "Carrot",
    "Poha",
  ]);
  assert.equal(stock.length, 3);
  assert.deepEqual(identifyIngredients("flattened rice", ["Rice", "Poha"]), [
    "Poha",
  ]);
  p.records.push(
    { kind: "inventory", data: { items: stock } },
    {
      kind: "task",
      at: p.today + "T13:00",
      data: { icon: "feed", mealSlot: "Lunch" },
    },
  );
  const lunch = () => lib.dayMeals(p).find((x) => x.slot === "Lunch");
  assert.equal(lunch().id, "dahi");
  assert.deepEqual(lunch().missing, []);
  const routine = () =>
    resolveMeals(p, lib.dayMeals, lib.dayPlay).find((x) => x.kind === "task")
      .data.subtitle;
  assert.equal(routine(), "Follow your family’s plan");
  p.state.recipes.find((x) => x.id === "dahi").published = true;
  assert.equal(routine(), "Carrot dahi rice · Published");
  stock.pop();
  assert.deepEqual(lunch().missing, ["Carrot"]);
  p.records.push({
    kind: "plan",
    data: {
      day: p.today,
      slot: "Lunch",
      recipe: "masoor",
      recipeVersion: "v1",
    },
  });
  assert.equal(lunch().id, "masoor");
  p.child.profile.allergies = ["dal", "milk"];
  assert.ok(!lib.dayMeals(p).some((x) => ["masoor", "dahi"].includes(x.id)));
  assert.equal(routine(), "Follow your family’s plan");
});

test("Label checker follows feeding permissions", () => {
  const p = model();
  for (const access of [false, true]) {
    p.canRead = (kind) => kind === "feed" && access;
    const html = renderer.renderToStaticMarkup(
      React.createElement(lib.Nutrition, p),
    );
    assert.equal(html.includes("Check a food label"), access);
  }
});

test("Recipe groups follow completed months and never preview solids early", () => {
  for (const [age, stage] of [
    [5, ""],
    [6, "6–8 months"],
    [8, "6–8 months"],
    [9, "9–11 months"],
    [11, "9–11 months"],
    [12, "12–23 months"],
    [23, "12–23 months"],
    [24, "2 years and older"],
    [227, "2 years and older"],
    [228, ""],
  ]) {
    const p = model(age, {}, { budget: "Budget-friendly" });
    assert.equal(lib.recipeStage(age), stage);
    const meals = lib.dayMeals(p);
    assert.equal(meals.length, stage ? 3 : 0);
    assert.ok(
      meals.every(
        (x) =>
          x.minMonths <= age && x.maxMonths >= age && x.costBand === "Lower",
      ),
    );
    if (stage)
      assert.ok(meals.some((x) => lib.recipeStage(x.minMonths) === stage));
  }
  const p = model(5);
  p.state.recipes.forEach((x) => (x.published = true));
  p.records.push({
    kind: "task",
    at: "2027-01-20T13:00",
    data: { mealSlot: "Lunch" },
  });
  assert.deepEqual(lib.dayMeals(p, "2027-01-20"), []);
  assert.equal(
    resolveMeals(p, lib.dayMeals, lib.dayPlay)[0].data.subtitle,
    "Follow your family’s plan",
  );
});
test("Budget changes, withdrawal and allergies invalidate pins, favourites and weekly groceries", () => {
  const p = model(40);
  const recipe = p.state.recipes.find((x) => x.id === "paneer");
  recipe.published = true;
  const ref = { recipe: recipe.id, recipeVersion: recipe.version };
  p.records.push(
    { kind: "inventory", data: { items: recipe.ingredients } },
    { kind: "favorite", data: ref },
    { kind: "plan", data: { ...ref, day: p.today, slot: "Lunch" } },
    { kind: "task", at: p.today + "T12:00", data: { mealSlot: "Lunch" } },
  );
  function check(visible) {
    const meals = lib.dayMeals(p);
    assert.equal(
      meals.some((x) => x.id === "paneer" && x.pinned),
      visible,
    );
    assert.equal(
      lib.weeklyIngredients(p, p.today).includes("Pasteurised paneer"),
      visible,
    );
    const html = renderer.renderToStaticMarkup(
      React.createElement(lib.Nutrition, p),
    );
    assert.ok(html.includes("Favourites (" + Number(visible) + ")"));
    assert.equal(html.includes(recipe.title), visible);
    assert.equal(
      resolveMeals(p, lib.dayMeals, lib.dayPlay)
        .at(-1)
        .data.subtitle.includes(recipe.title),
      visible,
    );
  }
  check(true);
  for (const budget of ["Budget-friendly", "budget friendly"]) {
    p.state.user.preferences.budget = budget;
    check(false);
    for (let i = 14; i <= 20; i++)
      assert.ok(
        lib.dayMeals(p, "2026-12-" + i).every((x) => x.costBand === "Lower"),
      );
  }
  p.state.user.preferences.budget = "Flexible";
  check(true);
  p.child.profile.allergies = ["milk"];
  check(false);
  p.child.profile.allergies = [];
  p.state.recipes = p.state.recipes.filter((x) => x.costBand !== "Higher");
  check(false);
});

test("Learning defaults off, requires age and parent opt-in and exposes no player", () => {
  function screen(months, videoConsent, parent = true) {
    const p = model(months, {
      videoConsent,
      videoGoal: "Movement",
      videoLanguage: "Hindi",
      videoMinutes: 10,
    });
    return renderer.renderToStaticMarkup(
      React.createElement(lib.Learning, { ...p, parent }),
    );
  }
  assert.match(screen(23, true), /Under two/);
  assert.doesNotMatch(screen(23, true), /Allow reviewed videos/);
  assert.doesNotMatch(
    screen(24, true, false),
    /Allow reviewed videos|Viewing limit/,
  );
  assert.match(screen(24, false), /Allow reviewed videos/);
  assert.doesNotMatch(screen(24, false), /Viewing limit/);
  const html = screen(24, true);
  assert.match(html, /Movement .* Videos unavailable/);
  assert.match(html, /Viewing limit/);
  assert.doesNotMatch(html, /<iframe|youtube\.com|<video/i);
});
test("new play ideas include guided steps, safety and an accessible alternative in their age band", () => {
  for (const id of [
    "sound-turn",
    "mirror-slow",
    "wave-game",
    "cloth",
    "sequence",
    "laundry",
  ]) {
    const item = Array.from({ length: 80 }, (_, month) =>
      lib.dayPlay(model(month), id),
    ).find((item) => item.id === id);
    assert.ok(
      item?.materials && item.steps.length && item.safety && item.alternative,
      id,
    );
    assert.notEqual(lib.dayPlay(model(item.max + 1), id)?.id, id);
  }
});
