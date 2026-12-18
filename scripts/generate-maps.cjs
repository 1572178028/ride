// Rebuild SVG assets with the website's data and renderer.
const fs = require("node:fs");
const path = require("node:path");
const { ROUTES, RESEARCH_MAPS } = require("../src/data/index.js");
const { makeMapSVG } = require("../src/features/map/renderer.js");
const output = path.resolve(__dirname, "../assets/maps");
fs.mkdirSync(output, { recursive: true });
const targets = new Set(process.argv.slice(2));
const maps = [...ROUTES, ...RESEARCH_MAPS];
for (const id of targets) {
  if (!maps.some(route => route.id === id)) throw new Error("Unknown map ID " + id);
}
for (const route of maps) {
  if (targets.size && !targets.has(route.id)) continue;
  fs.writeFileSync(
    path.join(output, route.id + ".svg"),
    makeMapSVG(route, { export: true }),
  );
  console.log(route.id + (route.network ? " 研究图" : ": " + route.distance + " km"));
}
