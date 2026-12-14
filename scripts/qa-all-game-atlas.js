"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require(process.env.HH_QA_PLAYWRIGHT || "playwright");
const { CATALOG } = require("../all-game.js");

const root = path.resolve(__dirname, "..");
const output = path.resolve(root, process.env.HH_QA_OUTPUT || "artifacts/all-game-v1108");
const requestedPack = process.env.HH_QA_PACK;
const requestedWave = Number(process.env.HH_QA_WAVE);
const selected = CATALOG.filter(game => game.release === "atlas" &&
  (!requestedPack || game.bundle === "atlas-" + requestedPack) &&
  (!requestedWave || game.wave === requestedWave));
const csp = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8")).headers
  .flatMap(group => group.headers).find(header => header.key === "Content-Security-Policy").value;
const hostScripts = [
  "all-game-atlas-core.js", "all-game-studio-core.js", "all-game-atlas-catalog.js",
  "all-game-scenes.js", "all-game-atlas-motion.js", "all-game-atlas-strategy.js", "all-game-atlas-play.js"
];
const contentTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".webm": "video/webm", ".mp4": "video/mp4"
};
const launchOptions = {
  executablePath: process.env.HH_QA_CHROMIUM, headless: true,
  ...(process.argv.includes("--voyage-preview") ? { args: ["--enable-unsafe-swiftshader"] } : {})
};

function serve(request, response) {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const provider = url.pathname.endsWith("/providers");
    response.setHeader("Content-Type", "application/json");
    response.writeHead(provider ? 200 : 401).end(JSON.stringify(provider
      ? { google: false, facebook: false, email: false } : { error: "Guest QA" }));
    return;
  }
  if (url.pathname === "/atlas-preview.html") {
    response.setHeader("Content-Type", contentTypes[".html"]);
    response.end('<!doctype html><meta charset="utf-8"><body>' +
      hostScripts.map(file => '<script src="/' + file + '"></script>').join("") + "</body>");
    return;
  }
  const pathname = decodeURIComponent(url.pathname);
  const filename = pathname.endsWith("/") ? pathname + "index.html" : pathname;
  const file = path.resolve(root, "." + filename);
  if (!file.startsWith(root + path.sep) || filename.split("/").some(part => part.startsWith(".") || part === "node_modules")) {
    response.writeHead(403).end();
    return;
  }
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  const extension = path.extname(file);
  if (extension === ".html") response.setHeader("Content-Security-Policy", csp);
  response.setHeader("Content-Type", contentTypes[extension] || "application/octet-stream");
  response.setHeader("Cache-Control", "no-cache");
  if (request.method === "HEAD") response.end();
  else fs.createReadStream(file).pipe(response);
}

const setupRoutes = async context => {
  await context.route("**/all-game.js?*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    // Observe the existing controller without intercepting input or changing engine state.
    const observer = "\n;(function(){ const host=window.HHAllGame; window.HHAllGame=Object.freeze({...host,mount(root,options){const controller=host.mount(root,options); window.atlasQAController=controller; window.atlasQAOwner=host.account(options); return controller;}}); })();";
    await route.fulfill({ response, body: source + observer, contentType: "text/javascript" });
  });
};

