// Converts the Playwright videos from an evidence run into small MP4s in
// docs/evidence/, named "<spec number>-<test title>.mp4".
//   npm run e2e:evidence
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const report = resolve("playwright-report/results.json");
const out = resolve("../docs/evidence");
if (!existsSync(report)) {
  console.error("No playwright-report/results.json. Run `npm run e2e:evidence` first.");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
// Only the numbered per-test videos are regenerated; walkthrough.mp4 is recorded by hand.
for (const old of readdirSync(out).filter((f) => /^\d+-.*\.mp4$/.test(f))) rmSync(join(out, old));

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);

function* videos(suite, file = suite.file) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests) {
      const result = test.results.at(-1);
      const video = result?.attachments.find((a) => a.name === "video")?.path;
      if (video) yield { file: spec.file ?? file, title: spec.title, video, status: result.status };
    }
  }
  for (const child of suite.suites ?? []) yield* videos(child, child.file ?? file);
}

const { suites } = JSON.parse(readFileSync(report, "utf8"));
let index = 0;
for (const suite of suites) {
  for (const { file, title, video, status } of videos(suite)) {
    const prefix = basename(file).match(/^\d+/)?.[0] ?? String(++index).padStart(2, "0");
    const name = `${prefix}-${slug(title)}.mp4`;
    const target = join(out, name);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-c:v", "libx264", "-preset", "slow", "-crf", "30",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", target], { stdio: "inherit" });
    console.log(`${status === "passed" ? "✓" : "✘"} ${name}  ${(statSync(target).size / 1024).toFixed(0)} KB`);
  }
}
