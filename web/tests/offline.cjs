const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function test() {
  const browser = await chromium.launch();
  try {
    const c = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const ready = () => p.locator(".hero").waitFor();
    const resume = () =>
      p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.route("**/api/state", (route) => route.abort("failed"), {
      times: 1,
    });
    await p.goto(url);
    await p.locator(".splash[role=alert]").waitFor();
    await click("Retry");
    await ready();
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const field = p.locator("dialog [name=ml]");
    await click("Feeding");
    await field.fill("93");
    await c.setOffline(true);
    await click("Save feeding");
    await p.locator(".toast").waitFor();
    assert.equal(await field.inputValue(), "93");
    const draftAlert = await p.locator("dialog [role=alert]").count();
    await c.setOffline(false);
    await p.route(
      "**/api/records",
      async (route) => {
        const accepted = await route.fetch();
        assert.equal(accepted.status(), 200);
        await route.abort("failed");
      },
      { times: 1 },
    );
    const lost = p.waitForEvent("requestfailed", (r) =>
      r.url().endsWith("/api/records"),
    );
    await click("Save feeding");
    await lost;
    await p
      .locator("dialog button[type=submit], dialog button.btn")
      .last()
      .waitFor();
    await click("Save feeding");
    await field.waitFor({ state: "hidden" });
    const state = await c.request.get(url + "/api/state");
    assert.match(state.headers()["cache-control"], /no-store/);
    const saved = (await state.json()).records.filter(
      (r) => r.kind === "feed" && r.data.ml === 93,
    );
    await p.route(
      "**/api/state",
      (route) => route.fulfill({ status: 503, body: "Unavailable" }),
      { times: 1 },
    );
    const down = p.waitForResponse((r) => r.status() === 503);
    await resume();
    await down;
    const serverWarning = await p
      .locator(".offline")
      .waitFor({ timeout: 1200 })
      .then(
        () => true,
        () => false,
      );
    assert.deepEqual(
      { draftAlert, copies: saved.length, serverWarning },
      { draftAlert: 1, copies: 1, serverWarning: true },
    );
    await resume();
    await p.locator(".offline").waitFor({ state: "hidden" });
    await p.route(
      "**/api/state",
      async (route) => {
        const snapshot = await route.fetch();
        await new Promise((resolve) => setTimeout(resolve, 6100));
        await route.fulfill({ response: snapshot });
      },
      { times: 1 },
    );
    await resume();
    await p.getByText(/Still refreshing/).waitFor({ timeout: 6000 });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.locator(".offline").waitFor({ state: "hidden" });
    await p.setViewportSize({ width: 1280, height: 800 });
    await click("Feeding");
    await field.fill("79");
    await p.route(
      "**/api/records",
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1700));
        await route.fulfill({ status: 503, body: "Unavailable" });
      },
      { times: 1 },
    );
    await click("Save feeding");
    await p
      .getByText(/Saving/, { exact: false })
      .first()
      .waitFor();
    await p.locator("dialog [role=alert]").waitFor();
    assert.equal(await field.inputValue(), "79");
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    const device = await browser.newContext({
      storageState: await c.storageState(),
    });
    await c.setOffline(true);
    assert.equal(
      (await device.request.post(url + "/api/logout", { data: {} })).status(),
      200,
    );
    await c.setOffline(false);
    await p.locator(".auth").waitFor();
    assert.equal(await field.count(), 0);
    const cached = await p.evaluate(async () =>
      Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        ),
      ),
    );
    assert.deepEqual(cached.flat().sort(), [
      "/birds.webp",
      "/family.webp",
      "/mark.svg",
      "/offline.html",
    ]);
    await c.setOffline(true);
    await p.reload();
    await p.getByText("Try again").waitFor();
    await c.setOffline(false);
    await p.getByText("Try again").click();
    await p.locator(".auth").waitFor();
    console.log(
      "PASS offline draft, lost acknowledgement, server failure, session expiry, cache and fallback",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
