"use strict";

const assert = require("node:assert/strict");

const field = (page, name) => page.locator('[data-tool-input="' + name + '"]');
const action = (page, name) => page.locator('[data-tool-action="' + name + '"]');
const outcome = page => page.locator("[data-tool-output]");
const status = page => page.locator("[data-tool-notice]");
const local = "Chromium, thao tác và dữ liệu trong trình duyệt";

async function waitValue(page, name, expected) {
  await page.waitForFunction(({ name, expected }) => document.querySelector('[data-tool-input="' + name + '"]')?.value === expected, { name, expected });
}

module.exports = {
  "ai-prompt-library": {
    input: "Prompt JSON gồm Chào {{name}}, biến name = Hoàng",
    expected: "Nhập được mục mới và kết quả là Chào Hoàng",
    condition: local,
    async run(page) {
      const prompt = { title: "Nghiệm thu prompt", tags: ["nghiem-thu"], content: "Chào {{name}}" };
      await page.locator("[data-tool-prompt-file]").setInputFiles({ name: "prompts.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ version: 1, prompts: [prompt] })) });
      const item = page.locator("[data-tool-list] article").filter({ hasText: prompt.title }).first();
      await item.locator('[data-tool-action="use-prompt"]').click();
      await page.locator('[data-prompt-variable="name"]').fill("Hoàng");
      await action(page, "render-prompt").click();
      assert.equal(await outcome(page).innerText(), "Chào Hoàng");
    }
  },
  "ai-prompt-optimizer": {
    input: "Tóm tắt lịch sử Hà Nội; mục tiêu ngắn gọn; Chat model",
    expected: "Sinh prompt có nội dung gốc, mục tiêu và định dạng yêu cầu",
    condition: "Chromium, bộ quy tắc cục bộ",
    async run(page) {
      await field(page, "source").fill("Tóm tắt lịch sử Hà Nội");
      await field(page, "goal").selectOption("concise");
      await field(page, "target").selectOption("chat");
      await action(page, "optimize-prompt").click();
      assert.match(await outcome(page).innerText(), /Tóm tắt lịch sử Hà Nội[\s\S]+/u);
      assert.match(await page.locator("[data-tool-state]").innerText(), /cục bộ/u);
    }
  },
  "workspace-tabs": {
    input: "Soạn và lưu tài liệu Bài nháp, sang tab khác rồi mở lại",
    expected: "Khôi phục đúng tên và nội dung của tab đã lưu",
    condition: local,
    async run(page) {
      const title = "Bài nháp nghiệm thu", body = "Văn bản riêng của tab đầu.";
      await field(page, "title").fill(title);
      await field(page, "document").fill(body);
      await action(page, "save-tab").click();
      const saved = page.getByRole("tab", { name: title, exact: true });
      await saved.waitFor();
      await action(page, "new-tab").click();
      await waitValue(page, "document", "");
      await saved.click();
      await waitValue(page, "document", body);
      assert.equal(await field(page, "title").inputValue(), title);
    }
  },
  "drag-drop-dashboard": {
    input: "Thêm widget Bộ đếm, tăng 1 lần",
    expected: "Widget mới hiện 1",
    condition: local,
    async run(page) {
      const counters = page.locator("[data-tool-dashboard] [data-widget-count]");
      const before = await counters.count();
      await field(page, "widget-kind").selectOption("counter");
      await action(page, "add-widget").click();
      await counters.nth(before).waitFor();
      await page.locator("[data-tool-dashboard] article").filter({ has: page.locator("[data-widget-count]") }).nth(before).locator('[data-tool-action="counter-up"]').click();
      await page.waitForFunction(index => document.querySelectorAll("[data-tool-dashboard] [data-widget-count]")[index]?.textContent === "1", before);
    }
  },
  "widget-marketplace": {
    input: "Cài Bộ đếm trong thư viện và tăng 1 lần",
    expected: "Thẻ widget có điều khiển và số đếm tăng đúng một",
    condition: local,
    async run(page) {
      const item = page.locator('[data-widget-id="counter"]');
      const install = item.locator('[data-tool-action="install-widget"]');
      if (await install.count()) await install.click();
      const count = item.locator("[data-widget-count]");
      await count.waitFor();
      const expected = Number(await count.innerText()) + 1;
      await item.locator('[data-tool-action="counter-up"]').click();
      await page.waitForFunction(value => document.querySelector('[data-widget-id="counter"] [data-widget-count]')?.textContent === String(value), expected);
    }
  },
  "plugin-system": {
    input: "Manifest line-sort, dữ liệu z / c / a",
    expected: "Engine bật và sắp đúng a, c, z",
    condition: "Chromium, engine danh sách cho phép",
    async run(page) {
      await field(page, "manifest").fill(JSON.stringify({ id: "matrix-sort", name: "Sắp xếp nghiệm thu", version: "1.0.0", engine: "line-sort", permissions: [] }));
      await action(page, "import-plugin").click();
      const item = page.locator("[data-tool-list] article").filter({ hasText: "Sắp xếp nghiệm thu" });
      await item.locator('[data-tool-action="toggle-plugin"]').click();
      await item.locator('[data-tool-action="run-plugin"]').waitFor();
      await field(page, "plugin-source").fill("z\nc\na");
      await item.locator('[data-tool-action="run-plugin"]').click();
      await page.waitForFunction(() => document.querySelector("[data-tool-output]")?.textContent.trim() === "a\nc\nz");
    }
  },
  "user-preferences-center": {
    input: "Chọn màu sáng, mật độ gọn, tiếng Việt và giảm chuyển động",
    expected: "Lưu bộ tùy chọn và áp dụng thuộc tính sáng/gọn lên workspace",
    condition: local,
    async run(page) {
      await page.locator('[name="pref-theme"]').selectOption("light");
      await page.locator('[name="pref-density"]').selectOption("compact");
      await page.locator('[name="pref-language"]').selectOption("vi");
      await page.locator('[name="pref-motion"]').check();
      await page.locator('[data-ut-action="preferences-save"]').click();
      assert.match(await page.locator("[data-ut-output]").innerText(), /light · compact · vi/u);
      const workspace = page.locator(".ut-workspace");
      assert.equal(await workspace.getAttribute("data-theme"), "light");
      assert.equal(await workspace.getAttribute("data-density"), "compact");
      await page.locator('[name="pref-theme"]').selectOption("system");
      await page.locator('[name="pref-density"]').selectOption("comfortable");
      await page.locator('[name="pref-motion"]').uncheck();
      await page.locator('[data-ut-action="preferences-save"]').click();
    }
  },
  "auto-save": {
    input: "Gõ nội dung rồi chờ tự lưu, thay văn bản và khôi phục",
    expected: "Bản tự lưu khôi phục đúng văn bản ban đầu",
    condition: local,
    async run(page) {
      const body = "Nội dung cần tự lưu trong IndexedDB.";
      await field(page, "document").fill(body);
      await page.waitForFunction(() => document.querySelector("[data-tool-save-state]")?.textContent.includes("Đã lưu"));
      await field(page, "document").evaluate(node => { node.value = "Thay đổi chưa lưu"; });
      await action(page, "restore-document").click();
      await waitValue(page, "document", body);
    }
  },
  "version-history": {
    input: "Tạo snapshot từ Dòng ban đầu, sau đó so sánh với Dòng đã chỉnh",
    expected: "Diff liệt kê dòng cũ và dòng mới",
    condition: local,
    async run(page) {
      await field(page, "label").fill("Phiên bản nghiệm thu");
      await field(page, "document").fill("Dòng ban đầu");
      await action(page, "create-version").click();
      const item = page.locator("[data-tool-list] article").filter({ hasText: "Phiên bản nghiệm thu" }).first();
      await item.waitFor();
      await field(page, "document").fill("Dòng đã chỉnh");
      await item.locator('[data-tool-action="compare-version"]').click();
      await page.waitForFunction(() => /Dòng ban đầu[\s\S]+Dòng đã chỉnh/.test(document.querySelector("[data-tool-output]")?.textContent));
    }
  },
  "file-explorer": {
    input: "Chọn tệp văn bản nghiệm thu, sửa rồi lưu",
    expected: "Nội dung đã chỉnh được lưu lại và xuất đúng tên tệp",
    condition: local,
    async run(page) {
      const name = "tep-nghiem-thu.txt", body = "Nội dung đã chỉnh và lưu.";
      await page.locator("[data-tool-file]").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from("Nội dung trước sửa.") });
      await page.getByRole("button", { name: new RegExp(name) }).first().click();
      await field(page, "file-content").fill(body);
      await action(page, "save-file").click();
      await page.waitForFunction(() => document.querySelector("[data-tool-notice]")?.textContent.includes("Đã lưu thay đổi tệp"));
      assert.equal(await field(page, "file-content").inputValue(), body);
      const download = page.waitForEvent("download");
      await action(page, "export-file").click();
      assert.equal((await download).suggestedFilename(), name);
    }
  },
  "monaco-code-editor": {
    input: 'Định dạng JSON {"id":900719925474099312345,"id":2}',
    expected: "Giữ nguyên số dài và hai khóa id, thêm xuống dòng",
    condition: "Chromium, bộ định dạng cục bộ và Monaco trên desktop",
    async run(page) {
      await field(page, "language").selectOption("json");
      const content = '{"id":900719925474099312345,"id":2}';
      const editor = page.locator("[data-tool-editor]");
      await editor.evaluate((node, value) => {
        if (node._editor) node._editor.setValue(value);
        else {
          const input = node.querySelector("textarea");
          input.value = value;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }, content);
      await action(page, "format-code").click();
      await page.waitForFunction(() => document.querySelector("[data-tool-notice]")?.textContent.includes("khóa giữ đúng"));
      const output = await editor.evaluate(node => node._editor?.getValue() ?? node.querySelector("textarea").value);
      assert.equal(output.replace(/\r\n/g, "\n"), '{\n  "id": 900719925474099312345,\n  "id": 2\n}');
    }
  },
  "ai-image-prompt-generator": {
    input: "Cầu Long Biên lúc bình minh; Photorealistic; 16:9",
    expected: "Văn bản chứa đề bài, tỉ lệ 16:9 và Negative Prompt",
    condition: "Chromium, bộ quy tắc cục bộ",
    async run(page) {
      await field(page, "source").fill("Cầu Long Biên lúc bình minh");
      await field(page, "goal").selectOption("photorealistic");
      await field(page, "target").selectOption("16:9");
      await action(page, "generate-image-prompt").click();
      const text = await outcome(page).innerText();
      assert.match(text, /Cầu Long Biên lúc bình minh/u);
      assert.match(text, /16:9/u);
      assert.match(text, /negative prompt/i);
    }
  },
  ocr: {
    input: "Ảnh PNG có chữ HH TOOLS STUDY 123; thử cắt vượt ảnh rồi hủy và thử lại",
    expected: "Báo vùng cắt sai, giữ văn bản khi hủy, nhận đúng STUDY 123 và bật nút xuất",
    condition: "Chromium với Tesseract WASM thật, ảnh kiểm thử tạo cục bộ",
    async run(page) {
      const image = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 780;
        canvas.height = 210;
        const context = canvas.getContext("2d");
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "black";
        context.font = "bold 48px Arial";
        context.fillText("HH TOOLS STUDY 123", 55, 125);
        return canvas.toDataURL().split(",")[1];
      });
      await page.locator("[data-tool-ocr-file]").setInputFiles({ name: "matrix-ocr.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
      await page.waitForFunction(() => !document.querySelector('[data-tool-action="recognize-ocr"]')?.disabled);
      await field(page, "ocr-language").selectOption("en");
      await field(page, "crop-x").fill("100");
      await action(page, "apply-crop").click();
      assert.equal(await field(page, "crop-w").getAttribute("aria-invalid"), "true");
      assert.match(await status(page).innerText(), /vượt mép ảnh/u);
      await field(page, "crop-x").fill("35");
      await field(page, "crop-y").fill("45");
      await field(page, "crop-w").fill("620");
      await field(page, "crop-h").fill("130");
      await action(page, "apply-crop").click();
      assert.match(await page.locator("[data-tool-ocr-preview]").innerText(), /620 × 130 px/u);
      const previousResult = "Văn bản đang sửa giữ lại khi hủy.";
      await field(page, "ocr-result").fill(previousResult);
      await page.evaluate(() => {
        document.querySelector('[data-tool-action="recognize-ocr"]').click();
        document.querySelector('[data-tool-action="cancel-ocr"]').click();
      });
      assert.match(await status(page).innerText(), /Đã dừng OCR/u);
      assert.equal(await field(page, "ocr-result").inputValue(), previousResult);
      await action(page, "recognize-ocr").click();
      await page.waitForFunction(() => /STUDY\s+123/.test(document.querySelector('[data-tool-input="ocr-result"]')?.value), null, { timeout: 45000 });
      assert.ok(await action(page, "export-ocr").isEnabled());
      assert.match(await status(page).innerText(), /Đã nhận dạng/u);
      await action(page, "reset-ocr-crop").click();
      assert.equal(await field(page, "crop-x").inputValue(), "0");
      assert.equal(await field(page, "crop-y").inputValue(), "0");
      assert.match(await page.locator("[data-tool-ocr-preview]").innerText(), /780 × 210 px/u);
    }
  }
};
