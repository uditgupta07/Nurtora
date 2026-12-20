// Run against a disposable local instance. Exercises only fictional demo data.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.NURTORA_TEST_URL || "http://127.0.0.1:8000";
assert.match(url, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
const routes = [
  "Home",
  "Nutrition",
  "Development",
  "Learning",
  "Advice",
  "Ask AI",
  "Myth checker",
  "Health",
  "Family",
  "Experts",
  "Reports",
  "History",
  "Wellbeing",
  "Calendar",
  "Subscription",
  "Notifications",
  "Settings",
];
async function check() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  const click = async (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const visit = async (page) => {
    await p.evaluate((page) => {
      location.hash = page;
    }, page);
    await p.locator('main[aria-label="' + page + '"]').waitFor();
  };
  try {
    await p.goto(url);
    await p.locator(".hero").waitFor();
    await click("Sleep");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert.equal(
      await p.evaluate(() => document.activeElement.textContent),
      "Sleep",
    );
    await click("Menu");
    await click("History");
    await p.waitForFunction(
      () => document.activeElement === document.querySelector("main"),
    );
    await p.getByLabel("Type of care").selectOption("sleep");
    await p.getByLabel("Search entries").fill("No results expected");
    await p.getByText(/No matches/).waitFor();
    await click("Clear filters");
    assert.equal(await p.getByLabel("Type of care").inputValue(), "all");
    await p.locator(".historyDay").first().waitFor();
    await visit("Development");
    await p.getByLabel("Type of play").selectOption({ index: 1 });
    await p.locator(".lib-grid .lib-topic").first().waitFor();
    await visit("Reports");
    await p.locator(".chartHead select").selectOption("feed");
    await click("14 days");
    await p.locator(".bars button").last().click();
    await click("All dates");
    assert.equal(await p.locator(".bars button").count(), 14);
    await visit("Settings");
    for (let name of ["Dark mode", "Larger text", "Reduce motion"]) {
      const control = p.getByRole("switch", { name });
      await control.click();
      await p
        .locator("button[role=switch][aria-checked=true]")
        .filter({ hasText: name })
        .waitFor();
    }
    await p.locator("html.large.reduce[data-theme=dark]").waitFor();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 800 });
      for (let page of routes) {
        await visit(page);
        const issues = await p.evaluate(() => {
          const nav = Array.from(
            document.querySelectorAll(".bottomNav button"),
          ).filter((x) => x.offsetHeight);
          return [
            document.documentElement.scrollWidth > innerWidth,
            nav.some((x) => x.offsetWidth < 44 || x.offsetHeight < 44),
            getComputedStyle(document.querySelector("main")).animationName !==
              "none",
          ];
        });
        assert.ok(
          !issues.includes(true),
          page + " at " + width + " (overflow, small tab or motion): " + issues,
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS focus, history filters, play filters, chart selection, 85 large-type dark layouts with reduced motion",
    );
  } finally {
    await b.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
