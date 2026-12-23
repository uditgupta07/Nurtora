const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);

async function run() {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({
      timezoneId: "America/New_York",
      viewport: { width: 390, height: 844 },
      serviceWorkers: "block",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(3500);
    const show = async (name) =>
      page.evaluate((hash) => (location.hash = hash), name);
    const date = page.getByLabel("Choose a date");
    const title = "Blue bag check";
    const item = page.getByText(title, { exact: true });
    await page.clock.install({ time: new Date("2030-12-31T18:29:54Z") });
    await page.goto(url + "/#Calendar");
    await date.waitFor();
    assert.equal(await date.inputValue(), "2030-12-31");
    await page.clock.fastForward(32000);
    const rollover = await date.inputValue();
    await date.fill("2031-01-04");
    await page.clock.fastForward(86400000);
    assert.equal(await date.inputValue(), "2031-01-04");
    await show("Notifications");
    await page.getByRole("heading", { name: "Notifications" }).waitFor();
    const device = await browser.newContext({
      storageState: await ctx.storageState(),
    });
    const childId = (
      await (await device.request.get(url + "/api/state")).json()
    ).children[0].id;
    await ctx.setOffline(true);
    const created = await device.request.post(url + "/api/records", {
      data: {
        childId,
        kind: "reminder",
        at: "2031-01-02T10:30",
        title,
        data: { careType: "checkup" },
      },
    });
    assert.equal(created.status(), 200);
    await ctx.setOffline(false);
    const reconnected = await item.waitFor().then(
      () => true,
      () => false,
    );
    assert.deepEqual(
      { rollover, reconnected },
      { rollover: "2031-01-01", reconnected: true },
    );
    await show("Health");
    const care = page
      .locator("section.panel")
      .filter({ has: page.getByRole("heading", { name: "Care reminders" }) });
    await care.getByText(title, { exact: true }).waitFor();
    await show("Calendar");
    await date.waitFor();
    assert.equal(await date.inputValue(), "2031-01-02");
    await item.first().waitFor();
    await show("Notifications");
    await page.getByRole("heading", { name: "Notifications" }).waitFor();
    const second = await device.newPage();
    second.setDefaultTimeout(4000);
    await second.goto(url + "/#Notifications");
    const complete = (p) =>
      p.getByRole("button", { name: "Complete " + title, exact: true });
    await complete(second).waitFor();
    let release, captured;
    const blocked = new Promise((resolve) => (release = resolve));
    const ready = new Promise((resolve) => (captured = resolve));
    await page.route(
      "**/api/state",
      async (route) => {
        const response = await route.fetch();
        captured();
        await blocked;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await ready;
    const actions = [page, second].map(async (p) => {
      const result = p.waitForResponse(
        (r) =>
          r.request().method() === "PATCH" && r.url().includes("/api/records/"),
      );
      await complete(p).click();
      return (await result).status();
    });
    assert.deepEqual((await Promise.all(actions)).sort(), [200, 409]);
    await item.waitFor({ state: "hidden" });
    await complete(second).waitFor({ state: "hidden" });
    const delayed = page.waitForResponse("**/api/state");
    release();
    await (await delayed).finished();
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    assert.equal(await item.count(), 0);
    await page.reload();
    await page.getByRole("heading", { name: "Notifications" }).waitFor();
    assert.equal(await item.count(), 0);
    await show("Health");
    await care.waitFor();
    assert.equal(await care.getByText(title, { exact: true }).count(), 0);
    // A slow state read must not be invalidated by every scheduled poll.
    await show("Notifications");
    await page.getByRole("heading", { name: "Notifications" }).waitFor();
    const slowTitle = "Spare clothes";
    const slowEntry = await device.request.post(url + "/api/records", {
      data: {
        childId,
        title: slowTitle,
        kind: "reminder",
        at: "2031-01-02T14:00",
      },
    });
    assert.equal(slowEntry.status(), 200);
    let finishRead;
    const waiting = new Promise((resolve) => (finishRead = resolve));
    let reads = 0;
    await page.route("**/api/state", async (route) => {
      reads++;
      const response = await route.fetch();
      await waiting;
      await route.fulfill({ response });
    });
    const first = page.waitForRequest("**/api/state");
    await page.clock.fastForward(31000);
    await first;
    await page.clock.fastForward(31000);
    const count = reads;
    finishRead();
    await page.getByText(slowTitle, { exact: true }).waitFor();
    assert.equal(count, 1, "A scheduled poll interrupted a slow read");
    console.log(
      "PASS India midnight, selected day, reconnect, health, two-device completion and stale response",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
