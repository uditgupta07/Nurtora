// Only for a local TLS test server on 8015 with a disposable, synthetic access code.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = "https://preview.onrender.com";
async function run() {
  const browser = await chromium.launch({
    args: [
      "--no-proxy-server",
      "--host-resolver-rules=MAP preview.onrender.com:443 127.0.0.1:8015, EXCLUDE localhost",
    ],
  });
  try {
    const p = await browser.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 375, height: 812 },
    });
    p.setDefaultTimeout(6500);

    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    const click = (name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const shot = async (name) => {
      if (process.env.NURTORA_SCREENSHOTS)
        await p.screenshot({
          path: path.join(process.env.NURTORA_SCREENSHOTS, name + ".png"),
          animations: "disabled",
        });
    };
    const response = await p.goto(url);
    assert.equal((await response.serverAddr()).ipAddress, "127.0.0.1");
    await shot("invite-gate");
    await p.locator("#code").fill("wrong");
    await click("Open the demo");
    await p.getByText(/did not match/).waitFor();
    await p.locator("#code").fill(process.env.NURTORA_DEMO_CODE);
    await click("Open the demo");
    await p.locator(".hero").waitFor();
    await shot("invite-home");
    const id = await p.evaluate(
      async () => (await (await fetch("/api/state")).json()).family.id,
    );
    await p.reload();
    await p.locator(".hero").waitFor();
    assert.equal(
      id,
      await p.evaluate(
        async () => (await (await fetch("/api/state")).json()).family.id,
      ),
    );
    for (const page of [
      "Nutrition",
      "Development",
      "Ask AI",
      "Family",
      "Health",
      "Settings",
    ]) {
      await click(page);
      await p.locator('main[aria-label="' + page + '"]').waitFor();
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
      if (page === "Ask AI") {
        await p.getByLabel("Question for Nora").fill("What can we play today?");
        await click("Send question");
        await p.getByRole("button", { name: "Save answer" }).waitFor();
      }
      if (page === "Family") {
        await click("Invite caregiver");
        await click("Generate invite code");
        await p.getByLabel("Invitation code").waitFor();
        await click("Close");
        await p.setViewportSize({ width: 1366, height: 900 });
      }
      if (page === "Health")
        assert.equal(await p.locator(".documents").count(), 0);
      if (page === "Settings")
        assert.equal(
          await p.getByText("Allow optional AI play suggestions").count(),
          0,
        );
    }
    await click("End demo");
    await p.locator("#code").waitFor();
    assert.equal(
      await p.evaluate(async () => (await fetch("/api/state")).status),
      401,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS isolated local HTTPS gate, dashboard, session, nutrition, play, Nora, invites, restrictions, mobile, desktop and sign out",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(
    e.message.split("Call log:")[0],
    e.stack.split("\n").filter((s) => s.includes("hosted.cjs")),
  );
  process.exitCode = 1;
});