async function posters(browser, origin) {
  const folder = path.join(root, "assets/all-game/atlas");
  fs.mkdirSync(folder, { recursive: true });
  const page = await browser.newPage();
  await page.goto(origin + "/atlas-preview.html");
  const failures = [];
  const seen = new Set();
  for (let start = 0; start < selected.length; start += 40) {
    const pages = selected.slice(start, start + 40);
    const images = await page.evaluate(games => {
      const canvas = document.createElement("canvas");
      canvas.width = 720; canvas.height = 480;
      const ctx = canvas.getContext("2d");
      const thumb = document.createElement("canvas");
      thumb.width = 480; thumb.height = 320;
      const output = thumb.getContext("2d");
      const box = (x, y, w, h, fill, line) => {
        ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fillStyle = fill; ctx.fill();
        if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1.4; ctx.stroke(); }
      };
      return games.map(game => {
        try {
          const pack = window["HHAllGameAtlas" + game.bundle.slice(6, 7).toUpperCase() + game.bundle.slice(7)];
          const engine = pack.games[game.id], scene = HHAllGameScenes;
          const state = engine.create({ seed: 2363, difficulty: "normal" });
          const details = engine.describe(state);
          ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 720, 480);
          ctx.save();
          scene.paint(ctx, game.id);
          if (!details.cells?.length || details.showCanvas || details.paintedBoard) {
            engine.draw(ctx, state, { width: 720, height: 480, reducedMotion: true, paintScene: (paint, id) => scene.paint(paint, id) });
          }
          if (details.cells?.length && !details.paintedBoard && !details.showCanvas) {
            const list = details.cells, usedColumns = details.columns || Math.min(8, Math.ceil(Math.sqrt(list.length)));
            const columns = Math.min(12, usedColumns);
            const rows = Math.min(8, Math.ceil(list.length / columns));
            const cellW = Math.min(170, 606 / columns), cellH = Math.min(108, 330 / rows);
            const x = (720 - columns * cellW) / 2, y = (432 - rows * cellH) / 2;
            box(x - 10, y - 10, columns * cellW + 20, rows * cellH + 20, "#071629e6", game.accent + "99");
            for (const [index, cell] of list.slice(0, rows * columns).entries()) {
              const left = x + index % columns * cellW, top = y + Math.floor(index / columns) * cellH;
              const fill = cell.pressed ? game.accent + "67" : cell.disabled ? "#202d3d" : "#1a3753";
              box(left + 3, top + 3, cellW - 6, cellH - 6, fill, cell.pressed ? game.accent : "#7998bd55");
              const content = String(cell.text ?? cell.value ?? cell.label ?? "").trim();
              const fontSize = Math.max(11, Math.min(cellH * .44, (cellW - 10) / Math.max(1.2, content.length * .49), 34));
              ctx.font = "800 " + fontSize + "px system-ui,sans-serif";
              ctx.fillStyle = cell.pressed ? "#ffffff" : "#e6f7ff";
              ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillText(content, left + cellW / 2, top + cellH / 2, cellW - 10);
            }
          }
          ctx.restore();
          output.clearRect(0, 0, 480, 320);
          output.drawImage(canvas, 0, 0, 480, 320);
          return { id: game.id, url: thumb.toDataURL("image/webp", .84) };
        } catch (error) { return { id: game.id, error: error.message }; }
      });
    }, pages);
    for (const image of images) {
      if (image.error) { failures.push(image); continue; }
      const bytes = Buffer.from(image.url.split(",")[1], "base64");
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP", image.id);
      assert.ok(!seen.has(image.url), "duplicate preview " + image.id);
      seen.add(image.url);
      fs.writeFileSync(path.join(folder, image.id + ".webp"), bytes);
    }
  }
  await page.close();
  assert.deepEqual(failures, []);
  console.log("PASS " + seen.size + " ảnh WebP từ trạng thái game thật");
}

async function guest(context, origin) {
  await setupRoutes(context);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + "/index.html?api=local#/all-game", { waitUntil: "domcontentloaded" });
  await page.locator("[data-guest-login]").click();
  await page.locator("[data-ag-search]").waitFor({ timeout: 45000 });
  const privacy = page.getByRole("button", { name: "Từ chối tùy chọn", exact: true });
  if (await privacy.isVisible()) await privacy.click();
  return page;
}

async function open(page, game) {
  await page.evaluate(route => { location.hash = "#" + route; }, game.route);
  await page.waitForFunction(id => (
    window.atlasQAController?.getState?.()?.id === id &&
    document.querySelector("[data-ag-start]:not([disabled])")
  ), game.id, { timeout: 25000 });
}

