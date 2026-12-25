// One image per worker. The caller terminates this worker on close or cancel.
self.onmessage = async ({ data }) => {
  try {
    importScripts("/ocr/tf.min.js", "/ocr/coco-ssd.min.js");
    await tf.setBackend("cpu");
    const model = await cocoSsd.load({
      modelUrl: self.location.origin + "/ocr/model.json",
    });
    const image = tf.browser.fromPixels(data);
    const detections = await model.detect(image, 15, 0.55);
    self.postMessage([
      ...new Set(
        detections
          .map((item) => item.class)
          .filter((name) => ["banana", "apple", "carrot"].includes(name)),
      ),
    ]);
  } catch {
    self.postMessage(null);
  }
};
