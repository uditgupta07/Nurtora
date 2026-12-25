const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);

async function test() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      timezoneId: "America/New_York",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page.waitForSelector(".hero");
    const state = async () =>
      (await page.request.get(url + "/api/state")).json();
    const childId = (await state()).children[0].id;
    const post = async (path, data) => {
      const res = await page.request.post(url + "/api/" + path, { data });
      assert.equal(res.status(), 200);
      return res.json();
    };
    const { now, move } = await import("../model.mjs");
    const at = move(now(), -1) + "T17:00";
    await post("records", {
      childId,
      kind: "reminder",
      at,
      title: "Pack crayons",
    });
    await post("records", { childId, kind: "task", at, title: "Sort blocks" });
    await page.reload();
    const banner = page.locator(".dueNotice");
    await banner.waitFor();
    const other = await page.context().newPage();
    await other.goto(url);
    await other.locator(".dueNotice").waitFor();
    await banner.getByText("Dismiss").click();
    await other.locator(".dueNotice").waitFor({ state: "detached" });
    await other.close();
    const sibling = (
      await post("children", { name: "Sibling", dob: "2023-07-04" })
    ).children.at(-1);
    await post("records", {
      childId: sibling.id,
      kind: "reminder",
      at,
      title: "Pack crayons",
    });
    await page.reload();
    await page.waitForSelector(".hero");
    assert.equal(await banner.count(), 0);
    const select = async (name) => {
      await page.locator(".childSwitch").click();
      await page.locator("dialog").getByText(name, { exact: true }).click();
    };
    await select("Sibling");
    await banner.getByText("1 item due for Sibling").waitFor();
    await banner.getByText("Dismiss").click();
    const scheduled = move(now(), 1) + "T09:00";
    const before = new Date(scheduled + ":00+05:30").getTime() - 15000;
    await page.clock.setFixedTime(new Date(before));
    await post("records", {
      childId: sibling.id,
      kind: "task",
      at: scheduled,
      title: "Read together",
    });
    const refresh = async () => {
      const result = page.waitForResponse(
        (r) => r.url() === url + "/api/state",
      );
      await page.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange")),
      );
      await result;
    };
    await refresh();

    assert.equal(await banner.count(), 0);
    await page.clock.setFixedTime(new Date(before + 31000));
    await refresh();
    await banner.getByText("1 item due for Sibling").waitFor();
    const task = (await state()).records.find(
      (r) => r.title === "Read together" && r.childId === sibling.id,
    );
    const complete = await page.request.patch(url + "/api/records/" + task.id, {
      data: { revision: task.revision, data: { done: true } },
    });
    assert.equal(complete.status(), 200);
    await context.setOffline(true);
    await banner.waitFor({ state: "detached" });
    const restored = page.waitForResponse(
      (r) => r.url() === url + "/api/state",
    );
    await context.setOffline(false);
    await restored;
    await page.waitForFunction(
      () =>
        document.querySelector(".bell").getAttribute("aria-description") ===
        "1 item due",
    );
    assert.equal(await banner.count(), 0);
    const visit = (
      await post("records", {
        childId: sibling.id,
        kind: "appointment",
        at: scheduled.slice(0, 11) + "09:15",
        title: "Sample check-in",
        data: { remindBefore: 15 },
      })
    ).records.find((r) => r.title === "Sample check-in");
    await refresh();
    await banner.getByText("1 item due for Sibling").waitFor();
    await banner.getByText("Dismiss").click();
    await page.reload();
    await page.waitForSelector(".hero");
    await select("Sibling");
    await banner.waitFor({ state: "detached" });
    const route = url + "/api/records/" + visit.id;
    const changed = await page.request.patch(route, {
      data: { revision: visit.revision, at: scheduled.slice(0, 11) + "09:10" },
    });
    assert.equal(changed.status(), 200);
    await refresh();
    await banner.getByText("1 item due for Sibling").waitFor();
    const rev = (await changed.json()).records.find(
      (r) => r.id === visit.id,
    ).revision;
    assert.equal(
      (
        await page.request.delete(
          route + "?revision=" + encodeURIComponent(rev),
        )
      ).status(),
      200,
    );
    await refresh();
    await banner.waitFor({ state: "detached" });
    await page.clock.setFixedTime(new Date());
    await refresh();
    await select("Mira");
    await banner.waitFor({ state: "detached" });
    const guest = await browser.newPage();
    guest.setDefaultTimeout(5000);
    await guest.goto(url);
    await guest.waitForSelector(".hero");
    const invite = await post("invite", {
      role: "viewer",
      childId,
      categories: ["schedule"],
    });
    const joined = await guest.request.post(url + "/api/join", {
      data: { code: invite.inviteCode },
    });
    assert.equal(joined.status(), 200);
    await guest.reload();
    await guest.locator(".dueNotice").waitFor();
    await guest.evaluate(() => (location.hash = "Reports"));
    await guest.locator(".chartHead select").waitFor();
    assert.deepEqual(
      await guest
        .locator(".chartHead option")
        .evaluateAll((nodes) => nodes.map((o) => o.value)),
      ["task", "appointment"],
    );
    const member = (await state()).family.members.find(
      (m) => m.role === "viewer",
    );
    const change = await page.request.patch(
      url + "/api/members/" + member.id + "/access",
      {
        data: {
          revision: member.revision,
          childIds: [childId],
          categories: [],
        },
      },
    );
    assert.equal(change.status(), 200);
    await guest.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await guest
      .getByText("Profile and safety information only", { exact: false })
      .waitFor();
    assert.equal(await guest.locator(".dueNotice, .bell i").count(), 0);
    await page.locator(".bell").click();
    for (const title of ["Pack crayons", "Sort blocks"]) {
      const button = page.getByRole("button", {
        name: "Complete " + title,
        exact: true,
      });
      await button.click();
      await button.waitFor({ state: "detached" });
    }
    await page.reload();
    await page.getByRole("heading", { name: "Notifications" }).waitFor();
    assert.equal(await page.getByText(/Pack crayons|Sort blocks/).count(), 0);
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