async function play(page, game, { capture = false, paced = false, stopAtIntermission = false } = {}) {
  const end = Date.now() + 25000;
  let inputCount = 0;
  while (Date.now() <= end) {
    const result = await page.evaluate(({ id, bundle, limit, stopAtIntermission }) => {
      const pack = window["HHAllGameAtlas" + bundle.slice(6, 7).toUpperCase() + bundle.slice(7)];
      const state = () => window.atlasQAController.getState();
      const stage = document.querySelector("[data-all-game-mounted]");
      const selector = (name, value) => stage.querySelector("[" + name + '="' + CSS.escape(String(value)) + '"]');
      let steps = 0;
      for (; steps < limit && state().status === "playing"; steps++) {
        const current = state();
        if (stopAtIntermission && current.voyage?.phase === "between") return { steps, intermission: true };
        const next = current.voyage?.phase === "between"
          ? { type: "command", id: "voyage-next-round" }
          : pack.replays[id](current.voyage ? { ...current, score: current.voyage.roundScore } : current);
        if (!next) return { steps, error: "Không còn nước thử" };
        let target;
        if (next.type === "tick" || next.type === "wait") return { steps, wait: true };
        if (next.type === "cell") target = selector("data-ag-cell", next.index);
        else if (next.type === "command") target = selector("data-ag-engine-action", next.id);
        else if (["left", "right", "up", "down", "action"].includes(next.type)) target = selector("data-ag-control", next.type);
        else if (next.type === "text") {
          const input = stage.querySelector("[data-ag-text]");
          if (!input || input.disabled) return { steps, error: "Ô nhập chưa sẵn sàng" };
          input.value = next.value;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          continue;
        } else if (next.type === "key") {
          const canvas = stage.querySelector("[data-ag-canvas]");
          const keyboard = canvas.hidden ? stage.querySelector("[data-ag-cell]:not([disabled])") : canvas;
          if (!keyboard) return { steps, error: "Thiếu đích bàn phím" };
          keyboard.focus();
          keyboard.dispatchEvent(new KeyboardEvent("keydown", { key: next.key, bubbles: true, cancelable: true }));
          keyboard.dispatchEvent(new KeyboardEvent("keyup", { key: next.key, bubbles: true }));
          continue;
        } else return { steps, error: "Kiểu thao tác " + next.type };
        if (!target || target.disabled || target.closest("[hidden]")) return { steps, error: "Điều khiển không dùng được " + JSON.stringify(next) };
        const before = JSON.stringify(state());
        target.click();
        if (JSON.stringify(state()) === before) return { steps, error: "Không đổi trạng thái " + JSON.stringify(next) };
      }
      return { steps, status: state().status, score: state().score, message: state().message };
    }, { ...game, limit: paced ? 1 : 90, stopAtIntermission });
    inputCount += result.steps;
    if (result.error) throw Error(game.id + " · " + result.error);
    if (result.intermission) return { inputs: inputCount, intermission: true };
    if (result.status && result.status !== "playing") {
      assert.equal(result.status, "won", game.id + " · " + (result.message || "Kết quả kiểm thử"));
      assert.ok(inputCount > 0, game.id + " has at least one real action");
      await page.locator('[data-ag-result-metrics]:not([hidden])').waitFor();
      if (capture) await page.locator("[data-ag-stage]").scrollIntoViewIfNeeded();
      assert.equal(Number((await page.locator("[data-ag-result-score]").textContent()).replace(/\D/g, "")), Math.round(result.score));
      return { inputs: inputCount, score: Math.round(result.score) };
    }
    if (result.wait || paced) await page.waitForTimeout(paced ? 225 : 110);
    else if (inputCount >= 360) throw Error(game.id + " vượt giới hạn thao tác");
  }
  throw Error(game.id + " chưa kết thúc trong thời gian kiểm thử");
}


async function fit(page, label) {
  const viewport = await page.evaluate(() => ({ w: innerWidth, scroll: document.documentElement.scrollWidth }));
  assert.ok(viewport.scroll <= viewport.w + 1, label + " · tràn ngang " + JSON.stringify(viewport));
}

