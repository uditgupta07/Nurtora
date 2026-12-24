// Disposable loopback demo only. No real identities, phone numbers or health data.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function test() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
    });
    const guest = await browser.newPage();
    for (const p of [page, guest]) {
      p.setDefaultTimeout(6000);
      await p.goto(url);
      await p.waitForSelector(".hero");
    }
    const button = (p, name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const state = async (p) => (await p.request.get(url + "/api/state")).json();
    const input = (name) => page.locator("[name=" + name + "]");
    await page.locator(".childSwitch").click();
    await button(page, "Add child");
    await input("name").fill("Aru");
    await input("dob").fill("2025-02-01");
    await input("relationship").selectOption("Custom");
    await page.getByLabel("Custom relationship").fill("Aunt");
    await page.getByText("Height & weight", { exact: true }).click();
    await input("height").fill("25");
    await input("heightUnit").selectOption("in");
    await button(page, "Add child");
    assert.equal(
      await input("heightDate").evaluate((el) => el.validity.valueMissing),
      true,
    );
    await input("heightDate").fill("2025-09-01");
    await input("weight").fill("7.2");
    await input("weightDate").fill("2025-09-01");
    await page.getByText("Food, allergies & feeding", { exact: true }).click();
    await input("allergies").fill("Egg, Milk");
    await input("feedingMethod").selectOption("Mixed feeding");
    await page.getByText("Health & emergency contact", { exact: true }).click();
    await input("conditions").fill("Fictional condition");
    await input("medications").fill("Sample medication");
    await input("clinicianNotes").fill("Example reported detail");
    await input("emergency").fill("Sample contact");
    await page.getByText("Home language & daily care", { exact: true }).click();
    await input("languages").fill("Hindi");
    assert.ok(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await button(page, "Add child");
    await page.locator("dialog").waitFor({ state: "hidden" });
    await page.reload();
    await page.waitForSelector(".hero");
    const owner = await state(page);
    const child = owner.children.find((c) => c.name === "Aru");
    assert.equal(child.relationship, "Aunt");
    assert.equal(child.profile.feedingMethod, "Mixed feeding");
    assert.equal(child.profile.languages, "Hindi");
    const rows = owner.records.filter((r) => r.childId === child.id);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].data, { cm: 63.5, kg: 7.2, dateOnly: true });
    await page.locator(".childSwitch").click();
    await page.locator("dialog").getByText("Aru", { exact: true }).click();
    await page.goto(url + "/#Health");
    await page.getByText("Private care details · parents only").click();
    await page
      .getByText(/Sample medication/)
      .first()
      .waitFor();
    await page.getByRole("button", { name: "View 1 measurement" }).click();
    await page.locator(".measureList button").click();
    await input("at").fill("2025-09-02");
    await button(page, "Save growth");
    await page.locator("dialog").waitFor({ state: "hidden" });
    assert.equal(
      (await state(page)).records.find((r) => r.id === rows[0].id).at,
      "2025-09-02T00:00",
    );

    const invite = await page.request.post(url + "/api/invite", {
      data: { childId: child.id, role: "caregiver" },
    });
    const code = (await invite.json()).inviteCode;
    await guest.goto(url + "/#Settings");
    await button(guest, "Sign in or create account");
    await button(guest, "Create account");
    await guest.getByLabel("How will you use Nurtora?").selectOption("invite");
    await guest.getByLabel("Preferred name").fill("Demo helper");
    await guest
      .getByLabel("Email address")
      .fill("helper-" + Date.now() + "@example.invalid");
    await guest.getByLabel("Password").fill("fictional-test-password");
    await guest.locator("[name=consent]").check();
    await button(guest, "Create account");
    const local = await guest.getByText(/Local demo inbox/).innerText();
    await guest.locator("[name=code]").fill(local.match(/\d{6}/)[0]);
    await button(guest, "Verify email");
    await guest.getByLabel("One-time family invitation").fill(code);
    await guest.locator("[name=relationship]").selectOption("Nanny");
    await button(guest, "Join family");
    await guest.waitForSelector(".hero");
    await guest.locator(".childSwitch").click();
    await button(guest, "Relationship");
    await guest.locator("dialog select").selectOption("Grandparent");
    await button(guest, "Save relationship");
    await guest.locator("dialog").waitFor({ state: "hidden" });
    const access = await state(guest);
    assert.equal(access.children.length, 1);
    assert.equal(access.children[0].relationship, "Grandparent");
    assert.equal(access.family.role, "caregiver");
    assert.deepEqual(access.children[0].profile, {
      allergies: ["Egg", "Milk"],
      languages: "Hindi",
    });
    assert.equal(access.records.length, 0);
    console.log(
      "PASS mobile child setup, dated Health edit, invitation signup and private relationship change",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
