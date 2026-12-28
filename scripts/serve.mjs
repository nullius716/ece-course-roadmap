import {createReadStream, existsSync} from "node:fs";
import {stat} from "node:fs/promises";
import {createServer} from "node:http";
import {extname, relative, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";
import roadmapApi from "../api/roadmap.js";

const localEnv = fileURLToPath(new URL("../.env.local", import.meta.url));
if (existsSync(localEnv)) process.loadEnvFile(localEnv);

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
  let url, path;
  try {
    const authority = request.headers.host ?? `${host}:${port}`;
    if (!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(authority)) throw new Error("Invalid host");
    url = new URL(request.url, `http://${authority}`);
    if (url.host !== authority.toLowerCase() || url.protocol !== "http:") throw new Error("Invalid URL");
    path = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end("Invalid URL");
    return;
  }

  if (path === "/api/roadmap") {
    if (!["GET", "POST"].includes(request.method)) {
      response.writeHead(405, {Allow: "GET, POST"}).end();
      return;
    }
    const options = {method: request.method, headers: request.headers};
    if (request.method === "POST") Object.assign(options, {body: request, duplex: "half"});
    try {
      const result = await roadmapApi.fetch(new Request(url, options));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    } catch {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    }
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, {Allow: "GET, HEAD"}).end();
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
