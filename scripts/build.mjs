import {cp, mkdir, rm} from "node:fs/promises";

const project = new URL("../", import.meta.url);
const output = new URL("dist/", project);
await rm(output, {recursive: true, force: true});
await mkdir(output);
for (const path of ["index.html", "src", "assets"]) {
  await cp(new URL(path, project), new URL(path, output), {recursive: true});
}
console.log("Build complete: dist/");
