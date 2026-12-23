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
    const box = (name) => a.getByRole("checkbox", { name, exact: true });
    assert.ok(await box("Mira").isChecked());
    assert.ok(!(await box("Sibling").isChecked()));
    await box("Mira").uncheck();
    assert.ok(
      await a
        .getByRole("button", { name: "Generate invite code" })
        .isDisabled(),
    );
    await box("All current and future children").check();
    await box("All current and future children").uncheck();
    await box("Sibling").check();
    await btn(a, "Generate invite code");
    const unused = await a.getByLabel("Invitation code").inputValue();
    await btn(a, "Close");
    await a.reload();
    await a.locator(".pendingInvite").waitFor();
    await a.setViewportSize({ width: 390, height: 844 });
    await a.locator(".pendingInvite").scrollIntoViewIfNeeded();
    await capture(a, "pending-mobile");
    a.once("dialog", (d) => d.accept());
    await a.getByRole("button", { name: /Cancel invitation/ }).click();
    await a.getByText("Invitation cancelled").waitFor();
    await a.getByText("Invitation cancelled").waitFor({ state: "hidden" });
    assert.equal(
      (
        await b.request.post(url + "/api/join", { data: { code: unused } })
      ).status(),
      404,
    );
    await a.setViewportSize({ width: 1280, height: 720 });
    await btn(a, "Invite caregiver");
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
    const overdue = "Pack the spare bag";
    const posted = await a.request.post(url + "/api/records", {
      data: {
        childId: guest.children[0].id,
        kind: "reminder",
        title: overdue,
        at: "2024-01-01T09:00",
      },
    });
    assert.equal(posted.status(), 200);
    await b.reload();
    await b.locator(".hero").waitFor();
    const visibleTitle = (p, text) => p.getByText(text, { exact: true });
    assert.equal(
      await visibleTitle(b, overdue).count(),
      1,
      "Home must show pending overdue reminders",
    );
    await btn(b, "Notifications");
    await visibleTitle(b, overdue).waitFor();
    await b.reload();
    await visibleTitle(b, overdue).waitFor();
    assert.equal(await visibleTitle(b, overdue).count(), 1);
    assert.equal(await visibleTitle(b, "Paediatrician visit").count(), 1);
    await btn(b, "Complete " + overdue);
    await visibleTitle(b, overdue).waitFor({ state: "hidden" });
    await b.reload();
    await visibleTitle(b, "Paediatrician visit").waitFor();
    assert.equal(await visibleTitle(b, overdue).count(), 0);
    await btn(b, "Home");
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
    await a.locator(".hero").waitFor();
    await a.setViewportSize({ width: 390, height: 844 });
    await a
      .locator(".quick")
      .getByRole("button", { name: "Note", exact: true })
      .click();
    const title = "Quiet story time";
    await a.locator("dialog [name=title]").fill(title);
    await a
      .getByRole("checkbox", { name: /Everyone with Daily care/ })
      .uncheck();
    await a.getByText("Parents only", { exact: true }).waitFor();
    assert.ok(await a.evaluate(() => document.body.scrollWidth <= innerWidth));
    await capture(a, "note-sharing");
    await btn(a, "Save note");
    await a.locator("dialog").waitFor({ state: "hidden" });
    await a.setViewportSize({ width: 1280, height: 720 });
    async function checkNote(visible) {
      await b.reload();
      await b.locator(".hero").waitFor();
      for (const page of ["History", "Reports", "Family"]) {
        await btn(b, page === "History" ? "View history" : page);
        const area = b
          .locator(
            page === "Family"
              ? ".handover"
              : page === "History"
                ? ".historyFilters"
                : "main",
          )
          .first();
        await area.waitFor();
        if (page === "History")
          await b.getByLabel("Search entries").fill(title);
        if (visible && page !== "Reports")
          await b.getByText(title, { exact: true }).first().waitFor();
        else assert.equal(await b.getByText(title, { exact: true }).count(), 0);
      }
    }
    await checkNote(false);
    await btn(b, "Home");
    await btn(a, "View history");
    await a.getByLabel("Search entries").fill(title);
    await a.getByText(title, { exact: true }).first().click();
    await a.getByRole("checkbox", { name: /\(caregiver\)/ }).check();
    await btn(a, "Save note");
    await a.locator("dialog").waitFor({ state: "hidden" });
    await checkNote(true);
    await btn(b, "Home");
    await btn(b, "View history");
    await b.getByLabel("Search entries").fill(title);
    await b.getByText(title, { exact: true }).first().click();
    await b.locator("dialog").waitFor();
    assert.equal(await b.getByText("Who can see this note?").count(), 0);
    // Hold a refresh that saw a newer note, then deliver it after withdrawal.
    const sharedNote = (await load(a)).records.find((r) => r.title === title);
    assert.equal(
      (
        await a.request.patch(url + "/api/records/" + sharedNote.id, {
          data: { revision: sharedNote.revision, data: { note: "New detail" } },
        })
      ).status(),
      200,
    );
    await a.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await a.getByText("New detail", { exact: true }).first().waitFor();
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    await b.route(
      "**/api/state",
      async (route) => {
        const response = await route.fetch();
        release(() => route.fulfill({ response }));
      },
      { times: 1 },
    );
    await b.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    const deliver = await held;
    await a.getByText(title, { exact: true }).first().click();
    await a.getByRole("checkbox", { name: /\(caregiver\)/ }).uncheck();
    await btn(a, "Save note");
    await a.locator("dialog").waitFor({ state: "hidden" });
    await b.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await b.locator("dialog").waitFor({ state: "hidden" });
    await b.getByText("0 entries", { exact: true }).waitFor();
    const late = b.waitForResponse((r) => r.url().endsWith("/api/state"));
    await deliver();
    await (await late).finished();
    await b.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    assert.equal(await b.getByText(title, { exact: true }).count(), 0);
    await btn(b, "Home");
    await btn(b, "Feeding");
    await b.locator("dialog [name=ml]").fill("71");
    const handover = await a.request.post(url + "/api/handover", {
      data: {
        childId: guest.children[0].id,
        text: "Bag in hallway",
        revision: null,
      },
    });
    assert.equal(handover.status(), 200);
    assert.equal((await load(b)).handovers[0].text, "Bag in hallway");
    await b.context().setOffline(true);
    await a.reload();
    await btn(a, "Family");
    await a.getByRole("button", { name: /Edit access for/ }).click();
    await box("Sibling").check();
    for (const name of ["Feeding & food", "Daily care", "Schedule & handover"])
      await a.getByRole("checkbox", { name, exact: true }).uncheck();
    await btn(a, "Save access");
    await a.getByText("Sharing permissions updated").waitFor();
    const reauthorized = b.waitForEvent("domcontentloaded");
    await b.context().setOffline(false);
    await reauthorized;
    await b.waitForSelector(".hero");
    assert.equal(await b.locator("dialog [name=ml]").count(), 0);
    const restricted = await load(b);
    assert.deepEqual(
      restricted.children.map((c) => c.name),
      ["Mira", "Sibling"],
    );
    assert.deepEqual(restricted.family.categories, ["sleep"]);
    assert.deepEqual(restricted.handovers, []);
    await btn(b, "Family");
    await b.locator(".handover").waitFor();
    assert.equal(await b.locator(".handoverNote").count(), 0);
    await btn(b, "Home");
    await btn(b, "Notifications");
    await b.getByText(/shared reminders with you/).waitFor();
    assert.equal(await visibleTitle(b, "Paediatrician visit").count(), 0);
    await btn(b, "Home");
    await btn(b, /^Switch child or account .*Mira /);
    await b.locator("dialog").getByText("Sibling", { exact: true }).click();
    await btn(b, "Notifications");
    await b.getByText(/shared reminders with you/).waitFor();
    assert.equal(await visibleTitle(b, overdue).count(), 0);
    await btn(b, "Home");
    await btn(b, /^Switch child or account .*Sibling /);
    await b.locator("dialog").getByText("Mira", { exact: true }).click();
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
    await btn(a, "Settings");
    await a.getByLabel("Preferred name").fill("Draft");
    const latest = (await load(a)).user;
    assert.equal(
      (
        await a.request.patch(url + "/api/user", {
          data: { revision: latest.revision, name: "Changed elsewhere" },
        })
      ).status(),
      200,
    );
    await btn(a, "Save preferences");
    await a.getByText(/Settings changed since/).waitFor();
    assert.equal(await a.getByLabel("Preferred name").inputValue(), "Draft");
    await btn(a, "Reload latest settings");
    assert.equal(
      await a.getByLabel("Preferred name").inputValue(),
      "Changed elsewhere",
    );
    await btn(a, "Home");
    await a.setViewportSize({ width: 360, height: 800 });
    await a
      .locator(".quick")
      .getByRole("button", { name: "Note", exact: true })
      .click();
    await a.locator("dialog [name=title]").fill("Draft for first child");
    const firstChild = (await load(a)).children[0];
    const removed = await a.request.delete(
      url + "/api/children/" + firstChild.id,
      { params: { revision: firstChild.revision } },
    );
    assert.equal(removed.status(), 200);
    await a.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await a.locator("dialog").waitFor({ state: "hidden" });
    await a
      .getByRole("button", { name: /Switch child or account .*Sibling/ })
      .first()
      .waitFor();
    assert.ok(
      !(await load(a)).records.some((r) => r.title === "Draft for first child"),
    );
    console.log(
      "PASS Two browser sessions, note sharing and withdrawal, sibling privacy, stale write notice and revoked access",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
