import test from "node:test";
import assert from "node:assert/strict";
import {
  canEdit,
  canSee,
  careCategories,
  categoryPayload,
  selectedCategories,
} from "../permissions.mjs";

test("Category access retains role and ownership boundaries", () => {
  const care = { role: "caregiver", categories: ["feeding", "schedule"] };
  assert.equal(canSee(care, "feed"), true);
  assert.equal(canEdit(care, "feed", { mine: false }), false);
  assert.equal(canEdit(care, "grocery", { mine: false }), true);
  assert.equal(canEdit(care, "task", { mine: false }), true);
  assert.equal(canSee(care, "sleep"), false);
  assert.equal(canEdit(care, "growth"), false);
  assert.equal(canEdit(care, "wellbeing", { mine: true }), true);
  const viewer = { ...care, role: "viewer" };
  assert.equal(canSee(viewer, "feed"), true);
  assert.equal(canEdit(viewer, "feed"), false);
  assert.equal(canEdit(viewer, "memory"), true);
  assert.equal(canEdit({ role: "parent" }, "growth"), true);
  assert.equal(canEdit({ role: "parent" }, "memory", { mine: false }), false);
});

test("Empty selection shares no records and legacy null shares all care categories", () => {
  const none = { role: "caregiver", categories: [] };
  for (const { kinds } of Object.values(careCategories))
    for (const kind of kinds) {
      assert.equal(canSee(none, kind), false);
      assert.equal(canSee({ role: "caregiver", categories: null }, kind), true);
    }
  assert.equal(categoryPayload(selectedCategories(null)), null);
  assert.deepEqual(categoryPayload([]), []);
});
