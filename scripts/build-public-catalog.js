"use strict";

const { existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { dirname, resolve } = require("node:path");
const { createContext, runInContext } = require("node:vm");
const { CATALOG: games } = require("../all-game.js");

const root = resolve(__dirname, "..");
const origin = "https://hoang8.com";
const catalogue = "/kham-pha/";
const brand = "/assets/brand/hh-galaxy-star-static.svg?v=2";
const shareImage = "/assets/brand/hh-galaxy-star-share.png?v=1";
const read = (file) => readFileSync(resolve(root, file), "utf8");
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

const projects = [
  { path: "/projects/kich-ban-ai/", name: "Kịch bản AI", summary: "Viết, rút gọn, phân tích và đối chiếu kịch bản trong cùng một trình soạn thảo." },
  { path: "/projects/hh-voice-studio/", name: "HH Voice Studio · Phụ đề SRT", summary: "Chỉnh độ lệch thời gian phụ đề SRT, chia đoạn văn bản và thử giọng đọc của trình duyệt." },
  { path: "/projects/huy-hoang-piano/", name: "Huy Hoang Piano", summary: "Chuẩn bị ý tưởng, tiêu đề, ảnh thu nhỏ và nội dung cho video piano." },
  { path: "/projects/huy-hoang-pialo-scream/", name: "HuyHoangPialo ScreamStyle", summary: "Tập piano trên bàn phím máy tính và xem trực quan các phím đang chơi." }
];
const guides = [
  ["/giai-rubik/", "Giải Rubik 3×3"], ["/game-online/", "Chọn game trên trình duyệt"],
  ["/giai-toan/", "Giải phương trình từ ảnh"], ["/diem-chuan-dai-hoc/", "So sánh điểm chuẩn"],
  ["/dinh-dang-json/", "Định dạng và kiểm tra lỗi JSON"], ["/tra-cuu-van-ban-phap-luat/", "Tra văn bản theo số hiệu"]
];
const referencePages = new Set([...projects.map((page) => page.path), ...guides.map(([path]) => path)]);
const highlightCatalogues = {
  "/all-game": ["/kham-pha/tro-choi/", "Xem đủ trò chơi theo thể loại"],
  "/tools": ["/kham-pha/tien-ich/", "Xem tất cả tiện ích theo nhóm"]
};

function moduleGroups() {
  const categories = ["creative-work", "learning-entertainment", "web-reference"]
    .flatMap((file) => JSON.parse(read("data/seo-catalog/" + file + ".json")));
  const ids = new Set(["tro-choi", "tien-ich"]);
  const routes = new Set();
  for (const category of categories) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category.id) || ids.has(category.id) ||
        !category.name?.trim() || !category.description?.trim() || !category.intro?.trim() ||
        !category.steps?.length || !category.tools?.length) throw new Error("Invalid category: " + category.id);
    ids.add(category.id);
    for (const tool of category.tools) {
      if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(tool.route) || routes.has(tool.route) ||
          !tool.label?.trim() || !tool.summary?.trim() || !tool.try?.trim() ||
          (tool.guide && !referencePages.has(tool.guide))) throw new Error("Invalid catalogue tool: " + tool.route);
      routes.add(tool.route);
    }
  }
  return categories;
}

function getUtilities() {
  const context = createContext({
    document: { querySelector: () => ({}), addEventListener() {} }, location: { hash: "" },
    CustomEvent, addEventListener() {}, dispatchEvent() {}, setTimeout() {}, setInterval() {}, clearInterval() {}
  });
  context.window = context;
  for (const file of ["tool-manifests.js", "platform-tools.js", "tool-workspace-pro.js", "utility-lab-tools.js", "feature-lab.js"]) {
    runInContext(read(file), context, { filename: file });
  }
  return Array.from(context.HHFeatureLab.catalog());
}

const shortcut = (url, name) => `<a href="${escape(url)}">${escape(name)}</a>`;
const appLink = (route, name) => shortcut("/#" + route, name);
const groupLink = (id) => catalogue + id + "/";
const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;

function page({ url, title, heading, description, intro, body, rootPage = false }) {
  const canonical = origin + url;
  const titleText = title + " | Hoang8.com";
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", url: canonical, name: heading,
    description, inLanguage: "vi", isPartOf: { "@id": origin + "/#website" }
  };
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(titleText)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" type="image/svg+xml" href="${brand}">
  <link rel="stylesheet" href="/gioi-thieu/gioi-thieu.css">
  <link rel="stylesheet" href="/kham-pha/catalog.css">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="vi_VN">
  <meta property="og:site_name" content="Hoang8.com">
  <meta property="og:title" content="${escape(titleText)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${origin + shareImage}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>
