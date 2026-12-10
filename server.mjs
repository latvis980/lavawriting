// A small web server for Railway: it sends out the finished pages in dist/.
// No packages needed. Railway sets PORT.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "0.0.0.0";
const ROOT = resolve(fileURLToPath(new URL("./dist/", import.meta.url)));
const MAIN_HOST = "lavawriting.com";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

async function fileAt(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? info : null;
  } catch {
    return null;
  }
}

function send(req, res, status, path, info, cache) {
  res.writeHead(status, {
    "Content-Type": TYPES[extname(path)] ?? "application/octet-stream",
    "Content-Length": info.size,
    "Cache-Control": cache,
    "X-Content-Type-Options": "nosniff",
  });
  if (req.method === "HEAD") return res.end();
  createReadStream(path).pipe(res);
}

createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }

  const [rawPath, query] = (req.url ?? "/").split("?");

  // www.lavawriting.com → lavawriting.com, so search engines see one address.
  const host = (req.headers.host ?? "").toLowerCase();
  if (host === `www.${MAIN_HOST}`) {
    res.writeHead(301, { Location: `https://${MAIN_HOST}${req.url ?? "/"}` });
    return res.end();
  }

  let urlPath;
  try {
    urlPath = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400);
    return res.end();
  }

  const target = resolve(join(ROOT, urlPath));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) {
    res.writeHead(400);
    return res.end();
  }

  // Files that Astro names by their contents never change: keep them a year.
  const cache = urlPath.startsWith("/_astro/")
    ? "public, max-age=31536000, immutable"
    : "public, max-age=300";

  let info = await fileAt(target);
  if (info) return send(req, res, 200, target, info, cache);

  // A page is a folder with index.html in it: /blog/ → dist/blog/index.html.
  const page = join(target, "index.html");
  info = await fileAt(page);
  if (info) {
    if (!rawPath.endsWith("/")) {
      res.writeHead(301, { Location: rawPath + "/" + (query ? "?" + query : "") });
      return res.end();
    }
    return send(req, res, 200, page, info, cache);
  }

  const missing = join(ROOT, "404.html");
  info = await fileAt(missing);
  if (info) return send(req, res, 404, missing, info, "no-cache");
  res.writeHead(404);
  res.end();
}).listen(PORT, HOST, () => {
  console.log(`lavawriting.com is being served on port ${PORT}`);
});
