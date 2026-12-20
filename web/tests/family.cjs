// Two independent sessions sharing one fictional child. No external accounts.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function test() {
  const browser = await chromium.launch();
  try {
    const a = await browser.newPage(),
      b = await browser.newPage();
    for (const p of [a, b]) {
      p.setDefaultTimeout(5000);
      await p.goto(url);
      await p.waitForSelector(".hero");
    }
    const btn = (p, name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const load = async (p) => (await p.request.get(url + "/api/state")).json();
    const capture = async (p, name) => {
      if (!process.env.NURTORA_SCREENSHOTS) return;
      await p.screenshot({
        path: path.join(process.env.NURTORA_SCREENSHOTS, name + ".png"),
        animations: "disabled",
      });
    };
    const ask = await a.request.post(url + "/api/children", {
      data: { name: "Sibling", dob: "2023-07-04" },
    });
    assert.equal(ask.status(), 200);
    await a.reload();
    await btn(a, "Family");
    await btn(a, "Invite caregiver");
    assert.equal(
      await a.locator("select[name=scope] option:checked").innerText(),
      "Mira only",
    );
    await a.getByRole("checkbox", { name: "Play & learning" }).uncheck();
    await capture(a, "sharing-desktop");
    await a.setViewportSize({ width: 390, height: 844 });
    await capture(a, "sharing-mobile");
    assert.ok(await a.evaluate(() => document.body.scrollWidth <= innerWidth));
    await a.setViewportSize({ width: 1280, height: 720 });
    await btn(a, "Generate invite code");
    const code = await a.getByLabel("Invitation code").inputValue();
    await btn(a, "Close");
    await btn(b, "Family");
    await b
      .locator("summary")
      .filter({ hasText: "Join another family" })
      .click();
    await b.locator("[name=code]").fill(code);
    await btn(b, "Join family");
    await b.waitForSelector(".hero");
    const guest = await load(b);
    assert.equal(guest.family.role, "caregiver");
    assert.ok(!guest.family.categories.includes("activities"));
    assert.ok(guest.family.categories.includes("schedule"));
    assert.equal(guest.children.length, 1);
    assert.equal(guest.children[0].name, "Mira");
    await btn(b, /^Switch child or account · Mira /);
    assert.equal(await b.locator("dialog").getByText("Sibling").count(), 0);
    await btn(b, "Close");
    await btn(b, "Health");
    await b.locator(".emergencyInfo").waitFor();
    assert.equal(await b.locator(".documents,.growthPanel").count(), 0);
    assert.doesNotMatch(
      await b.locator(".visitPrint").textContent(),
      /Growth measurements/,
    );
    await btn(b, "Home");
    await b.locator(".routineItem").nth(2).locator("button").first().click();
    await b.locator("dialog [name=title]").fill("Late lunch");
    await btn(a, "Home");
    await btn(a, "Complete Lunch");
    await a.getByText("3 of 5 done").waitFor();
    await btn(b, "Save routine");
    await b.getByText(/Another caregiver changed/).waitFor();
    assert.equal(
      (await load(a)).records.some((r) => r.title === "Late lunch"),
      false,
    );
    await a.reload();
    await btn(a, "Family");
    await a.getByRole("button", { name: /Edit access for/ }).click();
    for (const name of ["Feeding & food", "Daily care", "Schedule & handover"])
      await a.getByRole("checkbox", { name, exact: true }).uncheck();
    await btn(a, "Save access");
    await a.getByText("Sharing permissions updated").waitFor();
    await b.reload();
    await b.waitForSelector(".hero");
    const restricted = await load(b);
    assert.deepEqual(restricted.family.categories, ["sleep"]);
    assert.ok(restricted.records.every((r) => r.kind === "sleep"));
    assert.equal(
      await b
        .locator(".quick")
        .getByRole("button", { name: "Feeding", exact: true })
        .count(),
      0,
    );
    await b.locator(".sharingNotice").getByText(/Sleep/).waitFor();
    await b.setViewportSize({ width: 390, height: 844 });
    await capture(b, "restricted-mobile");
    await b.setViewportSize({ width: 1280, height: 720 });
    await btn(b, "Reports");
    assert.equal(
      await b
        .getByRole("combobox")
        .filter({ has: b.locator('option[value="feed"]') })
        .count(),
      0,
    );
    await btn(b, "Family");
    assert.equal(
      await b.getByRole("heading", { name: "Announcements" }).count(),
      0,
    );
    await btn(b, "Home");
    a.once("dialog", (d) => d.accept());
    await btn(a, "Revoke");
    await a
      .getByRole("button", { name: "Revoke" })
      .waitFor({ state: "hidden" });
    await b.reload();
    await b.waitForSelector(".hero");
    assert.notEqual((await load(b)).family.id, guest.family.id);
    await btn(a, "Manage");
    await a
      .getByRole("dialog")
      .getByRole("button", { name: "Edit", exact: true })
      .first()
      .click();
    const original = (await load(a)).children[0];
    const changed = await a.request.patch(
      url + "/api/children/" + original.id,
      {
        data: { revision: original.revision, name: "Mira updated" },
      },
    );
    assert.equal(changed.status(), 200);
    await a.getByLabel("Nickname").fill("Stale draft");
    await btn(a, "Save profile");
    await a.getByText(/Another parent updated this profile/).waitFor();
    assert.equal((await load(a)).children[0].name, "Mira updated");
    assert.equal(await a.getByLabel("Nickname").inputValue(), "Stale draft");
    await btn(a, "Close");
    console.log(
      "PASS Two browser sessions, sibling privacy, stale write notice and revoked access",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
