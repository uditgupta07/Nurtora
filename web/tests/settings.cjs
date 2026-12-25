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
    const go = async (name) =>
      p.evaluate((hash) => (location.hash = hash), name);
    const update = async (path, action) => {
      const response = p.waitForResponse(
        (r) =>
          r.url().includes("/api/" + path) && r.request().method() === "PATCH",
      );
      await action();
      assert.equal((await response).status(), 200);
    };
    const before = (await state()).children[0];
    await go("Settings");
    await p
      .getByText(/Under two/)
      .first()
      .waitFor();
    const profile = async (dob, method) => {
      await click("Edit child and relationship");
      await dialog.locator("[name=dob]").fill(dob);
      await dialog.locator("[name=feedingMethod]").selectOption(method);
      await dialog.locator("[name=relationship]").selectOption("Grandparent");
      await click("Save profile");
      await dialog.waitFor({ state: "hidden" });
    };
    await profile("2022-01-01", "Both");
    await update("children/", () =>
      p.getByRole("switch", { name: "Allow reviewed videos" }).click(),
    );
    await update("children/", () =>
      p.getByLabel(/Video language/).selectOption("Hindi"),
    );
    await update("children/", () =>
      p.getByLabel(/Viewing limit/).selectOption("10"),
    );
    await p.locator("[name=budget]").selectOption("Budget-friendly");
    await p.locator("[name=units]").selectOption("Imperial");
    await update("user", () => click("Save preferences"));
    await update("user", () =>
      p
        .getByRole("switch", { name: "Appointments and simulated bookings" })
        .click(),
    );
    const snapshot = await state();
    assert.equal(snapshot.user.preferences.visitNotices, false);
    assert.equal(snapshot.user.preferences.units, "Imperial");
    assert.equal(snapshot.user.preferences.budget, "Budget-friendly");
    assert.equal(snapshot.children[0].relationship, "Grandparent");
    await go("Learning");
    await p.getByText(/Videos unavailable/).waitFor();
    assert.equal(await p.getByLabel(/Video language/).inputValue(), "Hindi");
    assert.equal(await p.getByLabel(/Viewing limit/).inputValue(), "10");
    await go("Settings");
    await profile(before.dob, "Neither");
    await go("Learning");
    await p
      .getByText(/Under two/)
      .first()
      .waitFor();
    assert.equal(
      await p.getByRole("switch", { name: "Allow reviewed videos" }).count(),
      0,
    );
    assert.equal((await state()).children[0].profile.videoConsent, undefined);
    await go("Experts");
    await click("View times");
    await dialog
      .locator(".commercial-dates")
      .last()
      .locator("button")
      .first()
      .click();
    await dialog.locator("[name=remindBefore]").selectOption("15");
    await click("Request demo slot");
    await p
      .getByText(/Simulated booking .* requested/)
      .first()
      .waitFor();
    await click("Cancel booking");
    await click("Confirm cancellation");
    await p
      .getByText(/Simulated booking .* cancelled/)
      .first()
      .waitFor();
    console.log(
      "PASS scoped settings, age correction, video consent and simulated booking cancellation",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
