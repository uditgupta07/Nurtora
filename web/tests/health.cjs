// Chromium check for a fictional demo on disposable local storage.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
async function run() {
  const b = await chromium.launch(),
    errors = [];
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const shots = process.env.NURTORA_SCREENSHOTS;
  const capture = async (name, fullPage = false) => {
    if (shots)
      await p.screenshot({ path: path.join(shots, name + ".png"), fullPage });
  };
  const click = async (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const visit = async (page) => {
    await p.evaluate((page) => (location.hash = page), page);
    await p.waitForTimeout(180);
  };
  const close = async () =>
    p.locator("dialog[open]").waitFor({ state: "hidden" });
  const doc = p.locator(".documents");
  const checkWidth = async () =>
    assert.ok(
      await p.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("dialog[open]")].every(
            (x) => x.scrollWidth <= x.clientWidth,
          ),
      ),
    );
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errors.push(e.message));
  try {
    await p.goto(url);
    await p.locator(".hero").waitFor();
    await visit("Health");
    await doc.getByText("Add document").waitFor();
    await capture("health390", true);
    await capture("journalPhone");
    const photo = await p.locator(".growthPanel").screenshot();
    await click("Documents");
    await doc.waitFor();
    assert.ok(await doc.evaluate((el) => el === document.activeElement));
    await click("Growth");
    await click("Save growth");
    await p
      .locator("dialog")
      .getByText("Add at least one measurement.")
      .waitFor();
    await p.locator("[name=headCm]").fill("43.5");
    await click("Save growth");
    await close();
    await click("Head circumference");
    await p.locator(".latestReading").getByText("43.5").waitFor();
    await click("View 1 measurement");
    await p.locator(".measureList button").click();
    await p.locator("[name=kg]").fill("8.15");
    await click("Save growth");
    await close();
    await click("Weight");
    assert.equal(await p.locator(".plotLine i").count(), 3);
    await click("Add document");
    await capture("addDoc390");
    await p.setViewportSize({ width: 320, height: 690 });
    await checkWidth();
    await p.locator("[name=file]").setInputFiles({
      name: "fictional.png",
      mimeType: "image/png",
      buffer: photo,
    });
    await p.locator("[name=title]").fill("Sample test report");
    await p.locator("[name=category]").selectOption("Test result");
    await click("Save document");
    await close();
    await doc.getByText("Sample test report").waitFor();
    await checkWidth();
    await p.reload();
    await doc.getByText("Sample test report").waitFor();
    await p.setViewportSize({ width: 1366, height: 920 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await capture("health1366", true);
    const download = async (name, ext) => {
      const wait = p.waitForEvent("download");
      await click(name);
      const saved = await wait;
      assert.ok(saved.suggestedFilename().endsWith(ext));
      assert.equal(await saved.failure(), null);
      await close();
    };
    await doc.getByText("Sample test report").click();
    await download("Download JPG", ".jpg");
    await click("Download all");
    await download("Download ZIP", ".zip");
    await p.emulateMedia({ media: "print" });
    assert.equal(await doc.isVisible(), false);
    assert.match(await p.locator(".visitPrint").innerText(), /43.5 cm/);
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /Sample test report/,
    );
    const pdf = await p.pdf({
      format: "A4",
      ...(shots ? { path: path.join(shots, "visit.pdf") } : {}),
    });
    await p.emulateMedia({ media: "screen" });
    await click("Add document");
    await p.locator("[name=file]").setInputFiles({
      name: "visit.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await p.locator("[name=title]").fill("Visit copy");
    await click("Save document");
    await close();
    await doc.getByText("Visit copy").click();
    await download("Download PDF", ".pdf");
    await click("Delete Visit copy");
    await click("Cancel");
    await click("Delete Visit copy");
    await click("Delete document");
    await close();
    assert.equal(await doc.getByText("Visit copy").count(), 0);
    await visit("Settings");
    await p.getByRole("switch", { name: "Dark mode" }).click();
    await p.locator("html[data-theme=dark]").waitFor();
    await click("Open health documents");
    await doc.getByText("Sample test report").waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await doc.scrollIntoViewIfNeeded();
    await capture("healthDark");
    await click("Delete Sample test report");
    await click("Delete document");
    await close();
    for (const label of ["Dental check", "Vision check", "Vaccination visit"]) {
      await click(label);
      const date = p.locator("dialog [name=at]");
      assert.equal(await date.inputValue(), "");
      await date.fill("2031-10-07T11:00");
      await click("Save reminder");
      await close();
      await p
        .locator(".healthJournal .listLine")
        .getByText(label, { exact: true })
        .waitFor();
    }
    await visit("Notifications");
    await p.getByText("Vaccination visit", { exact: true }).first().waitFor();
    await click("Complete Vaccination visit");
    await visit("Health");
    assert.equal(
      await p
        .locator(".healthJournal .listLine")
        .getByText("Vaccination visit", { exact: true })
        .count(),
      0,
    );
    await visit("Reports");
    await p
      .getByRole("button", { name: /Growth logs/ })
      .first()
      .click();
    await click("View measurements over time");
    await p.locator(".growthPanel").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Health browser checks passed. Growth entry, chart, files, exports, print privacy, deletion and navigation.",
    );
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
