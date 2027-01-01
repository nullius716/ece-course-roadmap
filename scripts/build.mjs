import {cp, mkdir, readFile, rm, writeFile} from "node:fs/promises";

function openGraphUrls() {
  const imagePath = "/assets/og-image.png?v=8";
  const productionDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!productionDomain) return `<meta property="og:image" content="${imagePath}">`;
  const site = new URL(`https://${productionDomain}`);
  return `<meta property="og:url" content="${site.origin}/">
<meta property="og:image" content="${site.origin}${imagePath}">`;
}

function webAnalyticsMarkup() {
  if (process.env.VERCEL_ENV !== "production") return "";
  let scriptPath = "/_vercel/insights/script.js";
  try {
    // Vercel이 빌드에 제공하는 프로젝트별 수집 경로를 우선 사용한다.
    const config = JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG ?? "{}");
    const configuredPath = config?.analytics?.scriptSrc;
    if (typeof configuredPath === "string" && /^\/(?!\/)[\w/-]+\/script\.js$/.test(configuredPath)) {
      scriptPath = configuredPath;
    }
  } catch {
    // 프로젝트별 설정이 없거나 읽을 수 없으면 기본 수집 경로를 사용한다.
  }
  return `<script>
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
</script>
<script defer src="${scriptPath}"></script>`;
}

const project = new URL("../", import.meta.url);
const output = new URL("dist/", project);
await rm(output, {recursive: true, force: true});
await mkdir(output);
for (const path of ["src", "assets"]) {
  await cp(new URL(path, project), new URL(path, output), {recursive: true});
}
const index = await readFile(new URL("index.html", project), "utf8");
await writeFile(new URL("index.html", output), index
  .replace("<!-- Open Graph URLs -->", openGraphUrls())
  .replace("<!-- Vercel Web Analytics -->", webAnalyticsMarkup()));
console.log("Build complete: dist/");
