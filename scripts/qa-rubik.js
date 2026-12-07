"use strict";

// HH_QA_BASE_URL points to a hosted copy or the local static server.
// Only the guest flow is exercised. Account and consent writes are isolated.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require(process.env.HH_QA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.HH_QA_BASE_URL || "http://127.0.0.1:3000");
const output = path.resolve(process.env.HH_QA_OUTPUT || "artifacts/rubik");
fs.mkdirSync(output, { recursive: true });

const browserOptions = {
  headless: true,
  ...(process.env.HH_QA_CHROMIUM ? { executablePath: process.env.HH_QA_CHROMIUM } : { channel: "chromium" }),
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-background-networking"]
};

async function isolateRequests(context) {
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin.origin && ["GET", "HEAD", "OPTIONS"].includes(route.request().method())) return route.continue();
    if (url.origin === origin.origin && url.pathname.startsWith("/api/")) return route.fulfill({ status: 200, json: { ok: true } });
    return route.abort();
  });
}

function site(route = "") {
  const url = new URL(origin);
  if (url.hostname === "127.0.0.1") url.searchParams.set("api", "local");
  url.hash = route;
  return url.href;
}

async function guest(page) {
  await page.locator("body.auth-locked:not(.hh-surface-pending) .spiral-card").waitFor();
  if (await page.locator("[data-banner-refuse]").isVisible()) await page.locator("[data-banner-refuse]").click();
  await page.locator("[data-auth-guest]").click();
  await page.locator("body.auth-unlocked:not(.hh-surface-pending)").waitFor();
  if (await page.locator("[data-banner-refuse]").isVisible()) await page.locator("[data-banner-refuse]").click();
}

async function go(page, route, selector) {
  if (new URL(page.url()).hash !== "#" + route) {
    const previous = await page.$(".rb");
    try {
      await page.evaluate((value) => { location.hash = value; }, route);
      if (previous) await page.waitForFunction((workspace) => !workspace.isConnected, previous);
    } finally {
      await previous?.dispose();
    }
  }
  await page.locator(selector).first().waitFor();
}

async function openFromSidebar(page) {
  const toggle = page.locator('[data-sidebar-section-toggle="entertainment"]');
  if (!(await toggle.isVisible()) || await page.locator("body").evaluate((body) => body.classList.contains("app-sidebar-collapsed"))) {
    await page.locator(".app-header [data-shell-toggle]").click();
  }
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
  const target = page.locator('#sidebar-section-entertainment [data-app-route="/rubik"]');
  assert.equal(await target.count(), 1);
  await target.click();
  await page.locator(".rb-hero").waitFor();
}

async function clip(video) {
  await video.scrollIntoViewIfNeeded();
  const result = await video.evaluate(async (node) => {
    let timeout;
    try {
      await Promise.race([
        node.play(),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Timed out starting " + node.currentSrc)), 12000); })
      ]);
      return { width: node.videoWidth, duration: node.duration, played: node.currentTime };
    } finally {
      clearTimeout(timeout);
      node.pause();
    }
  });
  assert.ok(result.width >= 160 && result.duration > 1);
  return result;
}

async function noOverflow(page) {
  const dimensions = await page.locator(".rb").evaluate((node) => [node.clientWidth, node.scrollWidth]);
  assert.ok(dimensions[1] <= dimensions[0] + 1, "Rubik workspace overflow " + dimensions);
}

async function dragCube(page, stage, volume, mobile) {
  await stage.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await stage.click({ trial: true });
  const bounds = await stage.boundingBox();
  assert.ok(bounds?.width > 48 && bounds.height > 48);
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  const route = page.url();
  const before = await volume.evaluate((element) => element.style.transform);
  if (mobile) {
    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (const offset of [12, 28, 42]) {
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + offset, y: y + 8 }] });
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally {
      await session.detach();
    }
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 42, y + 8, { steps: 4 });
    await page.mouse.up();
  }
  assert.notEqual(await volume.evaluate((element) => element.style.transform), before, "drag must rotate the live cube");
  assert.equal(page.url(), route, "drag on a card must not open another route");
  assert.equal(await page.evaluate(() => getSelection()?.toString() || ""), "", "drag must not select card text");
  assert.equal(await page.locator(".rb-dialog[open]").count(), 0, "drag must keep the cube inline");
}

async function hero(page, mobile) {
  const hero = page.locator(".rb-hero");
  const model = hero.locator("[data-rb-hero-model]");
  const stage = model.locator(".rubik-cube-stage");
  await stage.waitFor();
  assert.equal(await model.locator(".rubik-cube-cell").count(), 54);
  const colors = await model.locator(".rubik-cube-cell").evaluateAll((stickers) =>
    [4, 22, 31].map((i) => stickers[i].dataset.color));
  assert.deepEqual(colors, ["D", "B", "U"], "3×3 starts with yellow above, blue in front and white below");
  for (const label of ["Bắt đầu học", "Tra công thức", "Luyện tập"]) {
    const link = hero.getByRole("link", { name: label, exact: true });
    await link.waitFor();
    const bounds = await link.boundingBox();
    assert.ok(bounds?.height >= 44, label + " needs a 44px touch target");
  }
  await dragCube(page, stage, model.locator(".rubik-cube-volume"), mobile);
}

async function galleryCapture(page, mobile) {
  const grid = page.locator("[data-rb-results]");
  const first = grid.locator("[data-rb-case-model]").first();
  await first.scrollIntoViewIfNeeded();
  await first.locator(".rubik-cube-stage").waitFor();
  await first.evaluate((node) => node.closest(".rb-case-card").scrollIntoView({ block: "center", behavior: "instant" }));
  await page.screenshot({ path: path.join(output, mobile ? "thu-vien-mobile.png" : "thu-vien-desktop.png") });
  if (mobile) return;
  const previous = await page.locator("body").getAttribute("data-app-theme");
  const root = page.locator(".rb");
  const color = () => root.evaluate((node) => getComputedStyle(node).getPropertyValue("--rb-text").trim());
  const dark = await color();
  await page.locator("body").evaluate((node) => { node.dataset.appTheme = "light"; });
  try {
    assert.notEqual(await color(), dark, "the light theme must update Rubik text tokens");
    await noOverflow(page);
    await page.screenshot({ path: path.join(output, "thu-vien-giao-dien-sang.png") });
  } finally {
    await page.locator("body").evaluate((node, value) => {
      if (value === null) node.removeAttribute("data-app-theme");
      else node.dataset.appTheme = value;
    }, previous);
  }
}

async function restoreGallery(page) {
  const filter = page.locator("[data-filter='query']");
  await filter.fill("OLL");
  const tile = page.locator(".rb-case-card").last();
  const title = tile.locator(".rb-case");
  await title.scrollIntoViewIfNeeded();
  const id = await tile.locator("[data-rb-case-model]").getAttribute("data-rb-case-model");
  const expectedTop = (await tile.boundingBox()).y;
  assert.ok(expectedTop > 0 && expectedTop < await page.evaluate(() => innerHeight));
  await title.click();
  await page.locator("[data-rb-library-back]").click();
  await filter.waitFor();
  assert.equal(await filter.inputValue(), "OLL");
  assert.equal(await page.locator("[data-filter='group']").inputValue(), "oll");
  await page.waitForFunction(({ id, expectedTop }) => {
    const model = document.querySelector('[data-rb-case-model="' + id + '"]');
    return model && Math.abs(model.closest(".rb-case-card").getBoundingClientRect().y - expectedTop) < 48;
  }, { id, expectedTop });
}

const timelineStep = (player, index) => player.locator("[data-player-step='" + index + "']");

async function observeTurn(stage, action) {
  await stage.evaluate((root) => {
    root.qaPhases = [];
    root.qaTurnObserver = new MutationObserver(() => {
      const phase = root.dataset.turnPhase;
      if (phase) root.qaPhases.push({ phase, targets: root.querySelectorAll(".rb-turn-target").length });
    });
    root.qaTurnObserver.observe(root, { attributeFilter: ["data-turn-phase"] });
  });
  try {
    await action();
    await stage.page().waitForFunction((selector) => !document.querySelector(selector)?.dataset.turnPhase, "[data-rb-case-player] .rubik-cube-stage");
    return await stage.evaluate((root) => root.qaPhases);
  } finally {
    await stage.evaluate((root) => {
      root.qaTurnObserver.disconnect();
      delete root.qaTurnObserver;
      delete root.qaPhases;
    });
  }
}

async function playback(page, mobile) {
  const player = page.locator("[data-rb-case-player]");
  const stage = player.locator(".rubik-cube-stage");
  const volume = stage.locator(".rubik-cube-volume");
  const snapshot = () => stage.locator(".rubik-cube-cell").evaluateAll((cells) => cells.map((cell) => cell.dataset.color).join(""));
  const camera = () => volume.evaluate((node) => node.style.transform);
  await timelineStep(player, 0).waitFor();
  const home = await camera();
  const initial = await snapshot();
  await dragCube(page, stage, volume, mobile);
  const rotated = await camera();
  assert.notEqual(home, rotated);
  await timelineStep(player, 3).click();
  assert.equal(await timelineStep(player, 3).getAttribute("aria-current"), "step");
  const third = await snapshot();
  assert.notEqual(third, initial, "seeking must change the rendered Rubik state");
  await player.locator("[data-player='back']").click();
  assert.equal(await timelineStep(player, 2).getAttribute("aria-current"), "step");
  assert.notEqual(await snapshot(), third);
  assert.equal(await camera(), rotated, "stepping through the formula must keep the user's view");

  const phases = await observeTurn(stage, async () => {
    await player.locator("[data-player='next']").click();
    await timelineStep(player, 3).and(player.locator("[aria-current='step']")).waitFor();
  });
  if (mobile) assert.ok(!phases.some(({ phase }) => phase === "moving"), "reduced motion suppresses animated turns");
  else {
    assert.ok(phases.some(({ phase, targets }) => phase === "prepare" && targets > 0), "highlight the turning layer before moving it");
    assert.ok(phases.some(({ phase }) => phase === "moving"), "animate the turning layer");
  }
  assert.equal(await snapshot(), third, "one animated step must end at the same state as seeking");
  assert.equal(await camera(), rotated);
  await player.locator("[data-player='camera']").click();
  assert.equal(await camera(), home);
  await timelineStep(player, 0).click();
  assert.equal(await snapshot(), initial);
  const speed = player.locator("[data-player-speed]");
  await speed.selectOption("0.5");
  assert.equal(await speed.inputValue(), "0.5");
  const play = player.locator("[data-player='play']");
  await play.click();
  await timelineStep(player, 1).and(player.locator("[aria-current='step']")).waitFor();
  await play.click();
  assert.match(await play.textContent(), /Phát/u);
  await timelineStep(player, 0).click();
  assert.equal(await snapshot(), initial);
}

async function formulaGallery(page, mobile) {
  await go(page, "/rubik/cong-thuc?group=basic", "select[data-filter='group']");
  assert.equal(await page.locator("select[data-filter='group']").inputValue(), "basic");
  const cards = page.locator(".rb-case-card");
  const count = await cards.count();
  assert.ok(count >= 6, "the beginner formula gallery should show its published cases");
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    await card.locator("[data-rb-case-model] .rubik-cube-stage").waitFor();
    assert.equal(await card.locator("[data-rb-case-model] .rubik-cube-cell").count(), 54, "beginner card must show its inline 3×3 cube");
  }
  await noOverflow(page);

  await page.locator("[data-filter='group']").selectOption("oll");
  await galleryCapture(page, mobile);
  await restoreGallery(page);
  await page.locator("[data-filter='query']").fill("OLL 27");
  const model = page.locator("[data-rb-case-model='oll-27']");
  await model.scrollIntoViewIfNeeded();
  await model.locator(".rubik-cube-stage").waitFor();
  const ollCamera = await model.locator(".rubik-cube-volume").evaluate((node) => node.style.transform);
  const card = cards.filter({ has: model });
  await card.locator("[data-rb-card-status]").waitFor();
  await dragCube(page, model.locator(".rubik-cube-stage"), model.locator(".rubik-cube-volume"), mobile);
  await card.screenshot({ path: path.join(output, mobile ? "inline-oll27-mobile.png" : "inline-oll27-desktop.png") });
  await card.locator(".rb-case[href$='/oll-27']").click();
  await playback(page, mobile);
  await timelineStep(page.locator("[data-rb-case-player]"), 1).click();
  return ollCamera;
}

const progressKey = "hh.rubik.v1.guest";
const sessionCase = "[data-trainer-body][data-rb-session-case]";
const progress = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "{}"), progressKey);

async function checkQuickLinks(page) {
  for (const mode of ["recognize", "recall", "turn"]) {
    const link = "[data-rb-practice-mode='" + mode + "']";
    await go(page, "/rubik/cong-thuc/oll-27", link);
    const destination = await page.locator(link).getAttribute("href");
    assert.ok(destination.includes("case=oll-27"), destination);
    assert.ok(destination.includes("mode=" + mode), destination);
    await page.locator(link).click();
    const challenge = page.locator("[data-trainer-body]");
    if (mode === "recognize") {
      await challenge.locator("[data-answer]").first().waitFor();
      assert.ok((await challenge.locator("[data-answer='OLL 27']").count()) === 1, "the chosen recognition case should have OLL 27 as a possible answer");
      assert.equal(await challenge.locator(".rubik-cube-cell").count(), 54);
    } else if (mode === "recall") {
      await challenge.locator("[data-recall]").waitFor();
      assert.match(await challenge.locator("h3").innerText(), /OLL 27/);
      assert.equal(await challenge.locator(".rubik-cube-cell").count(), 54);
    } else {
      await challenge.locator("[data-turn-practice] .rubik-cube-stage").waitFor();
      assert.equal(await challenge.locator("[data-turn-practice] .rubik-cube-cell").count(), 54);
      assert.match(await challenge.locator("h3").innerText(), /OLL 27/);
    }
    assert.equal(await page.locator("[data-exercise]").inputValue(), mode);
    await noOverflow(page);
  }
}

async function expectCase(page, id) {
  const card = page.locator(sessionCase);
  if (id) await page.locator(sessionCase + '[data-rb-session-case="' + id + '"]').waitFor();
  else await card.waitFor();
  await card.locator(".rubik-cube-stage").waitFor();
  const selected = await card.getAttribute("data-rb-session-case");
  if (id) assert.equal(selected, id);
  assert.equal(await card.locator(".rubik-cube-cell").count(), 54);
  return selected;
}

async function expectSession(page, expected) {
  await page.waitForFunction(({ key, expected }) => {
    const record = JSON.parse(localStorage.getItem(key) || "{}").sessions?.["3x3x3"];
    return JSON.stringify(record?.results) === JSON.stringify(expected);
  }, { key: progressKey, expected });
  return (await progress(page)).sessions["3x3x3"];
}

