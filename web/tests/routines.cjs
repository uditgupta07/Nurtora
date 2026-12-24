// Synthetic loopback data only.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function test() {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
    p.setDefaultTimeout(5000);
    const click = (name, scope = p) =>
      scope
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const dialog = p.locator("dialog[open]");
    const close = () => dialog.waitFor({ state: "hidden" });
    const state = async () => (await p.request.get(url + "/api/state")).json();
    const open = (title) =>
      dialog.locator(".draftLabel").filter({ hasText: title }).click();
    await p.goto(url);
    await p.locator(".hero").waitFor();
    await click("Build my own");
    await click("Add item");
    await dialog
      .getByRole("combobox", { name: "Activity" })
      .selectOption("appointment");
    await dialog.getByLabel("Title", { exact: true }).fill("Library visit");
    await dialog.getByLabel("Time", { exact: true }).fill("11:15");
    await click("Add item");
    await dialog
      .getByRole("combobox", { name: "Activity" })
      .selectOption("outdoor");
    await dialog.getByLabel("Title", { exact: true }).fill("Garden walk");
    await dialog.getByLabel("Time", { exact: true }).fill("17:00");
    await click("Repeat item");
    await dialog.getByLabel("Title", { exact: true }).fill("Park time");
    await dialog.getByLabel("Time", { exact: true }).fill("18:00");
    await click("Move Park time earlier");
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await click("Save day plan");
    await close();
    const records = (await state()).records;
    const walk = records.find((r) => r.title === "Garden walk");
    assert.ok(walk.at.endsWith("T18:00"));
    assert.equal(
      records.find((r) => r.title === "Library visit").kind,
      "appointment",
    );
    await p.reload();
    await p.locator(".hero").waitFor();
    await p
      .locator(".routine")
      .getByText("Library visit", { exact: true })
      .waitFor();
    await click("Suggest a routine");
    await dialog.getByLabel("Available caregiver").selectOption("Ananya");
    await click("Preview routine");
    await open("Hygiene");
    await dialog.getByLabel("Title", { exact: true }).fill("Brush together");
    await click("Save day plan");
    await close();
    await p
      .locator(".routine")
      .getByText("Brush together", { exact: true })
      .click();
    await click("Skip this time");
    await close();
    await click("Complete Garden walk");
    await p.getByRole("button", { name: "Reopen Garden walk" }).waitFor();
    await p.goto(url + "/#Family");
    const handover = p.locator(".handover");
    await handover.getByText("Park time", { exact: true }).waitFor();
    assert.match(await handover.innerText(), /Library visit/);
    assert.doesNotMatch(
      await handover.innerText(),
      /Garden walk|Brush together/,
    );
    await p.goto(url + "/#Calendar");
    await p.getByText("Brush together", { exact: true }).first().waitFor();
    await click("Build my own");
    await open("Park time");
    await dialog.getByLabel("Title", { exact: true }).fill("Unsaved draft");
    const park = records.find((r) => r.title === "Park time");
    const response = await p.request.patch(url + "/api/records/" + park.id, {
      data: { revision: park.revision, title: "Parent choice" },
    });
    assert.equal(response.status(), 200);
    await click("Save day plan");
    await dialog.getByText(/Your draft is still below/).waitFor();
    assert.equal(
      await dialog.getByLabel("Title", { exact: true }).inputValue(),
      "Unsaved draft",
    );
    await click("Reload latest day");
    await dialog.getByText("Parent choice", { exact: true }).waitFor();
    await click("Close", dialog);
    await click("Copy routine to another day");
    await click("Copy routine");
    await close();
    const copied = (await state()).records.filter(
      (r) => r.at.slice(0, 10) > walk.at.slice(0, 10),
    );
    assert.ok(copied.some((r) => r.title === "Parent choice"));
    assert.ok(
      copied.some(
        (r) => r.title === "Brush together" && !r.data.skipped && !r.data.done,
      ),
    );
    assert.ok(!copied.some((r) => r.title === "Library visit"));
    console.log(
      "PASS custom and suggested plans, reorder, repeat, skip, completion, handover and stale draft",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
