const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
async function run() {
  const browser = await chromium.launch();
  try {
    const a = await browser.newPage(),
      b = await browser.newPage({ viewport: { width: 390, height: 844 } });
    for (const p of [a, b]) {
      p.setDefaultTimeout(6000);
      await p.goto(url);
      await p.locator(".hero").waitFor();
    }
    const post = async (p, path, data) => {
      const r = await p.request.post(url + "/api/" + path, { data });
      assert.equal(r.status(), 200);
      return r.json();
    };
    const family = await post(a, "children", {
      name: "Sibling",
      dob: "2022-02-20",
    });
    const code = (
      await post(a, "invite", {
        role: "caregiver",
        childIds: family.children.map((c) => c.id),
        categories: ["schedule"],
      })
    ).inviteCode;
    await post(b, "join", { code });
    const click = (p, name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const field = (p) => p.getByLabel("Your handover note");

    const note = (p, text) =>
      p.locator(".handoverNote").getByText(text, { exact: true });
    const refresh = (p) =>
      p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await b.reload();
    await click(b, /Open handover/);
    await a.goto(url + "/#Family");
    await click(a, "Add handover");
    await click(b, "Add handover");
    await field(b).fill("Packed the blue bag");
    await field(a).fill("Keys are by the door");
    await click(a, "Save handover");
    await note(a, "Keys are by the door").waitFor();
    const conflict = b.waitForResponse((r) =>
      r.url().endsWith("/api/handover"),
    );
    await click(b, "Save handover");
    assert.equal((await conflict).status(), 409);
    await b.getByText(/note changed while/).waitFor();
    assert.equal(await field(b).inputValue(), "Packed the blue bag");
    await note(b, "Keys are by the door").waitFor();
    assert.ok(
      await b.getByRole("button", { name: "Save handover" }).isDisabled(),
    );
    await click(b, "I reviewed the latest note");
    const merged = "Keys are by the door. Packed the blue bag.";
    await field(b).fill(merged);
    await b.context().setOffline(true);
    await click(b, "Save handover");
    await b.locator(".handoverNote [role=alert]").waitFor();
    assert.equal(await field(b).inputValue(), merged);
    await b.context().setOffline(false);
    await click(b, "Save handover");
    await note(b, merged).waitFor();
    await refresh(a);
    await note(a, merged).waitFor();
    await a
      .locator(".handoverNote small")
      .filter({ hasText: /Updated by .*IST/ })
      .waitFor();
    await b.reload();
    await note(b, merged).waitFor();
    for (const p of [a, b])
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    await click(b, "Edit handover");
    await field(b).fill("Unsent first child draft");
    await click(b, /Switch child or account/);
    await b.locator("dialog").getByText("Sibling", { exact: true }).click();
    await click(b, /Open handover/);
    await click(b, "Add handover");
    assert.equal(await field(b).inputValue(), "");
    assert.equal(await note(b, merged).count(), 0);
    await field(b).fill("Sibling bag");
    await click(b, "Save handover");
    await note(b, "Sibling bag").waitFor();
    await refresh(a);
    await note(a, merged).waitFor();
    assert.equal(await note(a, "Sibling bag").count(), 0);
    console.log(
      "PASS desktop and mobile handover, stale draft, offline retry, refresh and sibling isolation",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