async function checkScheduledReview(page) {
  const schedule = page.locator("[data-rb-schedule-review]");
  const status = page.locator("[data-rb-case-review]");
  await go(page, "/rubik/cong-thuc/oll-27", "[data-rb-schedule-review]");
  assert.equal(await status.textContent(), "Chưa có lịch ôn");
  await schedule.click();
  await status.filter({ hasText: "Đến hạn ôn" }).waitFor();
  assert.equal(await schedule.getAttribute("aria-disabled"), "true");
  assert.equal(await schedule.textContent(), "Đã xếp lịch ôn");
  const queued = (await progress(page)).reviews["oll-27"];
  assert.ok(queued.due > 0 && queued.due <= Date.now());
  assert.equal(queued.correct + queued.wrong, 0, "scheduling alone must not grade the case");

  await go(page, "/rubik/cong-thuc?group=oll", "[data-rb-session-launch]");
  const launch = page.locator("[data-rb-session-launch]");
  assert.equal(await launch.textContent(), "Ôn bộ OLL");
  const href = await launch.getAttribute("href");
  const route = href.slice(1);
  const params = new URLSearchParams(route.split("?")[1]);
  assert.equal(params.get("group"), "oll");
  assert.ok(params.get("start"), "a library launch has a unique token");
  await launch.click();
  await expectCase(page, "oll-27");
  const first = await expectSession(page, []);
  assert.equal(first.group, "oll");
  assert.equal(first.launch, params.get("start"));
  for (const id of first.ids) {
    await expectCase(page, id);
    await page.locator("[data-rb-session-skip]").click();
  }
  const expected = first.ids.map(() => "skipped");
  const completed = await expectSession(page, expected);
  await page.locator("[data-rb-session-summary]").waitFor();

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("[data-rb-session-summary]").waitFor();
  assert.deepEqual(await expectSession(page, expected), completed, "reload must not restart a completed launch");
  await go(page, "/rubik/cong-thuc?group=oll", "[data-rb-session-launch]");
  await go(page, route, "[data-rb-session-summary]");
  assert.deepEqual(await expectSession(page, expected), completed, "returning to the same link must keep its results");
  await noOverflow(page);
}

async function checkSession(page, mobile) {
  await page.evaluate((key) => {
    const now = Date.now();
    const row = (due, wrong, extra) => ({ due, wrong, correct: 0, streak: 0, ...extra });
    const reviews = {
      "oll-27": row(now - 7200000, 5),
      "oll-28": row(now - 3600000, 3),
      "oll-29": row(now + 3600000, 10),
      "oll-30": row(0, 0, { favorite: true })
    };
    localStorage.setItem(key, JSON.stringify({ version: 1, reviews, last: {}, lessons: {}, records: [] }));
  }, progressKey);

  // Both entry points are real links so the normal router and profile storage are exercised.
  if (mobile) {
    await go(page, "/rubik", "[data-rb-session-launch]");
  } else {
    await go(page, "/rubik/tien-trinh", "[data-rb-review-dashboard]");
  }
  const launch = page.locator("[data-rb-session-launch]").filter({ visible: true }).first();
  await launch.waitFor();
  assert.match(await launch.getAttribute("href"), /[?&]session=due(?:&|$)/);
  await launch.click();

  await expectCase(page, "oll-27");
  const start = await expectSession(page, []);
  assert.ok(start.ids.length >= 2 && start.ids.length <= 5, "finite session size: " + start.ids);
  assert.equal(new Set(start.ids).size, start.ids.length, "queue cannot repeat cases");
  assert.deepEqual(start.ids.slice(0, 2), ["oll-27", "oll-28"], "due cases first");
  assert.ok(!start.ids.includes("oll-29"), "future review must not fill the unseen slots");
  assert.match(await page.locator("[data-rb-session-position]").innerText(), /1/);
  const body = page.locator("[data-trainer-body]");
  const answer = body.locator("[data-answer]").filter({ hasText: /^OLL 27$/ });
  await answer.waitFor();
  await answer.click();
  await page.locator("[data-trainer-feedback][data-result='correct']").waitFor();
  const graded = await expectSession(page, ["correct"]);
  const firstRecord = (await progress(page)).reviews["oll-27"];
  assert.equal(graded.index, 1);
  assert.equal(firstRecord.correct, 1, "grade exactly once");
  assert.ok(firstRecord.due > Date.now(), "successful review reschedules the due date");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expectCase(page, "oll-28");
  const current = await expectSession(page, ["correct"]);
  assert.equal(current.index, 1, "reload resumes after the graded case");
  assert.deepEqual(current.ids, start.ids);
  assert.equal((await progress(page)).reviews["oll-27"].correct, 1, "reload must not grade the first case again");

  const wrong = await body.locator("[data-answer]").evaluateAll((buttons, expected) =>
    buttons.find((button) => button.dataset.answer !== expected)?.dataset.answer, "OLL 28");
  assert.ok(wrong && wrong !== "OLL 28");
  await body.getByRole("button", { name: wrong, exact: true }).click();
  await page.locator("[data-trainer-feedback][data-result='incorrect']").waitFor();
  await expectSession(page, ["correct", "incorrect"]);
  assert.equal((await progress(page)).reviews["oll-28"].wrong, 4);
  await page.locator("[data-new-exercise]").click();

  const results = ["correct", "incorrect"];
  for (const id of start.ids.slice(2)) {
    await expectCase(page, id);
    const before = (await progress(page)).reviews[id];
    await page.locator("[data-rb-session-skip]").click();
    results.push("skipped");
    await expectSession(page, results);
    const after = (await progress(page)).reviews[id];
    assert.ok(after.lastSkipped >= (before?.lastSkipped ?? 0) && after.lastSkipped > 0, "record the skip for the review queue");
    for (const field of ["correct", "wrong", "streak", "due"]) {
      assert.equal(after[field] ?? 0, before?.[field] ?? 0, "skipping must not change " + field);
    }
  }
  const summary = page.locator("[data-rb-session-summary]");
  await summary.waitFor();
  const summaryText = await summary.innerText();
  assert.match(summaryText, /đúng/i);
  assert.match(summaryText, /sai|chưa đúng/i);
  if (results.length > 2) assert.match(summaryText, /bỏ qua/i);
  await noOverflow(page);

  const retry = page.locator("[data-rb-session-retry]");
  await retry.click();
  await expectCase(page, "oll-28");
  const retried = await expectSession(page, []);
  assert.deepEqual(retried.ids, start.ids.slice(1), "retry queue contains incorrect and skipped cases without replaying the correct one");
}

async function checkLoop(page, variant) {
  const route = variant ? "/rubik/cong-thuc/clock-back" : "/rubik/cong-thuc/oll-27";
  const root = page.locator("[data-rb-case-player]");
  const stage = root.locator(variant ? ".rb-variant-stage" : ".rubik-cube-stage");
  const caster = root.locator(variant ? ".rb-variant-scene" : ".rubik-cube-volume");
  await go(page, route, "[data-rb-case-player]");
  await stage.waitFor();
  await root.locator(".rb-loop summary").click();
  const capture = () => caster.evaluate((node) => node.style.transform);
  const original = await capture();
  await stage.press("ArrowRight");
  const adjusted = await capture();
  assert.notEqual(adjusted, original);
  const start = variant ? 2 : 3;
  const end = start + 1;
  await root.locator("[data-rb-loop-start]").selectOption(String(start));
  await root.locator("[data-rb-loop-end]").selectOption(String(end));
  await root.locator("[data-player-speed]").selectOption("1.5");
  const enabled = root.locator("[data-rb-loop-toggle]");
  await enabled.check();
  assert.equal(Number(await root.locator("[data-player-step][aria-current=step]").getAttribute("data-player-step")), start - 1);
  await root.evaluate((player) => {
    const trace = [];
    player.qaTrace = trace;
    player.qaLoop = new MutationObserver(() => {
      const button = player.querySelector("[data-player-step][aria-current='step']");
      const current = Number(button?.dataset.playerStep);
      if (Number.isFinite(current) && trace.at(-1) !== current) trace.push(current);
    });
    player.qaLoop.observe(player, { attributes: true, subtree: true, attributeFilter: ["aria-current"] });
  });
  const play = root.locator("[data-player=play]");
  try {
    await play.press("Space");
    await page.waitForFunction(({ end }) => document.querySelector("[data-rb-case-player]").qaTrace.filter((step) => step === end).length >= 2, { end });
    await play.press("Space");
    const trace = await root.evaluate((player) => player.qaTrace);
    assert.ok(trace.every((step) => step >= start - 1 && step <= end), "playback left loop: " + trace);
    assert.deepEqual(trace.filter((step) => step !== start - 1).slice(0, 4), [start, end, start, end]);
    assert.equal(await capture(), adjusted, "loop must preserve the user camera");
    assert.equal(await play.getAttribute("aria-pressed"), "false");
    const pausedAt = await root.locator("[data-player-step][aria-current=step]").getAttribute("data-player-step");
    // Remain paused for longer than one turn at the selected 1.5× speed.
    await page.waitForTimeout(850);
    assert.equal(await root.locator("[data-player-step][aria-current=step]").getAttribute("data-player-step"), pausedAt);
    await root.locator("[data-player-step='0']").click();
    assert.equal(Number(await root.locator("[data-player-step][aria-current=step]").getAttribute("data-player-step")), 0, "manual seek outside the loop remains available");
    await play.press("Space");
    await root.locator("[data-rb-loop-end]").selectOption(String(start));
    assert.equal(await play.getAttribute("aria-pressed"), "true", "editing the range preserves playback");
    await enabled.uncheck();
    assert.equal(await play.getAttribute("aria-pressed"), "true", "disabling the loop continues regular playback");
    await page.waitForFunction((end) => Number(document.querySelector("[data-rb-case-player] [data-player-step][aria-current='step']")?.dataset.playerStep) > end, start);
    if (await play.getAttribute("aria-pressed") === "true") await play.press("Space");
    assert.equal(await capture(), adjusted, "manual seek and replay must preserve camera");
    await noOverflow(page);
  } finally {
    await root.evaluate((player) => {
      player.qaLoop.disconnect();
      delete player.qaLoop;
      delete player.qaTrace;
    });
  }
}

async function f2lGallery(page, ollCamera) {
  const model = page.locator("[data-rb-case-model='f2l-1']");
  await go(page, "/rubik/cong-thuc?group=f2l", "[data-rb-case-model='f2l-1']");
  await model.scrollIntoViewIfNeeded();
  const stage = model.locator(".rubik-cube-stage");
  await stage.waitFor();
  const f2lCamera = await model.locator(".rubik-cube-volume").evaluate((node) => node.style.transform);
  assert.notEqual(f2lCamera, ollCamera, "F2L and OLL need different recognition views");
  await model.locator("..").locator(".rb-case").click();
  const player = page.locator("[data-rb-case-player]");
  await timelineStep(player, 3).click();
  assert.equal(await timelineStep(player, 3).getAttribute("aria-current"), "step");
  await noOverflow(page);
}

async function cubeSizesGallery(page) {
  for (const [puzzle, id] of [
    ["2x2x2", "ortega-sune"], ["4x4x4", "parity4-oll"], ["5x5x5", "wings-5-2"],
    ["6x6x6", "wings-6-2"], ["7x7x7", "wings-7-2"], ["8x8x8", "large-8-center-cycle"],
    ["9x9x9", "large-9-center-cycle"], ["mirror", "mirror-align-top"]
  ]) {
    const target = "[data-rb-case-model='" + id + "']";
    await go(page, "/rubik/cong-thuc?puzzle=" + puzzle, target);
    const stage = page.locator(target);
    await stage.scrollIntoViewIfNeeded();
    await stage.locator(".rubik-cube-stage").waitFor();
    const tileSize = puzzle === "mirror" ? 3 : Number(puzzle[0]);
    const stickers = puzzle === "mirror" ? ".rubik-mirror-cell[data-color]" : ".rubik-cube-cell";
    assert.equal(await stage.locator(stickers).count(), 6 * tileSize ** 2, puzzle + " has six recognized faces");
  }
}

async function variantGallery(page, mobile) {
  for (const [puzzle, id] of [["pyraminx", "py-tip"], ["megaminx", "minx-eo-1"], ["skewb", "skewb-sledge"]]) {
    const target = "[data-rb-case-model='" + id + "']";
    await go(page, "/rubik/cong-thuc?puzzle=" + puzzle, target);
    await page.locator(target).scrollIntoViewIfNeeded();
    await page.waitForFunction((selector) => {
      const player = document.querySelector(selector + " twisty-player");
      const wrapper = player?.shadow?.querySelector("twisty-3d-scene-wrapper");
      const vantage = wrapper?.shadow?.querySelector("twisty-3d-vantage");
      const canvas = vantage?.shadow?.querySelector("canvas");
      const bounds = canvas?.getBoundingClientRect();
      return bounds?.width > 64 && bounds.height > 64 && canvas.width > 64 && canvas.height > 64;
    }, target);
  }

  for (const [puzzle, id, part] of [
    ["square1", "sq1-cut-right", ".rb-variant-square-plane"],
    ["clock", "clock-ur", ".rb-variant-clock-face"]
  ]) {
    const target = "[data-rb-case-model='" + id + "']";
    await go(page, "/rubik/cong-thuc?puzzle=" + puzzle, target);
    const model = page.locator(target);
    await model.scrollIntoViewIfNeeded();
    await model.locator(part).first().waitFor();
    await dragCube(page, model.locator(".rb-variant-stage"), model.locator(".rb-variant-scene"), mobile);
    await noOverflow(page);
  }
}

async function variantTurns(page) {
  const player = page.locator("[data-rb-case-player]");
  const firstFace = player.locator(".rb-variant-clock-face").first();
  await go(page, "/rubik/cong-thuc/clock-back", "[data-rb-case-player] .rb-variant-clock-face");
  const side = await firstFace.getAttribute("data-clock-side");
  await player.locator("[data-player-speed]").selectOption("1.5");
  await player.locator("[data-player='next']").click();
  await page.waitForFunction((before) =>
    document.querySelector("[data-rb-case-player] .rb-variant-clock-face")?.dataset.clockSide !== before, side);
  const hands = () => firstFace.locator(".rb-variant-dial").evaluateAll((dials) => dials.map((dial) => dial.dataset.hour).join(","));
  const beforeTurn = await hands();
  await timelineStep(player, 2).click();
  assert.notEqual(await hands(), beforeTurn, "Clock hands need to reflect the selected move");
  await player.locator("[data-player='reset']").click();
  assert.equal(await firstFace.getAttribute("data-clock-side"), side);

  await go(page, "/rubik/cong-thuc/sq1-cut-right", "[data-rb-case-player] .rb-variant-stage");
  const square = player.locator(".rb-variant-stage");
  const beforeCut = await square.getAttribute("aria-label");
  await player.locator("[data-player='next']").click();
  await timelineStep(player, 1).and(player.locator("[aria-current='step']")).waitFor();
  await player.locator("[data-player='next']").click();
  await timelineStep(player, 2).and(player.locator("[aria-current='step']")).waitFor();
  await page.waitForFunction((before) => {
    const label = document.querySelector("[data-rb-case-player] .rb-variant-stage")?.getAttribute("aria-label");
    return label && label !== before && label.includes("Lát giữa đang thẳng");
  }, beforeCut);
  await noOverflow(page);
}

