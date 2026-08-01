import { generateJimengImage } from "./jimengClient.js";

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on("data", (chunk) => {
      chunks.push(chunk);
    });

    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");

      if (!raw.trim()) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });

    req.on("error", reject);
  });
}

export function createJimengMiddleware({ root }) {
  return async function jimengMiddleware(req, res, next) {
    if (!req.url?.startsWith("/api/generate-emotion-image")) {
      next();
      return;
    }

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.end();
      return;
    }

    if (req.method !== "POST") {
      sendJson(res, 405, { ok: false, message: "Method not allowed." });
      return;
    }

    try {
      const body = await readJson(req);
      const prompt = String(body.prompt || "").trim();
      const referenceImage = String(body.referenceImage || "").trim();

      if (!prompt) {
        sendJson(res, 400, { ok: false, message: "prompt is required." });
        return;
      }

      const result = await generateJimengImage({
        prompt,
        referenceImage,
        root,
      });

      if (result.disabled) {
        sendJson(res, 200, {
          ok: true,
          disabled: true,
          reason: result.reason,
        });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        provider: result.provider,
        taskId: result.taskId || null,
        generatedImage: result.generatedImage || null,
      });
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        message: error instanceof Error ? error.message : "Image generation failed.",
      });
    }
  };
}
