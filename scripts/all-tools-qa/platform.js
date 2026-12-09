"use strict";

const assert = require("node:assert/strict");

const field = (page, name) => page.locator(`[data-pt-body] [name="${name}"]`);
const platform = (page, name) => page.locator(`[data-pt-action="${name}"]`);
const workspace = (page, name) => page.locator(`[data-tool-action="${name}"]`);
const input = (page, name) => page.locator(`[data-tool-input="${name}"]`);

const contains = (page, selector, text) => page.waitForFunction(
  ({ selector, text }) => document.querySelector(selector)?.textContent.includes(text),
  { selector, text }
);
const status = (page, text) => contains(page, "[data-pt-status]", text);
const notice = (page, text) => contains(page, "[data-tool-notice]", text);

module.exports = {
  "global-search": {
    input: "dinH dang   JSON; lọc Trang & module",
    expected: "JSON Formatter hiện cùng đường dẫn /tools/json-formatter",
    run: async page => {
      await field(page, "kind").selectOption("route");
      await field(page, "query").fill("dinH dang   JSON");
      await page.locator('[data-pt-results] [data-pt-open-route="/tools/json-formatter"]').waitFor();
      await field(page, "query").fill("qa-no-match-97831");
      await contains(page, "[data-pt-results]", "Không tìm thấy");
    }
  },
  "command-palette": {
    input: "sang thiet lap; ArrowDown",
    expected: "Tìm thấy lệnh thiết lập sáng/tối và đưa tiêu điểm vào lệnh",
    run: async page => {
      await field(page, "query").fill("sang thiet lap");
      await page.locator('[data-pt-results] [data-pt-action="command-theme"]').waitFor();
      await field(page, "query").press("ArrowDown");
      assert.equal(await page.evaluate(() => document.activeElement.dataset.ptAction), "command-theme");
    }
  },
  "dark-light-auto": {
    input: "Chế độ sáng",
    expected: "Workspace dùng chế độ sáng, ghi lại thiết lập",
    run: async page => {
      await page.locator('[data-pt-body] [name="mode"][value="light"]').check();
      await platform(page, "appearance-apply").click();
      await page.waitForFunction(() => document.querySelector(".pt-workspace")?.dataset.colorMode === "light");
      await status(page, "Đã");
    }
  },
  "theme-switcher": {
    input: "Phối màu Aurora",
    expected: "Màu #6ef2c4 được lưu vào vùng All Tool",
    run: async page => {
      await platform(page, "theme-preset-apply:aurora").click();
      await page.waitForFunction(() => HHAllToolState.readJSON("hh.all-tools.appearance.v1", null)?.accent === "#6ef2c4");
    }
  },
  "realtime-notifications": {
    input: "Tiêu đề và nội dung QA, mức Im lặng",
    expected: "Thông báo lưu trong hộp thư với nội dung đúng, có trạng thái quyền",
    condition: "Chromium IndexedDB, chỉ thử thông báo cục bộ",
    run: async page => {
      await field(page, "title").fill("QA Platform 86");
      await field(page, "message").fill("Thông báo thử cục bộ");
      await field(page, "priority").selectOption("silent");
      await platform(page, "notification-send").click();
      await contains(page, "[data-pt-notifications]", "Thông báo thử cục bộ");
      await status(page, "Đã lưu thông báo");
      assert.match(await page.locator("[data-pt-notification-permission]").innerText(), /quyền|bị chặn|Notification API/i);
    }
  },
  "loading-skeleton": {
    input: "Mẫu thẻ, 6 phần tử, 500 ms",
    expected: "Preview có aria-busy khi chạy và chuyển sang nội dung sau thời gian mẫu",
    run: async page => {
      await field(page, "duration").fill("500");
      await platform(page, "skeleton-start").click();
      await page.locator('[data-pt-skeleton-stage][aria-busy="true"]').waitFor();
      assert.equal(await page.locator("[data-pt-skeleton-stage] .pt-skeleton-item").count(), 6);
      await contains(page, "[data-pt-skeleton-stage]", "Nội dung đã tải xong");
    }
  },
  "page-progress": {
    input: "Nguồn cuộn mẫu, cuộn đến cuối phần nội dung",
    expected: "Thanh tiến trình hiển thị 100% từ vị trí cuộn thực",
    run: async page => {
      await field(page, "progressType").selectOption("scroll");
      await platform(page, "progress-start").click();
      await page.locator("[data-pt-scroll-sample]").evaluate(node => { node.scrollTop = node.scrollHeight; });
      await contains(page, "[data-pt-progress-label]", "100%");
    }
  },
  "ai-chat-assistant": {
    input: "Một tin nhắn, chưa đồng ý gửi API",
    expected: "Hiển thị yêu cầu đồng ý, giữ nguyên tin nhắn",
    condition: "Đã thử kiểm soát đồng ý; tạo nội dung cần backend AI",
    run: async page => {
      await input(page, "message").fill("Thử trợ lý AI tại All Tool");
      await page.locator("[data-tool-paid-consent]").uncheck();
      await workspace(page, "send-ai").click();
      await notice(page, "đồng ý");
      assert.equal(await input(page, "message").inputValue(), "Thử trợ lý AI tại All Tool");
    }
  },
  "voice-search": {
    input: "Nhập bản chép lời JSON Formatter, bấm Xác nhận tìm",
    expected: "Tên và đường dẫn công cụ xuất hiện",
    condition: "Tìm từ bản chép lời nhập tay; nhận dạng giọng thật cần microphone và dịch vụ Web Speech",
    run: async page => {
      await input(page, "transcript").fill("JSON Formatter");
      await workspace(page, "confirm-search").click();
      await contains(page, "[data-tool-output]", "#/tools/json-formatter");
    }
  },
  "speech-to-text": {
    input: "SRT có một cue, từ 0,5 s đến 1,750 s",
    expected: "Timeline có cue với văn bản và hai mốc thời gian đúng",
    condition: "Biên tập phụ đề cục bộ; chép audio thật cần microphone hoặc backend theo chế độ",
    run: async page => {
      await input(page, "subtitle-source").fill("1\n00:00:00,500 --> 00:00:01,750\nBản chép lời QA\n");
      await workspace(page, "subtitle-import").click();
      const cue = page.locator("[data-subtitle-cue]");
      await cue.waitFor();
      assert.equal(Number(await cue.locator('[data-subtitle-field="start"]').inputValue()), .5);
      assert.equal(Number(await cue.locator('[data-subtitle-field="end"]').inputValue()), 1.75);
    }
  },
  "text-to-speech": {
    input: "Đoạn tiếng Việt, yêu cầu tạo WAV trước khi đồng ý",
    expected: "Thông báo quyền đồng ý, không tạo tệp WAV khi chưa đồng ý",
    condition: "Đã kiểm tra kiểm soát đồng ý; WAV thật cần tài khoản và backend, nghe trên máy tùy bộ giọng",
    run: async page => {
      await input(page, "text").fill("Đoạn kiểm thử giọng đọc");
      await page.locator("[data-tool-paid-consent]").uncheck();
      await workspace(page, "export-tts").click();
      await notice(page, "đồng ý");
      assert.equal(await page.locator("[data-tool-tts-preview]").getAttribute("src"), null);
    }
  },
  "history-manager": {
    input: "Lọc với chuỗi không trùng lịch sử",
    expected: "Hiển thị trạng thái rỗng và nút xuất bị vô hiệu",
    run: async page => {
      await field(page, "query").fill("qa-history-no-match-2704");
      await platform(page, "history-filter").click();
      assert.equal(await platform(page, "history-export").isDisabled(), true);
      assert.equal(await page.locator("[data-pt-history-row]").count(), 0);
    }
  },
  "favorite-manager": {
    input: "Liên kết /tools/json-formatter, tên QA Collection JSON",
    expected: "Liên kết lưu và hiển thị tên cùng đường dẫn đúng",
    run: async page => {
      await field(page, "title").fill("QA Collection JSON");
      await field(page, "route").fill("/tools/json-formatter");
      await platform(page, "favorite-add").click();
      await page.locator("[data-pt-favorite]").filter({ hasText: "QA Collection JSON" }).waitFor();
    }
  },
  "export-data": {
    input: "Chọn phạm vi thiết lập dưới dạng JSON",
    expected: "Bản xem trước v2 đúng định dạng, có danh sách thiết lập",
    run: async page => {
      await field(page, "format").selectOption("json");
      await page.locator('[name="scope"][value="0"]').check();
      await platform(page, "export-preview").click();
      await contains(page, "[data-pt-output]", "HH Platform Tools Export");
      const backup = JSON.parse(await page.locator("[data-pt-output]").innerText());
      assert.equal(backup.version, 2);
      assert.ok(Array.isArray(backup.data.settings));
    }
  },
  "import-data": {
    input: "Tệp JSON v1 chứa một liên kết hợp lệ",
    expected: "Kiểm tra schema, xác nhận rồi báo đã nhập",
    run: async page => {
      const fixture = { format: "HH Platform Tools Export", version: 1, data: {
        favorites: [{ id: "qa-platform-import-link", title: "Bản nhập All Tool", route: "/tools/notes", folder: "QA", createdAt: 1 }]
      } };
      await field(page, "strategy").selectOption("merge");
      await field(page, "importFile").setInputFiles({ name: "all-tool-qa-import.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)) });
      await platform(page, "import-validate").click();
      await page.locator('[data-pt-action="import-commit"]:enabled').waitFor();
      await platform(page, "import-commit").click();
      await status(page, "Đã nhập");
    }
  },
  pwa: {
    input: "Kiểm tra trạng thái PWA tại localhost",
    expected: "Báo trạng thái Service Worker, Cache Storage và ngữ cảnh an toàn",
    condition: "Chromium đọc API trình duyệt trên fixture, Service Worker sản xuất kiểm thử riêng",
    run: async page => {
      await platform(page, "pwa-inspect").click();
      await contains(page, "[data-pt-pwa-report]", "localhost an toàn");
      await contains(page, "[data-pt-pwa-report]", "Service Worker");
      await contains(page, "[data-pt-pwa-report]", " kho");
    }
  },
  "offline-mode": {
    input: "Tải bộ tiện ích rồi tải bộ workspace vào Cache Storage",
    expected: "Lưu 2 tệp tiện ích và 3 tệp workspace gồm mô-đun định dạng JSON",
    condition: "Chromium Cache Storage thực tại localhost; tải lần đầu cần mạng",
    run: async page => {
      for (const suit of ["platform", "workspace"]) await page.locator(`[name="offlineSuite"][value="${suit}"]`).uncheck();
      await page.locator('[name="offlineSuite"][value="utility"]').check();
      await platform(page, "offline-prepare").click();
      await status(page, "Đã lưu 2/2");
      const urls = await page.evaluate(async () => (await (await caches.open("hh-alltools-offline-v2")).keys()).map(request => new URL(request.url).pathname));
      assert.ok(urls.includes("/utility-lab-tools.js") && urls.includes("/utility-lab-tools.css"));
      await page.locator('[name="offlineSuite"][value="utility"]').uncheck();
      await page.locator('[name="offlineSuite"][value="workspace"]').check();
      await platform(page, "offline-prepare").click();
      await status(page, "Đã lưu 3/3");
      assert.ok(await page.evaluate(async () => Boolean(await (await caches.open("hh-alltools-offline-v2")).match("/dinh-dang-json/app.mjs?v=1"))));
    }
  },
  "install-app": {
    input: "Kiểm tra khả năng cài, mở hướng dẫn",
    expected: "Nút cài tắt khi chưa có lời mời, hướng dẫn có mục Safari iOS",
    condition: "Chromium headless xác minh hướng dẫn; cài thật tùy nền tảng và khả năng PWA",
    run: async page => {
      await platform(page, "install-inspect").click();
      await contains(page, "[data-pt-pwa-report]", "Cài đặt");
      if ((await page.locator("[data-pt-install-state]").innerText()).includes("Chưa có lời mời")) {
        assert.equal(await platform(page, "install-run").isDisabled(), true);
      }
      await platform(page, "install-help").click();
      await contains(page, "[data-pt-pwa-report]", "Safari iOS");
    }
  },
  "keyboard-shortcuts": {
    input: "Alt+Shift+H mở Notes",
    expected: "Phím tắt được lưu với tổ hợp và công cụ đã chọn",
    run: async page => {
      await field(page, "label").fill("QA Shortcut mở Notes");
      await field(page, "combo").fill("Alt+Shift+H");
      await field(page, "shortcutAction").selectOption("tool:notes");
      await platform(page, "shortcut-add").click();
      const row = page.locator("[data-pt-shortcut-row]").filter({ hasText: "QA Shortcut mở Notes" });
      await row.waitFor();
      assert.equal(await row.locator("kbd").innerText(), "Alt+Shift+H");
    }
  },
  "settings-center": {
    input: "Tìm mật độ bằng cụm không dấu; chọn Gọn",
    expected: "Chỉ hiện dòng mật độ và áp dụng thiết lập Gọn",
    run: async page => {
      await field(page, "settingSearch").fill("mat do");
      assert.equal(await page.locator("[data-pt-settings] > label:visible").count(), 1);
      await field(page, "density").selectOption("compact");
      await platform(page, "settings-apply").click();
      await page.waitForFunction(() => document.querySelector(".pt-workspace")?.dataset.density === "compact");
    }
  },
  "fps-monitor": {
    input: "Bắt đầu và tạm dừng phép đo",
    expected: "Nhận FPS dương và thời lượng khung hình tính bằng ms",
    run: async page => {
      await platform(page, "fps-start").click();
      await page.waitForFunction(() => Number(document.querySelector("[data-pt-fps]")?.textContent) > 0);
      assert.match(await page.locator("[data-pt-frame]").innerText(), /^\d+\.\d ms$/);
      await platform(page, "fps-pause").click();
      await status(page, "Đã tạm dừng");
    }
  }
};
