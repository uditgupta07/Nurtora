// Serve worker, engine and English model from this origin, including static exports.
import { copyFileSync, mkdirSync } from "node:fs";
import { basename } from "node:path";

mkdirSync("public/ocr", { recursive: true });
for (const file of [
  "tesseract.js/dist/worker.min.js",
  ...["", "-simd", "-relaxedsimd"].map(
    (mode) => "tesseract.js-core/tesseract-core" + mode + "-lstm.wasm.js",
  ),
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
])
  copyFileSync("node_modules/" + file, "public/ocr/" + basename(file));

copyFileSync(
  "node_modules/tesseract.js-core/LICENSE",
  "public/ocr/Apache-2.0.txt",
);
await import("./prepare-produce.mjs");
