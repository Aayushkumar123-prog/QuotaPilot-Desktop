// Inline the production client and its locally bundled assets for offline judging.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const load = (name) => fs.readFileSync(name, "utf8");
let page = load("dist/index.html").replace(
  '<html lang="en">',
  process.argv.includes("--planner")
    ? '<html lang="en" data-preview="true" data-start="planner">'
    : process.argv.includes("--developer")
      ? '<html lang="en" data-preview="true" data-start="developer">'
      : process.argv.includes("--detour")
        ? '<html lang="en" data-preview="true" data-opening="detour">'
        : '<html lang="en" data-preview="true">',
);
const script = load(
  "dist" + page.match(/src="(\/assets\/[^"]+\.js)"/)[1],
).replace(
  /\/assets\/[a-z0-9_-]+\.(webm|webp)/gi,
  (file, ext) =>
    "data:" +
    (ext === "webm" ? "video/webm" : "image/webp") +
    ";base64," +
    fs.readFileSync("dist" + file).toString("base64"),
);
const style = load(
  "dist" + page.match(/href="(\/assets\/[^"]+\.css)"/)[1],
).replace(
  /\/assets\/[a-z0-9_-]+\.(svg|woff2)/gi,
  (file, ext) =>
    "data:" +
    (ext === "svg" ? "image/svg+xml" : "font/woff2") +
    ";base64," +
    fs.readFileSync("dist" + file).toString("base64"),
);
const notices = load("../docs/notices.txt").replaceAll("--", "—");
page = page
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + style + "</style>")
  .replace(
    /<script[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      script.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
fs.writeFileSync(
  process.argv.includes("--planner")
    ? "../QuotaPilot-Planner.html"
    : process.argv.includes("--developer")
      ? "../QuotaPilot-Developer.html"
      : process.argv.includes("--detour")
        ? "../QuotaPilot-Detour.html"
        : "../QuotaPilot-Preview.html",
  page + "\n<!--\n" + notices + "\n-->",
);