async function checkLibrary(browser, origin) {
  for (const width of [1440, 768, 375]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 375 ? 900 : 1000 },
      isMobile: width === 375, hasTouch: width <= 768, serviceWorkers: "block", reducedMotion: "reduce"
    });
    try {
      const page = await guest(context, origin);
      await fit(page, "All Game " + width);
      assert.equal(await page.locator("[data-ag-count]").innerText(), CATALOG.length + " game");
      assert.equal(await page.locator(".ag-card").count(), 24);
      assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").filter(resource => /all-game-atlas-(?:core|motion|strategy|play)\.js/.test(resource.name)).length), 0);
      const isPrimaryViewport = width !== 768;
      if (isPrimaryViewport) await page.screenshot({ path: path.join(output, "tong-quan-" + width + ".png"), animations: "disabled" });
      const firstPoster = page.locator(".ag-card .ag-atlas-poster").first();
      await firstPoster.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const image = document.querySelector(".ag-card .ag-atlas-poster");
        return image?.complete && image.naturalWidth > 0;
      });
      await page.locator(".ag-card").first().evaluate(card => card.scrollIntoView({ block: "start", behavior: "instant" }));
      await page.evaluate(() => document.scrollingElement?.scrollBy(0, -82));
      await page.screenshot({ path: path.join(output, "thu-vien-" + width + ".png"), animations: "disabled" });
      if (width === 1440) {
        const styles = await page.evaluate(() => {
          const before = document.body.getAttribute("data-app-theme");
          const root = document.querySelector(".all-game");
          const read = () => {
            const colors = getComputedStyle(root);
            return [colors.getPropertyValue("--ag-card-paper").trim(), colors.getPropertyValue("--ag-card-ink").trim()];
          };
          const dark = read();
          document.body.dataset.appTheme = "light";
          return { before, dark, light: read() };
        });
        assert.notDeepEqual(styles.dark, styles.light);
        await fit(page, "Giao diện sáng");
        await page.screenshot({ path: path.join(output, "thu-vien-sang.png"), animations: "disabled" });
        await page.evaluate(value => {
          if (value === null) document.body.removeAttribute("data-app-theme");
          else document.body.setAttribute("data-app-theme", value);
        }, styles.before);
        const first = await page.locator(".ag-card").first().getAttribute("data-ag-card");
        await page.locator('[data-ag-page="1"]').click();
        const secondPageGame = page.locator(".ag-card").first();
        const secondPageId = await secondPageGame.getAttribute("data-ag-card");
        assert.notEqual(secondPageId, first);
        await secondPageGame.locator(".ag-play-link").press("Enter");
        await page.locator("[data-ag-start]:not([disabled])").waitFor();
        await page.goBack();
        await page.waitForFunction(id => document.activeElement?.closest("[data-ag-card]")?.dataset.agCard === id, secondPageId);
        assert.match(await page.locator("[data-ag-page-label]").innerText(), /^Trang 2 /);
        await page.locator('[data-ag-collection="new"]').click();
        assert.equal(await page.locator("[data-ag-count]").innerText(), "400 game");
        const genre = CATALOG.find(game => game.genreNumber === 1).genre;
        await page.locator("[data-ag-genre]").selectOption(genre);
        assert.equal(await page.locator("[data-ag-count]").innerText(), "16 game");
        await page.locator('[data-ag-collection="campaign"]').click();
        assert.equal(await page.locator("[data-ag-count]").innerText(), "0 game");
        await page.locator("[data-ag-genre]").selectOption("Party và hợp tác");
        assert.equal(await page.locator("[data-ag-count]").innerText(), "16 game");
        await page.locator("[data-ag-players]").selectOption("local");
        assert.equal(await page.locator("[data-ag-count]").innerText(), "16 game");
        await page.locator("[data-ag-search]").fill("khong tim thay game test xyz");
        assert.equal(await page.locator(".ag-card").count(), 0);
        await page.locator("[data-ag-clear-filters]").click();
        const filtered = CATALOG.find(game => game.id === "foundry-lanes");
        await page.locator("[data-ag-genre]").selectOption(filtered.genre);
        await page.locator("[data-ag-search]").fill("lan");
        await page.locator('[data-ag-card="foundry-lanes"] .ag-play-link').click();
        await page.locator("[data-ag-start]:not([disabled])").waitFor();
        await page.locator("[data-ag-difficulty]").selectOption("hard");
        assert.equal(await page.evaluate(() => atlasQAController.getState().difficulty), "hard");
        await page.locator("[data-ag-start]").click();
        await page.locator("[data-ag-pause]").click();
        await page.locator('.ag-topbar a[href="#/all-game"]').click();
        await page.waitForFunction(() => document.activeElement?.closest("[data-ag-card]")?.dataset.agCard === "foundry-lanes");
        assert.equal(await page.locator("[data-ag-search]").inputValue(), "lan");
        assert.equal(await page.locator("[data-ag-genre]").inputValue(), filtered.genre);
        await open(page, CATALOG.find(game => game.id === "snake"));
        await page.locator("[data-ag-difficulty]").selectOption("easy");
        await page.locator('.ag-topbar a[href="#/all-game"]').click();
        await page.locator('[data-ag-collection="resume"]').click();
        const resumeLink = page.locator('[data-ag-card="foundry-lanes"] .ag-play-link');
        assert.match(await resumeLink.innerText(), /Tiếp tục/);
        await resumeLink.click();
        await page.locator("[data-ag-start]:not([disabled])").waitFor();
        assert.equal(await page.locator("[data-ag-difficulty]").inputValue(), "hard");
        assert.equal(await page.locator("[data-ag-start]").innerText(), "Tiếp tục");
        await open(page, CATALOG.find(game => game.id === "snake"));
        assert.equal(await page.locator("[data-ag-difficulty]").inputValue(), "easy");
        await page.locator('.ag-topbar a[href="#/all-game"]').click();
        await page.locator("[data-ag-search]").fill("khong tim thay game test xyz");
        await page.locator("[data-ag-clear-filters]").click();
        const example = selected[0];
        const unaccented = example.title.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d");
        await page.locator("[data-ag-search]").fill(unaccented);
        await page.locator('[data-ag-favorite="' + example.id + '"]').click();
        await page.locator("[data-ag-only-favorites]").click();
        assert.equal(await page.locator("[data-ag-count]").innerText(), "1 game");
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.locator("[data-ag-search]").fill(example.title);
        assert.equal(await page.locator('[data-ag-favorite="' + example.id + '"]').getAttribute("aria-pressed"), "true");
      }
      if (width === 375) {
        await page.locator(".ag-advanced-filters summary").tap();
        await fit(page, "Bộ lọc ở 375px");
        await open(page, selected[0]);
        assert.ok((await page.locator("[data-ag-start]").boundingBox()).height >= 44);
        await page.locator("[data-ag-start]").tap();
        assert.ok((await page.locator("[data-ag-pause]").boundingBox()).height >= 44);
        await page.locator("[data-ag-pause]").tap();
        assert.ok(await page.locator("[data-ag-curtain]").isVisible());
        await page.locator("[data-ag-start]").tap();
        await fit(page, selected[0].id + " 375px");
      }
    } finally { await context.close(); }
    console.log("PASS thư viện " + width + "px");
  }

  const temp = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(temp, "hh-atlas-zoom-"));
  let zoom;
  try {
    zoom = await chromium.launchPersistentContext(profile, {
      ...launchOptions, viewport: null, serviceWorkers: "block", args: ["--window-size=1440,960"]
    });
    const settings = await zoom.newPage();
    await settings.goto("chrome://settings/appearance");
    await settings.waitForFunction(() => Boolean(window.chrome?.settingsPrivate));
    const ratio = await settings.evaluate(() => devicePixelRatio);
    await settings.evaluate(() => chrome.settingsPrivate.setDefaultZoom(2));
    await settings.close();
    const page = await guest(zoom, origin);
    assert.equal(Math.round(100 * await page.evaluate(() => devicePixelRatio) / ratio), 200);
    await fit(page, "Thư viện zoom 200%");
    for (const game of selected.filter(game => [1, 14, 19, 24].includes(game.genreNumber) &&
      selected.find(row => row.genreNumber === game.genreNumber)?.id === game.id)) {
      await open(page, game);
      await page.locator("[data-ag-start]").focus();
      await page.keyboard.press("Enter");
      await fit(page, game.id + " zoom 200%");
    }
    console.log("PASS zoom Chromium thật 200%");
  } finally {
    await zoom?.close();
    const cleanup = fs.realpathSync(profile);
    if (path.dirname(cleanup) === temp && path.basename(cleanup).startsWith("hh-atlas-zoom-")) {
      fs.rmSync(cleanup, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

async function checkPublic(browser, origin) {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    const response = await page.goto(origin + "/kham-pha/tro-choi/");
    assert.equal(response.status(), 200);
    const links = await page.locator('a[href^="/#/all-game/"]').evaluateAll(anchors => anchors.map(anchor => anchor.hash));
    assert.deepEqual(links.sort(), CATALOG.map(game => "#" + game.route).sort());
  } finally { await page.close(); }
  console.log("PASS danh mục công khai khớp " + CATALOG.length + " đường dẫn");
}

async function browserBatch(browser, origin, games, rows) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
  try {
    const page = await guest(context, origin);
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    for (const game of games) {
      try {
        await open(page, game);
        await page.locator("[data-ag-start]").click();
        const result = await play(page, game);
        rows.push({ ...game, ...result, passed: true });
        console.log("PASS " + game.id + " " + result.inputs + " thao tác, " + result.score + " điểm");
      } catch (error) {
        rows.push({ ...game, passed: false, error: error.message });
        console.error("FAIL " + game.id + " " + error.message);
      }
    }
    assert.deepEqual(pageErrors, []);
  } finally { await context.close(); }
}

async function checkCampaigns(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
  try {
    const page = await guest(context, origin);
    const representatives = [...Map.groupBy(selected, game => game.genreNumber).values()].map(games => games[0]);
    for (const game of representatives) {
      await open(page, game);
      await page.locator("[data-ag-journey]").click();
      const missions = page.locator(".ag-chapter:not([data-voyage-chapter]) [data-ag-mission-id]");
      await missions.first().waitFor();
      assert.equal(await missions.count(), game.journey.missions);
      if (!game.journey.modes) assert.equal(await missions.nth(1).isDisabled(), true);
      for (let index = 0; index < game.journey.missions; index++) {
        if (index > 0) await page.locator("[data-ag-campaign-map]").click();
        await missions.nth(index).click();
        await page.locator("[data-ag-start]").click();
        if (index === 0) {
          await page.locator("[data-ag-pause]").click();
          assert.ok(await page.locator("[data-ag-curtain]").isVisible());
          await page.locator(".ag-campaign-storage").getByText("Đã lưu cập nhật trên thiết bị.", { exact: true }).waitFor();
          const prior = await page.evaluate(() => atlasQAController.getState());
          await page.reload({ waitUntil: "domcontentloaded" });
          await open(page, game);
          await page.locator("[data-ag-journey]").click();
          await page.locator("[data-ag-campaign-resume]").click();
          assert.deepEqual(await page.evaluate(() => atlasQAController.getState()), prior);
          await page.locator("[data-ag-start]").click();
        }
        await play(page, game);
      }
      await page.locator("[data-ag-campaign-map]").click();
      await page.locator("[data-ag-campaign-copy]").getByText(
        game.journey.missions + " / " + (game.journey.missions + 4) + " màn đã hoàn thành", { exact: false }
      ).waitFor();
      console.log("PASS lưu, tải lại, tiếp tục và hoàn thành " + game.journey.missions + " màn/chế độ · nhóm " + game.genreNumber);
    }

    for (const id of ["mines", "futsal-match", "station-detective", "pottery-wheel"]) {
      await open(page, CATALOG.find(game => game.id === id));
      await page.locator("[data-ag-start]").click();
      await page.locator("[data-ag-pause]").click();
      assert.ok(await page.locator("[data-ag-curtain]").isVisible());
      await page.locator("[data-ag-start]").click();
      await fit(page, id + " hồi quy");
    }
    console.log("PASS 4 game cũ · bắt đầu/tạm dừng/tiếp tục");
  } finally { await context.close(); }
}

async function enterVoyage(page, game, route) {
  await open(page, game);
  await page.locator("[data-ag-voyage]").click();
  await page.waitForFunction(id => atlasQAController.getState()?.id === id &&
    atlasQAController.getState()?.voyage?.id === "voyage-signal", game.id);
  await page.locator("[data-ag-start]").click();
  await page.locator('[data-ag-story-choice="voyage-' + route + '"]').click();
  const state = await page.evaluate(() => atlasQAController.getState());
  assert.equal(state.voyage.route, route, game.id);
  assert.equal(state.voyage.phase, "play", game.id);
  return state;
}

async function checkVoyages(browser, origin) {
  const parallelism = 5;
  const results = [];
  const batches = Array.from({ length: parallelism }, (_, index) => CATALOG.filter((_, row) => row % parallelism === index));
  const checks = await Promise.allSettled(batches.map(async games => {
    const context = await browser.newContext({ viewport: { width: 1300, height: 950 }, serviceWorkers: "block", reducedMotion: "reduce" });
    try {
      const page = await guest(context, origin);
      for (const [index, game] of games.entries()) {
        const route = index % 2 ? "beacon" : "harbor";
        try {
          await enterVoyage(page, game, route);
          await page.locator("[data-ag-pause]").click();
          assert.ok(await page.locator("[data-ag-curtain]").isVisible());
          results.push({ id: game.id, route, passed: true });
          console.log("PASS", game.id, route);
        } catch (error) {
          results.push({ id: game.id, route, passed: false, error: error.message });
          console.error("FAIL", game.id, error.message.split("\n")[0]);
        }
      }
    } finally { await context.close(); }
  }));
  fs.writeFileSync(path.join(output, "nghiem-thu-609.json"), JSON.stringify({ count: results.length, results }, null, 2));
  const crashed = checks.find(check => check.status === "rejected");
  if (crashed) throw crashed.reason;
  assert.equal(results.length, CATALOG.length);
  assert.deepEqual(results.filter(row => !row.passed), []);
}

async function checkVoyagePreview(browser, origin) {
  const state = page => page.evaluate(() => atlasQAController.getState());
  const race = CATALOG.find(game => game.id === "atlas-race-gravel-climb");
  const rpg = CATALOG.find(game => game.id === "party-river");
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block", reducedMotion: "reduce" });
  try {
    const page = await guest(context, origin);
    await open(page, race);
    await page.locator("[data-ag-start]").click();
    await page.locator("[data-ag-canvas]").screenshot({ path: path.join(output, "duong-dua-2-5d.png"), animations: "disabled" });
    const before = await state(page);
    await page.locator('[aria-label="Chế độ hình ảnh"]').selectOption("3d");
    await page.waitForFunction(() => document.querySelector(".all-game").dataset.renderer === "3d");
    assert.deepEqual(await state(page), before);
    await page.locator(".ag-canvas-3d").screenshot({ path: path.join(output, "duong-dua-3d.png"), animations: "disabled" });
    await page.locator('[data-ag-view-turn="1"]').click();
    assert.deepEqual(await state(page), before);
    const priorLane = await page.evaluate(() => atlasQAController.getViewInfo().vehicleX);
    await page.locator('[data-ag-engine-action="lane-2"]').click();
    assert.notEqual(await page.evaluate(() => atlasQAController.getViewInfo().vehicleX), priorLane);
    assert.ok((await page.evaluate(() => atlasQAController.getViewInfo())).geometries <= 8);
    const beforeLoss = await state(page);
    await page.evaluate(() => {
      const canvas = document.querySelector(".ag-canvas-3d");
      window.qaLoss = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
      window.qaLoss.loseContext();
    });
    await page.waitForFunction(() => document.querySelector(".all-game").dataset.renderer === "2.5d");
    assert.deepEqual(await state(page), beforeLoss);
    await page.locator("[data-ag-start]").click();
    await page.locator('[data-ag-engine-action="coast"]').click();
    assert.equal((await state(page)).leg, 1);
    await page.locator('[aria-label="Chế độ hình ảnh"]').selectOption("2d");
    await fit(page, "Đường đua");
    console.log("PASS góc nhìn 2.5D và 3D WebGL2, đổi camera, điều khiển và phục hồi");

    await open(page, rpg);
    const oldSave = await page.evaluate(async id => {
      const base = HHAllGameAtlasMotion.games[id], spec = base.campaign, mission = spec.missions[0];
      const engine = HHAllGameCampaignCore.createEngine(spec, base, mission.id);
      const snapshot = engine.step(engine.create(), { type: "command", id: "ally" });
      const progress = HHAllGameCampaignCore.normalizeProgress(spec, null);
      const store = HHAllGameCampaignStore.create();
      try {
        const saved = await store.saveProgress(atlasQAOwner, id, progress);
        const checkpoint = await store.saveCheckpoint(atlasQAOwner, id, mission.id, 1, snapshot);
        return { ok: saved.ok && checkpoint.ok, snapshot, progress };
      } finally { store.close(); }
    }, rpg.id);
    assert.ok(oldSave.ok);
    await page.locator('.ag-topbar a[href="#/all-game"]').click();
    await page.locator('[data-ag-collection="resume"]').click();
    await page.locator('[data-ag-card="party-river"] .ag-play-link').click();
    await page.waitForFunction(() => atlasQAController.getState()?.campaign?.contentVersion === 2);
    const restoredOld = await state(page);
    assert.deepEqual(restoredOld, { ...oldSave.snapshot, campaign: { ...oldSave.snapshot.campaign, contentVersion: 2 } });
    await page.locator(".ag-campaign-storage").getByText("Đã lưu cập nhật trên thiết bị.", { exact: true }).waitFor();
    const staleWrite = await page.evaluate(async ({ id, progress }) => {
      const store = HHAllGameCampaignStore.create();
      try { return await store.saveProgress(atlasQAOwner, id, progress); } finally { store.close(); }
    }, { id: rpg.id, progress: oldSave.progress });
    assert.equal(staleWrite.ok, false);
    console.log("PASS chuyển bản lưu v1 và ngăn tab cũ ghi đè tiến trình v2");

    await enterVoyage(page, rpg, "beacon");
    await page.locator(".ag-story").screenshot({ path: path.join(output, "cau-chuyen-rpg.png"), animations: "disabled" });
    await play(page, rpg);
    await page.locator("[data-ag-campaign-next]").click();
    await page.locator("[data-ag-start]").click();
    await play(page, rpg, { stopAtIntermission: true });
    await page.locator("[data-ag-pause]").click();
    await page.locator(".ag-campaign-storage").getByText("Đã lưu cập nhật trên thiết bị.", { exact: true }).waitFor();
    const saved = await state(page);
    assert.equal(saved.voyage.phase, "between");
    await page.reload({ waitUntil: "domcontentloaded" });
    await open(page, rpg);
    await page.locator("[data-ag-voyage]").click();
    await page.waitForFunction(() => atlasQAController.getState()?.voyage?.phase === "between");
    assert.deepEqual(await state(page), saved);
    await page.locator("[data-ag-start]").click();
    await play(page, rpg);
    for (let i = 0; i < 2; i++) {
      await page.locator("[data-ag-campaign-next]").click();
      await page.locator("[data-ag-start]").click();
      await play(page, rpg);
    }
    assert.match(await page.locator("[data-ag-curtain-copy]").innerText(), /Đường theo đèn hiệu/);
    await page.locator("[data-ag-campaign-map]").click();
    const chapter = page.locator("[data-voyage-chapter]");
    assert.equal(await chapter.locator("[data-ag-mission-id]").count(), 4);
    assert.equal(await chapter.getByText("Chơi lại", { exact: true }).count(), 4);
    await chapter.screenshot({ path: path.join(output, "chuong-moi.png"), animations: "disabled" });
    console.log("PASS nhánh RPG, chuyển chặng, lưu, tải lại và kết thúc");
  } finally { await context.close(); }

  const mobile = await browser.newContext({
    viewport: { width: 375, height: 900 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block"
  });
  try {
    await mobile.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...options) {
        return name.startsWith("webgl") ? null : get.call(this, name, ...options);
      };
    });
    const page = await guest(mobile, origin);
    await open(page, race);
    await page.locator('[aria-label="Chế độ hình ảnh"]').selectOption("3d");
    await page.locator(".ag-view-controls output").getByText(/chưa mở được 3D/).waitFor();
    assert.equal(await page.locator(".all-game").getAttribute("data-renderer"), "2.5d");
    await page.locator("[data-ag-start]").tap();
    await page.locator('[data-ag-engine-action="lane-0"]').tap();
    assert.equal((await state(page)).lane, 0);
    await page.locator("[data-ag-canvas]").scrollIntoViewIfNeeded();
    await fit(page, "Đường đua 375px");
    await page.screenshot({ path: path.join(output, "duong-dua-375.png"), animations: "disabled" });
  } finally { await mobile.close(); }
  console.log("PASS điều khiển chạm 375px");
}

