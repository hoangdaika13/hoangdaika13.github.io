const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { parse } = require("parse5");

const origin = "https://hoang8.com";
const guides = {
  "/giai-rubik/": "/#/rubik/giai-khoi",
  "/game-online/": "/#/all-game",
  "/giai-toan/": "/#/mathcore",
  "/diem-chuan-dai-hoc/": "/#/university",
  "/dinh-dang-json/": "/#/tools/json-formatter",
  "/tra-cuu-van-ban-phap-luat/": "/#/vietnam-law"
};
const read = (file) => readFileSync(join(__dirname, "..", file), "utf8");
const loadPage = (route) => parse(read(route.slice(1) + "index.html"));
const attr = (node, name) => node?.attrs?.find((item) => item.name === name)?.value;

function elements(node, tagName) {
  return (node.childNodes || []).flatMap((child) =>
    child.tagName === tagName ? [child, ...elements(child, tagName)] : elements(child, tagName));
}

function content(node) {
  return (node?.value ?? (node?.childNodes || []).map(content).join("")).trim();
}

function isVisibleMarkup(node) {
  for (let element = node; element; element = element.parentNode) {
    if (attr(element, "hidden") !== undefined || attr(element, "aria-hidden") === "true") return false;
  }
  return true;
}

function hasLink(page, href) {
  return elements(page, "a").some((link) => attr(link, "href") === href && content(link) && isVisibleMarkup(link));
}

test("public guides expose distinct Vietnamese metadata and indexable HTML with a direct tool link", () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const route of ["/", "/gioi-thieu/", ...Object.keys(guides)]) {
    const page = loadPage(route);
    const [head] = elements(page, "head");
    const title = content(elements(head, "title")[0]);
    const meta = elements(head, "meta");
    const description = attr(meta.find((item) => attr(item, "name") === "description"), "content");
    assert.ok(title && !titles.has(title), route + " must have a distinct title");
    assert.ok(description && !descriptions.has(description), route + " must have a distinct description");
    titles.add(title);
    descriptions.add(description);

    if (!Object.hasOwn(guides, route)) continue;
    const [html] = elements(page, "html");
    const urls = elements(head, "link").filter((link) => attr(link, "rel") === "canonical");
    const ogUrl = meta.find((item) => attr(item, "property") === "og:url");
    assert.match(attr(html, "lang"), /^vi(?:-|$)/i, route);
    assert.deepEqual(urls.map((link) => attr(link, "href")), [origin + route], route);
    assert.equal(attr(ogUrl, "content"), origin + route, route);
    for (const name of ["robots", "googlebot"]) {
      const rules = meta.find((item) => attr(item, "name") === name);
      assert.doesNotMatch(attr(rules, "content") ?? "", /\b(?:noindex|nofollow|none)\b/i, route);
    }
    const [main] = elements(page, "main");
    assert.ok(main && isVisibleMarkup(main), route + " must expose the guide in the initial HTML");
    const headings = elements(main, "h1");
    assert.equal(headings.length, 1, route);
    assert.ok(content(headings[0]), route);
    assert.ok(hasLink(main, guides[route]), route + " must link straight to its tool");
    assert.ok(hasLink(page, "/gioi-thieu/"), route + " must link back to the public introduction");
  }
});

test("the public introduction and robots-discovered sitemap link to all canonical guide URLs", () => {
  const routes = Object.keys(guides);
  const about = loadPage("/gioi-thieu/");
  for (const route of routes) assert.ok(hasLink(about, route), route + " must have a crawlable introduction link");

  assert.match(read("robots.txt"), /^Sitemap:\s+https:\/\/hoang8\.com\/sitemap\.xml\s*$/im);
  const urls = [...read("sitemap.xml").matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((match) => match[1]);
  assert.equal(new Set(urls).size, urls.length, "sitemap URLs must not be duplicated");
  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, origin, url);
    assert.equal(parsed.search + parsed.hash, "", url);
  }
  for (const route of ["/", "/gioi-thieu/", ...routes]) assert.ok(urls.includes(origin + route), route);
});
