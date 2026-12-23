const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function run() {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(6000);
    const button = (page, name) =>
      page
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first();
    const open = async (page) => {
      await page.goto(url + "/#Nutrition");
      await button(page, /First tastes/).click();
    };
    const name = "Synthetic pear";
    const input = (page) => page.getByLabel("Name of food");
    const add = (page) => button(page, "Add first taste");
    const submit = async (page) => {
      await input(page).fill(name);
      await add(page).click();
    };
    const count = async () =>
      (await (await p.request.get(url + "/api/state")).json()).records.filter(
        (r) => r.kind === "food" && r.title === name,
      ).length;
    const isSave = (r) =>
      r.url().endsWith("/api/records") && r.request().method() === "POST";
    async function lose(page) {
      await page.route(
        "**/api/records",
        async (route) => {
          const saved = await route.fetch();
          assert.equal(saved.status(), 200);
          await route.abort("failed");
        },
        { times: 1 },
      );
      const lost = page.waitForEvent("requestfailed", (r) =>
        r.url().endsWith("/api/records"),
      );
      await submit(page);
      await lost;
      await add(page).waitFor();
    }
    await open(p);
    await lose(p);
    assert.equal(await count(), 1);
    await p.reload();
    await button(p, /First tastes/).click();
    const response = p.waitForResponse(isSave);
    await submit(p);
    const retry = button(p, "Retry previous save");
    await retry.click();
    assert.equal((await response).status(), 200);
    await add(p).waitFor({ state: "hidden" });
    assert.equal(
      await count(),
      1,
      "lost response and reload must not duplicate the entry",
    );
    await submit(p);
    await add(p).waitFor({ state: "hidden" });
    assert.equal(await count(), 2);
    await p.locator(".toast").waitFor({ state: "hidden" });
    await p.context().setOffline(true);
    await submit(p);
    await p.locator(".toast").waitFor();
    assert.ok(
      await p.evaluate(
        () => !JSON.stringify(sessionStorage).includes("Synthetic pear"),
      ),
    );
    assert.equal(await input(p).inputValue(), name);
    await p.context().setOffline(false);
    await add(p).click();
    await retry.click();
    await add(p).waitFor({ state: "hidden" });
    assert.equal(await count(), 3);
    await lose(p);
    await add(p).click();
    await button(p, "Save a separate entry").click();
    await add(p).waitFor({ state: "hidden" });
    assert.equal(await count(), 5);
    const context = await browser.newContext({
      storageState: await p.context().storageState(),
    });
    const other = await context.newPage();
    await open(other);
    let release, arrive;
    const blocked = new Promise((resolve) => (release = resolve));
    const ready = new Promise((resolve) => (arrive = resolve));
    await p.route(
      "**/api/records",
      async (route) => {
        const saved = await route.fetch();
        arrive();
        await blocked;
        await route.fulfill({ response: saved });
      },
      { times: 1 },
    );
    await submit(p);
    await ready;
    assert.ok(await button(p, /Saving/).isDisabled());
    await submit(other);
    await add(other).waitFor({ state: "hidden" });
    release();
    await add(p).waitFor({ state: "hidden" });
    assert.equal(await count(), 7);
    console.log(
      "PASS quick action loss, reload, offline retry, intentional repeats, slow response and independent sessions",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