async function innerLayer9x9(page) {
  await go(page, "/rubik/mo-phong?puzzle=9x9x9", ".rb-board .rubik-cube-cell");
  assert.equal(await page.locator("select[data-rb-puzzle]").inputValue(), "9x9x9");
  const snapshot = (cells) => cells.map((cell) => cell.dataset.color).join("");
  const stickers = ".rb-board .rubik-cube-cell";
  assert.equal(await page.locator(stickers).count(), 486);
  const initial = await page.locator(stickers).evaluateAll(snapshot);
  await page.locator(".rb-move-controls > summary").click();
  await page.locator("[data-rb-move-kind]").selectOption("inner");
  await page.locator("[data-rb-move-face]").selectOption("R");
  await page.locator("[data-rb-move-depth]").selectOption("8");
  await page.locator("[data-move='8R']").click();
  assert.match(await page.locator(".rb-player-status").textContent(), /1 nước/);
  await page.waitForFunction(({ stickers, initial }) => !document.querySelector(".rubik-cube-turn") &&
    [...document.querySelectorAll(stickers)].map((cell) => cell.dataset.color).join("") !== initial, { stickers, initial });
  await page.locator("[data-player='back']").click();
  await page.waitForFunction(({ stickers, initial }) => !document.querySelector(".rb-board [data-turn-phase]") &&
    [...document.querySelectorAll(stickers)].map((cell) => cell.dataset.color).join("") === initial, { stickers, initial });
  await noOverflow(page);
}

async function check(browser, mobile) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 375, height: 812 } : { width: 1440, height: 960 }, hasTouch: mobile, isMobile: mobile,
    reducedMotion: mobile ? "reduce" : "no-preference", serviceWorkers: "block"
  });
  try {
    await isolateRequests(context);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(site(), { waitUntil: "domcontentloaded" });
    await guest(page);
    await openFromSidebar(page);
    await page.waitForTimeout(1100); // The shell finishes its own route transition.
    await noOverflow(page);
    await hero(page, mobile);
    await page.screenshot({ path: path.join(output, mobile ? "mobile.png" : "desktop.png") });
    await page.locator(".rb-hero").getByRole("link", { name: "Bắt đầu học", exact: true }).click();
    await page.locator(".rb h2").filter({ hasText: "đọc ký hiệu" }).waitFor();
    await page.locator("[data-rb-compare] figure").first().waitFor();
    assert.equal(await page.locator("[data-rb-compare] figure").count(), 2);
    assert.deepEqual(await page.locator("[data-rb-compare] .rb-turn-arrow").allTextContents(), ["↻", "↺"]);
    await page.locator(".rb-step-stills summary").click();
    assert.equal(await page.locator(".rb-step-stills[open] figure").count(), 2);
    await clip(page.locator(".rb video").first());
    assert.equal(await page.locator('.rb video track[srclang="vi"]').count(), 1);
    await page.locator(".rb video").scrollIntoViewIfNeeded();
    await page.locator("[data-rb-video]").click();
    const original = await page.locator(".rb-video a[href*='youtube.com/watch']").getAttribute("href");
    const embedded = new URL(await page.locator(".rb iframe").getAttribute("src"));
    assert.equal(embedded.origin, "https://www.youtube-nocookie.com");
    assert.equal(embedded.pathname, "/embed/" + new URL(original).searchParams.get("v"));
    await page.locator("[data-rb-compare-move]").first().click();
    await page.locator(".rb [data-player='next']").click();
    await page.locator(".rb [aria-current='step']").waitFor();
    await page.locator("[data-rb-complete]").click();
    await page.locator("[data-rb-live]").filter({ hasText: "Đã lưu" }).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("[data-rb-complete][aria-pressed='true']").waitFor();
    await page.locator("[data-rb-compare] .rb-net").first().waitFor();
    await noOverflow(page);
    await page.screenshot({ path: path.join(output, mobile ? "lesson-mobile.png" : "lesson-desktop.png") });

    const ollCamera = await formulaGallery(page, mobile);
    await page.locator("[data-rb-case-compare] .rb-net").first().waitFor();
    await page.locator("[data-rb-enlarge]").first().click();
    await page.locator(".rb-dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("[data-rb-favorite]").click();
    await page.locator("[data-rb-review]").selectOption("known");
    await page.locator("[data-rb-local-clip]").click();
    await clip(page.locator(".rb video"));
    await page.locator("[data-rb-variant]").selectOption("1");
    assert.match(await page.locator("[data-rb-formula]").textContent(), /y'/);

    await f2lGallery(page, ollCamera);
    if (!mobile) await cubeSizesGallery(page);
    await variantGallery(page, mobile);
    await variantTurns(page);
    await innerLayer9x9(page);

    await go(page, "/rubik/mo-phong?puzzle=mirror", "[data-player='mode']");
    assert.match(await page.locator(".rb select[data-rb-puzzle] option:checked").textContent(), /Mirror/);
    await page.locator(".rb [data-move='R']").click();
    assert.match(await page.locator(".rb-player-status").textContent(), /1 nước/);
    await page.locator(".rb [data-player='back']").click();
    assert.match(await page.locator(".rb-player-status").textContent(), /đã về trạng thái giải/);
    await page.locator(".rb [data-player='mode']").click();
    assert.match(await page.locator(".rb [data-player='mode']").textContent(), /3D/);

    await go(page, "/rubik/giai-khoi", "[data-tile]");
    await page.getByRole("button", { name: "Tìm lời giải" }).click();
    assert.match(await page.locator("[data-solver-note]").textContent(), /chưa tô/);
    await page.locator("[data-fill]").click();
    await page.locator("[data-palette='U']").click();
    await page.locator("[data-tile='9']").click();
    await page.getByRole("button", { name: "Tìm lời giải" }).click();
    await page.locator("[data-solver-note]").filter({ hasText: /màu|không hợp lệ/ }).waitFor();
    await page.locator("[data-which]").selectOption("scramble");
    await page.locator("[data-scramble-form] textarea").fill("R U2 F' L D2 B");
    await page.getByRole("button", { name: "Tìm lời giải" }).click();
    await page.locator("[data-solver-note]").filter({ hasText: "Đã kiểm tra lời giải" }).waitFor({ timeout: 40000 });
    const solverPlayer = page.locator("[data-rb-solver-player]");
    await solverPlayer.locator(".rb-board").waitFor();
    await solverPlayer.locator('[data-rb-solve-mode="timeline"]').click();
    await noOverflow(page);
    const solverTimeline = solverPlayer.locator(".rb-token-list");
    const solutionEnd = solverTimeline.locator("[data-player-step]").last();
    await timelineStep(solverPlayer, 0).press("End");
    assert.equal(await solutionEnd.getAttribute("aria-current"), "step");
    const track = await solverTimeline.evaluate(({ clientWidth, scrollWidth, scrollLeft }) => ({ clientWidth, scrollWidth, scrollLeft }));
    if (track.scrollWidth > track.clientWidth + 1) assert.ok(track.scrollLeft > 0, "long solver timeline scrolls to its final move");
    assert.ok(await solverPlayer.locator(".rubik-cube-cell").evaluateAll((cells) => {
      const colors = cells.map((cell) => cell.dataset.color);
      return colors.length === 54 && [0, 9, 18, 27, 36, 45].every((start) =>
        colors.slice(start, start + 9).every((color) => color === colors[start]));
    }), "seeking to the final move solves all six faces");
    await noOverflow(page);

    await go(page, "/rubik/luyen-tap", "[data-answer]");
    await page.locator("[data-answer]").first().click();
    await page.locator("[data-trainer-feedback]").filter({ hasText: /Đúng|Chưa đúng/ }).waitFor();
    await page.locator("[data-rb-answer-review] figure").first().waitFor();

    await go(page, "/rubik/cong-thuc/mirror-align-top", "[data-rb-case-compare] img");
    const compare = page.locator("[data-rb-case-compare]");
    await compare.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const stills = [...document.querySelectorAll("[data-rb-case-compare] img")];
      return stills.length === 2 && stills.every((image) => image.complete && image.naturalWidth >= 320);
    });
    await page.locator("[data-rb-enlarge]").first().click();
    await page.locator(".rb-dialog[open] img").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("[data-rb-local-clip]").click();
    await clip(page.locator(".rb video"));
    await page.screenshot({ path: path.join(output, mobile ? "mirror-mobile.png" : "mirror-desktop.png") });

    await go(page, "/rubik/cong-thuc/py-tip", "[data-rb-case-compare] img");
    await page.getByRole("link", { name: "Tự xoay ca này" }).click();
    await page.locator('[data-turn-practice] [data-special-move="u"]').click();
    await page.locator("[data-trainer-feedback][data-result=correct]").waitFor();
    assert.match(await page.locator("[data-rb-tally]").textContent(), /1\/1/);
    await page.locator("[data-rb-demo]").click();
    await page.locator("[data-rb-review-player] twisty-player").waitFor();
    await page.locator("[data-exercise]").selectOption("recall");
    await page.locator("[data-recall]").fill("u u u u");
    await page.locator("[data-recall]").press("Enter");
    await page.locator("[data-trainer-feedback][data-result=correct]").waitFor();
    assert.match(await page.locator("[data-rb-tally]").textContent(), /2\/2/);
    await page.locator("[data-recall]").press("Enter");
    await noOverflow(page);

    await go(page, "/rubik/luyen-tap?puzzle=square1&case=sq1-cut-right", "[data-turn-practice] [data-special-move]");
    await page.locator('[data-turn-practice] [data-special-move="/"]').click();
    await page.locator("[data-turn-practice] .rb-player-status").filter({ hasText: "chắn đường cắt" }).waitFor();
    await page.locator('[data-turn-practice] [data-special-move="(-1,0)"]').click();
    await page.locator('[data-turn-practice] [data-special-move="/"]').click();
    await page.locator("[data-trainer-feedback][data-result=correct]").waitFor();
    await page.locator("[data-exercise]").selectOption("recall");
    await page.locator("[data-recall]").fill("(-1,0) / / /");
    await page.locator("[data-recall]").press("Enter");
    await page.locator("[data-trainer-feedback][data-result=correct]").waitFor();
    assert.match(await page.locator("[data-rb-tally]").textContent(), /2\/2/);

    await go(page, "/rubik/luyen-tap?puzzle=4x4x4&case=parity4-pll", "[data-turn-practice] [data-move='2R2']");
    assert.ok(await page.locator("[data-turn-practice] [data-move='Uw2']").isVisible());

    await go(page, "/rubik/dong-ho", "[data-clock]");
    await page.waitForFunction(() => !document.querySelector(".rb [data-start]").disabled);
    await page.locator("[data-clock]").focus();
    await page.keyboard.press("Space");
    await page.locator("[data-start]").filter({ hasText: "Dừng và lưu" }).waitFor();
    await page.waitForTimeout(280);
    await page.keyboard.press("Space");
    await page.locator(".rb-timer-list li").first().waitFor();
    await page.locator("[data-penalty]").selectOption("+2");
    assert.ok(parseFloat((await page.locator(".rb-timer-list strong").textContent()).replace(",", ".")) >= 2);

    await go(page, "/rubik/tien-trinh", ".rb-coverage");
    await page.locator(".rb").getByRole("link", { name: "OLL 27" }).waitFor();
    assert.equal(await page.locator(".rb-coverage").count(), 14);
    for (const name of ["Rubik 8×8", "Rubik 9×9"]) {
      assert.equal(await page.locator(".rb-coverage > summary").filter({ hasText: name }).count(), 1);
    }
    await noOverflow(page);
    assert.deepEqual(errors, []);
    console.log("PASS", mobile ? "mobile 375px, cảm ứng giả lập, giảm chuyển động" : "desktop", "trang tổng quan 3D, khôi phục bộ lọc và cuộn, OLL/F2L, chọn nước và đổi góc, Square-1/Clock, lớp trong 9×9, bài học, bộ giải, luyện tập, đồng hồ, tiến trình");
  } finally {
    await context.close();
  }
}

async function compactLayout(context, name) {
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(site("/rubik/cong-thuc?group=oll"), { waitUntil: "domcontentloaded" });
  await guest(page);
  await page.locator("[data-filter='query']").fill("OLL 27");
  const card = page.locator(".rb-case-card").filter({ has: page.locator("[data-rb-case-model='oll-27']") });
  await card.scrollIntoViewIfNeeded();
  await card.locator(".rubik-cube-stage").press("ArrowRight");
  await noOverflow(page);
  await card.locator(".rb-case").click();

  const player = page.locator("[data-rb-case-player]");
  const visual = page.locator(".rb-case-study .rb-visual");
  const comparison = page.locator("[data-rb-case-compare]");
  assert.ok((await visual.boundingBox()).y < (await comparison.boundingBox()).y, "show the player above recognition diagrams in compact layouts");
  const next = player.locator("[data-player='next']");
  await next.waitFor();
  assert.ok((await next.boundingBox()).height >= 44);
  await timelineStep(player, 2).press("Enter");
  assert.equal(await timelineStep(player, 2).getAttribute("aria-current"), "step");
  await noOverflow(page);
  await player.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, name + ".png") });
  assert.deepEqual(errors, []);
}

async function tablet(browser) {
  const context = await browser.newContext({
    viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, serviceWorkers: "block"
  });
  try {
    await isolateRequests(context);
    await compactLayout(context, "tablet-820");
    console.log("PASS tablet 820px, điều khiển bàn phím, bố cục mô hình và không tràn ngang");
  } finally {
    await context.close();
  }
}

