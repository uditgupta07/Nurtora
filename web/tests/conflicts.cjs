// Use a disposable loopback instance and the same temporary operator token as the server.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
const token = process.env.NURTORA_ADMIN_TOKEN;
assert.ok(token, "Set a disposable NURTORA_ADMIN_TOKEN for this check.");
const btn = (p, name) =>
  p
    .getByRole("button", { name, exact: true })
    .filter({ visible: true })
    .first();
const state = async (p) => (await p.request.get(url + "/api/state")).json();
const refresh = async (p) => {
  const response = p.waitForResponse((r) => r.url().endsWith("/api/state"));
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await response;
};
async function run() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    context.setDefaultTimeout(7000);
    const a = await context.newPage();
    await a.goto(url);
    await a.locator(".hero").waitFor();
    const b = await context.newPage();
    await b.setViewportSize({ width: 360, height: 800 });
    const operator = await browser.newPage();
    operator.setDefaultTimeout(7000);
    await operator.goto(url + "/api/admin");
    await operator.locator("[name=token]").fill(token);
    await btn(operator, "Open console").click();
    await btn(operator, "Accounts").click();
    const plan = operator.getByLabel(
      "Demo plan for " + (await state(a)).user.id.slice(0, 8),
    );
    await plan.waitFor();
    for (const p of [a, b]) await p.goto(url + "/#Subscription");
    await btn(b, "Annual").click();
    await btn(b, "Choose Premium").click();
    const coupon = b.getByLabel("Preview a coupon");
    await coupon.fill("GROW20");
    await btn(a, "Cancel plan").click();
    await btn(a, "Switch to Free").click();
    await a.getByText("Demo subscription updated").waitFor();
    await plan.selectOption("Premium");
    await btn(operator, "Review current plans").click();
    await operator.waitForFunction(
      () => document.getElementById("notice").textContent === "",
    );
    assert.equal(await plan.inputValue(), "Free");
    await refresh(b);
    const review = btn(b, "Review my selection");
    await review.waitFor();
    assert.equal(await coupon.inputValue(), "GROW20");
    assert.ok(await btn(b, "Confirm demo plan").isDisabled());
    assert.ok(await b.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (process.env.NURTORA_SCREENSHOTS)
      await b.screenshot({
        path: path.join(process.env.NURTORA_SCREENSHOTS, "plan-review.png"),
        animations: "disabled",
      });
    await review.click();
    await plan.selectOption("Family");
    await operator.getByText("Changes saved.").waitFor();
    const conflict = b.waitForResponse((r) =>
      r.url().endsWith("/api/subscription"),
    );
    await btn(b, "Confirm demo plan").click();
    assert.equal((await conflict).status(), 409);
    await review.waitFor();
    assert.equal(await b.getByText("Demo subscription updated").count(), 0);
    assert.equal((await state(a)).subscription.history.length, 2);
    await refresh(a);
    await btn(a, "Choose Premium").click();
    await review.click();
    await btn(b, "Confirm demo plan").click();
    await b.getByText("Demo subscription updated").waitFor();
    await refresh(a);
    await btn(a, "Review my selection").waitFor();
    await a.getByRole("dialog", { name: "Premium · monthly" }).waitFor();
    assert.equal(await a.getByText("Demo subscription updated").count(), 0);
    if (process.env.NURTORA_SCREENSHOTS)
      await a.screenshot({
        path: path.join(process.env.NURTORA_SCREENSHOTS, "desktop-review.png"),
        animations: "disabled",
      });
    await btn(a, "Close").click();
    await b.reload();
    await b.getByText("Premium · annual").first().waitFor();
    const sub = (await state(b)).subscription;
    assert.deepEqual(
      [sub.plan, sub.cycle, sub.coupon, sub.history.length],
      ["Premium", "annual", "GROW20", 3],
    );
    console.log(
      "PASS Owner and admin conflicts, refreshed draft, explicit retry, persistence and mobile layout",
    );
    await a.goto(url + "/#Ask%20AI");
    await a.getByLabel("Question for Nora").fill("What can we play?");
    await btn(a, "Send question").click();
    await btn(a, "Save answer").waitFor();
    await b.goto(url + "/#Ask%20AI");
    await refresh(b);
    await btn(b, "View history").click();
    await b.locator("dialog .nrRecentItem").first().click();
    await btn(b, "Report an issue").click();
    await b
      .getByLabel("Feedback reason")
      .selectOption({ label: "Unclear answer" });
    await btn(a, "Save answer").click();
    await btn(a, "Remove bookmark").waitFor();
    await refresh(b);
    const check = btn(b, "Review my feedback");
    await check.waitFor();
    assert.ok(await btn(b, "Save feedback").isDisabled());
    assert.equal(
      await b.getByLabel("Feedback reason").inputValue(),
      "Unclear answer",
    );
    await check.click();
    await btn(b, "Save feedback").click();
    await b.getByText("Feedback saved").waitFor();
    await btn(a, "Remove bookmark").click();
    await btn(a, "Continue with latest answer").click();
    const m = (await state(a)).messages[0];
    assert.ok(m.saved);
    assert.equal(m.feedback, "Unclear answer");
    await a.reload();
    await btn(a, "Saved").click();
    await a.locator(".nrRecentItem:visible").first().click();
    await btn(a, "Remove bookmark").click();
    await btn(a, "Save answer").waitFor();
    assert.equal((await state(a)).messages[0].feedback, "Unclear answer");
    await refresh(b);
    await btn(b, "Save answer").click();
    await btn(b, "Remove bookmark").waitFor();
    a.once("dialog", (d) => d.accept());
    await btn(a, "Delete answer").click();
    await btn(a, "Continue with latest answer").waitFor();
    assert.equal((await state(a)).messages[0].saved, true);
    await btn(a, "Continue with latest answer").click();
    await btn(b, "Report an issue").click();
    assert.equal(await b.getByText("Feedback saved").count(), 0);
    a.once("dialog", (d) => d.accept());
    await btn(a, "Delete answer").click();
    await btn(a, "Delete answer").waitFor({ state: "hidden" });
    await btn(b, "Save feedback").click();
    await b.locator("dialog").waitFor({ state: "hidden" });
    assert.equal((await state(b)).messages.length, 0);
    console.log(
      "PASS Bookmark and feedback conflicts, draft preservation, saved filter and deleted answer",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
