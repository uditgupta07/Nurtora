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
    const click = (name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const dialog = p.locator("dialog[open]");

    async function profile(diet) {
      await p.locator(".childSwitch").click();
      await click("Edit");
      await dialog
        .locator("[name=dob]")
        .fill(new Date().getFullYear() - 5 + "-01-01");
      await dialog.locator("[name=diet]").selectOption(diet);
      await click("Save profile");
      await dialog.waitFor({ state: "hidden" });
    }
    await profile("Vegetarian");
    await p.goto(url + "/#Nutrition");
    await click("Find recipes");
    await dialog
      .getByLabel("Available ingredients")
      .fill("chawal, gajar, dahi");
    await click("Review ingredients");
    await dialog.getByText("Carrot dahi rice").waitFor();
    await click("Save these ingredients");
    await p.getByText("Kitchen saved").waitFor();
    await p.reload();
    await p.getByText(/Lunch .*In kitchen/).waitFor();
    await p.getByText("Carrot dahi rice", { exact: true }).first().click();
    await dialog.getByText(/pending professional review/i).waitFor();
    await dialog.getByText(/13 months to 18 years/).waitFor();
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await click("Close");
    await profile("Vegan");
    await click("Find recipes");
    await click("Review ingredients");
    assert.equal(await dialog.getByText("Carrot dahi rice").count(), 0);
    // A diet edit keeps the saved inventory but excludes dairy from selectable matches.
    assert.match(
      await dialog.getByLabel("Available ingredients").inputValue(),
      /Pasteurised curd/,
    );
    assert.equal(
      await dialog.getByRole("button", { name: "Pasteurised curd" }).count(),
      0,
    );
    assert.equal(
      await dialog
        .getByRole("button", { name: "Rice", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    console.log(
      "PASS family meal pantry, reload, review label and diet change",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