async function chromiumZoom(runLayout = compactLayout) {
  const temporary = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(temporary, "hh-rubik-qa-zoom-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      ...browserOptions, args: [...browserOptions.args, "--window-size=1440,960"], viewport: null, serviceWorkers: "block"
    });
    const options = await context.newPage();
    await options.goto("chrome://settings/appearance", { waitUntil: "domcontentloaded" });
    await options.waitForFunction(() => Boolean(window.chrome?.settingsPrivate));
    const nativeRatio = await options.evaluate(() => devicePixelRatio);
    await options.evaluate(() => chrome.settingsPrivate.setDefaultZoom(2));
    await options.close();
    await isolateRequests(context);
    await runLayout(context, "zoom-200");
    const page = context.pages().at(-1);
    const zoomedRatio = await page.evaluate(() => devicePixelRatio);
    assert.equal(Math.round(100 * zoomedRatio / nativeRatio), 200, "use browser zoom, not a narrowed window alone");
    console.log("PASS Chromium zoom thật 200%, thao tác 3D và bố cục không tràn ngang");
  } finally {
    if (context) await context.close();
    const resolved = fs.realpathSync(profile);
    if (path.dirname(resolved) === temporary && path.basename(resolved).startsWith("hh-rubik-qa-zoom-")) {
      fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

async function recordGuide(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 }, serviceWorkers: "block",
    recordVideo: { dir: path.join(output, "recordings"), size: { width: 1280, height: 900 } }
  });
  let video;
  try {
    await isolateRequests(context);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    video = page.video();
    await page.goto(site("/rubik/cong-thuc/oll-27"), { waitUntil: "domcontentloaded" });
    await guest(page);
    const player = page.locator("[data-rb-case-player]");
    await timelineStep(player, 0).waitFor();
    await player.scrollIntoViewIfNeeded();
    const stage = player.locator(".rubik-cube-stage");
    await page.waitForTimeout(600);
    await dragCube(page, stage, stage.locator(".rubik-cube-volume"), false);
    await page.waitForTimeout(600);
    await player.locator("[data-player='play']").click();
    await timelineStep(player, 4).and(player.locator("[aria-current='step']")).waitFor();
    await player.locator("[data-player='play']").click();
    await page.waitForTimeout(700);
    await player.locator("[data-player='camera']").click();
    await timelineStep(player, 0).click();
    await page.waitForTimeout(450);
  } finally {
    await context.close();
  }
  if (video) {
    await video.saveAs(path.join(output, "keo-xoay-va-phat-oll-27.webm"));
    await video.delete();
  }
}

async function checkReviewAndLoops(browser, mobile) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 375, height: 812 } : { width: 1440, height: 960 }, hasTouch: mobile, isMobile: mobile,
    reducedMotion: mobile ? "reduce" : "no-preference", serviceWorkers: "block"
  });
  try {
    await isolateRequests(context);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(site("/rubik"), { waitUntil: "domcontentloaded" });
    await guest(page);
    await checkQuickLinks(page);
    await checkScheduledReview(page);
    await checkSession(page, mobile);
    await checkLoop(page, false);
    if (!mobile) await checkLoop(page, true);
    assert.deepEqual(errors, []);
    console.log("PASS", mobile ? "mobile 375px reduced motion" : "desktop",
      "practice modes, persistent review, A/B keyboard playback and contained layout");
  } finally {
    await context.close();
  }
}

const coachLesson = "/rubik/hoc/notation";
const coachPlayer = "[data-rb-step-player]";
const coachStage = ".rubik-cube-stage";
const rightSticker = "[data-rb-sticker-face='F'][data-rb-sticker-row='1'][data-rb-sticker-column='2']";

async function openCoach(context) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(20000);
  await page.goto(site(coachLesson + "?step=exercise"), { waitUntil: "domcontentloaded" });
  await guest(page);
  await page.locator(coachPlayer + " " + coachStage).waitFor();
  return { page, errors };
}

async function visibleCenter(locator) {
  await locator.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const bounds = await locator.boundingBox();
  assert.ok(bounds && bounds.width > 0 && bounds.height > 0, "visible movement target");
  const x = Math.round(bounds.x + bounds.width / 2);
  const y = Math.round(bounds.y + bounds.height / 2);
  assert.ok(await locator.evaluate((node, point) => node.contains(document.elementFromPoint(point.x, point.y)), { x, y }),
    "physical pointer starts over the selected sticker");
  return { x, y };
}

async function moveLayer(page, mobile, { cancel = false, pause = 0, distance = 60 } = {}) {
  const player = page.locator(coachPlayer);
  const stage = player.locator(coachStage);
  const { x, y } = await visibleCenter(stage.locator(rightSticker));
  const follow = [4, Math.round(distance / 2), distance];
  const touch = mobile ? await page.context().newCDPSession(page) : null;
  let pointer = false;
  try {
    if (touch) await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
    }
    pointer = true;
    for (const offset of follow) {
      if (touch) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + offset }] });
      else await page.mouse.move(x, y + offset, { steps: 3 });
    }
    if (distance > 10) {
      assert.equal(await stage.getAttribute("data-rb-drag-move"), "R'", "right-column downward gesture previews R'");
      await stage.locator(".rubik-drag-arrow").waitFor();
      assert.ok(await stage.locator(".rb-gesture-target").count() > 0, "turning layer feedback");
    } else assert.equal(await stage.getAttribute("data-rb-drag-move"), null, "short press has no candidate");
    if (pause) await page.waitForTimeout(pause);
    if (cancel && !touch) {
      await page.keyboard.press("Escape");
      assert.equal(await stage.getAttribute("data-rb-drag-move"), null, "Esc clears preview before release");
    }
    if (touch) await touch.send("Input.dispatchTouchEvent", { type: cancel ? "touchCancel" : "touchEnd", touchPoints: [] });
    else await page.mouse.up();
    pointer = false;
  } finally {
    if (pointer && touch) await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }).catch(() => {});
    if (pointer && !touch) await page.mouse.up().catch(() => {});
    if (touch) await touch.detach();
  }
}

function cubeSignature(stage) {
  return stage.locator("[data-rb-sticker-face]").evaluateAll((slots) => slots.map((slot) => {
    const { rbStickerFace, rbStickerRow, rbStickerColumn } = slot.dataset;
    return rbStickerFace + rbStickerRow + rbStickerColumn + ":" + slot.querySelector(".rubik-cube-cell")?.dataset.color;
  }).sort().join(" "));
}

async function frameCoach(stage) {
  await stage.evaluate((node) => {
    node.scrollIntoView({ block: "center", behavior: "instant" });
    const minimum = window.innerWidth <= 430 ? 100 : 150;
    const shift = node.getBoundingClientRect().top - minimum;
    if (shift <= 0) return;
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (/auto|scroll|overlay/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) {
        parent.scrollBy({ top: shift, behavior: "instant" });
        return;
      }
    }
    window.scrollBy({ top: shift, behavior: "instant" });
  });
}

async function coachExercise(page, mobile, { screenshot, record = false } = {}) {
  const player = page.locator(coachPlayer);
  const stage = player.locator(coachStage);
  const guide = player.locator("[data-rb-guidance-status]");
  const initial = await cubeSignature(stage);
  assert.equal(await stage.locator(".rubik-cube-cell").count(), 54);
  await dragCube(page, stage, stage.locator(".rubik-cube-volume"), mobile);
  assert.equal(await cubeSignature(stage), initial, "orbit keeps every sticker's color");
  await player.locator("[data-player='camera']").click();
  await player.locator('[data-move="U"]').click();
  await guide.locator("xpath=self::*[@data-state='off-track']").waitFor();
  await player.locator("[data-player='back']").click();
  await guide.locator("xpath=self::*[@data-state='aligned']").waitFor();
  await page.waitForFunction((node) => !node.dataset.turnPhase, await stage.elementHandle());
  assert.equal(await cubeSignature(stage), initial, "Hoàn tác restores the initial position");

  const target = player.locator("[data-player='target']");
  await target.click();
  await player.locator("[data-rb-target-preview] .rb-net").waitFor();
  await target.click();
  await player.locator("[data-rb-input-mode='turn']").click();
  await player.locator("[data-player='hint']").click();
  await player.locator(".rb-guidance[data-hint-level='1']").waitFor();
  assert.ok(await stage.locator(".rb-hint-target").count() > 0, "level 1 highlights the relevant layer");
  if (screenshot || record) await frameCoach(stage);
  if (screenshot) {
    await noOverflow(page);
    await page.screenshot({ path: path.join(output, screenshot + ".png") });
  }
  if (record) await page.waitForTimeout(600);
  await player.locator("[data-player='hint']").click();
  await player.locator(".rb-guidance[data-hint-level='2']").waitFor();
  if (record) await page.waitForTimeout(500);
  await player.locator("[data-player='hint']").click();
  await player.locator(".rb-guidance[data-hint-level='3']").waitFor();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).lessonHints["notation--exercise"] === 3);
  await page.waitForTimeout(1100);
  assert.equal(await cubeSignature(stage), initial, "animated hint returns to the same canonical cube");

  if (!record) {
    await moveLayer(page, mobile, { distance: 5 });
    assert.equal(await cubeSignature(stage), initial);
    await moveLayer(page, mobile, { cancel: true });
    assert.equal(await cubeSignature(stage), initial, "canceled layer drag is not committed");
  }
  await moveLayer(page, mobile, { pause: record ? 650 : 0 });
  await guide.locator("xpath=self::*[@data-state='done']").waitFor();
  await page.locator("[data-rb-step-passed]").waitFor();
  assert.equal(await page.locator("[data-rb-complete]").getAttribute("aria-pressed"), "true");
  await page.waitForFunction((node) => !node.dataset.turnPhase, await stage.elementHandle());
  assert.notEqual(await cubeSignature(stage), initial, "full gesture changed the physical cube once");
  await noOverflow(page);
  if (record) await page.waitForTimeout(1000);
}

async function coachStudies(page, mobile) {
  await go(page, "/rubik/hoc?puzzle=3x3x3", ".rb-stage-card");
  assert.equal(await page.locator(".rb-stage-card").count(), 5);
  await go(page, coachLesson, coachPlayer + " [data-player='hint']");
  await page.getByText("Lần trước đã dùng gợi ý mức 3", {exact:false}).waitFor();
  const step = page.locator("[data-rb-step-practice]").last();
  const index = await step.getAttribute("data-rb-step-practice");
  await step.click();
  await go(page, "/rubik", ".rb-hero");
  await go(page, coachLesson, "[data-rb-step-practice][aria-pressed='true']");
  assert.equal(await page.locator("[data-rb-step-practice][aria-pressed='true']").getAttribute("data-rb-step-practice"), index);

  await go(page, "/rubik/hoc/white-cross", "[data-rb-step-practice='0']");
  await page.locator("[data-rb-step-practice='0']").click();
  const player = page.locator(coachPlayer);
  for (const face of ["F", "F"]) await player.locator('[data-move="' + face + '"]').click();
  await page.locator("[data-rb-step-passed]").waitFor();
  await go(page, "/rubik/hoc/4x4-reduction?step=exercise", coachPlayer + " " + coachStage);
  assert.equal(await page.locator(coachPlayer + " .rubik-cube-cell").count(), 96);
  await page.locator(coachPlayer + ' [data-move="2R\'"]').click();
  await page.locator("[data-rb-step-passed]").waitFor();
  if (!mobile) {
    await go(page, "/rubik/hoc/square1-align-cut?step=exercise", coachPlayer + " [data-player='hint']");
    await page.locator(coachPlayer + " [data-player='hint']").click();
    await page.locator(coachPlayer + " .rb-guidance[data-hint-level='1']").waitFor();
    await page.getByRole("button", { name: "(-1,0)", exact: true }).click();
    await page.getByRole("button", { name: "/", exact: true }).click();
    await page.locator("[data-rb-step-passed]").waitFor();
  }
  await noOverflow(page);
}

async function coachPlanAndLoop(page) {
  await go(page, "/rubik/cong-thuc/oll-27", ".rb-loop summary");
  const player = page.locator("[data-rb-case-player]");
  await player.locator(".rb-loop summary").click();
  await player.locator("[data-rb-loop-start]").selectOption("2");
  await player.locator("[data-rb-loop-end]").selectOption("3");
  await player.locator("[data-rb-loop-save]").click();
  await page.locator("[data-rb-favorite]").click();
  await go(page, "/rubik/luyen-tap?puzzle=3x3x3", "[data-rb-review-plan]");
  const form = page.locator("[data-rb-review-plan]");
  assert.deepEqual(await form.locator("[name=queue] option").evaluateAll((options) => options.map((option) => option.value)),
    ["due", "misses", "skips", "favorite"]);
  await form.locator("[name=queue]").selectOption("favorite");
  await form.locator("[name=count]").selectOption("3");
  await form.getByRole("button", { name: "Bắt đầu buổi ôn" }).click();
  await page.locator("[data-rb-session-case='oll-27']").waitFor();
  await page.getByRole("button", { name: "OLL 27", exact: true }).click();
  await page.locator("[data-trainer-feedback][data-result='correct']").waitFor();
  await go(page, "/rubik/tien-trinh", "[data-rb-practice-chart]");
  const graph = page.locator("[data-rb-practice-chart]");
  assert.match(await graph.locator("[data-rb-chart-total]").textContent(), /1 lượt · 100%/);
  await graph.locator("[data-rb-chart-puzzle]").selectOption("2x2x2");
  assert.match(await graph.locator("[data-rb-chart-total]").textContent(), /Chưa có lượt luyện/);
  await page.getByRole("link", { name: "Luyện đoạn", exact: true }).click();
  await player.locator(".rb-loop[data-rb-loop-active]").waitFor();
  assert.equal(await player.locator("[data-rb-loop-start]").inputValue(), "2");
  assert.equal(await player.locator("[data-rb-loop-end]").inputValue(), "3");
  await noOverflow(page);
}

async function coachViewport(browser, width, { mobile = false, comprehensive = false, record = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 812 : 960 }, hasTouch: mobile, isMobile: mobile,
    reducedMotion: mobile ? "reduce" : "no-preference", serviceWorkers: "block",
    ...(record ? { recordVideo: { dir: path.join(output, "recordings"), size: { width:1280,height:960 } } } : {})
  });
  let video;
  try {
    await isolateRequests(context);
    const { page, errors } = await openCoach(context);
    if (record) video = page.video();
    await coachExercise(page, mobile, { screenshot: record ? undefined : "huong-dan-" + width, record });
    if (comprehensive) {
      await coachStudies(page, mobile);
      await coachPlanAndLoop(page);
    }
    assert.deepEqual(errors, []);
    console.log("PASS Rubik guided " + width + "px" + (mobile ? " touch/reduced motion" : ""));
  } finally { await context.close(); }
  if (video) {
    await video.saveAs(path.join(output, "keo-lop-va-goi-y.webm"));
    await video.delete();
  }
}

async function coachZoom(context) {
  const { page, errors } = await openCoach(context);
  await coachExercise(page, false, { screenshot:"huong-dan-zoom-200" });
  assert.deepEqual(errors, []);
}

const SCAN_SEQUENCE = ["F", "R", "B", "L", "U", "D"];
const SCAN_COLORS = { U: "#f8d825", R: "#ce232d", F: "#285dcc", D: "#ecece6", L: "#f58725", B: "#23a662" };
const SCAN_SCRAMBLE = "R U F2 L D' B R2";

async function prepareScanCamera(context, cells) {
  await context.addInitScript(({ fixture }) => {
    window.qaCameraAttempts = 0;
    window.qaCameraTracks = [];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 360;
    const context = canvas.getContext("2d");
    const makeFrame = (colors) => {
      const c = context.canvas;
      context.fillStyle = "#111319";
      context.fillRect(0, 0, c.width, c.height);
      colors.forEach((color, index) => {
        context.fillStyle = color;
        context.fillRect(index % 3 * 120 + 4, Math.floor(index / 3) * 120 + 4, 112, 112);
      });
    };
    let nextFrame = fixture;
    window.qaSetCameraFace = (colors) => { nextFrame = colors; };
    navigator.mediaDevices.getUserMedia = async ({ audio, video }) => {
      if (audio || !video) throw new Error("Unexpected capture scope");
      window.qaCameraAttempts += 1;
      if (window.qaCameraAttempts === 1) throw new DOMException("Test permission denied", "NotAllowedError");
      const stream = canvas.captureStream(12);
      makeFrame(nextFrame);
      window.qaCameraTracks.push(...stream.getTracks());
      return stream;
    };
  }, { fixture: cells.map((code) => SCAN_COLORS[code]) });
}

