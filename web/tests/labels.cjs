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

    await p.locator(".childSwitch").click();
    await click("Edit");
    await dialog.locator("[name=allergies]").fill("Milk, peanut");
    await click("Save profile");
    await dialog.waitFor({ state: "hidden" });
    await p.goto(url + "/#Nutrition");
    const open = () =>
      p.getByRole("button", { name: /Check a food label/ }).click();
    await open();
    const requests = [];
    p.context().on("request", (r) => requests.push([r.method(), r.url()]));
    const photo = await p.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1050;
      canvas.height = 260;
      const ctx = canvas.getContext("2d");
      function draw() {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 1050, 260);
        ctx.fillStyle = "black";
        ctx.font = "48px Arial";
        ctx.fillText("Ingredients: Rice, whey powder", 45, 95);
        ctx.fillText("May contain groundnuts", 45, 180);
      }
      draw();
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = canvas.captureStream(5);
        window.testTrack = stream.getVideoTracks()[0];
        requestAnimationFrame(draw);
        return stream;
      };
      return canvas.toDataURL().split(",")[1];
    });
    const input = dialog.getByLabel("Label image");
    const text = dialog.getByLabel("Ingredient label");
    const verify = async () => {
      await dialog
        .getByText(/Potential match .*milk/i)
        .waitFor({ timeout: 20000 });
      await dialog.getByText(/Possible cross-contact/).waitFor();
      await dialog.getByText("Ingredients found").waitFor();
      assert.match(await text.inputValue(), /whey/i);
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
    };
    await input.setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(photo, "base64"),
    });
    await verify();
    await text.fill("Ingredients: rice");
    await dialog.getByText(/No profile keywords/).waitFor();
    assert.equal(await dialog.getByText(/Potential match/).count(), 0);
    await dialog.getByText("Needs more information", { exact: true }).waitFor();
    await dialog
      .getByRole("checkbox", { name: /I checked the complete/ })
      .check();
    await dialog
      .getByText("No matched concern in the entered text.", { exact: true })
      .waitFor();
    await dialog.getByText("Nutrition panel (optional)").click();
    await dialog.getByLabel(/Sodium \(mg/).fill("701");
    await dialog.getByText("Known concern", { exact: true }).waitFor();
    await dialog.getByLabel(/Sodium \(mg/).fill("");
    await text.fill("Rice, honey");
    await dialog.getByText(/botulism/).waitFor();
    await text.fill("Ingredients: rice");
    assert.equal(
      await dialog
        .getByRole("checkbox", { name: /I checked the complete/ })
        .isChecked(),
      false,
    );
    await input.setInputFiles({
      name: "invalid.png",
      mimeType: "image/png",
      buffer: Buffer.from("bad"),
    });
    await dialog.getByText(/Could not read this image/).waitFor();
    assert.equal(await text.inputValue(), "Ingredients: rice");
    await click("Scan with camera");
    await click("Capture label");
    await verify();
    assert.equal(await p.evaluate(() => window.testTrack.readyState), "ended");
    await click("Scan with camera");
    await dialog.getByText("Capture label").waitFor();
    await click("Close");
    await p.waitForFunction(() => window.testTrack.readyState === "ended");
    await open();
    assert.equal(await text.inputValue(), "");
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new Error("Denied");
      };
    });
    await click("Scan with camera");
    await dialog.getByText(/Camera unavailable/).waitFor();
    assert.ok(requests.some(([, u]) => u.endsWith("/ocr/eng.traineddata.gz")));
    assert.deepEqual(
      requests.filter(([m, u]) => m !== "GET" || new URL(u).origin !== url),
      [],
    );
    console.log(
      "PASS local image OCR, simulated camera, cleanup, profile matches, edits and recovery",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
