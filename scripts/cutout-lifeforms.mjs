import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require(
  process.env.CODEX_NODE_MODULES
    ? path.join(process.env.CODEX_NODE_MODULES, "sharp")
    : "sharp",
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const defaultFiles = [
  "lifeform_idle.png",
  "lifeform_resonating.png",
  "lifeform_calm.png",
  "lifeform_anxious.png",
  "lifeform_low.png",
  "lifeform_comforted.png",
];
const requestedFiles = process.argv.slice(2);
const files = requestedFiles.length > 0 ? requestedFiles : defaultFiles;

function isBackgroundLike(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min > 212 && max - min < 48;
}

function isSoftHalo(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min > 196 && max - min < 62;
}

function indexOf(x, y, width) {
  return y * width + x;
}

for (const file of files) {
  const input = path.join(root, "public/assets/lifeform", file);
  const image = sharp(input).ensureAlpha();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = [];

  function enqueue(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = indexOf(x, y, width);
    if (visited[idx]) return;
    const offset = idx * channels;
    if (!isBackgroundLike(data[offset], data[offset + 1], data[offset + 2])) return;
    visited[idx] = 1;
    queue.push(idx);
  }

  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const idx = queue[cursor];
    const x = idx % width;
    const y = Math.floor(idx / width);
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  const output = Buffer.from(data);
  for (let idx = 0; idx < total; idx += 1) {
    const offset = idx * channels;
    if (visited[idx]) {
      output[offset + 3] = 0;
      continue;
    }

    const x = idx % width;
    const y = Math.floor(idx / width);
    let touchesBackground = false;
    for (let dy = -1; dy <= 1 && !touchesBackground; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (visited[indexOf(nx, ny, width)]) {
          touchesBackground = true;
          break;
        }
      }
    }

    const r = output[offset];
    const g = output[offset + 1];
    const b = output[offset + 2];
    if (touchesBackground && isSoftHalo(r, g, b)) {
      const darkness = 255 - Math.min(r, g, b);
      output[offset + 3] = Math.max(42, Math.min(255, darkness * 5));
    }
  }

  await sharp(output, { raw: { width, height, channels } }).png().toFile(input);
  console.log(`${file}: removed ${queue.length} background pixels`);
}