async function scanPhoto(page, cells, options = {}, selector = "scan") {
  const png = await page.evaluate(({ colors, dimIndex, ambiguousIndex }) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 360;
    const context = canvas.getContext("2d");
    context.fillStyle = "#111319";
    context.fillRect(0, 0, 360, 360);
    colors.forEach((color, index) => {
      context.fillStyle = index === dimIndex ? "#1c1d25" : index === ambiguousIndex ? "#dc6426" : color;
      context.fillRect(index % 3 * 120 + 4, Math.floor(index / 3) * 120 + 4, 112, 112);
    });
    return canvas.toDataURL("image/png").split(",")[1];
  }, { colors: cells.map((code) => SCAN_COLORS[code]), ...options });
  await page.locator("[data-rb-" + selector + "-photo]").setInputFiles({
    name: "rubik-face.png", mimeType: "image/png", buffer: Buffer.from(png, "base64")
  });
  await page.locator(selector === "solver" ? "[data-rb-scan-image]" : "[data-rb-" + selector + "-image]").waitFor();
}

function scanSticker(page, index) {
  return page.locator('[data-rb-scan-cell="' + index + '"]');
}

async function scanWorkspace(context, { width, fixture, complete = false, capture = false, release = false } = {}) {
  const engine = await import("../rubik-engine.mjs");
  const scrambled = engine.applyMoves(engine.solvedFaces(3), SCAN_SCRAMBLE, 3);
  const face = (code) => {
    const offset = engine.FACE_ORDER.indexOf(code) * 9;
    return [...scrambled.slice(offset, offset + 9)];
  };
  if (fixture) await prepareScanCamera(context, face("F"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(15000);
  await page.goto(site("/rubik/giai-khoi"), { waitUntil: "domcontentloaded" });
  await guest(page);
  if (release) {
    await page.locator('script[src="performance-loader.js?v=755"]').waitFor({ state: "attached" });
  }
  await go(page, "/rubik/giai-khoi", "[data-rb-open-scan]");
  await page.locator("[data-rb-open-scan]").click();
  const scanner = page.locator(".rb-solver-scanner");
  await scanner.locator("[data-rb-scan-step]").waitFor();
  await noOverflow(page);
  assert.equal(await scanner.locator("[data-rb-scan-face]").count(), 6);
  assert.ok((await scanner.locator("[data-rb-scan-accept-face]").boundingBox()).height >= 44);
  if (fixture) {
    assert.equal(await page.evaluate(() => window.qaCameraAttempts), 0);
    const camera = page.locator("[data-rb-scan-camera]");
    await camera.click();
    await page.waitForFunction(() => /quyền|cho phép/i.test(document.querySelector("[data-rb-scan-media]")?.textContent));
    await camera.click();
    const captureButton = page.locator("[data-rb-scan-capture]");
    await captureButton.click();
    await page.locator("[data-rb-scan-image]").waitFor();
    assert.deepEqual(await scanner.locator("[data-rb-scan-cell]").evaluateAll((tiles) => tiles.map((tile) => tile.dataset.color)), face("F"));
    await go(page, "/rubik", ".rb-hero");
    await page.waitForFunction(() => window.qaCameraTracks.length === 1 && window.qaCameraTracks.every((track) => track.readyState === "ended"));
    await go(page, "/rubik/giai-khoi", "[data-rb-open-scan]");
    await page.locator("[data-rb-open-scan]").click();
    await scanner.locator("[data-rb-scan-step]").waitFor();
  }
  if (width === 375) {
    const theme = await page.locator(".rb").evaluate((root) => {
      const before = getComputedStyle(root).getPropertyValue("--rb-panel").trim();
      document.body.dataset.appTheme = "light";
      return [before, getComputedStyle(root).getPropertyValue("--rb-panel").trim()];
    });
    assert.notEqual(theme[0], theme[1]);
    assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  }
  const accept = scanner.locator("[data-rb-scan-accept-face]");
  for (const [index, code] of SCAN_SEQUENCE.entries()) {
    const cells = face(code);
    if (index === 0) {
      await scanPhoto(page, cells, complete ? { dimIndex: 0, ambiguousIndex: 1 } : {});
      if (complete) {
        assert.equal(await scanSticker(page, 0).getAttribute("data-rb-scan-uncertain"), "");
        assert.equal(await scanSticker(page, 1).getAttribute("data-rb-scan-uncertain"), "");
      }
      if (capture) {
        await scanner.locator("[data-rb-scan-title]").evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
        await page.screenshot({ path: path.join(output, width === 375 ? "quet-mobile.png" : "quet-desktop.png"), animations: "disabled" });
      }
      if (complete) {
        for (const position of [0, 1]) {
          await scanner.locator('[data-rb-scan-color="' + cells[position] + '"]').click();
          await scanSticker(page, position).click();
          assert.equal(await scanSticker(page, position).getAttribute("data-rb-scan-uncertain"), null);
        }
      }
    } else if (complete && code === "R") {
      await scanPhoto(page, [6, 3, 0, 7, 4, 1, 8, 5, 2].map((item) => cells[item]));
    } else {
      await scanPhoto(page, cells);
    }
    if (!complete) {
      await noOverflow(page);
      await scanner.locator("[data-rb-scan-close]").click();
      await scanner.waitFor({ state: "hidden" });
      await go(page, "/rubik/dong-ho", "[data-split-mode]");
      await page.locator("[data-split-mode]").selectOption("cfop");
      await page.locator("[data-split]").waitFor();
      await noOverflow(page);
      assert.deepEqual(errors, []);
      return page;
    }
    await accept.click();
  }
  const confirmation = scanner.locator("[data-rb-scan-confirm]");
  assert.equal(await confirmation.isDisabled(), true, "rotated face must fail physical validation");
  await scanner.locator('[data-rb-scan-edit="R"]').click();
  await scanPhoto(page, face("R"));
  await accept.click();
  await scanner.locator("[data-rb-scan-valid]").waitFor();
  await confirmation.click();
  const hold = page.locator("[data-rb-hold-confirm]");
  await hold.click();
  const player = page.locator("[data-rb-solver-player]");
  await player.locator('[data-rb-solve-mode="timeline"]').click();
  const current = player.locator('[data-player-step][aria-current="step"]');
  await current.waitFor();
  assert.equal(await current.getAttribute("data-player-step"), "0");
  const moves = await player.locator('[data-player-step]:not([data-player-step="0"])').allTextContents();
  assert.equal(engine.applyMoves(scrambled, moves.join(" "), 3), engine.solvedFaces(3));
  assert.ok((await player.locator('[data-player="next"]').boundingBox()).height >= 44);
  await player.locator('[data-player="next"]').click();
  await player.locator('[data-player-step="1"][aria-current="step"]').waitFor();
  await player.locator('[data-player="back"]').click();
  await player.locator('[data-player-step="0"][aria-current="step"]').waitFor();
  await player.locator('[data-player="next"]').click();
  await player.locator('[data-player-step="1"][aria-current="step"]').waitFor();
  await noOverflow(page);
  if (capture && width !== 375) {
    await player.locator("[data-rb-physical-cue]").evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.screenshot({ path: path.join(output, "loi-giai-desktop.png"), animations: "disabled" });
  }
  if (fixture) {
    await player.locator("summary").filter({ hasText: "Lặp đoạn" }).click();
    await player.locator("[data-rb-loop-start]").selectOption("2");
    await player.locator("[data-rb-loop-end]").selectOption("3");
    await player.locator("[data-rb-loop-save]").click();
    const savedLink = page.locator("[data-rb-saved-drill] a");
    await savedLink.waitFor();
    const drillRoute = (await savedLink.getAttribute("href")).replace(/^#/, "");
    const [saved] = await page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveDrills);
    assert.equal(saved.facelets, engine.applyMoves(scrambled, moves[0], 3));
    assert.equal(saved.algorithm, moves.slice(1, 3).join(" "));
    assert.ok(Number.isFinite(saved.camera?.pitch));
    assert.equal(await page.evaluate(() => localStorage.getItem("hh.rubik.v1.guest").includes("data:image")), false);
    const reconcile = page.locator("[data-rb-reconcile]");
    await reconcile.locator("summary").click();
    await reconcile.locator("[data-rb-reconcile-preview] .rb-net").waitFor();
    await reconcile.locator('[name="correction"]').fill(moves[1]);
    await reconcile.locator("[data-rb-reconcile-solve]").click();
    const correctedState = engine.applyMoves(scrambled, moves.slice(0, 2).join(" "), 3);
    await page.waitForFunction((expected) => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession.facelets === expected, correctedState);
    await page.locator("[data-rb-hold-confirm]").waitFor();
    const corrected = await player.locator('[data-player-step]:not([data-player-step="0"])').allTextContents();
    assert.equal(engine.applyMoves(engine.applyMoves(scrambled, moves.slice(0, 2).join(" "), 3), corrected.join(" "), 3), engine.solvedFaces(3));
    await go(page, "/rubik/tien-trinh", ".rb-progress-drills");
    await page.locator(".rb-progress-drills a").click();
    await go(page, drillRoute, "[data-rb-solve-drill-player] [data-move]");
    await page.reload({ waitUntil: "domcontentloaded" });
    const drill = page.locator(".rb-solve-drill");
    await drill.locator("[data-move]").first().waitFor();
    assert.equal(await drill.locator(".rb-notation").textContent(), saved.algorithm);
    for (const move of saved.algorithm.split(" ")) await drill.locator('[data-move="' + move + '"]').click();
    await page.waitForFunction(() => /Đã hoàn thành mục tiêu/.test(document.querySelector("[data-rb-solve-drill-player]").textContent));
  }
  assert.deepEqual(errors, []);
  return page;
}

async function scanViewport(browser, width, options = {}) {
  const { mobile = false, recording = false, ...checks } = options;
  const size = { width, height: width === 375 ? 1020 : 980 };
  const context = await browser.newContext({
    viewport: size, serviceWorkers: "block", isMobile: mobile, hasTouch: mobile,
    ...(width === 375 ? { reducedMotion: "reduce" } : {}),
    ...(recording ? { recordVideo: { dir: path.join(output, "recordings"), size } } : {})
  });
  let video;
  try {
    await isolateRequests(context);
    const page = await scanWorkspace(context, { width, ...checks });
    video = page.video();
    if (checks.complete && !recording) await scanTimer(page, mobile);
    console.log("PASS Rubik scan " + width + "px" + (checks.complete ? " (six faces, correction and 3D solution)" : ""));
  } finally {
    await context.close();
  }
  if (video) {
    await video.saveAs(path.join(output, "quet-va-giai.webm"));
    await video.delete();
  }
}

async function scanTimer(page, mobile = false) {
  await go(page, "/rubik/dong-ho", "[data-split-mode]");
  await page.locator("[data-split-mode]").selectOption("cfop");
  const clock = page.locator("[data-clock]");
  const start = page.locator("[data-start]");
  const split = page.locator("[data-split]");
  if (mobile) await start.tap();
  else await clock.press("Space");
  for (const stage of ["Dấu cộng", "F2L", "OLL", "PLL"]) {
    assert.match(await split.textContent(), new RegExp(stage));
    if (mobile) await split.tap();
    else await clock.press("m");
  }
  await page.locator("[data-split-analysis]").waitFor();
  assert.match(await page.locator("[data-split-analysis]").textContent(), /tự đánh dấu/i);
  const [record] = await page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).records);
  assert.equal(record.method, "cfop");
  assert.equal(record.splitSource, "manual");
  assert.equal(record.splits.length, 4);
  assert.equal(record.splits.at(-1), record.ms);
  assert.ok(record.scramble.length > 5);
  await go(page, "/rubik/dong-ho?puzzle=4x4x4", "[data-clock]");
  assert.equal(await page.locator("[data-split-mode]").count(), 0);
  await noOverflow(page);
}

