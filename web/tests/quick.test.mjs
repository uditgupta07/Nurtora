import test from "node:test";
import assert from "node:assert/strict";
import { quickSaver } from "../quick-save.mjs";

const payload = {
  childId: "one",
  kind: "activity",
  title: "Synthetic play",
  data: { note: "private draft" },
};
function cache() {
  const values = new Map();
  return {
    values,
    getItem: (k) => values.get(k),
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
}

test("unconfirmed actions survive reload without storing names, notes or raw IDs", async () => {
  const store = cache();
  const attempt = (
    save,
    choose,
    write,
    actor = "parent",
    family = "scope",
    body = payload,
  ) => save(actor, family, body, choose, write);
  const first = quickSaver(() => store);
  let id;
  await attempt(first, assert.fail, async (token, fail) => {
    id = token;
    fail({ status: 503 });
    return null;
  });
  assert.equal(store.values.size, 1);
  for (const [key, value] of store.values) {
    assert.match(key, /^nurtora[.]pending[.][a-f0-9]{64}$/);
    assert.match(value, /^[a-f0-9]{32}$/);
  }
  const after = quickSaver(() => store);
  for (const args of [
    ["guest"],
    ["parent", "other"],
    ["parent", "scope", { ...payload, childId: "two" }],
    ["parent", "scope", { ...payload, data: { note: "changed" } }],
  ]) {
    await attempt(
      after,
      assert.fail,
      async (token) => {
        assert.notEqual(token, id);
        return true;
      },
      ...args,
    );
  }
  await attempt(after, () => null, assert.fail);
  await attempt(
    after,
    () => "retry",
    async (token, fail) => {
      assert.equal(token, id);
      fail({ status: 429 });
      return null;
    },
  );
  await attempt(
    after,
    () => "retry",
    async (token) => {
      assert.equal(token, id);
      return true;
    },
  );
  assert.equal(store.values.size, 0);
});

test("duplicate clicks share a write, separate confirmed actions get fresh IDs even without storage", async () => {
  const save = quickSaver(() => {
    throw new Error("blocked");
  });
  const ids = [];
  const write = async (token) => {
    ids.push(token);
    return true;
  };
  const submit = () => save("parent", "family", payload, assert.fail, write);
  await Promise.all([submit(), submit()]);
  assert.equal(ids.length, 1);
  await submit();
  assert.equal(new Set(ids).size, 2);
});
