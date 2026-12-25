import {createReadStream} from "node:fs";
import {stat} from "node:fs/promises";
import {createServer} from "node:http";
import {extname, relative, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";

const preview = process.argv.includes("--preview");
const root = fileURLToPath(new URL(preview ? "../dist/" : "../", import.meta.url));
const host = "127.0.0.1";
const port = Number(process.env.PORT ?? (preview ? 4173 : 5173));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".webp": "image/webp"
};

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, {Allow: "GET, HEAD"}).end();
    return;
  }

  let path;
  try {
    path = decodeURIComponent(new URL(request.url, `http://${host}`).pathname);
  } catch {
    response.writeHead(400).end("Invalid URL");
    return;
  }

  const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
  const name = relative(root, file);
  const allowed = name === "index.html" || ["src", "assets"].some(folder => name.startsWith(folder + sep));
  const info = allowed ? await stat(file).catch(() => null) : null;
  if (!info?.isFile()) {
    response.writeHead(404).end("Not found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": mime[extname(file)] ?? "application/octet-stream",
    "Content-Length": info.size,
    "Cache-Control": "no-store"
  });
  if (request.method === "HEAD") {
    response.end();
  } else {
    createReadStream(file).on("error", error => response.destroy(error)).pipe(response);
  }
});

server.listen(port, host, () => {
  console.log(`${preview ? "Preview" : "Development"} server: http://${host}:${port}/`);
});
