// Pin the public model and browser distributions at build time. No user data
// or third-party requests are involved when an image is scanned.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
const base =
  "https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/";
const npm = "https://cdn.jsdelivr.net/npm/";
const files = [
  [
    npm + "@tensorflow/tfjs@4.22.0/dist/tf.min.js",
    "300dfae273d20b4046f46a06d735688f03675a807561e9bcb5f664eb2f3d2831",
  ],
  [
    npm + "@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js",
    "8875b8c1bb57723990c9d6506226e0e51cd21b8b6943eb53201086096de52df5",
  ],
  [
    base + "model.json",
    "3770b2528339b1e3340cb74360e1e40401816b009779aeb8d0cce3a4353ea3a9",
  ],
  [
    base + "group1-shard1of5",
    "0e7af0f713e98521252321f7f84892c31cefccccec3ac64c84e5065b75ed5646",
  ],
  [
    base + "group1-shard2of5",
    "74cc6cfc2c4510c9cd81b8ad4cebf6f6a8f305119bb365ce0eb96276da38519a",
  ],
  [
    base + "group1-shard3of5",
    "50383033f893eae136392a403e8f70ade5efd90867df5695c4ca5ac640e14f38",
  ],
  [
    base + "group1-shard4of5",
    "d856dc534c780068bbf6c666ce1516df2c8433d87578aa31fcdf197de7058cc2",
  ],
  [
    base + "group1-shard5of5",
    "3d356f1fb6dfca6af78c56db34d9326706d0196e303f9de6b04f236ca79ed309",
  ],
];
const digest = (data) => createHash("sha256").update(data).digest("hex");
await Promise.all(
  files.map(async ([url, expected]) => {
    const file = "public/ocr/" + url.split("/").pop();
    const cached = await readFile(file).catch(() => null);
    if (cached && digest(cached) === expected) return;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(60000),
        });
        if (!response.ok) throw Error("Download failed: " + url);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (digest(bytes) !== expected)
          throw Error("Unexpected model asset: " + url);
        await writeFile(file, bytes);
        return;
      } catch (error) {
        if (attempt === 2) throw error;
      }
    }
  }),
);