async function recordVideo(browser, origin) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }, serviceWorkers: "block",
    recordVideo: { dir: path.join(root, ".study-local/all-game-atlas-video"), size: { width: 1152, height: 720 } }
  });
  let recording;
  try {
    const page = await guest(context, origin);
    recording = page.video();
    await page.locator(".ag-grid").scrollIntoViewIfNeeded();
    await page.waitForTimeout(1800);
    for (const genre of [1, 13, 19, 23]) {
      const game = selected.find(game => game.genreNumber === genre);
      if (!game) continue;
      await open(page, game);
      await page.locator("[data-ag-stage]").scrollIntoViewIfNeeded();
      await page.waitForTimeout(650);
      await page.locator("[data-ag-start]").click();
      await play(page, game, { capture: true, paced: true });
      await page.waitForTimeout(1000);
    }
  } finally { await context.close(); }
  if (recording) await recording.saveAs(path.join(output, "gioi-thieu-all-game.webm"));
}

function report(rows) {
  const design = new Map(["motion", "strategy", "play"].flatMap(name =>
    require("../all-game-atlas-" + name + ".js").designs).map(game => [game.id, game]));
  const clean = value => String(value ?? "").replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ");
  const ordered = rows.slice().sort((a, b) => a.genreNumber - b.genreNumber);
  fs.writeFileSync(path.join(output, "nghiem-thu.json"), JSON.stringify({ legacy: 209, total: CATALOG.length, rows: ordered }, null, 2));
  const lines = [
    "# Nghiệm thu All Game",
    "",
    ordered.filter(row => row.passed).length + "/" + ordered.length + " game được mở qua route thật trong phiên khách Chromium và đi đến chiến thắng qua điều khiển của game.",
    "",
    "Mỗi lượt dùng thao tác DOM do bộ kiểm thử thực hiện. Chất lượng nhịp chơi và mức độ yêu thích chưa được đo bằng người chơi thực.",
    "",
    "| Đợt | Nhóm | Game | Route | Mục tiêu | Số màn / chế độ | Thao tác | Điểm cuối | Kết quả |",
    "|---:|---|---|---|---|---|---:|---:|---|",
    ...ordered.map(game => "| " + [
      game.wave, game.genre, game.title, game.route, design.get(game.id).success, game.length,
      game.inputs, game.score, game.passed ? "Đạt" : game.error
    ].map(clean).join(" | ") + " |"),
    ""
  ];
  fs.writeFileSync(path.join(output, "nghiem-thu.md"), lines.join("\n"));
}

