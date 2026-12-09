const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Professional Toolkit uses dedicated dynamic routes and mounts the selected tool", () => {
  const shell = read("script.js");
  const lab = read("feature-lab.js");

  assert.match(shell, /route === "\/tools" \|\| route\.startsWith\("\/tools\/"\)/);
  assert.match(shell, /HHFeatureLab\?\.mount/);
  assert.match(shell, /voice-ai\|workspace-files\|developer\|productivity\|system/);
  assert.match(shell, /location\.hash = `#\/tools\/\$\{nextToolId\}`/);
  assert.match(lab, /data-lab-feature/);
  assert.match(lab, /onNavigate\(next\.id\)/);
  assert.match(lab, /HHPlatformTools/);
  assert.match(lab, /HHToolWorkspace/);
  assert.match(lab, /HHUtilityTools/);
  assert.match(shell, /id: "all-tools", label: "All Tool"/);
  assert.match(shell, /"dev", "all-tools", "insights"/);
  assert.match(shell, /HHFeatureLab\?\.cleanup\?\.\(\)/);
});

test("platform loader includes runtime, manifests, dedicated suites and nested tool routes", () => {
  const loader = read("performance-loader.js");
  assert.match(read("index.html"), /performance-loader\.js\?v=\d+/);
  const assets = [
    "all-tool-state.js", "tool-manifests.js", "tool-runtime.js", "feature-lab.css", "feature-lab.js",
    "platform-tools.css", "platform-tools.js", "tool-workspace-pro.css", "tool-workspace-pro.js",
    "utility-lab-tools.css", "utility-lab-tools.js"
  ];
  const worker = read("sw.js");
  for (const asset of assets) {
    const versioned = [...loader.matchAll(/"([^"]+\?v=\d+)"/g)].map(match => match[1]).find(url => url.startsWith(asset + "?"));
    assert.ok(versioned, asset + " has a loader URL");
    assert.ok(worker.includes('"./' + versioned + '"'), versioned + " matches the active cache catalog");
  }
  assert.match(loader, /value\.startsWith\("\/tools"\)/);
});

test("toolkit source is UTF-8 and service worker publishes the new assets", () => {
  for (const file of ["feature-lab.js", "platform-tools.js", "tool-workspace-pro.js", "utility-lab-tools.js"]) {
    const source = read(file);
    assert.doesNotMatch(source, /Ã.|Â.|â€|Ä‘|Æ°|\uFFFD/, `${file} contains mojibake`);
  }
  const worker = read("sw.js");
  assert.match(worker, /hh-identity-portal-v\d+/);
  assert.match(worker, /"\.\/dinh-dang-json\/app\.mjs\?v=1"/);
});
