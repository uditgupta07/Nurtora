"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";

function frame(source, width, height, limit = 2400) {
  if (!width || !height || width * height > 32000000)
    throw Error("Unsupported dimensions");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, limit / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export default function LabelScan({ onText, onReading, kitchen = false }) {
  const [produce, setProduce] = useState(kitchen);
  const subject = kitchen ? "ingredients" : "label";
  const input = useRef(null),
    video = useRef(null),
    active = useRef(null);
  const [mode, setMode] = useState("idle");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState("");

  function release() {
    const job = active.current;
    active.current = null;
    job?.stream?.getTracks().forEach((track) => track.stop());
    if (video.current) video.current.srcObject = null;
    job?.worker?.terminate();
    clearTimeout(job?.timer);
  }
  function stop(note = "") {
    release();
    onReading(false);
    setMode("idle");
    setMessage(note);
  }
  useEffect(() => {
    function hide() {
      if (document.hidden && active.current?.camera) stop("Camera stopped.");
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      release();
    };
  }, []);

  async function camera() {
    const job = (active.current = { camera: true });
    setMode("opening");
    setMessage("Waiting for camera access…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
        audio: false,
      });
      if (active.current !== job) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      job.stream = stream;
      video.current.srcObject = stream;
      await video.current.play();
      if (active.current !== job) return;
      setMode("camera");
      setMessage(
        kitchen
          ? "Keep the ingredients in focus and well lit."
          : "Fill the frame with the ingredient and allergen statements.",
      );
    } catch {
      if (active.current === job)
        stop(
          "Camera unavailable. Allow camera access on a secure connection, upload a photo or type the " +
            subject +
            ".",
        );
    }
  }

  async function scan(file) {
    const job = {};
    let canvas;
    try {
      if (file) {
        if (
          !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
          !file.size ||
          file.size > 10 * 1024 * 1024
        ) {
          stop("Choose a JPEG, PNG or WebP image up to 10 MB.");
          return;
        }
        active.current = job;
        onReading(true);
        setMode("reading");
        setMessage("Opening image…");
        const image = await createImageBitmap(file);
        try {
          if (active.current !== job) return;
          canvas = frame(image, image.width, image.height);
        } finally {
          image.close();
        }
      } else {
        const source = video.current;
        try {
          canvas = frame(source, source.videoWidth, source.videoHeight);
        } finally {
          release();
          active.current = job;
        }
      }
      setPreview(canvas.toDataURL("image/jpeg", 0.88));
      if (!kitchen) onText("");
      onReading(true);
      setMode("reading");
      setMessage("Reading English text on this device…");
      job.timer = setTimeout(() => {
        if (active.current === job)
          stop(
            "Reading timed out. Try a clearer photo or type the " +
              subject +
              ".",
          );
      }, 45000);
      if (produce) {
        setMessage("Looking for produce on this device…");
        const small = frame(canvas, canvas.width, canvas.height, 640);
        const pixels = small
          .getContext("2d")
          .getImageData(0, 0, small.width, small.height);
        const worker = (job.worker = new Worker("/produce-worker.js"));
        const failed = () => {
          if (active.current === job)
            stop("Produce detection unavailable. Enter ingredients by hand.");
        };
        worker.onerror = failed;
        worker.onmessage = ({ data }) => {
          if (active.current !== job) return;
          if (!data) {
            failed();
            return;
          }
          if (data.length) onText(data.join(", "));
          stop(
            data.length
              ? "Check the guesses below before using them."
              : "No supported produce detected. Try printed names or type ingredients.",
          );
        };
        worker.postMessage(pixels, [pixels.data.buffer]);
        return;
      }
      const { createWorker } = await import("tesseract.js");
      if (active.current !== job) return;
      const worker = await createWorker("eng", 1, {
        workerPath: "/ocr/worker.min.js",
        workerBlobURL: false,
        corePath: "/ocr",
        langPath: "/ocr",
        cacheMethod: "none",
        errorHandler: () => {
          if (active.current === job)
            stop("Could not load the scanner. Type the label or try again.");
        },
      });
      if (active.current !== job) {
        worker.terminate();
        return;
      }
      job.worker = worker;
      const { data } = await worker.recognize(canvas);
      if (active.current !== job) return;
      const text = data.text.trim();
      if (!kitchen || text) onText(text);
      stop(
        !text
          ? "No text detected. Retake the photo or type the " + subject + "."
          : (data.confidence < 75 ? "Low confidence. " : "") +
              "Compare every line with the pack and correct any errors below.",
      );
    } catch {
      if (active.current === job)
        stop(
          "Could not read this image. Try a clearer photo or type the " +
            subject +
            ".",
        );
    }
  }
  return (
    <>
      {kitchen && (
        <label className="field">
          Photo type
          <select
            aria-label="Photo type"
            value={produce ? "produce" : "text"}
            disabled={mode !== "idle"}
            onChange={(e) => setProduce(e.target.value === "produce")}
          >
            <option value="produce">Loose apples, bananas or carrots</option>
            <option value="text">Printed ingredient names (English)</option>
          </select>
        </label>
      )}
      <div className="lib-chips">
        {mode === "idle" ? (
          <>
            <button type="button" onClick={camera}>
              <Camera size={16} /> Scan with camera
            </button>
            <button type="button" onClick={() => input.current.click()}>
              <ImagePlus size={16} /> Upload image
            </button>
          </>
        ) : (
          <>
            {mode === "camera" && (
              <button type="button" onClick={() => scan()}>
                Capture {subject}
              </button>
            )}
            <button type="button" onClick={() => stop()}>
              Cancel scan
            </button>
          </>
        )}
      </div>
      <input
        hidden
        ref={input}
        type="file"
        aria-label={kitchen ? "Kitchen image" : "Label image"}
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) scan(file);
        }}
      />
      <video
        hidden={mode !== "camera" && mode !== "opening"}
        ref={video}
        muted
        playsInline
        style={{ width: "100%", maxHeight: "40vh" }}
      />
      {preview && mode !== "camera" && mode !== "opening" && (
        <details open>
          <summary>Check the original photo</summary>
          <img
            src={preview}
            alt={"Scanned " + subject}
            style={{ width: "100%" }}
          />
        </details>
      )}
      <small role="status">{message}</small>
      {mode === "idle" && preview && (
        <button
          className="lib-link"
          onClick={() => {
            setPreview("");
            if (!kitchen) onText("");
            setMessage("");
          }}
        >
          {kitchen ? "Remove photo" : "Clear photo and text"}
        </button>
      )}
    </>
  );
}
