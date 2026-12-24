// Synthetic profiles on a disposable loopback instance.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function test() {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
    p.setDefaultTimeout(6000);
    await p.goto(url);
    await p.locator(".hero").waitFor();
    const state = async () => (await p.request.get(url + "/api/state")).json();
    const click = (name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const dialog = p.locator("dialog[open]");
    const choose = async (method) => {
      await p.locator(".childSwitch").click();
      await click("Edit");
      await dialog.locator("[name=feedingMethod]").selectOption(method);
      await click("Save profile");
      await dialog.waitFor({ state: "hidden" });
    };
    const before = await state();
    await choose("Both");
    await p.reload();
    await p.locator(".routine .flexFeeds").waitFor();
    assert.equal((await state()).records.length, before.records.length);
    await click("Log breastfeed");
    assert.equal(
      await dialog.locator("[name=title]").inputValue(),
      "Breastfeeding",
    );
    assert.equal(await dialog.locator("[name=ml]").count(), 0);
    await click("Save feeding");
    await dialog.waitFor({ state: "hidden" });
    await p.goto(url + "/#Nutrition");
    await p
      .locator(".flexFeeds")
      .getByText(/Last logged at/)
      .waitFor();
    await click("Log formula");
    await click("Save feeding");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(
      await p
        .locator(".flexFeeds")
        .getByText(/Last logged at/)
        .count(),
      2,
    );
    await p.goto(url + "/#Home");
    await p.locator(".routine .flexFeeds").waitFor();
    assert.equal(
      await p
        .locator(".routine .flexFeeds")
        .getByText(/Last logged at/)
        .count(),
      2,
    );
    await click("Build my own");
    assert.equal(await dialog.locator(".flexFeeds").count(), 1);
    assert.equal(await dialog.locator(".flexFeeds button").count(), 0);
    await click("Close");
    await p.goto(url + "/#Nutrition");
    await p.getByText("Feeding basics", { exact: true }).first().click();
    await dialog.locator(".feedingBasics").waitFor();
    assert.equal(await dialog.locator("details").count(), 7);
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await click("Close");
    await choose("Breast milk");
    await p.locator(".flexFeeds").getByText("Log breastfeed").waitFor();
    assert.equal(await p.getByText("Log formula").count(), 0);
    await choose("Formula");
    await p.locator(".flexFeeds").getByText("Log formula").waitFor();
    assert.equal(await p.getByText("Log breastfeed").count(), 0);
    await choose("Neither");
    await p.locator(".flexFeeds").waitFor({ state: "detached" });
    const after = await state();
    assert.equal(after.children[0].profile.feedingMethod, "Neither");
    const added = after.records.filter(
      (r) => !before.records.some((b) => b.id === r.id),
    );
    assert.deepEqual(added.map((r) => r.title).sort(), [
      "Breastfeeding",
      "Formula",
    ]);
    assert.ok(
      added.every(
        (r) => r.kind === "feed" && r.data.ml == null && !r.data.flexible,
      ),
    );
    console.log(
      "PASS all milk choices, optional logs, guide, mobile layout and history across changes",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
