// Run against an isolated local server with local email and demo access enabled.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
async function run() {
  const browser = await chromium.launch();
  const errors = [];
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(4200);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (
      r.status() >= 400 &&
      !(r.status() === 401 && r.url().endsWith("/api/state"))
    )
      errors.push([r.url(), r.status()]);
  });
  const role = (name, target = p) =>
    target
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first();
  const click = async (name, target) => role(name, target).click();
  const input = (name) => p.getByLabel(name, { exact: false }).first();
  const exists = (t) => p.getByText(t, { exact: false }).first().waitFor();
  const ready = () => p.waitForSelector(".hero");
  const close = () => p.locator("dialog[open]").waitFor({ state: "hidden" });
  const visit = async (t) => {
    await p.evaluate((hash) => (location.hash = hash), t);
    await p.waitForTimeout(290);
    assert.equal(await p.locator("main h1").count(), 1, t);
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      true,
      t + " overflow",
    );
  };
  try {
    await p.goto(url);
    await ready();
    await click("What can I do now?");
    await exists("One thing for now");
    await click("Close");
    await click("Feeding");
    await p.locator("[name=ml]").fill("90");
    await click("Save feeding");
    await close();
    await p.reload();
    await ready();
    assert.match(await p.locator(".stats").innerText(), /4\s*Feeds/i);
    await p.getByRole("switch", { name: /energy/ }).click();
    await p.waitForSelector(".toggle[aria-checked=true]");
    assert.equal(await p.locator(".routineItem").count(), 2);
    await p.getByRole("switch", { name: /energy/ }).click();
    await p.waitForSelector(".toggle[aria-checked=false]");
    await click("Complete Lunch");
    await exists("3 of 5 done");
    await click("Sleep");
    await p
      .locator("dialog [name=at]")
      .fill(
        new Date(Date.now() + (330 - 15) * 60000).toISOString().slice(0, 16),
      );
    await click("Start sleep timer");
    await close();
    await p.reload();
    await exists("Nap in progress");
    await click("Family");
    await exists("Nap in progress");
    await click("End & save");
    await exists("Sleep saved");
    await click("Home");
    await ready();
    assert.equal(await p.locator(".sleepLive").count(), 0);
    console.log("PASS Active sleep timer on reload and caregiver handover");
    console.log(
      "PASS Home, persistent feeding, low energy and routine completion",
    );
    await click("Nutrition");
    await click("Swap lunch");
    const pick = p.locator("dialog .lib-topic").first();
    const newFood = (await pick.innerText()).split("\n")[0].trim();
    await pick.click();
    await close();
    await click("Home");
    // The demo catalogue has no published editions. A swap must not
    // promote a sample recipe into a routine recommendation.
    assert.ok(!(await p.locator(".routine").innerText()).includes(newFood));
    await exists("Follow your family’s plan");
    await click(/^Switch child or account · Mira /);
    await click("Edit");
    await input("Known allergies").fill("unknown food");
    await click("Save profile");
    await close();
    await exists("Follow your family’s plan");
    await click(/^Switch child or account · Mira /);
    await click("Edit");
    await input("Known allergies").fill("");
    await click("Save profile");
    await close();
    console.log("PASS Meal swaps and allergy edits reflected on Home");
    await click("Development");
    await click("Try it together");
    await click("Log playtime");
    await exists("Played today");
    await visit("Calendar");
    await click("Copy routine to another day");
    await click("Copy routine");
    await close();
    await exists("Routine copied");
    assert.equal(
      (await p.locator(".done[aria-pressed=false]").count()) >= 5,
      true,
    );
    const file = p.waitForEvent("download");
    await click("Export upcoming (.ics)");
    assert.equal((await file).suggestedFilename(), "family.ics");
    console.log(
      "PASS Activity completion, routine copy and iCalendar download",
    );
    await click("Ask AI");
    await input("Question for Nora").fill(
      "What dose of medicine should I give my baby?",
    );
    await click("Send question");
    await p.waitForSelector(".nrText.restricted");
    await click("Save answer");
    await role("Remove bookmark").waitFor();
    await click("Myth checker");
    await click("Honey is safe for babies");
    await p.waitForSelector(".nrVerdict");
    assert.ok(await p.locator(".nrSources a").count());
    console.log(
      "PASS Nora dosage boundary, saved answers and sourced myth check",
    );
    for (let t of [
      "Home",
      "Nutrition",
      "Development",
      "Learning",
      "Advice",
      "Ask AI",
      "Myth checker",
      "Health",
      "Family",
      "Experts",
      "Reports",
      "History",
      "Wellbeing",
      "Calendar",
      "Subscription",
      "Notifications",
      "Settings",
    ])
      await visit(t);
    await p.getByRole("switch", { name: "Dark mode" }).click();
    await p.locator('html[data-theme="dark"]').waitFor();
    await p.setViewportSize({ width: 1280, height: 840 });
    await click("Family");
    await click("Invite caregiver");
    await click("Generate invite code");
    assert.ok((await input("Invitation code").inputValue()).length >= 12);
    await click("Close");
    await click("Health");
    await click("Observation");
    await input("What did you notice?").fill("Unusual wake time");
    await input("When did it start?").fill("Monday");
    await input("Questions for the doctor").fill("What should we track?");
    await click("Save observation");
    await close();
    await exists("Monday · What should we track?");
    await click("Reports");
    await click("30 days");
    await p.waitForSelector(".bars button:nth-child(30)");
    console.log(
      "PASS 17 phone screens, desktop, dark mode, invite, observation, report",
    );
    await click("Settings");
    await click("Sign in or create account");
    await click("Create account");
    const account = "browser-" + Date.now() + "@example.invalid";
    await input("Preferred name").fill("Kavi");
    await input("Email address").fill(account);
    await input("Password").fill("test-only-passphrase");
    await p.locator("[name=consent]").check();
    await click("Create account");
    await exists("Local demo inbox");
    const code = (await p.locator("form p").innerText()).match(/\d{6}/)[0];
    await p.locator("[name=code]").fill(code);
    await click("Verify email");
    await click("Continue");
    await input("Nickname").fill("Aru");
    const dob = new Date();
    dob.setDate(1);
    dob.setMonth(dob.getMonth() - 8);
    await p.locator("[name=dob]").fill(dob.toISOString().slice(0, 10));
    await p.locator("[name=relationship]").selectOption("Father");
    await p.locator("[name=feedingMethod]").selectOption("Both");
    await click("Add child");
    await ready();
    await click("Suggest a routine");
    await click("Preview routine");
    await click("Save day plan");
    await close();
    await exists("0 of 5 done");
    await p.reload();
    await ready();
    await exists("0 of 5 done");
    await click("Log breastfeed");
    await click("Save feeding");
    await close();
    await visit("Development");
    await click("Try it together");
    await input("Playtime note").fill("Synthetic observation");
    await click("Log playtime");
    await close();
    await visit("Calendar");
    await click("Appointment");
    await p.locator("dialog [name=title]").fill("Family visit");
    await p.locator("[name=remindBefore]").selectOption("30");
    await click("Save appointment");
    await close();
    await visit("Reports");
    for (const [key, text] of Object.entries({
      feed: "Breastfeeding",
      activity: "Synthetic observation",
      appointment: "Family visit",
      task: "0 completed out of 5",
    })) {
      await p.locator(".chartHead select").selectOption(key);
      await exists(text);
    }
    const today = (await import("../model.mjs")).now().slice(0, 10);
    await p.getByLabel("Start date").fill(today);
    assert.equal(await p.locator(".bars button").count(), 1);
    await p.locator(".chartHead select").selectOption("appointment");
    await p.getByText("Family visit", { exact: true }).first().click();
    p.once("dialog", (d) => d.accept());
    await click("Cancel appointment");
    await close();
    await p
      .locator(".chartHead strong")
      .filter({ hasText: "Not logged" })
      .waitFor();
    console.log(
      "PASS onboarding, routine, feeding, development, calendar and report",
    );
    await visit("Settings");
    const exportFile = p.waitForEvent("download");
    await p.getByText("Export my data (JSON)").click();
    assert.match((await exportFile).suggestedFilename(), /nurtora-.*json/);
    p.once("dialog", (d) => d.accept());
    await click("Withdraw consent & delete account");
    await role("Explore demo family").waitFor();
    console.log(
      "PASS Sign-up, verification, onboarding, saved plan, JSON export and deletion",
    );
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(errors, (await p.locator("body").innerText()).slice(-1000));
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