</head>
<body>
  <header class="site-header catalog-header">
    <div class="container">
      <a class="site-brand" href="/" aria-label="Trang chủ Hoang8.com"><img src="${brand}" alt="" width="44" height="44"><span>Hoang8.com</span></a>
      <nav aria-label="Điều hướng danh mục">${rootPage ? shortcut("/gioi-thieu/", "Giới thiệu") : shortcut(catalogue, "Danh mục tính năng")}</nav>
    </div>
  </header>
  <main class="container catalog-main">
    <section class="intro catalog-intro" aria-labelledby="catalog-heading">
      <h1 id="catalog-heading">${escape(heading)}</h1>
      <p>${escape(intro)}</p>
    </section>
    ${body}
  </main>
  <footer class="site-footer"><div class="container">
    <p>Hoang8.com · HH Platform</p>
    ${shortcut(rootPage ? "/gioi-thieu/" : catalogue, rootPage ? "Giới thiệu nền tảng" : "Tất cả nhóm công cụ")}
  </div></footer>
</body>
</html>
`;
}

function buildGroup(group) {
  const cards = group.tools.map((tool) => {
    const next = highlightCatalogues[tool.route];
    const links = [appLink(tool.route, "Mở " + tool.label)];
    if (tool.guide) links.push(shortcut(tool.guide, "Xem hướng dẫn"));
    if (next) links.push(shortcut(...next));
    return `<article class="catalog-card"><h3>${escape(tool.label)}</h3>
      <p>${escape(tool.summary)}</p><p><strong>Thử ngay</strong> ${escape(tool.try)}</p>
      <div class="catalog-actions">${links.join("")}</div></article>`;
  }).join("\n      ");
  return page({
    url: groupLink(group.id), title: group.name, heading: group.name, description: group.description, intro: group.intro,
    body: `<section class="catalog-tips" aria-labelledby="tips-title"><h2 id="tips-title">Cách bắt đầu</h2>
      ${list(group.steps.map(escape))}<p>Chọn <strong>Tiếp tục với tư cách khách</strong> ở màn hình đăng nhập để mở mục đã chọn. Tính năng cá nhân, kết nối hoặc đồng bộ có thể yêu cầu tài khoản.</p></section>
    <section class="catalog-section" aria-labelledby="tools-title"><h2 id="tools-title">Công cụ trong nhóm</h2>
      <div class="catalog-grid">${cards}</div>
    </section>`
  });
}

function buildHub(groups) {
  const cards = groups.map((group) => `<article class="catalog-card"><h3>${shortcut(groupLink(group.id), group.name)}</h3>
      <p>${escape(group.description)}</p><p>${group.tools.length} mục · ${escape(group.tools.slice(0, 3).map((tool) => tool.label).join(", "))}</p></article>`).join("\n      ");
  const projectCards = projects.map((project) => `<article class="catalog-card"><h3>${shortcut(project.path, project.name)}</h3><p>${escape(project.summary)}</p></article>`).join("\n      ");
  return page({
    url: catalogue, title: "Danh mục công cụ, học tập và giải trí", heading: "Khám phá tính năng Hoang8.com",
    description: "Tìm các công cụ học tập, AI, sáng tạo, trò chơi, lập trình, tra cứu và các dự án web của HH Platform theo nhóm.",
    intro: "Chọn một nhóm theo nhu cầu, đọc cách bắt đầu, rồi đi thẳng đến công cụ hoặc trò chơi bạn muốn dùng.",
    rootPage: true,
    body: `<section class="catalog-section" aria-labelledby="groups-title"><h2 id="groups-title">Tìm tính năng theo nhóm</h2>
      <div class="catalog-grid">${cards}</div></section>
    <section class="catalog-section" aria-labelledby="quick-title"><h2 id="quick-title">Danh mục chi tiết và hướng dẫn</h2>
      <div class="catalog-actions">${[
        shortcut(...highlightCatalogues["/all-game"]), shortcut(...highlightCatalogues["/tools"]),
        ...guides.map(([url, name]) => shortcut(url, name))
      ].join("")}</div></section>
    <section class="catalog-section" aria-labelledby="projects-title"><h2 id="projects-title">Dự án web độc lập</h2>
      <div class="catalog-grid">${projectCards}</div></section>`
  });
}

const utilityLabels = {
  Platform: "Nền tảng", "AI & Workspace": "AI và không gian làm việc", Developer: "Lập trình và dữ liệu",
  Productivity: "Năng suất", "System & UX": "Hệ thống và trải nghiệm"
};
const engineLabels = { browser: "Trình duyệt", server: "Máy chủ", ai: "Dịch vụ AI", integration: "Dịch vụ kết nối", jobs: "Tác vụ nền", files: "Xử lý tệp" };

function fullIndex({ items, groupKey, name, destination, details, ...header }) {
  const groups = Array.from(Map.groupBy(items, groupKey), ([key, rows], index) => ({
    name: name ? (name[key] || key) : key, rows, anchor: "nhom-" + (index + 1)
  }));
  const jumps = groups.map((row) => shortcut("#" + row.anchor, row.name + " (" + row.rows.length + ")")).join("");
  const sections = groups.map((group) => `<section class="catalog-section" aria-labelledby="${group.anchor}">
      <h2 id="${group.anchor}">${escape(group.name)}</h2><ul class="catalog-list">
      ${group.rows.map((item) => {
        const detail = details(item);
        const guide = item.id === "json-formatter" ? shortcut("/dinh-dang-json/", "Thử định dạng JSON ngay") : "";
        return `<li><strong>${appLink(destination(item), item.title || item.name)}</strong>${detail ? `<p>${escape(detail)}</p>` : ""}${guide}</li>`;
      }).join("\n      ")}
      </ul></section>`).join("\n    ");
  return page({ ...header, body: `<nav class="catalog-actions" aria-label="Chuyển đến nhóm">${jumps}</nav>
    <p class="catalog-guest">Khi được hỏi, chọn <strong>Tiếp tục với tư cách khách</strong> để mở mục đã chọn. Tác vụ kết nối dịch vụ có thể cần tài khoản và quyền tương ứng.</p>
    ${sections}` });
}

function buildOutputs() {
  const groups = moduleGroups();
  const utilities = getUtilities();
  const html = new Map([[catalogue, buildHub(groups)]]);
  groups.forEach((group) => html.set(groupLink(group.id), buildGroup(group)));
  html.set(highlightCatalogues["/all-game"][0], fullIndex({
    items: games, groupKey: (game) => game.category, destination: (game) => game.route,
    details: (game) => game.description,
    url: "/kham-pha/tro-choi/", title: "Danh mục game trên trình duyệt", heading: "Trò chơi theo thể loại",
    description: "Xem danh sách All Game theo thể loại, từ ghép số, giải đố đến thể thao và chiến thuật. Chọn một trò để mở trực tiếp.",
    intro: `Tìm một trò phù hợp trong ${games.length} trò chơi của All Game. Dùng mục lục thể loại hoặc tìm theo tên ngay trên trang.`
  }));
  html.set(highlightCatalogues["/tools"][0], fullIndex({
    items: utilities, groupKey: (item) => item.group, name: utilityLabels, destination: (item) => "/tools/" + item.id,
    details: (item) => item.description.startsWith("Workspace riêng") ? engineLabels[item.runtime] : item.description,
    url: "/kham-pha/tien-ich/", title: "Danh mục All Tool và tiện ích web", heading: "Tiện ích web theo nhóm",
    description: "Tìm tiện ích HH Platform cho văn bản, dữ liệu, lập trình, tệp và năng suất. Mở đúng công cụ để bắt đầu.",
    intro: `Xem ${utilities.length} tiện ích trong All Tool. Chọn nhóm rồi mở đúng công cụ, chẳng hạn JSON Formatter, Markdown Editor hoặc Pomodoro.`
  }));
  const updatedGuides = new Set(["/giai-rubik/", "/giai-toan/", "/diem-chuan-dai-hoc/", "/dinh-dang-json/", "/tra-cuu-van-ban-phap-luat/"]);
  const sitemap = [["/", "2026-12-08"], ["/gioi-thieu/", "2026-12-09"], ...guides.map(([url]) => [url, updatedGuides.has(url) ? "2026-12-09" : null]),
    ...projects.map(({ path }) => [path, "2026-12-09"]), ...Array.from(html.keys(), (url) => [url])];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map(([url, date]) => `  <url>
    <loc>${origin + url}</loc>${date ? `\n    <lastmod>${date}</lastmod>` : ""}
  </url>`).join("\n")}
</urlset>
`;
  const output = new Map(Array.from(html, ([url, markup]) => [url.slice(1) + "index.html", markup]));
  output.set("sitemap.xml", xml);
  return output;
}

if (require.main === module) {
  const check = process.argv.includes("--check");
  for (const [file, content] of buildOutputs()) {
    const target = resolve(root, file);
    if (check) {
      if (!existsSync(target) || read(file).replaceAll("\r\n", "\n") !== content) {
        console.error("Regenerate " + file + " with npm run build:seo");
        process.exitCode = 1;
      }
    } else {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
  }
}

module.exports = { buildOutputs, moduleGroups, getUtilities };