async function physicalWorkflow(context, { width = 1440, full = false, camera = false, capture = false, live = false } = {}) {
  const engine = await import("../rubik-engine.mjs");
  const turns = await import("../rubik-reconcile.mjs");
  const scrambled = engine.applyMoves(engine.solvedFaces(3), SCAN_SCRAMBLE, 3);
  const stickers = (state, face) => turns.faceStickers(state, face);
  if (camera) await prepareScanCamera(context, stickers(scrambled, "F"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(30000);
  await page.goto(site("/rubik/giai-khoi"), { waitUntil: "domcontentloaded" });
  await guest(page);
  await go(page, "/rubik/giai-khoi", "[data-rb-open-scan]");
  if (live) await page.locator('script[src="performance-loader.js?v=755"]').waitFor({ state: "attached" });
  if (width === 375) {
    const [dark, light] = await page.locator(".rb").evaluate((root) => {
      const dark = getComputedStyle(root).getPropertyValue("--rb-panel").trim();
      document.body.dataset.appTheme = "light";
      return [dark, getComputedStyle(root).getPropertyValue("--rb-panel").trim()];
    });
    assert.notEqual(dark, light);
    assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  }
  const scanner = page.locator(".rb-solver-scanner");
  const accept = scanner.locator("[data-rb-scan-accept-face]");
  if (full) {
    await scanPhoto(page, stickers(scrambled, "F"), {}, "solver");
    await accept.click();
    assert.match(await scanner.locator("[data-rb-scan-progress]").textContent(), /1 \/ 6/);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("[data-rb-resume-draft]").click();
    await scanner.locator('[data-rb-scan-face="R"][aria-current="step"]').waitFor();
    assert.match(await scanner.locator("[data-rb-scan-progress]").textContent(), /1 \/ 6/);
    for (const face of SCAN_SEQUENCE.slice(1)) {
      await scanPhoto(page, stickers(scrambled, face));
      await accept.click();
    }
    await scanner.locator("[data-rb-scan-valid]").waitFor();
    await scanner.locator("[data-rb-scan-confirm]").click();
  } else {
    await page.locator("[data-which]").selectOption("scramble");
    await page.locator("[data-scramble-form] textarea").fill(SCAN_SCRAMBLE);
    await page.getByRole("button", { name: "Tìm lời giải" }).click();
  }
  await page.locator("[data-rb-hold-confirm]").click({ timeout: 48000 });
  const player = page.locator("[data-rb-solver-player]");
  const planned = await player.locator('[data-player-step]:not([data-player-step="0"])').allTextContents();
  assert.equal(engine.applyMoves(scrambled, planned.join(" "), 3), engine.solvedFaces(3));
  const index = planned.findIndex((move) => !move.endsWith("2"));
  assert.ok(index >= 0);
  const position = () => player.locator('[data-player-step][aria-current="step"]').getAttribute("data-player-step");
  const next = player.locator('[data-player="next"]');
  while (Number(await position()) < index) await next.click();
  assert.equal(await next.textContent(), "Đã xoay");
  const previous = engine.applyMoves(scrambled, planned.slice(0, index), 3);
  const model = turns.createTurnComparison(previous, planned[index]);
  const actual = engine.applyMoves(previous, engine.inverseMoves(planned[index], 3), 3);
  const trigger = player.locator("[data-rb-check-trigger]");
  const panel = player.locator("[data-rb-check]");
  const currentFace = () => panel.locator('[data-rb-check-face][aria-current="step"]').getAttribute("data-rb-check-face");
  const observation = panel.locator("[data-rb-check-report]");
  const confirm = panel.locator("[data-rb-check-confirm]");
  const suggested = panel.locator("[data-rb-check-next]");
  const wrongSolve = player.locator("[data-rb-recovery-solve]");
  const undo = player.locator("[data-rb-recovery-undo]");
  const close = panel.locator("[data-rb-check-close]");

  async function readSelected(state, viaCamera, repair = false) {
    const colors = stickers(state, await currentFace());
    if (viaCamera) {
      await panel.locator("[data-rb-check-capture]").click();
      await panel.locator("[data-rb-check-image]").waitFor();
    } else {
      await scanPhoto(page, colors, repair ? { dimIndex: 0 } : {}, "check");
    }
    if (repair) {
      const sticker = panel.locator('[data-rb-check-cell="0"][data-rb-check-uncertain]');
      await sticker.waitFor();
      assert.equal(await confirm.isDisabled(), true);
      await panel.locator('[data-rb-check-color="' + colors[0] + '"]').click();
      await sticker.click();
    }
    assert.deepEqual(await panel.locator("[data-rb-check-cell]").evaluateAll((tiles) => tiles.map((tile) => tile.dataset.color)), colors);
    await confirm.click();
  }

  async function identify(state, viaCamera = false) {
    if (width === 375) await trigger.tap();
    else await trigger.click();
    await panel.waitFor();
    if (viaCamera) {
      const colors = stickers(state, await currentFace());
      await page.evaluate((palette) => window.qaSetCameraFace(palette), colors.map((color) => SCAN_COLORS[color]));
      const cameraButton = panel.locator("[data-rb-check-camera]");
      await cameraButton.click();
      await panel.locator("[data-rb-check-media]").filter({ hasText: /quyền camera chưa được cấp/i }).waitFor();
      await cameraButton.click();
      await panel.locator("[data-rb-check-video]").waitFor();
    }
    await readSelected(state, viaCamera);
    for (let face = 0; face < 5 && !(await wrongSolve.isVisible()); face++) {
      if (!(await suggested.isVisible())) break;
      await suggested.click();
      await readSelected(state, false, viaCamera && face === 0);
    }
    await wrongSolve.waitFor();
    assert.match(await observation.textContent(), /xoay ngược chiều/i);
  }

  await identify(actual, camera);
  if (camera) {
    assert.ok(await panel.locator("[data-rb-check-diff]").count());
    await page.waitForFunction(() => window.qaCameraTracks.length === 1 && window.qaCameraTracks.every((track) => track.readyState === "ended"));
  }
  await noOverflow(page);
  assert.ok((await next.boundingBox()).height >= 44);
  assert.ok((await trigger.boundingBox()).height >= 44);
  if (capture) {
    await panel.locator("[data-rb-check-report]").evaluate((node) => {
      node.scrollIntoView({ block: "center", behavior: "instant" });
    });
    await page.screenshot({ path: path.join(output, width === 375 ? "doi-chieu-mobile.png" : "doi-chieu-desktop.png"), animations: "disabled" });
  }

  if (full) {
    await undo.click();
    assert.match(await player.locator("[data-rb-check-message]").textContent(), /để hoàn tác/i);
    assert.equal(Number(await position()), index);
    const first = model.initialFace;
    const report = turns.compareTurnFace(model, { [first]: stickers(model.expected, first) }, first);
    const hidden = ["U", "D", "F", "B", "L", "R"].map((move) => engine.applyMoves(model.expected, move, 3))
      .find((state) => stickers(state, first).join("") === stickers(model.expected, first).join("") && report.nextFace &&
        stickers(state, report.nextFace).join("") !== stickers(model.expected, report.nextFace).join(""));
    assert.ok(hidden, "fixture has a mismatch hidden from the initial face");
    await trigger.click();
    assert.equal(await currentFace(), first);
    await readSelected(hidden, false);
    assert.match(await observation.textContent(), /các ô đã quan sát khớp/i);
    assert.equal(await wrongSolve.isVisible(), false);
    await suggested.click();
    await readSelected(hidden, false);
    assert.ok(await panel.locator("[data-rb-check-diff]").count() > 0);
    assert.doesNotMatch(await observation.textContent(), /khớp trạng thái dự kiến/);
    await close.click();
    await identify(actual);
  }

  await wrongSolve.click();
  await wrongSolve.filter({ hasText: /xác nhận khối/i }).click();
  await page.waitForFunction((expected) => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession.facelets === expected, actual, { timeout: 48000 });
  const [recoveredMistake] = await page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).mistakes);
  assert.ok(recoveredMistake, "the confirmed camera correction opens a practice record");
  assert.equal(recoveredMistake.before, previous);
  assert.equal(recoveredMistake.intendedMove, planned[index]);
  assert.equal(engine.applyMoves(previous, recoveredMistake.reportedMove, 3), actual);
  assert.equal(recoveredMistake.source, "manual", "partial observation relies on explicit confirmation");
  await page.locator("[data-rb-hold-confirm]").waitFor({ timeout: 48000 });
  const replacement = await player.locator('[data-player-step]:not([data-player-step="0"])').allTextContents();
  assert.equal(engine.applyMoves(actual, replacement.join(" "), 3), engine.solvedFaces(3));
  await page.locator("[data-rb-hold-confirm]").click();
  await trigger.click();
  const expected = engine.applyMoves(actual, replacement[0], 3);
  await readSelected(expected, false);
  await close.click();
  await next.click();
  await player.locator("[data-rb-checkpoint]").waitFor();
  assert.match(await player.locator("[data-rb-checkpoint]").textContent(), /1\/6 mặt/);
  const holdPanel = player.locator(".rb-physical-hold");
  await holdPanel.locator("summary").click();
  await holdPanel.locator("[data-rb-hold-front]").selectOption("R");
  await holdPanel.locator("[data-rb-hold-show]").click();
  assert.match(await holdPanel.locator("[data-rb-hold-direction]").textContent(), /Xoay cả khối/i);
  while ((await holdPanel.locator("[data-rb-hold-show]").textContent()).startsWith("Minh họa")) {
    await holdPanel.locator("[data-rb-hold-show]").click();
  }
  assert.match(await holdPanel.locator("[data-rb-hold-direction]").textContent(), /trắng dưới, vàng trên, xanh dương trước/);
  assert.equal(Number(await position()), 1);
  await holdPanel.locator("summary").click();

  const stage = player.locator(".rb-board .rubik-cube-stage");
  const volume = stage.locator(".rubik-cube-volume");
  if (full) await dragCube(page, stage, volume, false);
  const angle = await volume.evaluate((model) => model.style.transform);
  await player.locator('[data-rb-solve-mode="faces"]').click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await player.locator('.rb-physical-faces .rb-net').waitFor();
  assert.equal(Number(await position()), 1);
  await player.locator("[data-rb-checkpoint-jump]").click();
  assert.equal(await player.getAttribute("data-rb-solve-view"), "faces");
  await player.locator('[data-rb-solve-mode="timeline"]').click();
  assert.equal(await volume.evaluate((model) => model.style.transform), angle);
  await player.locator('[data-player-step="0"]').press("End");
  assert.equal(Number(await position()), replacement.length);
  assert.ok(await player.locator(".rubik-cube-cell").evaluateAll((cells) => {
    const colors = cells.map((cell) => cell.dataset.color);
    return colors.length === 54 && [0, 9, 18, 27, 36, 45].every((start) =>
      colors.slice(start, start + 9).every((color) => color === colors[start]));
  }));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession.index), replacement.length);
  await noOverflow(page);
  assert.deepEqual(errors, []);
  return page;
}

async function physicalViewport(browser, width, options = {}) {
  const { mobile = false, recording = false, ...checks } = options;
  const size = { width, height: width === 375 ? 960 : 980 };
  const context = await browser.newContext({
    viewport: size, serviceWorkers: "block", isMobile: mobile, hasTouch: mobile,
    ...(width === 375 ? { reducedMotion: "reduce" } : {}),
    ...(recording ? { recordVideo: { dir: path.join(output, "recordings"), size } } : {})
  });
  let video;
  try {
    await isolateRequests(context);
    const page = await physicalWorkflow(context, { width, ...checks });
    video = page.video();
    console.log("PASS Rubik physical recovery " + width + "px");
  } finally {
    await context.close();
  }
  if (video) {
    await video.saveAs(path.join(output, "doi-chieu-va-giai-tiep.webm"));
    await video.delete();
  }
}

async function methodWorkflow(context, { width = 1440, capture = false, full = true } = {}) {
  const { applyMoves, solvedFaces } = await import("../rubik-engine.mjs");
  const initial = applyMoves(solvedFaces(3), SCAN_SCRAMBLE);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(30000);
  await page.goto(site("/rubik/giai-khoi"), { waitUntil: "domcontentloaded" });
  await guest(page);
  await go(page, "/rubik/giai-khoi", "[data-rb-solve-method]");
  if (width === 375) {
    const tones = await page.locator(".rb").evaluate((root) => {
      const dark = getComputedStyle(root).getPropertyValue("--rb-panel");
      document.body.dataset.appTheme = "light";
      return [dark, getComputedStyle(root).getPropertyValue("--rb-panel")];
    });
    assert.notEqual(tones[0], tones[1]);
  }

  const method = page.locator("[data-rb-solve-method]");
  const replan = page.locator("[data-rb-method-apply]");
  const source = page.locator("[data-rb-method-start]");
  const player = page.locator("[data-rb-solver-player]");
  const next = player.locator('[data-player="next"]');
  const guide = page.locator("[data-rb-method-guide]");
  const beforeAfter = guide.locator("[data-rb-method-preview]");
  const phase = guide.locator("[data-rb-method-phase]");
  const findStages = guide.locator("[data-rb-method-stage]");
  const planMoves = () => player.locator('[data-player-step]:not([data-player-step="0"])').allTextContents();
  const index = () => player.locator('[data-player-step][aria-current="step"]').getAttribute("data-player-step").then(Number);
  const result = (id) => page.locator('[data-result][data-solve-method="' + id + '"]');
  const persisted = () => page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession);

  assert.deepEqual(await method.locator("option").evaluateAll((items) => items.map(({ value }) => value)), ["beginner", "two-look", "cfop", "zz", "petrus", "fast"]);
  await method.selectOption("beginner");
  await page.locator("[data-which]").selectOption("scramble");
  await page.locator("[data-scramble-form] textarea").fill(SCAN_SCRAMBLE);
  await page.getByRole("button", { name: "Tìm lời giải", exact: true }).click();
  await result("beginner").waitFor();
  const layered = await planMoves();
  assert.equal(applyMoves(initial, layered), solvedFaces(3));
  assert.equal(await findStages.locator("option").count(), 8);
  assert.match(await phase.textContent(), /Dấu cộng trắng/);
  assert.match(await phase.textContent(), /tâm /);
  await guide.locator("[data-rb-method-explain] summary").click();
  assert.ok(await guide.locator("[data-rb-method-checklist] li").count());
  await beforeAfter.locator("summary").click();
  await guide.locator(".rb-method-mini-grid [data-changed]").first().waitFor();
  if (width === 375) await next.tap();
  else await next.click();
  assert.equal(await index(), 1);
  assert.equal((await persisted()).method, "beginner");
  await noOverflow(page);
  if (capture) {
    await phase.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.screenshot({ path: path.join(output, width === 375 ? "tung-nuoc-mobile.png" : "tung-nuoc-desktop.png"), animations: "disabled" });
  }
  if (!full) {
    await method.selectOption("cfop");
    await replan.click();
    await result("cfop").waitFor();
    assert.equal(applyMoves(initial, await planMoves()), solvedFaces(3));
    assert.deepEqual(errors, []);
    return page;
  }

  await method.selectOption("cfop");
  assert.equal(await result("beginner").count(), 1, "choosing a method previews it until applied");
  await replan.click();
  await result("cfop").waitFor();
  const cfop = await planMoves();
  assert.notDeepEqual(cfop, layered);
  assert.equal(applyMoves(initial, cfop), solvedFaces(3));
  assert.equal(await index(), 0);
  const saved = await persisted();
  assert.equal(saved.stages.filter(({ id }) => id.startsWith("f2l-")).length, 4);
  const pairIndex = saved.stages.findIndex(({ id, start, end }) => id.startsWith("f2l-") && end > start);
  assert.ok(pairIndex >= 1);
  await findStages.selectOption(String(pairIndex));
  assert.match(await phase.textContent(), /F2L/);
  await guide.locator("[data-rb-method-jump]").click();
  assert.equal(await index(), saved.stages[pairIndex].start);
  await next.click();
  const position = await index();
  await page.reload({ waitUntil: "domcontentloaded" });
  await result("cfop").waitFor();
  assert.equal(await method.inputValue(), "cfop");
  assert.equal(await index(), position);
  assert.match(await phase.textContent(), /F2L/);

  // Replanning from a correction follows the active method, even if a different selection was previewed.
  const expectedCorrection = applyMoves(initial, cfop.slice(0, position).concat("U"));
  await method.selectOption("fast");
  const reconcile = page.locator("[data-rb-reconcile]");
  await reconcile.locator("summary").click();
  await reconcile.locator('[name="correction"]').fill("U");
  await reconcile.locator("[data-rb-reconcile-solve]").click();
  await page.waitForFunction((expected) => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession.facelets === expected, expectedCorrection);
  assert.equal((await persisted()).method, "cfop");
  assert.equal(applyMoves(expectedCorrection, await planMoves()), solvedFaces(3));

  await next.click();
  const forecast = applyMoves(expectedCorrection, (await planMoves()).slice(0, await index()));
  await method.selectOption("fast");
  await source.selectOption("current");
  await replan.click();
  await result("fast").waitFor({ timeout: 47000 });
  assert.equal((await persisted()).facelets, forecast);
  assert.equal(applyMoves(forecast, await planMoves()), solvedFaces(3));
  assert.match(await phase.textContent(), /Giải nhanh/);
  for (const [id, mark] of [["two-look", /OLL lượt 1/], ["zz", /EOLine/], ["petrus", /2×2×2/]]) {
    await method.selectOption(id);
    await source.selectOption("initial");
    await replan.click();
    await result(id).waitFor();
    assert.equal(applyMoves(forecast, await planMoves()), solvedFaces(3));
    assert.equal(await index(), 0);
    assert.ok((await findStages.locator("option").allTextContents()).some((title) => mark.test(title)));
    assert.equal((await persisted()).method, id);
  }
  await next.click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await result("petrus").waitFor();
  assert.equal(await method.inputValue(), "petrus");
  assert.equal(await index(), 1);
  await noOverflow(page);
  assert.deepEqual(errors, []);
  return page;
}

