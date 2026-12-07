#!/usr/bin/env node
/**
 * FILE: render-gifs.mjs
 * PURPOSE: Build the README GIFs: the before/after storyboard
 * (docs/screenshots/src/showcase.html?view=before-after) and the terminal
 * captures whose lines live in render-walkthrough.mjs.
 *
 * USAGE:
 *   node scripts/render-gifs.mjs                    # all of them
 *   node scripts/render-gifs.mjs before-after fix   # a subset
 *
 * Every GIF opens on its last frame, so a reader who has animation turned off
 * still sees the whole story. Each sits on a light card with a border, which
 * reads on GitHub's light and dark themes. The script fails above 1 MB.
 *
 * Needs `playwright`, a stored browser profile in KENJI_BROWSER_PROFILE (see
 * lib/stored-browser.mjs), and ffmpeg on PATH or in FFMPEG_PATH.
 */
import { openStoredBrowser } from "./lib/stored-browser.mjs";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
const MAX_BYTES = 1_000_000;
const OPENING_HOLD = 3;
const tmp = mkdtempSync(join(tmpdir(), "kenji-gifs-"));

/** frames: [{ file, hold }] in story order; the last one is also shown first. */
function writeGif(name, dir, frames) {
  const last = frames[frames.length - 1];
  const order = [{ file: last.file, hold: OPENING_HOLD }, ...frames];
  const list = order.flatMap((f) => [`file '${f.file}'`, `duration ${f.hold}`]);
  list.push(`file '${last.file}'`);
  writeFileSync(join(dir, "frames.txt"), list.join("\n") + "\n");
  const out = join(root, "docs", "screenshots", `${name}.gif`);
  execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "frames.txt",
    "-vf", "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none", "-loop", "0", out], { cwd: dir });
  const bytes = statSync(out).size;
  if (bytes > MAX_BYTES) throw new Error(`${name}.gif is ${bytes} bytes; the limit is ${MAX_BYTES}`);
  copyFileSync(out, join(root, "site", `${name}.gif`));
  console.log("✓", `docs/screenshots/${name}.gif`, `${Math.round(bytes / 1024)} KB`);
}

const browser = await openStoredBrowser();
try {
  if (want("before-after")) {
    const dir = join(tmp, "before-after");
    mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ width: 900, height: 560 });
    const src = pathToFileURL(join(root, "docs/screenshots/src/showcase.html")).href;
    const holds = [0.8, 2.4, 1.8, 2.2, 1.6, 2.6, 4];
    const frames = [];
    for (const [step, hold] of holds.entries()) {
      await page.goto(`${src}?view=before-after&theme=light&step=${step}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(dir, `${step}.png`) });
      frames.push({ file: `${step}.png`, hold });
    }
    writeGif("before-after", dir, frames);
  }

  const scenes = ["fix", "gate", "profiles"].filter(want);
  if (scenes.length) execFileSync(process.execPath, [join(root, "scripts/render-walkthrough.mjs"), "--frames", tmp]);
  for (const scene of scenes) {
    const dir = join(tmp, scene);
    const [w, h] = readFileSync(join(dir, "size.txt"), "utf8").trim().split(" ").map(Number);
    const pad = 20;
    const page = await browser.newPage({ width: w + pad * 2, height: h + pad * 2 });
    const listed = [...readFileSync(join(dir, "frames.txt"), "utf8").matchAll(/file '(.+)'\nduration ([\d.]+)/g)];
    const frames = [];
    for (const [, file, hold] of listed) {
      const svg = readFileSync(join(dir, file.replace(".png", ".svg")), "utf8");
      await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:100vw;height:100vh;padding:${pad - 3}px;background:#fff;border:3px solid #0E1116}svg{display:block}</style>${svg}`);
      await page.screenshot({ path: join(dir, file) });
      frames.push({ file, hold: Number(hold) });
    }
    writeGif(`capture-${scene}`, dir, frames);
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
