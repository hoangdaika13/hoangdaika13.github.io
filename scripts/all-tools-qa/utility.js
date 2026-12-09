"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const qrcode = require("qrcode");

const workspace = "[data-lab-work] .ut-workspace";
const studio = page => page.locator(workspace);
const field = (page, name) => studio(page).locator(`[name="${name}"]`);
const action = (page, id) => studio(page).locator(`[data-ut-action="${id}"]`).click();
const output = (page, selector = "[data-ut-output]") => studio(page).locator(selector).innerText();
const probe = (input, expected, run, condition = "Chromium · xử lý cục bộ") => ({ input, expected, run, condition });
function waitText(page, expression, selector = "[data-ut-output]") {
  return page.waitForFunction(({ selector, source, flags }) => new RegExp(source, flags).test(document.querySelector(selector)?.textContent || ""), {
    selector: `${workspace} ${selector}`, source: expression.source, flags: expression.flags
  });
}

module.exports = {
  "markdown-editor": probe("Tiêu đề và chữ đậm Markdown", "Bản xem trước có tiêu đề và thẻ strong", async page => {
    await field(page, "source").fill("# Bản QA\n\n**Nội dung đậm**");
    await action(page, "render-markdown");
    assert.equal(await studio(page).locator("[data-ut-output] h1").innerText(), "Bản QA");
    assert.equal(await studio(page).locator("[data-ut-output] strong").innerText(), "Nội dung đậm");
  }),
  "json-viewer": probe("JSON có số nguyên 900719925474099312345 và chuỗi Tiếng Việt", "Hiện giá trị chính xác, tìm theo đường dẫn", async page => {
    await field(page, "source").fill('{"id":900719925474099312345,"label":"Tiếng Việt"}');
    await action(page, "json-tree");
    assert.match(await output(page), /900719925474099312345/);
    await field(page, "json-search").fill("/label");
    assert.match(await output(page), /Tiếng Việt/);
    assert.doesNotMatch(await output(page), /900719925474099312345/);
  }),
  "api-tester": probe("GET /tests/fixtures/all-tools-response.json có query", "HTTP 200, thời gian, byte, JSON và header content-type", async (page, { origin }) => {
    await field(page, "url").fill(`${origin}/tests/fixtures/all-tools-response.json`);
    await field(page, "query-params").fill('{"lesson":"all-tools"}');
    await action(page, "api-run");
    await waitText(page, /HTTP 200 · \d+ ms · [\d.,]+ byte/, "[data-ut-api-summary]");
    assert.match(await output(page), /Real static HTTP response/);
    await studio(page).locator('[data-ut-api-tab="headers"]').click();
    assert.match(await output(page), /content-type/i);
  }, "HTTP thật · tệp thử nghiệm trên máy chủ Chromium cục bộ"),
  "regex-playground": probe("Bắt nhóm tên word trong Hoang8 Test và thay thế", "Kết quả [Hoang]8 [Test], hiện nhóm word", async page => {
    await field(page, "pattern").fill("(?<word>[A-Za-z]+)");
    await field(page, "source").fill("Hoang8 Test");
    await field(page, "replacement").fill("[$<word>]");
    await action(page, "regex-replace");
    await waitText(page, /\[Hoang\]8 \[Test\]/);
    assert.match(await output(page, "[data-ut-regex-match-list]"), /word/);
  }),
  "code-viewer": probe("Hai dòng mã JavaScript", "Hiện số dòng và giữ mã gốc", async page => {
    await field(page, "source").fill("const n = 8;\nconsole.log(n);");
    await action(page, "number-code");
    const code = await output(page);
    assert.match(code, /1\s+.*const n = 8;/);
    assert.match(code, /2\s+.*console\.log\(n\);/);
  }),
  "terminal-simulator": probe("Chạy echo Hoang8, rồi history", "Echo in văn bản, lịch sử ẩn nội dung echo", async page => {
    await field(page, "command").fill("echo Hoang8");
    await action(page, "terminal-run");
    assert.match(await output(page), /\nHoang8$/);
    await field(page, "command").fill("history");
    await action(page, "terminal-run");
    assert.match(await output(page), /echo \[nội dung không lưu\]/);
  }),
  "git-cheat-sheet": probe("Tìm rebase", "Liệt kê lệnh git rebase và ngữ cảnh", async page => {
    await field(page, "query").fill("rebase");
    await action(page, "git-search");
    assert.match(await output(page), /git rebase/);
  }),
  "github-integration": probe("Đọc metadata kho octocat/Hello-World", "Tên kho, số sao, giấy phép từ phản hồi GitHub", async page => {
    const url = "https://api.github.com/repos/octocat/Hello-World";
    const handler = route => route.fulfill({ json: { full_name: "octocat/Hello-World", description: "QA repository", stargazers_count: 42, forks_count: 7, open_issues_count: 1, language: "JavaScript", updated_at: "2026-10-30", license: { spdx_id: "MIT" } } });
    await page.route(url, handler);
    try {
      await field(page, "owner").fill("octocat");
      await field(page, "repo").fill("Hello-World");
      await action(page, "github-load");
      await waitText(page, /octocat\/Hello-World/);
      assert.match(await output(page), /Stars: 42[\s\S]*License: MIT/);
    } finally { await page.unroute(url, handler); }
  }, "Phản hồi GitHub mô phỏng trong kiểm thử lặp lại"),
  "console-log-viewer": probe("Nhập log cục bộ và làm mới", "Danh sách có thông điệp vừa nhập", async page => {
    await field(page, "log-message").fill("Nghiệm thu console Hoang8");
    await action(page, "runtime-add");
    assert.match(await output(page), /\[manual\] Nghiệm thu console Hoang8/);
  }),
  "error-monitor": probe("Gửi sự kiện lỗi kiểm thử trong cửa sổ", "Báo cáo có thông điệp lỗi", async page => {
    await page.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "All Tool QA sample error" })));
    await action(page, "runtime-refresh");
    assert.match(await output(page), /\[error\] All Tool QA sample error/);
  }, "Sự kiện ErrorEvent mô phỏng trong Chromium"),
  "dev-utilities": probe("Đọc CSV hai cột, hai hàng và lọc Dung", "Bảng chỉ hiện hàng Dung với dữ liệu đúng", async page => {
    await field(page, "csv-source").fill("Tên,Điểm\nHoàng,9\nDung,10");
    await action(page, "csv-preview");
    await field(page, "csv-search").fill("Dung");
    const table = studio(page).locator("[data-ut-csv-table] tbody tr");
    assert.equal(await table.count(), 1);
    assert.deepEqual(await table.locator("td").allTextContents(), ["Dung", "10"]);
  }),
  "text-compare": probe("So sánh dòng B được thay bằng C", "Dòng giống, dòng bỏ, dòng thêm đúng thứ tự", async page => {
    await field(page, "left").fill("A\nB");
    await field(page, "right").fill("A\nC");
    await action(page, "compare");
    assert.match(await output(page), /  A\n- B\n\+ C/);
  }),
  "json-formatter": probe("Định dạng và thu gọn số nguyên lớn và dạng khoa học", "Không đổi 900719925474099312345 và 1.2300e-4", async page => {
    const raw = '{"id":900719925474099312345,"n":1.2300e-4}';
    await field(page, "source").fill(raw);
    await action(page, "format-json");
    assert.equal(await output(page), '{\n  "id": 900719925474099312345,\n  "n": 1.2300e-4\n}');
    await action(page, "minify-json");
    assert.equal(await output(page), raw);
  }),
  "uuid-generator": probe("Tạo ba UUID", "Ba mã khác nhau, đúng định dạng UUID v4", async page => {
    await field(page, "count").fill("3");
    await action(page, "uuid-generate");
    const uuids = (await output(page)).trim().split("\n");
    assert.equal(new Set(uuids).size, 3);
    for (const id of uuids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  }),
  "hash-generator": probe("Băm abc với SHA-256", "Digest khớp vector kiểm chứng độc lập", async page => {
    const digest = createHash("sha256").update("abc").digest("hex");
    await field(page, "source").fill("abc");
    await action(page, "hash-run");
    await waitText(page, new RegExp(`^${digest}$`));
  }),
  "base64-encoder": probe("Mã hóa rồi giải mã chuỗi Học tập 🌍", "Base64 khớp dữ liệu UTF-8 chuẩn và khôi phục chuỗi", async page => {
    const input = "Học tập 🌍", encoded = Buffer.from(input).toString("base64");
    await field(page, "source").fill(input);
    await action(page, "base64-encode");
    assert.equal(await output(page), encoded);
    await field(page, "source").fill(encoded);
    await action(page, "base64-decode");
    assert.equal(await output(page), input);
  }),
  "timestamp-converter": probe("Unix giây 1700000000", "ISO đúng và Unix mili giây 1700000000000", async page => {
    await field(page, "source").fill("1700000000");
    await field(page, "time-format").selectOption("seconds");
    await action(page, "timestamp-run");
    assert.match(await output(page), /2023-11-14T22:13:20\.000Z[\s\S]*Unix ms: 1700000000000/);
  }),
  "multi-language": probe("Xem mẫu welcome tiếng Anh", "Hiện Welcome", async page => {
    await field(page, "language").selectOption("en");
    await field(page, "phrase").selectOption("welcome");
    await action(page, "language-preview");
    assert.equal(await output(page), "Welcome");
  }),
  "language-switcher": probe("Lưu English rồi tiếng Việt", "Workspace chuyển thuộc tính ngôn ngữ tương ứng", async page => {
    await field(page, "language").selectOption("en");
    await action(page, "language-apply");
    assert.equal(await studio(page).getAttribute("lang"), "en");
    await field(page, "language").selectOption("vi");
    await action(page, "language-apply");
    assert.equal(await studio(page).getAttribute("lang"), "vi");
  }),
  "weather-widget": probe("Thời tiết tại 21.0285, 105.8542", "Hiện 27 °C, 68%, và nguồn Open-Meteo", async page => {
    const pattern = "https://api.open-meteo.com/v1/forecast?*";
    const handler = route => route.fulfill({ json: { current: { temperature_2m: 27, relative_humidity_2m: 68, wind_speed_10m: 10, weather_code: 1, time: "2026-10-30T10:00" } } });
    await page.route(pattern, handler);
    try {
      await field(page, "lat").fill("21.0285");
      await field(page, "lon").fill("105.8542");
      await action(page, "weather-load");
      await waitText(page, /27 °C[\s\S]*68%[\s\S]*Open-Meteo/);
    } finally { await page.unroute(pattern, handler); }
  }, "Phản hồi Open-Meteo mô phỏng trong kiểm thử lặp lại"),
  clock: probe("Chọn UTC", "Hiện giờ thực và ngày có nhãn UTC", async page => {
    await field(page, "timezone").selectOption("UTC");
    assert.match(await output(page, "[data-ut-clock]"), /\d{1,2}:\d{2}:\d{2}/);
    assert.match(await output(page, "[data-ut-date]"), /· UTC$/);
  }),
  "system-status": probe("Đọc trạng thái trình duyệt", "Báo cáo online, CPU logic, viewport", async page => {
    await action(page, "system-inspect");
    await waitText(page, /Online:[\s\S]*CPU logic:[\s\S]*Viewport: \d+×\d+/i);
  }),
  "network-speed": probe("Tải pwa-512.png từ máy chủ QA", "Có kích thước, thời gian và Mbps", async page => {
    await action(page, "network-measure");
    await waitText(page, /Tệp thử:[\s\S]*\d+ ms[\s\S]*\d+\.\d+ Mbps/);
  }, "HTTP thật · tài nguyên cục bộ, thời gian theo phiên thử"),
  "memory-usage": probe("Đọc số liệu JS heap", "Hiện đơn vị bộ nhớ hoặc thông báo không hỗ trợ", async page => {
    await action(page, "system-inspect");
    await waitText(page, /JS heap: (?:\d+\.\d+ \w+B|không được trình duyệt cung cấp)/);
  }),
  "storage-usage": probe("Đọc kích thước các bản ghi", "Có số byte UTF-8 và phạm vi origin", async page => {
    await action(page, "system-inspect");
    await waitText(page, /\d+ byte \(ước lượng UTF-8\)[\s\S]*toàn origin/);
  }),
  "analytics-dashboard": probe("Làm mới hoạt động cục bộ", "Hiện tổng thao tác và số công cụ đã dùng", async page => {
    await action(page, "analytics-refresh");
    assert.match(await output(page), /Thao tác lưu: \d+[\s\S]*Công cụ đã dùng: \d+/);
  }),
  "notification-center": probe("Thêm thông báo và đánh dấu đã đọc", "Hiện thông báo thử trong danh sách và cập nhật đã đọc", async page => {
    const title = "Nhắc cập nhật nghiệm thu";
    await field(page, "title").fill(title);
    await action(page, "notification-add");
    await studio(page).locator("[data-ut-list]").getByText(title, { exact: true }).waitFor();
    await action(page, "notification-read");
    const read = await page.evaluate(title => JSON.parse(localStorage.getItem(`hh.utility-tools.v2.${HHAllToolState.accountScope()}`)).notifications.find(item => item.title === title)?.read, title);
    assert.equal(read, true);
  }),
  "smart-search": probe("Tìm JSON Formatter", "Hiện link chính tắc tới đúng công cụ", async page => {
    await field(page, "query").fill("JSON Formatter");
    await action(page, "smart-search");
    assert.equal(await studio(page).getByRole("link", { name: /JSON Formatter/ }).getAttribute("href"), "#/tools/json-formatter");
  }),
  "context-menu": probe("Bật menu, Shift+F10 mở, Escape đóng", "Menu tùy chỉnh mở và đóng theo bàn phím", async page => {
    await action(page, "context-toggle");
    await page.keyboard.press("Shift+F10");
    const menu = studio(page).locator("[data-ut-context]");
    await menu.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
  }),
  "floating-toolbar": probe("Bật thanh và di chuyển bằng phím mũi tên", "Thanh đổi tọa độ trong workspace", async page => {
    await studio(page).locator('[data-ut-action="toolbar-toggle"]').first().click();
    const toolbar = studio(page).locator("[data-ut-toolbar]");
    await toolbar.waitFor({ state: "visible" });
    const before = await toolbar.evaluate(node => node.offsetTop);
    await toolbar.locator("[data-ut-handle]").press("ArrowDown");
    assert.ok(await toolbar.evaluate(node => node.offsetTop) > before);
  }),
  "qr-scanner": probe("Từ chối camera, chọn ảnh QR PNG, rồi quét QR từ luồng video thử", "Gợi ý dùng ảnh, hai chế độ đọc đúng văn bản và camera dừng sau khi đọc", async page => {
    const content = "https://hoang8.com/#/tools/qr-scanner";
    const image = await qrcode.toBuffer(content, { width: 350 });
    await page.evaluate(() => {
      const device = navigator.mediaDevices;
      Object.defineProperty(device, "getUserMedia", { configurable: true, value: async () => { throw new DOMException("QA denied", "NotAllowedError"); } });
    });
    try {
      await action(page, "qr-camera-start");
      await waitText(page, /Quyền truy cập camera chưa được cấp.*chọn ảnh QR/, "[data-ut-status]");
      await field(page, "qr-file").setInputFiles({ name: "qa-qr.png", mimeType: "image/png", buffer: image });
      await action(page, "qr-scan");
      await waitText(page, /https:\/\/hoang8\.com\/#\/tools\/qr-scanner/);
      assert.equal(await output(page), content);

      const videoContent = "Hoang8 QR video QA";
      const frame = await qrcode.toDataURL(videoContent, { width: 350 });
      await page.evaluate(async frame => {
        const image = new Image();
        image.src = frame;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        window.allToolQRMedia = { stream: canvas.captureStream(10), draw: setInterval(() => context.drawImage(image, 0, 0), 100) };
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => window.allToolQRMedia.stream });
      }, frame);
      await action(page, "qr-camera-start");
      await action(page, "qr-camera-capture");
      await waitText(page, /Hoang8 QR video QA/);
      assert.equal(await output(page), videoContent);
      assert.equal(await page.evaluate(() => window.allToolQRMedia.stream.getVideoTracks()[0].readyState), "ended");
    } finally {
      await page.evaluate(() => {
        delete navigator.mediaDevices.getUserMedia;
        const media = window.allToolQRMedia;
        if (!media) return;
        clearInterval(media.draw);
        for (const track of media.stream.getTracks()) track.stop();
        delete window.allToolQRMedia;
      });
    }
  }, "QR thật trong ảnh PNG và luồng video canvas · quyền camera mô phỏng")
};