async function methodViewport(browser, width, options = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 975 }, serviceWorkers: "block",
    ...(width === 375 ? { isMobile: true, hasTouch: true, reducedMotion: "reduce" } : {})
  });
  try {
    await isolateRequests(context);
    await methodWorkflow(context, { width, ...options });
    console.log("PASS Rubik solve methods " + width + "px");
  } finally {
    await context.close();
  }
}

async function comparisonWorkflow(browser, width, { full = true } = {}) {
  const engine = await import("../rubik-engine.mjs");
  const context = await browser.newContext({
    viewport: { width, height: 960 }, serviceWorkers: "block",
    ...(width === 375 ? { isMobile: true, hasTouch: true, reducedMotion: "reduce" } : {})
  });
  try {
    await isolateRequests(context);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(30000);
    await page.goto(site("/rubik/giai-khoi"), { waitUntil: "domcontentloaded" });
    await guest(page);
    await go(page, "/rubik/giai-khoi", "[data-rb-solve-method]");
    if (width === 375) await page.evaluate(() => { document.body.dataset.appTheme = "light"; });

    await page.locator("[data-rb-solve-method]").selectOption("beginner");
    await page.locator("[data-which]").selectOption("scramble");
    await page.locator("[data-scramble-form] textarea").fill(SCAN_SCRAMBLE);
    await page.getByRole("button", { name: "Tìm lời giải", exact: true }).click();
    const player = page.locator("[data-rb-solver-player]");
    const next = player.locator('[data-player="next"]');
    await next.click();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession);
    const start = await saved();
    const current = engine.applyMoves(start.facelets, engine.parseMoves(start.algorithm).slice(0, 1), 3);
    const open = page.locator("[data-rb-open-comparison]");
    const panel = page.locator("[data-rb-method-comparison]");
    await page.locator("[data-rb-compare-base]").selectOption("current");
    if (width === 375) await open.tap();
    else await open.click();

    if (full) {
      await panel.locator("[data-rb-method-compare-stop]").click();
      assert.match(await panel.locator("[data-rb-method-compare-status]").textContent(), /Đã dừng/);
      await panel.locator("[data-rb-method-compare-retry]").click();
    }
    await panel.locator("[data-rb-method-compare-status]").filter({ hasText: "6/6" }).waitFor({ timeout: 50000 });
    assert.match(await panel.locator("[data-rb-method-compare-source]").textContent(), /sau 1 nước/);
    const ready = panel.locator('[data-rb-compare-row][data-status="ready"]');
    assert.equal(await ready.count(), 6);
    assert.ok(await ready.locator("[data-rb-compare-best]:visible").count());
    assert.equal((await saved()).facelets, start.facelets);
    assert.equal((await saved()).index, 1);
    await noOverflow(page);
    if (full) {
      await panel.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.screenshot({ path: path.join(output, "so-sanh-sau-phuong-phap.png"), animations: "disabled" });
    }
    await panel.locator('[data-rb-compare-use="two-look"]').click();
    assert.equal((await saved()).method, "two-look");
    assert.equal((await saved()).facelets, current);
    assert.equal(engine.applyMoves(current, (await saved()).algorithm), engine.solvedFaces(3));
    await next.click();
    const session = await saved();
    assert.equal(session.index, 1);
    const methodGuide = page.locator("[data-rb-method-guide]");
    const phaseIndex = session.stages.findIndex(({ start, end }) => start > 1 && end > start);
    assert.ok(phaseIndex >= 0);
    const stage = session.stages[phaseIndex];
    const moves = engine.parseMoves(session.algorithm);
    const before = engine.applyMoves(session.facelets, moves.slice(0, stage.start));
    const stageAlgorithm = moves.slice(stage.start, stage.end).join(" ");

    await methodGuide.locator("[data-rb-method-stage]").selectOption(String(phaseIndex));
    await methodGuide.locator("[data-rb-method-goal] summary").click();
    await methodGuide.locator("[data-rb-method-target] .rb-net").waitFor();
    assert.equal((await saved()).index, 1, "previewing a target must leave the physical solve position alone");
    await methodGuide.locator("[data-rb-stage-practice]").click();
    const drill = page.locator("[data-rb-solve-drill-player]");
    await drill.locator("[data-move]").first().waitFor();
    const records = await page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveDrills);
    const record = records.find((entry) => entry.stageId === stage.id);
    assert.equal(record.method, "two-look");
    assert.equal(record.algorithm, stageAlgorithm);
    assert.equal(record.facelets, before);
    const title = await page.locator(".rb-solve-drill h3").textContent();
    await page.locator(".rb-drill-help summary").click();
    await page.locator("[data-rb-stage-drill-target] .rb-net").waitFor();
    if (full) {
      for (const move of stageAlgorithm.split(" ")) await drill.locator('[data-move="' + move + '"]').click();
      await page.waitForFunction(() => /Đã hoàn thành mục tiêu/.test(document.querySelector("[data-rb-solve-drill-player]").textContent));
    }
    await noOverflow(page);
    await page.getByRole("link", { name: "Tiếp tục lời giải" }).click();
    await player.locator('[data-player-step="1"][aria-current="step"]').waitFor({ state: "attached" });
    assert.equal((await saved()).index, 1);
    await go(page, "/rubik/tien-trinh", ".rb-progress-drills");
    assert.match(await page.locator(".rb-progress-drills").textContent(), new RegExp(title));
    assert.deepEqual(errors, []);
    console.log("PASS Rubik compare and stage drill " + width + "px");
  } finally {
    await context.close();
  }
}

