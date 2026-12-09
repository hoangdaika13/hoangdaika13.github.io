"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const studio = "[data-lab-work] > :is(.pt-workspace,.ut-workspace,[data-hh-tool])";
const widths = [1440, 768, 375];
const layoutTools = ["json-formatter", "workspace-tabs", "kanban", "qr-scanner"];
const reportCell = value => String(value || "—").replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ");
const catalogSelector = '[data-lab-route]';

async function guest(context, origin) {
  await context.route("**/api/**", route => {
    const url = new URL(route.request().url());
    const providers = url.pathname.endsWith("/providers");
    return route.fulfill({
      status: providers ? 200 : url.pathname === "/api/ai" ? 503 : 401,
      json: providers ? { google: false, facebook: false, email: false } : { error: "Dịch vụ chưa cấu hình trong môi trường kiểm thử" }
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  await page.goto(origin + "/index.html?api=local#/tools", { waitUntil: "domcontentloaded" });
  await page.locator("[data-guest-login]").click();
  const privacy = page.getByRole("button", { name: "Từ chối tùy chọn", exact: true });
  if (await privacy.isVisible()) await privacy.click();
  await page.locator(catalogSelector).waitFor({ timeout: 45000 });
  if (await privacy.isVisible()) await privacy.click();
  await page.evaluate(() => HHFeatureLab.ready());
  return page;
}

async function openTool(page, id) {
  const hash = "#/tools/" + id;
  await page.evaluate(hash => { location.hash = hash; }, hash);
  const route = page.locator(catalogSelector + '[data-active-tool="' + id + '"]');
  await route.waitFor({ timeout: 12000 });
  await page.evaluate(() => HHFeatureLab.ready());
  assert.equal(new URL(page.url()).hash, hash, "canonical hash");
  assert.equal(await route.locator(".feature-tool-error").count(), 0, "tool opened without engine error");
  assert.equal(await route.locator(studio).count(), 1, "mounted a purpose-built studio");
}

async function fit(page, label) {
  const size = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  assert.ok(size.scroll <= size.width + 1, label + " overflow: " + JSON.stringify(size));
}

async function catalogLayout(page, output, width) {
  await fit(page, "All Tool " + width);
  const search = page.locator("[data-lab-search]");
  await search.fill("DINH DANG JSON");
  const result = page.locator('[data-lab-feature="json-formatter"]:visible');
  await result.waitFor();
  await search.press("Enter");
  await page.locator('[data-lab-route][data-active-tool="json-formatter"]').waitFor();
  await page.locator('[data-lab-work] [name="source"]').waitFor();
  await fit(page, "JSON " + width);
  await page.goBack();
  await page.locator(catalogSelector).waitFor();
  assert.equal(await search.inputValue(), "DINH DANG JSON");
  await page.evaluate(() => { location.hash = "#/tools/productivity/calculator"; });
  await page.locator('[data-ut-tool="calculator"]').waitFor();
  await page.goBack();
  await page.locator(catalogSelector).waitFor();
  assert.equal(await search.inputValue(), "DINH DANG JSON");
  await search.fill("");
  const toggle = page.locator("[data-lab-toggle]");
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
  assert.equal(await page.locator("[data-lab-feature]:visible").count(), 86);
  const filter = page.locator('[data-lab-collection-button="favorites"]');
  assert.ok((await filter.boundingBox()).height >= 44, "favorite collection has a usable target");
  await filter.click();
  assert.match(await page.locator("[data-lab-empty]").innerText(), /Chưa có/);
  await page.locator('[data-lab-collection-button="all"]').click();
  await page.locator("[data-lab-results]").evaluate(node => { node.scrollTop = 0; });
  await page.screenshot({ path: path.join(output, "danh-muc-" + width + ".png"), animations: "disabled" });
  for (const id of layoutTools) {
    await openTool(page, id);
    await fit(page, id + " " + width);
  }
}

async function nativeZoom(chromium, origin, executablePath) {
  const profile = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "hh-all-tool-zoom-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      executablePath, headless: true, viewport: null, reducedMotion: "reduce", serviceWorkers: "block",
      args: ["--window-size=1440,960"]
    });
    const settings = await context.newPage();
    await settings.goto("chrome://settings/appearance", { waitUntil: "domcontentloaded" });
    await settings.waitForFunction(() => Boolean(window.chrome?.settingsPrivate));
    const deviceRatio = await settings.evaluate(() => devicePixelRatio);
    await settings.evaluate(() => chrome.settingsPrivate.setDefaultZoom(2));
    await settings.close();
    const page = await guest(context, origin);
    assert.equal(Math.round(100 * await page.evaluate(() => devicePixelRatio) / deviceRatio), 200);
    await fit(page, "catalogue zoom");
    for (const id of layoutTools) {
      await openTool(page, id);
      await fit(page, id + " zoom");
    }
    console.log("PASS Chromium zoom thật 200% · danh mục và bốn workspace");
  } finally {
    await context?.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

module.exports = async function audit({ chromium, origin, output, executablePath }) {
  fs.mkdirSync(output, { recursive: true });
  const only = process.env.HH_QA_GROUP;
  const groups = only ? [only] : ["platform", "workspace", "productivity", "utility"];
  const cases = Object.assign({}, ...groups.map(name => require("./" + name)));
  const browser = await chromium.launch({ headless: true, executablePath });
  const rows = [], layout = [];
  try {
    const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce", viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    try {
      const page = await guest(context, origin);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const catalog = await page.evaluate(() => HHFeatureLab.catalog().map(({ id, name, group }) => ({ id, name, group })));
      const ids = catalog.map(tool => tool.id);
      assert.equal(new Set(ids).size, 86);
      if (!only) {
        assert.deepEqual(Object.keys(cases).sort(), [...ids].sort(), "one primary-action probe for each registered tool");
        const publicCatalog = await context.newPage();
        try {
          const response = await publicCatalog.goto(origin + "/kham-pha/tien-ich/");
          assert.equal(response.status(), 200);
          const urls = await publicCatalog.locator('a[href^="/#/tools/"]').evaluateAll(anchors => [...new Set(anchors.map(anchor => anchor.hash.slice(8)))]);
          assert.deepEqual(urls.sort(), [...ids].sort(), "86 public tool links match all canonical registry IDs");
          layout.push("Đạt · 86 liên kết trong danh mục công khai khớp registry.");
        } finally { await publicCatalog.close(); }
      }
      const unknown = Object.keys(cases).filter(id => !ids.includes(id));
      assert.deepEqual(unknown, [], "probes must use canonical IDs");

      if (!only || only === "productivity") {
        await openTool(page, "notes");
        await page.locator('[data-ut-tool="notes"] [name="title"]').fill("Ghi chú để đối chiếu thống kê");
        await page.locator('[data-ut-tool="notes"] [data-ut-action="record-add"]').click();
        await page.locator('[data-ut-tool="notes"]').getByText("Ghi chú để đối chiếu thống kê", { exact: true }).waitFor();
      }
      const requestedId = process.env.HH_QA_TOOL;
      for (const tool of catalog.filter(tool => cases[tool.id] && (!requestedId || requestedId === tool.id))) {
        const { input, expected, condition, run } = cases[tool.id];
        const { id } = tool;
        const result = { ...tool, route: "#/tools/" + id, input, expected, condition: condition || "Chromium · xử lý cục bộ", result: "Đạt" };
        try {
          await openTool(page, id);
          await fit(page, id);
          await run(page, { origin, open: next => openTool(page, next) });
          console.log("PASS " + id);
        } catch (error) {
          result.result = "Cần xử lý";
          result.error = error.message;
          console.error("FAIL " + id + " " + error.message);
        }
        rows.push(result);
      }
      if (!only) {
        await openTool(page, "json-formatter");
        await context.setOffline(true);
        try {
          assert.equal(await page.evaluate(() => navigator.onLine), false);
          await page.locator('[data-ut-tool="json-formatter"] [name="source"]').fill('{"id":900719925474099312345}');
          await page.locator('[data-ut-action="format-json"]').click();
          await page.waitForFunction(() => document.querySelector("[data-ut-output]").textContent.includes('"id": 900719925474099312345'));
          layout.push("Đạt · JSON giữ nguyên số dài khi ngắt mạng trong phiên đã mở.");
        } finally { await context.setOffline(false); }
      }
      if (errors.length) layout.push("Lỗi JS trong phiên: " + [...new Set(errors)].join(", "));
      else layout.push("Không ghi nhận ngoại lệ JS trong phiên thao tác chính.");
    } finally { await context.close(); }

    if (!only || process.env.HH_QA_LAYOUT === "1") {
      for (const width of widths) {
        const device = await browser.newContext({ viewport: { width, height: width === 375 ? 900 : 1000 }, isMobile: width === 375, hasTouch: width <= 768, colorScheme: "dark", reducedMotion: "reduce", serviceWorkers: "block" });
        try {
          await catalogLayout(await guest(device, origin), output, width);
          layout.push("Đạt · danh mục, tìm kiếm và bốn workspace ở " + width + " px.");
        } finally { await device.close(); }
      }
      const light = await browser.newContext({ viewport: { width: 1280, height: 950 }, colorScheme: "light", serviceWorkers: "block" });
      try {
        const page = await guest(light, origin);
        for (const id of ["global-search", "json-formatter", "workspace-tabs"]) {
          await openTool(page, id);
          assert.equal(await page.locator(catalogSelector).getAttribute("data-color-mode"), "light");
          const heading = page.locator(studio).locator("h3").first();
          assert.equal(await heading.evaluate(node => getComputedStyle(node).color), "rgb(23, 38, 64)");
        }
        layout.push("Đạt · đồng bộ giao diện sáng ở danh mục và ba bộ công cụ.");
      } finally { await light.close(); }
      await nativeZoom(chromium, origin, executablePath);
      layout.push("Đạt · zoom trình duyệt thật 200% trên danh mục và bốn workspace.");
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(output, "nghiem-thu.json"), JSON.stringify({ rows, layout }, null, 2));
    const heading = [
      "# Nghiệm thu All Tool",
      "",
      rows.filter(row => row.result === "Đạt").length + "/" + rows.length + " công cụ đạt kết quả dự kiến trên Chromium từ luồng khách của Hoang8.com chạy cục bộ.",
      "",
      "Tên, nhóm và đường dẫn lấy từ registry. Điều kiện từng hàng cho biết phép đo chạy cục bộ, sử dụng quyền kiểm thử hay phản hồi mô phỏng.",
      "",
      ...layout.map(item => "- " + item),
      "",
      "| # | Công cụ | Nhóm | Đường dẫn | Thao tác và đầu vào | Kết quả mong đợi | Điều kiện | Nghiệm thu |",
      "|---:|---|---|---|---|---|---|---|"
    ];
    const lines = rows.map((row, index) => "| " + [index + 1, row.name, row.group, "\x60" + row.route + "\x60", row.input, row.expected, row.condition, row.result].map(reportCell).join(" | ") + " |");
    fs.writeFileSync(path.join(output, "nghiem-thu.md"), [...heading, ...lines, ""].join("\n"));
  }
  assert.equal(rows.filter(row => row.error).length, 0, "primary actions failed");
  assert.ok(layout.every(line => !line.startsWith("Lỗi JS")), "browser raised an uncaught JS exception");
};
