const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function run() {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const guest = await browser.newPage({
      viewport: { width: 1280, height: 840 },
    });
    for (const page of [p, guest]) {
      page.setDefaultTimeout(6000);
      await page.goto(url);
      await page.locator(".hero").waitFor();
    }
    const post = async (page, path, data) => {
      const r = await page.request.post(url + "/api/" + path, { data });
      assert.equal(r.status(), 200);
      return r.json();
    };
    const state = await post(p, "children", {
      name: "Sibling",
      dob: "2024-01-01",
    });
    const childId = state.children[0].id;
    const other = await browser.newContext({
      storageState: await p.context().storageState(),
    });
    const question = "Where is the visit copy?";
    const visit = "Sample clinic visit";
    const tomorrow = new Date(Date.now() + (1440 + 330) * 60000)
      .toISOString()
      .slice(0, 10);
    await post(p, "records", {
      childId,
      kind: "observation",
      title: "Family journal",
      data: { questions: question, note: "Sample observation" },
    });
    await post(p, "records", {
      childId,
      kind: "appointment",
      title: visit,
      at: tomorrow + "T10:00",
    });
    const code = (
      await post(p, "invite", {
        role: "caregiver",
        categories: ["schedule"],
        childId,
      })
    ).inviteCode;
    await post(guest, "join", { code });
    const click = (name, page = p) =>
      page
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const refresh = () =>
      p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    for (const page of [p, guest]) {
      await page.reload();
      if (page === p) await click("Menu");
      await click("Health", page);
    }
    await click("Home", guest);
    await guest.getByText(visit, { exact: true }).waitFor();
    await click("Calendar", guest);
    await guest.getByLabel("Choose a date").fill(tomorrow);
    await guest.getByText(visit, { exact: true }).first().waitFor();
    await click("Health", guest);
    await click("Review visit summary", guest);
    const restricted = guest.locator(".visitPrint");
    await restricted.getByText(new RegExp(visit)).waitFor();
    assert.doesNotMatch(
      await restricted.innerText(),
      /Family journal|Sample observation|Growth measurements/,
    );
    await guest.emulateMedia({ media: "print" });
    assert.doesNotMatch(
      await guest.locator("body").innerText(),
      /Family journal|Sample observation|Growth measurements/,
    );
    await guest.emulateMedia({ media: "screen" });
    const search = p.getByLabel("Search health records");
    await p.getByLabel("Record type").selectOption("appointment");
    await search.fill(tomorrow);
    await p
      .locator(".healthJournal .listLine")
      .getByText(visit, { exact: true })
      .first()
      .waitFor();
    await p.getByLabel("Record type").selectOption("");
    await search.fill("visit copy");
    await p
      .locator(".healthJournal .listLine")
      .getByText("Family journal", { exact: true })
      .waitFor();
    await search.fill("missing fixture");
    await p.getByText(/No matching records/).waitFor();
    await search.fill("");
    await click("Measure");
    const field = (name) => p.locator("dialog [name=" + name + "]");
    await field("title").fill("Sample check");
    await field("kg").fill("8.23");
    await field("at").fill("1900-01-01T10:00");
    assert.equal(
      await field("at").evaluate((el) => el.validity.rangeUnderflow),
      true,
    );
    await field("at").fill(state.children[0].dob + "T13:00");
    p.once("dialog", (d) => d.dismiss());
    await click("Close");
    assert.equal(await field("kg").inputValue(), "8.23");
    await p.context().setOffline(true);
    await click("Save growth");
    await p.locator("dialog [role=alert]").waitFor();
    assert.equal(await field("kg").inputValue(), "8.23");
    await p.context().setOffline(false);
    await click("Save growth");
    await field("kg").waitFor({ state: "hidden" });
    await p.reload();
    await click(/View 3 measurements/);
    await click(/Edit Weight 8.23 kg/);
    await field("kg").fill("8.35");
    const saved = (
      await (await other.request.get(url + "/api/state")).json()
    ).records.find((r) => r.title === "Sample check");
    const route = url + "/api/records/" + saved.id;
    assert.equal(
      (
        await other.request.patch(route, {
          data: { revision: saved.revision, data: { cm: 70 } },
        })
      ).status(),
      200,
    );
    await click("Save growth");
    await click("Review combined changes");
    assert.equal(await field("kg").inputValue(), "8.35");
    assert.equal(await field("cm").inputValue(), "70");
    await click("Save growth");
    await field("kg").waitFor({ state: "hidden" });
    await click("Review visit summary");
    const preview = p.locator(".visitPrint");
    await preview.getByText(/8.35 kg/).waitFor();
    assert.match(await preview.innerText(), /70 cm/);
    await preview
      .getByRole("checkbox", { name: "Observations and questions" })
      .uncheck();
    assert.doesNotMatch(await preview.innerText(), /Sample observation/);
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.emulateMedia({ media: "print" });
    const print = await p.locator("body").innerText();
    assert.match(print, /8.35 kg/);
    assert.doesNotMatch(
      print,
      /Sample observation|Family journal|Where is the visit copy/,
    );
    await p.emulateMedia({ media: "screen" });
    await post(p, "records", {
      childId,
      kind: "observation",
      title: "New observation",
    });
    await refresh();
    await click("Refresh preview");
    await click("Close preview");
    await click(/Switch child or account/);
    await p.locator("dialog").getByText("Sibling", { exact: true }).click();
    await click("Menu");
    await click("Health");
    await p.getByText(/No weight recorded yet/).waitFor();
    await click("Review visit summary");
    assert.doesNotMatch(
      await preview.innerText(),
      /Sample check|Family journal|Sample clinic visit/,
    );
    console.log(
      "PASS health search, failed save, conflict review, scoped preview, print, refresh and sibling switch",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