async function tutorWorkflow(context, { width = 1440, full = false, capture = false, practice = false } = {}) {
  const engine = await import("../rubik-engine.mjs");
  const comparison = await import("../rubik-reconcile.mjs");
  if (practice) await context.addInitScript(() => {
    window.qaRubikSpeech = [];
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [{ lang: "vi-VN", localService: true }],
      speak: (utterance) => window.qaRubikSpeech.push({ type: "speak", text: utterance.text, lang: utterance.lang }),
      cancel: () => window.qaRubikSpeech.push({ type: "cancel" })
    } });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  });
  const requests = [];
  await context.route("**/api/modules/rubik/actions", async (route) => {
    const data = route.request().postDataJSON();
    requests.push(data);
    if (data.question === "Tôi đang ở bước nào?") {
      return route.fulfill({ status: 200, json: { ok: true, result: {
        intent: "position", answer: "Hãy đối chiếu màu tâm và các viên ở khe đang được xử lý.", provider: "gemini"
      } } });
    }
    return route.fulfill({ status: 503, json: { error: "Thử đường dự phòng" } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(30000);
  await page.goto(site("/rubik/giai-khoi"), { waitUntil: "domcontentloaded" });
  await guest(page);
  await go(page, "/rubik/giai-khoi", "[data-rb-solve-method]");
  if (width === 375) await page.evaluate(() => { document.body.dataset.appTheme = "light"; });
  await page.locator("[data-rb-solve-method]").selectOption("beginner");
  await page.locator("[data-which]").selectOption("scramble");
  await page.locator("[data-scramble-form] textarea").fill(SCAN_SCRAMBLE);
  await page.getByRole("button", { name: "Tìm lời giải", exact: true }).click();
  const open = page.locator("[data-rb-ai-open]");
  if (width === 375) await open.tap();
  else await open.click();
  const tutor = page.locator("[data-rb-ai-tutor]");
  const record = tutor.locator(".rb-ai-record").last();
  const input = tutor.locator("textarea");
  const status = tutor.locator("[data-rb-ai-status]");
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession);
  const before = await state();
  const moves = engine.parseMoves(before.algorithm);
  const model = page.locator("[data-rb-solver-player]");

  if (practice) {
    const spoken = () => page.evaluate(() => window.qaRubikSpeech.filter(({ type }) => type === "speak"));
    const read = model.locator("[data-rb-voice-read]");
    const automatic = model.locator("[data-rb-voice-toggle]");
    assert.deepEqual(await spoken(), []);
    await read.click();
    const first = await spoken();
    assert.equal(first.length, 1);
    assert.equal(first[0].lang, "vi-VN");
    assert.match(first[0].text, /Bước 1.*Xoay lớp ngoài/);
    assert.equal(await automatic.getAttribute("aria-pressed"), "false");
    await automatic.click();
    assert.equal(await automatic.getAttribute("aria-pressed"), "true");
    await model.locator('[data-player="next"]').click();
    assert.match((await spoken()).at(-1).text, /Bước 2/);
    await automatic.click();
    const count = (await spoken()).length;
    const canceled = await page.evaluate(() => window.qaRubikSpeech.filter(({ type }) => type === "cancel").length);
    assert.ok(canceled >= 2);
    await model.locator('[data-player="back"]').click();
    assert.equal((await spoken()).length, count);
    assert.equal((await state()).index, 0);
  }

  async function ask(question, expected) {
    await input.fill(question);
    await tutor.getByRole("button", { name: "Gửi câu hỏi" }).click();
    await record.locator(".rb-ai-question").filter({ hasText: question }).waitFor();
    if (expected) await record.locator(".rb-ai-answer").filter({ hasText: expected }).waitFor();
  }

  await tutor.getByRole("button", { name: "Tôi đang ở bước nào?", exact: true }).click();
  await record.locator(".rb-ai-answer").filter({ hasText: "Dấu cộng trắng" }).waitFor();
  await record.locator(".rb-ai-extras").filter({ hasText: "Diễn giải AI" }).waitFor();
  assert.match(await record.locator(".rb-ai-answer").textContent(), /Cơ bản/);
  assert.equal(requests[0].context.moveIndex, 0);
  assert.equal(requests[0].context.currentMove, moves[0]);
  assert.deepEqual(Object.keys(requests[0].context).sort(), ["currentMove", "method", "moveIndex", "observedFaces", "stageId", "totalMoves"]);
  assert.equal((await state()).index, 0);

  await ask("Vì sao phải xoay nước này?", /Xoay lớp ngoài/);
  assert.match(await record.locator(".rb-ai-answer").textContent(), /tâm/);
  await record.locator(".rb-ai-preview summary").click();
  await record.locator(".rb-ai-preview .rb-net").first().waitFor();
  assert.equal((await state()).index, 0);

  await ask("Gợi ý viên cần tìm", /Quan sát|Tìm mặt/);
  assert.doesNotMatch(await record.locator(".rb-ai-answer").textContent(), /Nước \d+ là/);
  await record.locator(".rb-ai-extras").filter({ hasText: "AI tạm gián đoạn" }).waitFor();
  await record.locator("[data-rb-ai-more]").click();
  assert.match(await record.locator(".rb-ai-answer").textContent(), /Chuẩn bị xoay lớp ngoài/);
  await record.locator("[data-rb-ai-more]").click();
  assert.ok((await record.locator(".rb-ai-answer").textContent()).includes(moves[0]));
  assert.equal(await record.locator("[data-rb-ai-more]").count(), 0);

  if (full) {
    await ask("Xem chặng số 2", /góc trắng/);
    await record.locator(".rb-ai-preview summary").click();
    await record.locator(".rb-ai-preview .rb-net").first().waitFor();
    assert.equal((await state()).index, 0);

    const turn = comparison.createTurnComparison(before.facelets, moves[0]);
    const first = turn.initialFace;
    const initialRead = comparison.compareTurnFace(turn, { [first]: comparison.faceStickers(turn.expected, first) }, first);
    const hidden = ["U", "D", "F", "B", "L", "R"].map((move) => engine.applyMoves(turn.expected, move, 3))
      .find((facelets) => comparison.faceStickers(facelets, first).join("") === comparison.faceStickers(turn.expected, first).join("") &&
        initialRead.nextFace && comparison.faceStickers(facelets, initialRead.nextFace).join("") !==
          comparison.faceStickers(turn.expected, initialRead.nextFace).join(""));
    assert.ok(hidden);
    const camera = page.locator("[data-rb-check]");
    await page.locator("[data-rb-check-trigger]").click();
    await camera.waitFor();
    await scanPhoto(page, comparison.faceStickers(hidden, first), {}, "check");
    await camera.locator("[data-rb-check-confirm]").click();
    await camera.locator("[data-rb-check-close]").click();
    await ask("Camera đã đối chiếu mặt nào?", /1\/6 mặt/);
    assert.match(await record.locator(".rb-ai-answer").textContent(), /chỉ xác nhận được các ô nhìn thấy/);
    await record.locator('[data-rb-ai-action="camera"]').click();
    await camera.locator('[data-rb-check-face="' + initialRead.nextFace + '"][aria-current="step"]').waitFor();
    await scanPhoto(page, comparison.faceStickers(hidden, initialRead.nextFace), {}, "check");
    await camera.locator("[data-rb-check-confirm]").click();
    assert.ok(await camera.locator("[data-rb-check-diff]").count());
    await camera.locator("[data-rb-check-close]").click();
    await ask("Tôi vừa đổi cách cầm khối", /trắng dưới, vàng trên/);
    await record.locator('[data-rb-ai-action="hold"]').click();
    await model.locator(".rb-physical-hold[open]").waitFor();
    assert.equal((await state()).index, 0);
    await model.locator(".rb-physical-hold summary").click();
  }

  const expectedMove = moves[0];
  const wrongMove = expectedMove === "R" ? "U" : "R";
  const corrected = engine.applyMoves(before.facelets, wrongMove, 3);
  await ask("Tôi vừa xoay " + wrongMove + " thay vì " + expectedMove, /Đối chiếu sơ đồ/);
  await record.getByRole("button", { name: "Hoàn tác trên khối thật" }).click();
  assert.match(await status.textContent(), /Trên khối thật/);
  assert.equal((await state()).facelets, before.facelets);
  await record.locator("[data-rb-ai-replan]").click();
  const confirm = record.locator("[data-rb-ai-confirm]");
  await confirm.waitFor();
  assert.equal((await state()).facelets, before.facelets);
  if (capture) {
    const form = tutor.locator(".rb-ai-form");
    await form.evaluate((node) => node.scrollIntoView({ block: "end", behavior: "instant" }));
    await page.screenshot({ path: path.join(output, width === 375 ? "tro-ly-rubik-mobile.png" : "tro-ly-rubik-desktop.png"), animations: "disabled" });
  }
  await confirm.click();
  await page.waitForFunction((facelets) => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).solveSession.facelets === facelets, corrected);
  assert.equal(engine.applyMoves(corrected, (await state()).algorithm, 3), engine.solvedFaces(3));
  assert.equal((await state()).method, "beginner");

  if (practice) {
    const getMistakes = () => page.evaluate(() => JSON.parse(localStorage.getItem("hh.rubik.v1.guest")).mistakes);
    const [entry] = await getMistakes();
    assert.equal(entry.before, before.facelets);
    assert.equal(entry.intendedMove, expectedMove);
    assert.equal(entry.reportedMove, wrongMove);
    assert.equal(entry.source, "manual");
    assert.equal(entry.completions, 0);
    await page.locator("[data-rb-recent-mistake] a").click();
    const exercise = page.locator("[data-rb-mistake-practice]");
    const exercisePlayer = exercise.locator("[data-rb-mistake-player]");
    await exercisePlayer.locator('[data-move="' + wrongMove + '"]').click();
    assert.equal((await getMistakes())[0].completions, 0);
    await exercisePlayer.locator('[data-player="back"]').click();
    await exercisePlayer.locator('[data-move="' + expectedMove + '"]').click();
    const feedback = exercise.locator("[data-rb-mistake-feedback]");
    await feedback.filter({ hasText: "Đã xoay đúng và lưu" }).waitFor();
    assert.equal((await getMistakes())[0].completions, 1);
    await exercise.locator("[data-rb-mistake-preview] summary").click();
    await exercise.locator(".rb-mistake-figures .rb-net").first().waitFor();
    await noOverflow(page);
    if (capture) {
      if (width === 375) await exercise.evaluate((node) => {
        node.style.scrollMarginTop = "48px";
        node.scrollIntoView({ block: "start", behavior: "instant" });
      });
      else await exercise.locator(".rb-mistake-guide").evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.screenshot({ path: path.join(output, width === 375 ? "on-nuoc-xoay-mobile.png" : "on-nuoc-xoay-desktop.png"),
        animations: "disabled" });
    }
    await exercise.getByRole("link", { name: "Mở Tiến trình" }).click();
    const queue = page.locator("[data-rb-mistake-queue]");
    await queue.locator("[data-rb-mistake-item]").filter({ hasText: "Đúng 1 lượt" }).waitFor();
    await queue.getByRole("link", { name: "Luyện lại", exact: true }).click();
    await exercise.waitFor();
    await exercise.getByRole("link", { name: "Tiếp tục lời giải" }).click();
    await model.waitFor();
    assert.equal((await state()).facelets, corrected);
    assert.equal((await state()).index, 0);
    assert.deepEqual(errors, []);
    return page;
  }

  if (full) {
    await ask("Phương pháp nào có ít nước?", /sáu lời giải/);
    await record.locator(".rb-ai-extras").filter({ hasText: /ít nước nhất trong 6 lời giải/ }).waitFor({ timeout: 48000 });
    await record.locator('[data-rb-ai-action="compare"]').click();
    await page.locator("[data-rb-method-comparison]").waitFor();
    await page.locator("[data-rb-method-compare-close]").click();
  }
  await model.locator('[data-player="next"]').click();
  const paused = await state();
  await ask("Tôi muốn luyện lại chặng này", /Hãy luyện/);
  await record.locator('[data-rb-ai-action="practice"]').click();
  await page.locator("[data-rb-solve-drill-player] [data-move]").first().waitFor();
  await page.getByRole("link", { name: "Tiếp tục lời giải" }).click();
  await page.locator('[data-rb-solver-player] [data-player-step="1"][aria-current="step"]').waitFor({ state: "attached" });
  assert.equal((await state()).index, paused.index);
  assert.equal((await state()).facelets, paused.facelets);
  await noOverflow(page);
  assert.deepEqual(errors, []);
  return page;
}

async function tutorViewport(browser, width, options) {
  const context = await browser.newContext({
    viewport: { width, height: 980 }, serviceWorkers: "block",
    ...(width === 375 ? { isMobile: true, hasTouch: true, reducedMotion: "reduce" } : {})
  });
  try {
    await isolateRequests(context);
    await tutorWorkflow(context, { width, ...options });
    console.log("PASS Rubik " + (options.practice ? "voice and mistake practice " : "AI tutor ") + width + "px");
  } finally {
    await context.close();
  }
}

async function mistakeSessionViewport(browser, width) {
  const { applyMoves, solvedFaces } = await import("../rubik-engine.mjs");
  const { whiteBottomState } = await import("../rubik-player.mjs");
  const solved = solvedFaces(3);
  const now = Date.now();
  const detail = { method: "beginner", stageId: "white-cross", source: "manual", completions: 0 };
  const repeated = { ...detail, id: "repeat", before: applyMoves(solved, "U L'", 3), intendedMove: "R'",
    reportedMove: "R", time: now - 3000, occurrences: 4 };
  const recent = { ...detail, id: "recent", before: applyMoves(solved, "D B", 3), intendedMove: "U'",
    reportedMove: "U", time: now - 1000, occurrences: 1 };
  const older = { ...detail, id: "older", before: applyMoves(solved, "F L", 3), intendedMove: "B2",
    reportedMove: "F2", time: now - 4000, occurrences: 1 };
  const practiced = { ...detail, id: "reviewed", before: applyMoves(solved, "R2", 3), intendedMove: "R2",
    reportedMove: "R'", time: now - 2000, occurrences: 6, completions: 1, lastPracticed: now - 500 };
  const solveSession = { version: 1, facelets: applyMoves(solved, "R U", 3), algorithm: "U' R'", index: 1, mode: "step" };
  const progressRoute = "/rubik/tien-trinh";
  const solveRoute = "/rubik/giai-khoi";
  const sessionRoute = solveRoute + "?on-loi=buoi";
  const storageKey = "hh.rubik.v1.guest";
  const context = await browser.newContext({
    viewport: { width, height: 980 }, serviceWorkers: "block",
    ...(width === 375 ? { isMobile: true, hasTouch: true, reducedMotion: "reduce" } : {})
  });
  try {
    await isolateRequests(context);
    await context.addInitScript(({ key, state }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
    }, { key: storageKey, state: { version: 1, mistakes: [recent, practiced, repeated, older], solveSession } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(30000);
    await page.goto(site(progressRoute), { waitUntil: "domcontentloaded" });
    await guest(page);
    const queue = page.locator("[data-rb-mistake-queue]");
    const form = queue.locator("[data-rb-mistake-session-form]");
    const session = page.locator("[data-rb-mistake-session]");
    const position = session.locator("[data-rb-mistake-session-position]");
    const next = session.locator("[data-rb-mistake-next]");
    const skip = session.locator("[data-rb-mistake-skip]");
    const player = session.locator("[data-rb-mistake-player]");
    const resultPanel = session.locator("[data-rb-mistake-session-results]");
    const state = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
    const activate = (target) => width === 375 ? target.tap() : target.click();
    const turn = (move) => activate(player.locator('[data-move="' + move + '"]'));
    const waitForCase = async (record) => {
      const board = player.locator(".rubik-cube-stage");
      await board.waitFor();
      await page.waitForFunction((colors) => {
        const cells = document.querySelectorAll("[data-rb-mistake-session] [data-rb-mistake-player] .rubik-cube-cell");
        return Array.from(cells, (cell) => cell.dataset.color).join("") === colors;
      }, whiteBottomState(record.before));
    };

    await go(page, progressRoute, "[data-rb-mistake-session-form]");
    if (width === 375) await page.evaluate(() => { document.body.dataset.appTheme = "light"; });
    await form.locator('[name="mode"]').selectOption("priority");
    await form.locator('[name="limit"]').selectOption("3");
    await activate(form.locator('button[type="submit"]'));
    await page.waitForURL((url) => url.hash === "#" + sessionRoute);
    await waitForCase(repeated);
    assert.match(await position.textContent(), /1\s*\/\s*3/);
    assert.deepEqual((await state()).mistakeSession.ids, ["repeat", "recent", "older"]);
    assert.deepEqual((await state()).mistakeSession.results, {});
    await noOverflow(page);
    await turn(repeated.reportedMove);
    assert.deepEqual((await state()).mistakeSession.results, {});
    await activate(player.locator('[data-player="back"]'));
    await turn(repeated.intendedMove);
    await next.click({ trial: true });
    const first = await state();
    assert.deepEqual(first.mistakeSession.results, { repeat: "correct" });
    assert.equal(first.mistakes.find(({ id }) => id === repeated.id).completions, 1);
    assert.deepEqual(first.solveSession, solveSession);

    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForCase(recent);
    assert.match(await position.textContent(), /2\s*\/\s*3/);
    await activate(skip);
    await waitForCase(older);
    assert.match(await position.textContent(), /3\s*\/\s*3/);
    assert.deepEqual((await state()).mistakeSession.results, { repeat: "correct", recent: "skipped" });
    assert.equal((await state()).mistakes.find(({ id }) => id === recent.id).completions, 0);
    if (width === 375) assert.ok((await skip.boundingBox()).height >= 44);

    await session.evaluate((node) => {
      node.style.scrollMarginTop = "56px";
      node.scrollIntoView({ block: "start", behavior: "instant" });
    });
    await page.screenshot({ path: path.join(output, "buoi-on-loi-" + width + ".png"), animations: "disabled" });

    await turn(older.intendedMove);
    await next.click({ trial: true });
    if (width === 375) await next.tap();
    else await next.press("Enter");
    await resultPanel.waitFor();
    assert.match(await resultPanel.textContent(), /Đúng\s+2\s*·\s*Bỏ qua\s+1/);
    const finished = await state();
    assert.deepEqual(finished.mistakeSession.results, { repeat: "correct", recent: "skipped", older: "correct" });
    assert.deepEqual(Object.fromEntries(finished.mistakes.map(({ id, completions }) => [id, completions])), {
      recent: 0, reviewed: 1, repeat: 1, older: 1
    });
    assert.deepEqual(finished.solveSession, solveSession);
    await noOverflow(page);
    await activate(session.getByRole("link", { name: "Tiếp tục lời giải", exact: true }));
    await page.locator('[data-rb-solver-player] [data-player-step="1"][aria-current="step"]').waitFor({ state: "attached" });
    const resumed = (await state()).solveSession;
    assert.equal(resumed.facelets, solveSession.facelets);
    assert.equal(resumed.index, 1);
    assert.deepEqual(errors, []);
    console.log("PASS Rubik mistake study session " + width + "px");
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch(browserOptions);
  const physicalMode = process.env.HH_QA_MODE;
  if (physicalMode === "mistake-session") {
    try {
      await mistakeSessionViewport(browser, 1440);
      await mistakeSessionViewport(browser, 375);
    } finally {
      await browser.close();
    }
    return;
  }

  if (["mistake-practice", "mistake-desktop"].includes(physicalMode)) {
    try {
      await tutorViewport(browser, 1440, { full: true, capture: true, practice: true });
      if (physicalMode === "mistake-practice") await tutorViewport(browser, 375, { capture: true, practice: true });
    } finally {
      await browser.close();
    }
    if (physicalMode === "mistake-practice") await chromiumZoom((context) => tutorWorkflow(context, { practice: true }));
    return;
  }
  if (["tutor", "tutor-desktop"].includes(physicalMode)) {
    try {
      await tutorViewport(browser, 1440, { full: true, capture: true });
      if (physicalMode === "tutor") await tutorViewport(browser, 375, { capture: true });
    } finally {
      await browser.close();
    }
    if (physicalMode === "tutor") await chromiumZoom((context) => tutorWorkflow(context));
    return;
  }
  if (["compare", "compare-desktop"].includes(physicalMode)) {
    try {
      await comparisonWorkflow(browser, 1440);
      if (physicalMode === "compare") await comparisonWorkflow(browser, 375, { full: false });
    } finally {
      await browser.close();
    }
    return;
  }
  if (["methods", "methods-desktop"].includes(physicalMode)) {
    try {
      await methodViewport(browser, 1440, { capture: true });
      if (physicalMode === "methods") {
        await methodViewport(browser, 375, { capture: true, full: false });
        await methodViewport(browser, 820, { full: false });
      }
    } finally {
      await browser.close();
    }
    if (physicalMode === "methods") await chromiumZoom((context) => methodWorkflow(context, { full: false }));
    return;
  }
  if (["physical", "physical-desktop", "physical-mobile", "physical-live"].includes(physicalMode)) {
    try {
      if (physicalMode === "physical-live") await physicalViewport(browser, 1440, { live: true });
      else if (physicalMode === "physical-mobile") await physicalViewport(browser, 375, { mobile: true, capture: true });
      else {
        await physicalViewport(browser, 1440, { full: true, camera: true, capture: true });
        if (physicalMode === "physical") {
          await physicalViewport(browser, 375, { mobile: true, capture: true });
          await physicalViewport(browser, 820, { mobile: true });
          if (process.env.HH_QA_VIDEO) await physicalViewport(browser, 1280, { recording: true });
        }
      }
    } finally {
      await browser.close();
    }
    if (physicalMode === "physical") await chromiumZoom((context) => physicalWorkflow(context));
    return;
  }
  if (["scan", "scan-desktop", "scan-live"].includes(process.env.HH_QA_MODE)) {
    const mode = process.env.HH_QA_MODE;
    try {
      if (mode === "scan-live") await scanViewport(browser, 1440, { complete: true, release: true });
      else {
        await scanViewport(browser, 1440, { fixture: true, complete: true, capture: true });
        if (mode === "scan") {
          await scanViewport(browser, 375, { mobile: true, complete: true, capture: true });
          await scanViewport(browser, 820, { mobile: true });
          if (process.env.HH_QA_VIDEO) await scanViewport(browser, 1280, { complete: true, recording: true });
        }
      }
    } finally {
      await browser.close();
    }
    if (mode === "scan") await chromiumZoom((context) => scanWorkspace(context));
    return;
  }
  if (["coach", "coach-capture"].includes(process.env.HH_QA_MODE)) {
    const capturesOnly = process.env.HH_QA_MODE === "coach-capture";
    try {
      await coachViewport(browser, 1440, { comprehensive: !capturesOnly });
      await coachViewport(browser, 375, { mobile: true, comprehensive: !capturesOnly });
      if (!capturesOnly) await coachViewport(browser, 820, { mobile: true });
      if (process.env.HH_QA_VIDEO) await coachViewport(browser, 1280, { record: true });
    } finally { await browser.close(); }
    if (!capturesOnly) await chromiumZoom(coachZoom);
    return;
  }
  try {
    if (process.env.HH_QA_MODE !== "review") {
      await check(browser, false);
      await check(browser, true);
      await tablet(browser);
      if (process.env.HH_QA_VIDEO) await recordGuide(browser);
    }
    await checkReviewAndLoops(browser, false);
    await checkReviewAndLoops(browser, true);
  } finally {
    await browser.close();
  }
  if (process.env.HH_QA_MODE !== "review") await chromiumZoom();
})().catch((error) => { console.error(error); process.exitCode = 1; });
