// Reconcile reviewed photo fields in the current regional catalogue.
// Research/source records remain authoritative; never creates a runtime patch.
const fs = require("node:fs");
const path = require("node:path");
const { ROUTES, EXPANSION_CANDIDATES } = require("../src/data/index.js");
const root = path.resolve(__dirname, "..");
const photos = JSON.parse(
  fs.readFileSync(path.join(root, "research/photo-licenses.json"), "utf8"),
).filter(
  (p) =>
    (Array.isArray(p.routeIds) || Array.isArray(p.candidateIds)) &&
    p.kind === "road" &&
    !String(p.publicationStatus || "").startsWith("excluded-"),
);
const score = (p) => {
  const m = p.matchAssessment;
  return m ? m.source + m.location + m.track + m.visual : null;
};
const eligible = (p) =>
  !p.matchAssessment || (!p.matchAssessment.conflict && score(p) >= 60);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const changedRegions = new Set();
for (const r of ROUTES) {
  const assigned = photos.filter(
    (p) => (p.routeIds || []).includes(r.id) && eligible(p),
  );
  const missing = Math.max(
    0, 3 - assigned.filter((p) => p.scope !== "detour").length,
  );
  const previous = r.photos || [];
  const coverageChanged =
    !same(previous.map((p) => p.id), assigned.map((p) => p.id)) ||
    r.photoTarget !== 3 || r.photoMissing !== missing;
  if (!coverageChanged && same(previous, assigned)) continue;
  r.photos = assigned;
  r.photoTarget = 3;
  r.photoMissing = missing;
  if (coverageChanged) {
    r.photoGap = missing
      ? assigned.length
        ? "道路图目标3张，仍待补" +
          missing +
          "张。已展示图片含关联参考，详见评分依据。"
        : "暂无达到60%关联评分的道路实拍；保留缺口，不用同片区景点替代。"
      : "";
    r.notes = r.notes.filter(
      (n) =>
        !n.startsWith("对应本方案的道路实拍") &&
        !n.startsWith("已补两张2026年报道"),
    );
  }
  changedRegions.add(r.region);
}
const updateResearchPhotos = (r) => {
  // Only studies with an explicit road-photo target track scored coverage.
  const hasTarget = Number.isInteger(r.photoTarget);
  const assigned = photos.filter(
    (p) => p.candidateIds?.includes(r.id) && (!hasTarget || p.matchAssessment) && eligible(p),
  );
  if (!hasTarget && !assigned.length && !r.photos?.some((p) => p.candidateIds))
    return false;
  const fields = { photos: assigned };
  if (hasTarget) {
    const segments = assigned.filter((p) => p.scope !== "ring" && p.scope !== "detour").length;
    fields.photoMissing = Math.max(0, r.photoTarget - segments);
    fields.photoGap = fields.photoMissing
      ? `路段参考 ${segments}/${r.photoTarget} 张，仍待补 ${fields.photoMissing} 张。`
      : "";
  }
  if (Object.keys(fields).every((key) => same(r[key], fields[key]))) return false;
  Object.assign(r, fields);
  return true;
};
let candidatesChanged = false;
for (const r of EXPANSION_CANDIDATES) {
  if (updateResearchPhotos(r)) candidatesChanged = true;
}
for (const route of ROUTES) {
  for (const extension of route.researchExtensions || []) {
    if (updateResearchPhotos(extension)) changedRegions.add(route.region);
  }
}
const writeData = (file, value) =>
  fs.writeFileSync(
    path.join(root, file),
    "export default " + JSON.stringify(value, null, 2) + ";\n",
  );
for (const region of changedRegions)
  writeData(
    "src/data/routes/" + region + ".js",
    ROUTES.filter((r) => r.region === region),
  );
if (candidatesChanged) writeData("src/data/candidates/index.js", EXPANSION_CANDIDATES);
console.log("Updated photo assignments for " + ROUTES.length + " plans.");