async function main() {
  assert.ok(selected.length > 0, "Tạo registry trước khi kiểm thử");
  fs.mkdirSync(output, { recursive: true });
  const server = http.createServer(serve);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const rows = [];
  let browser;
  try {
    browser = await chromium.launch(launchOptions);
    if (process.argv.includes("--posters")) { await posters(browser, origin); return; }
    if (process.argv.includes("--layout")) { await checkLibrary(browser, origin); await checkPublic(browser, origin); return; }
    if (process.argv.includes("--campaigns")) { await checkCampaigns(browser, origin); return; }
    if (process.argv.includes("--video")) { await recordVideo(browser, origin); return; }
    if (process.argv.includes("--voyages")) { await checkVoyages(browser, origin); return; }
    if (process.argv.includes("--voyage-preview")) { await checkVoyagePreview(browser, origin); return; }
    const parallelism = requestedPack || requestedWave ? 1 : 4;
    const batches = Array.from({ length: parallelism }, (_, index) => selected.filter((_, item) => item % parallelism === index));
    const batchResults = await Promise.allSettled(batches.map(games => browserBatch(browser, origin, games, rows)));
    for (const result of batchResults) if (result.status === "rejected") throw result.reason;
    assert.equal(rows.length, selected.length);
    assert.equal(rows.filter(row => !row.passed).length, 0);
  } finally {
    if (rows.length) report(rows);
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
