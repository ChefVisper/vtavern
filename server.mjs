// Serve only the built bundle. No Vite, npm installation, or LAN listener.
import { createServer } from "node:http";
import { createReadStream, readdirSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "web");
const files = new Set([
  "/index.html",
  "/valley.webp",
  "/v.svg",
  ...readdirSync(join(web, "assets")).map((file) => "/assets/" + file),
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};
const port = Number(process.env.PORT || 5173);
createServer((req, res) => {
  const path = req.url.split("?")[0] || "/";
  const name = path === "/" ? "/index.html" : path;
  if (!files.has(name) || !["GET", "HEAD"].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    "Content-Type",
    types[extname(name)] || "application/octet-stream",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Cache-Control",
    name.startsWith("/assets/")
      ? "public,max-age=31536000,immutable"
      : "no-cache",
  );
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(join(web, name))
    .on("error", () => res.writeHead(404).end())
    .pipe(res);
})
  .on("error", (e) => {
    console.error(
      e.code === "EADDRINUSE"
        ? "Port " + port + " is busy. Stop the other server and retry."
        : e.message,
    );
    process.exitCode = 1;
  })
  .listen(port, "127.0.0.1", () =>
    console.log("vTavern · http://127.0.0.1:" + port + " · Ctrl+C to stop"),
  );
