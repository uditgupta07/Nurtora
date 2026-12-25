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
    const budget = p.getByRole("switch", { name: "Budget-friendly" });
    const collection = () =>
      p.getByRole("button", { name: /Recipe collection/ }).click();
    const paneer = "Paneer palak dalia";
    const title = dialog.getByText(paneer, { exact: true });
    await collection();
    await title.click();
    await dialog.getByText("Choking precautions").waitFor();
    await dialog.getByText(/Wheat, Milk/).waitFor();
    await click("Save");
    await dialog.getByRole("button", { name: "Saved", exact: true }).waitFor();
    await click("Close");
    await click("Swap lunch");
    await title.click();
    await dialog.waitFor({ state: "hidden" });
    await p.getByText(paneer, { exact: true }).waitFor();
    await budget.click();
    await p
      .getByRole("switch", { name: "Budget-friendly", checked: true })
      .waitFor();
    await p.reload();
    await p
      .getByRole("switch", { name: "Budget-friendly", checked: true })
      .waitFor();
    assert.equal(await p.getByText(paneer, { exact: true }).count(), 0);
    await click("Favourites (0)");
    await dialog.getByText(/No favourites/).waitFor();
    await click("Close");
    for (const open of [collection, () => click("Swap lunch")]) {
      await open();
      await dialog
        .getByText(/Lower cost/)
        .first()
        .waitFor();
      assert.equal(
        await dialog.getByText(/Higher cost|Moderate cost/).count(),
        0,
      );
      await click("Close");
    }
    await p.getByRole("button", { name: /Grocery list/ }).click();
    await dialog.getByText(/Ingredients from this week/).waitFor();
    assert.equal(await dialog.getByText("Pasteurised paneer").count(), 0);
    await click("Close");
    await budget.click();
    await p.getByText(paneer, { exact: true }).waitFor();
    await click("Favourites (1)");
    await title.waitFor();
    await click("Close");
    await click("Swap lunch");
    await dialog.getByText("Carrot dahi rice", { exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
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
    await dialog.getByText(/12 months to 18 years/).waitFor();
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
