"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const { parse } = require("parse5");
const { buildOutputs, getUtilities, moduleGroups } = require("../scripts/build-public-catalog.js");
const { CATALOG: games } = require("../all-game.js");

const root = join(__dirname, "..");
const origin = "https://hoang8.com";
const read = (file) => readFileSync(join(root, file), "utf8");
const parsePage = (url) => parse(read(url.slice(1) + "index.html"));
const attr = (node, key) => node?.attrs?.find(({ name }) => name === key)?.value;
const tags = (node, name) => (node?.childNodes ?? []).flatMap((child) =>
  child.tagName === name ? [child, ...tags(child, name)] : tags(child, name));
const label = (node) => node.value ?? (node.childNodes ?? []).map(label).join("");
const links = (page) => tags(page, "a").map((entry) => attr(entry, "href"));
const normalize = (str) => str.replaceAll("\r\n", "\n");

test("public catalogue stays generated from the real module and game registries", () => {
  for (const [file, content] of buildOutputs()) {
    assert.equal(normalize(read(file)), content, `Regenerate ${file} with npm run build:seo`);
  }
  const script = read("script.js");
  const registry = script.slice(script.indexOf("  const groups = ["), script.indexOf("  const navigationSections = ["));
  const roots = Array.from(registry.matchAll(/^    \{ id: [^\r\n]*?route: "(\/[^"]+)"|^      route: "(\/[^"]+)"/gm),
    (match) => match[1] || match[2]);
  const privateRoutes = new Set(["/admin", "/analytics", "/system", "/platform"]);
  const activeCatalogue = moduleGroups().flatMap((group) => group.tools.map(({ route }) => route));
  assert.deepEqual(new Set(activeCatalogue), new Set(roots.filter((route) => !privateRoutes.has(route))));

  for (const [index, entries] of [
    ["/kham-pha/tro-choi/", games.map(({ route }) => "/#" + route)],
    ["/kham-pha/tien-ich/", getUtilities().map(({ id }) => "/#/tools/" + id)]
  ]) {
    const direct = links(parsePage(index)).filter((href) => href?.startsWith("/#/"));
    assert.equal(new Set(direct).size, direct.length, index);
    assert.deepEqual(new Set(direct), new Set(entries), index);
  }
});

test("sitemap URLs have unique metadata, matching canonical URLs and crawlable discovery", () => {
  const urls = Array.from(read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
  const titles = new Set();
  const descriptions = new Set();
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, origin);
    assert.equal(parsed.search + parsed.hash, "");
    const page = parsePage(parsed.pathname);
    const [head] = tags(page, "head");
    const titleNode = tags(head, "title")[0];
    const title = titleNode && label(titleNode).trim();
    const meta = tags(head, "meta");
    const description = attr(meta.find((entry) => attr(entry, "name") === "description"), "content");
    const canonicals = tags(head, "link").filter((entry) => attr(entry, "rel") === "canonical");
    assert.ok(title && !titles.has(title), url + " title");
    assert.ok(description && !descriptions.has(description), url + " description");
    assert.deepEqual(canonicals.map((entry) => attr(entry, "href")), [url], url);
    assert.equal(attr(meta.find((entry) => attr(entry, "property") === "og:url"), "content"), url);
    titles.add(title);
    descriptions.add(description);
  }
  const catalogueLinks = links(parsePage("/kham-pha/"));
  const pages = Array.from(buildOutputs().keys()).filter((file) => file.startsWith("kham-pha/") && file !== "kham-pha/index.html");
  for (const page of pages) assert.ok(catalogueLinks.includes("/" + page.replace(/index\.html$/, "")), page);
  assert.ok(links(parsePage("/gioi-thieu/")).includes("/kham-pha/"));
});

test("catalogue entry links survive guest login without adding private route exceptions", () => {
  const auth = read("auth-platform.js");
  const scope = auth.slice(auth.indexOf("  const PUBLIC_GUIDE_FEATURES"), auth.indexOf("  const studyInviteRoute"));
  const routeFor = runInNewContext(scope + "\npublicFeatureRoute;");
  for (const file of buildOutputs().keys()) {
    if (!file.startsWith("kham-pha/")) continue;
    for (const href of links(parse(read(file))).filter((url) => url?.startsWith("/#/"))) {
      assert.equal(routeFor(href.slice(1)), href.slice(1), href);
    }
  }
  for (const path of ["#/admin", "#/analytics", "#/settings", "#/system", "#/tools/../admin", "#//example.test", "#/work/projects-tasks"]) {
    assert.equal(routeFor(path), "", path);
  }
});
