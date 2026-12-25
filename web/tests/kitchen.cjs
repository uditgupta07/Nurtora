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

    await p.goto(url + "/#Nutrition");
    await click("Find recipes");
    const requests = [];
    p.context().on("request", (r) => requests.push([r.method(), r.url()]));
    // Synthetic apples. Exercise actual model weights without real family photos.
    const photo = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 450;
      const g = c.getContext("2d");
      let seed = 244;
      function random() {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      }
      g.fillStyle = "#f4f4f4";
      g.fillRect(0, 0, 640, 450);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = random() > 0.5 ? "#eee2" : "#8431";
        g.fillRect(
          random() * 640,
          random() * 450,
          random() * 250,
          random() * 2,
        );
      }
      for (const [x, y, r] of [
        [140, 210, 0.1],
        [488, 221, -0.1],
      ]) {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.scale(1.04, 1.04);
        g.translate(-190, -190);
        g.shadowColor = "#0006";
        g.shadowBlur = 16;
        g.shadowOffsetY = 12;
        g.beginPath();
        g.ellipse(195, 322, 113, 14, 0, 0, 7);
        g.fillStyle = "#a39584";
        g.fill();
        g.shadowColor = "transparent";
        g.beginPath();
        g.moveTo(190, 77);
        g.bezierCurveTo(282, 29, 353, 100, 314, 230);
        g.bezierCurveTo(275, 370, 222, 321, 190, 321);
        g.bezierCurveTo(142, 340, 110, 340, 74, 243);
        g.bezierCurveTo(25, 94, 99, 31, 190, 77);
        const grad = g.createRadialGradient(123, 120, 6, 190, 171, 155);
        grad.addColorStop(0, "#ee6835");
        grad.addColorStop(0.28, "#eb3723");
        grad.addColorStop(0.83, "#ae1008");
        grad.addColorStop(1, "#7d2112");
        g.fillStyle = grad;
        g.fill();
        g.save();
        g.clip();
        for (let j = 0; j < 8400; j++) {
          g.fillStyle = random() > 0.1 ? "#7312" : "#ffbc7066";
          g.beginPath();
          g.ellipse(
            random() * 340,
            random() * 340,
            random() * 1.5,
            random() * 2.8,
            0,
            0,
            7,
          );
          g.fill();
        }
        g.restore();
        g.fillStyle = "#672008";
        g.beginPath();
        g.ellipse(190, 86, 22, 7, 0, 0, 7);
        g.fill();
        g.beginPath();
        g.moveTo(190, 85);
        g.quadraticCurveTo(194, 58, 208, 32);
        g.strokeStyle = "#593217";
        g.lineWidth = 10;
        g.stroke();
        g.restore();
      }
      return c.toDataURL().split(",")[1];
    });
    await dialog
      .getByLabel("Kitchen image")
      .setInputFiles({
        name: "apples.png",
        mimeType: "image/png",
        buffer: Buffer.from(photo, "base64"),
      });
    const confirm = dialog.getByRole("button", { name: "Confirm ingredients" });
    await confirm.waitFor({ timeout: 45000 });
    assert.equal(
      await dialog.getByLabel("Available ingredients").inputValue(),
      "Apple",
    );
    assert.equal(await dialog.getByText(/Save these ingredients/).count(), 0);
    assert.equal(await dialog.locator(".lib-topic").count(), 0);
    await click("Apple");
    await click("Banana");
    await confirm.click();
    await dialog.getByText("Ripe banana mash").waitFor();
    assert.equal(await dialog.getByText("Stewed apple and ragi").count(), 0);
    await click("Close");
    await p.locator(".childSwitch").click();
    await click("Edit");
    await dialog.locator("[name=allergies]").fill("banana");
    await click("Save profile");
    await dialog.waitFor({ state: "hidden" });
    await p.getByRole("switch", { name: "Budget-friendly" }).click();
    await p
      .getByRole("switch", { name: "Budget-friendly", checked: true })
      .waitFor();
    await click("Find recipes");
    await dialog.getByLabel("Photo type").selectOption("text");
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1100;
        canvas.height = 180;
        const ctx = canvas.getContext("2d");
        const stream = canvas.captureStream(5);
        window.testTrack = stream.getVideoTracks()[0];
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 1100, 180);
        ctx.fillStyle = "black";
        ctx.font = "48px Arial";
        ctx.fillText("Rice, carrot, banana, avocado, paneer", 35, 90);
        return stream;
      };
    });
    await click("Scan with camera");
    await click("Capture ingredients");
    await confirm.waitFor({ timeout: 25000 });
    assert.equal(await p.evaluate(() => window.testTrack.readyState), "ended");
    assert.deepEqual(
      (await dialog.getByLabel("Available ingredients").inputValue())
        .split(", ")
        .sort(),
      ["Carrot", "Rice"],
    );
    await confirm.click();
    await dialog.getByText("Moong dal khichdi").waitFor();
    assert.equal(
      await dialog.getByText(/Higher cost|Moderate cost|Published/).count(),
      0,
    );
    assert.equal(
      requests.filter(([m, u]) => new URL(u).origin !== url).length,
      0,
    );
    await click("Save these ingredients");
    await p.getByText("Kitchen saved").waitFor();
    const state = await (await p.request.get(url + "/api/state")).json();
    assert.deepEqual(
      state.records.find((r) => r.kind === "inventory").data.items.sort(),
      ["Carrot", "Rice"],
    );
    console.log(
      "PASS local produce recognition, correction, camera OCR, filtered suggestions and confirmed inventory",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
