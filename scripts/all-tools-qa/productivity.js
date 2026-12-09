"use strict";

const assert = require("node:assert/strict");

const studio = page => page.locator("[data-lab-work] .ut-workspace");
const field = (page, name) => studio(page).locator('[name="' + name + '"]');
const action = (page, id) => studio(page).locator('[data-ut-action="' + id + '"]').click();
const list = page => studio(page).locator("[data-ut-list]");
const text = (locator, expected) => locator.getByText(expected, { exact: true }).waitFor();
const output = page => studio(page).locator("[data-ut-output]");
const create = async (page, title, detail) => {
  await field(page, "title").fill(title);
  await field(page, "meta").fill(detail);
  await action(page, "record-add");
  await text(list(page), title);
};
const dateToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const timerValue = page => studio(page).locator("[data-ut-timer]").innerText();
const results = (input, expected, run, condition = "Chromium · dữ liệu cục bộ") => ({ input, expected, run, condition });

module.exports = {
  "productivity-dashboard": results("Làm mới sau khi lưu ghi chú trong All Tool", "Tổng ghi chú khớp dữ liệu của hồ sơ khách", async page => {
    const notesMetric = studio(page).locator("[data-ut-dashboard] article").filter({ hasText: "Ghi chú" });
    await action(page, "dashboard-refresh");
    assert.match(await notesMetric.locator("strong").innerText(), /^[1-9]\d*$/);
  }),
  notes: results("Thêm ghi chú «Kế hoạch nghiệm thu», sửa tiêu đề và tìm không dấu", "Ghi chú sửa được lưu và lọc theo tiêu đề", async page => {
    await create(page, "Kế hoạch nghiệm thu", "Nội dung kiểm tra");
    await studio(page).getByRole("button", { name: "Sửa Kế hoạch nghiệm thu" }).click();
    await field(page, "title").fill("Kế hoạch đã sửa");
    await action(page, "record-add");
    await field(page, "record-search").fill("ke hoach da sua");
    await text(list(page), "Kế hoạch đã sửa");
    assert.equal(await list(page).getByText("Kế hoạch nghiệm thu", { exact: true }).count(), 0);
  }),
  todo: results("Tạo việc, đánh dấu hoàn thành rồi chọn lọc Hoàn thành", "Việc vừa đánh dấu xuất hiện trong danh sách đã làm", async page => {
    await create(page, "Đọc tài liệu nghiệm thu", "Hoàn thành trong buổi kiểm tra");
    await list(page).locator("article").filter({ hasText: "Đọc tài liệu nghiệm thu" }).getByRole("button", { name: "Đánh dấu hoàn thành" }).click();
    await field(page, "record-state").selectOption("done");
    await text(list(page), "Đọc tài liệu nghiệm thu");
    assert.equal(await list(page).locator("article.is-done").filter({ hasText: "Đọc tài liệu nghiệm thu" }).count(), 1);
  }),
  kanban: results("Tạo thẻ rồi dùng menu Chuyển cột sang Hoàn thành", "Thẻ xuất hiện trong cột done", async page => {
    await create(page, "Xem lại luồng Kanban", "Thêm rồi đổi trạng thái");
    await list(page).locator("article").filter({ hasText: "Xem lại luồng Kanban" }).locator("[data-ut-record-column]").selectOption("done");
    await text(list(page).locator('[data-ut-drop="done"]'), "Xem lại luồng Kanban");
  }),
  pomodoro: results("Chọn 45/15 rồi chuyển sang nghỉ, chạy và tạm dừng", "Hiện 45:00 và 15:00 ở đúng chặng, sau đó báo Tạm dừng", async page => {
    await studio(page).locator('[data-ut-preset="45"]').click();
    assert.equal(await timerValue(page), "45:00");
    await action(page, "timer-break");
    assert.equal(await timerValue(page), "15:00");
    await action(page, "timer-start");
    await action(page, "timer-pause");
    assert.match(await studio(page).locator("[data-ut-phase]").innerText(), /Nghỉ ngơi.*Tạm dừng/);
  }),
  stopwatch: results("Chạy, đợi 1,1 giây, ghi vòng, tạm dừng", "Đồng hồ khác 00:00 và có Vòng 1", async page => {
    await action(page, "timer-start");
    await page.waitForTimeout(1100);
    await action(page, "timer-lap");
    await action(page, "timer-pause");
    assert.notEqual(await timerValue(page), "00:00");
    assert.match(await studio(page).locator("[data-ut-laps]").innerText(), /Vòng 1/);
  }),
  countdown: results("Bắt đầu đếm ngược 2 phút, tạm dừng rồi đặt lại", "Báo trạng thái Tạm dừng và trở lại 02:00 khi đặt lại", async page => {
    await field(page, "minutes").fill("2");
    await action(page, "timer-start");
    await action(page, "timer-pause");
    assert.match(await studio(page).locator("[data-ut-phase]").innerText(), /Tạm dừng/);
    await action(page, "timer-reset");
    assert.equal(await timerValue(page), "02:00");
  }),
  calendar: results("Thêm sự kiện 14:00 hôm nay, chuyển sang danh sách và xuất lịch", "Sự kiện có trong danh sách, tải calendar.ics", async page => {
    const title = "Buổi nghiệm thu All Tool";
    await field(page, "date").fill(dateToday() + "T14:00");
    await field(page, "calendar-view").selectOption("list");
    await create(page, title, "Kiểm thử lịch");
    const [download] = await Promise.all([page.waitForEvent("download"), action(page, "calendar-export")]);
    assert.equal(download.suggestedFilename(), "calendar.ics");
  }),
  reminder: results("Tạo nhắc việc với ngày giờ đã qua rồi đánh dấu hoàn thành", "Hiện Đến hạn và đưa mục vào danh sách hoàn thành", async page => {
    await field(page, "date").fill("2025-01-01T10:00");
    await create(page, "Nhắc nộp bản QA", "Nhắc khi công cụ đang mở");
    const record = list(page).locator("article").filter({ hasText: "Nhắc nộp bản QA" });
    assert.match(await record.innerText(), /Đến hạn/);
    await record.getByRole("button", { name: "Đánh dấu hoàn thành" }).click();
    await field(page, "record-state").selectOption("done");
    assert.equal(await record.count(), 1);
  }, "Không yêu cầu thông báo hệ điều hành"),
  calculator: results("Tính -.5 + 2 * (3 + 4), rồi thử chia cho 0", "Cho 13.5 và báo lỗi dữ liệu sai", async page => {
    await field(page, "expression").fill("-.5 + 2 * (3 + 4)");
    await action(page, "calculate");
    assert.equal(await output(page).innerText(), "13.5");
    await field(page, "expression").fill("1/0");
    await action(page, "calculate");
    assert.equal(await studio(page).locator("[data-ut-status]").getAttribute("data-state"), "error");
  }),
  "unit-converter": results("Đổi 2.5 km sang m và đảo chiều", "Hiện 2500 m rồi 0.0025 km", async page => {
    await field(page, "amount").fill("2.5");
    await field(page, "from").selectOption("km");
    await field(page, "to").selectOption("m");
    await action(page, "convert-unit");
    assert.match(await output(page).innerText(), /2(?:[.,\s]?500) m/);
    await action(page, "unit-swap");
    assert.match(await output(page).innerText(), /0[.,]0025 km/);
  }),
  "lorem-ipsum": results("Chọn tạo 2 đoạn", "Kết quả có đúng hai đoạn Lorem ipsum", async page => {
    await field(page, "count").fill("2");
    await action(page, "lorem-generate");
    const paragraphs = (await output(page).innerText()).split("\n\n");
    assert.equal(paragraphs.length, 2);
    assert.ok(paragraphs.every(paragraph => paragraph.startsWith("Lorem ipsum")));
  }),
  "password-toolkit": results("Tạo 3 mật khẩu 24 ký tự và bật Hiện", "Ba kết quả hợp lệ, được ẩn trước khi người dùng yêu cầu", async page => {
    await field(page, "length").fill("24");
    await field(page, "password-count").fill("3");
    await action(page, "password-generate");
    assert.match(await output(page).innerText(), /đang ẩn/);
    await action(page, "password-toggle");
    const lines = (await output(page).innerText()).trim().split("\n");
    assert.equal(lines.length, 3);
    assert.ok(lines.every(line => line.length === 24 && /[A-Z]/.test(line) && /[a-z]/.test(line) && /\d/.test(line) && /[^A-Za-z0-9]/.test(line)));
    await action(page, "password-clear");
    assert.match(await output(page).innerText(), /Chưa có kết quả/);
  }, "Web Crypto của Chromium"),
  "clipboard-manager": results("Ghi và đọc chuỗi Unicode QA, giữ tùy chọn lưu ở trạng thái tắt", "Chuỗi được ghi vào clipboard và đọc lại đúng", async page => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    try {
      await field(page, "source").fill("Nội dung clipboard nghiệm thu");
      await field(page, "clipboard-remember").uncheck();
      await action(page, "clipboard-write");
      await text(output(page), "Đã ghi clipboard. Lịch sử chỉ lưu nếu bạn bật tùy chọn.");
      await field(page, "source").fill("");
      await action(page, "clipboard-read");
      await text(output(page), "Nội dung clipboard nghiệm thu");
      assert.equal(await field(page, "source").inputValue(), "Nội dung clipboard nghiệm thu");
    } finally { await page.context().clearPermissions(); }
  }, "Clipboard Chromium với quyền được cấp cho phiên kiểm thử"),
  "clipboard-history": results("Chọn lưu bản sao rồi ghi dữ liệu QA, mở lại bản sao và xóa bản thử", "Bản sao hiện sau khi đồng ý, khôi phục đúng dữ liệu", async page => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    try {
      const source = "Bản sao người dùng đồng ý";
      await field(page, "source").fill(source);
      await field(page, "clipboard-remember").check();
      await action(page, "clipboard-write");
      const item = studio(page).locator("[data-ut-clipboard-list] article").filter({ hasText: source });
      await item.waitFor();
      await field(page, "source").fill("");
      await item.locator("[data-ut-clipboard-restore]").click();
      assert.equal(await field(page, "source").inputValue(), source);
      await item.locator("[data-ut-clipboard-delete]").click();
      await item.waitFor({ state: "detached" });
    } finally { await page.context().clearPermissions(); }
  }, "Clipboard Chromium với quyền được cấp cho phiên kiểm thử"),
  "activity-timeline": results("Làm mới sau khi tạo ghi chú trong All Tool", "Lịch sử có thao tác ghi chú và không chứa nội dung ghi chú", async page => {
    await action(page, "record-refresh");
    const timeline = await list(page).innerText();
    assert.match(timeline, /Notes|notes|Ghi chú/i);
    assert.doesNotMatch(timeline, /Nội dung kiểm tra|Dữ liệu khách All Tool riêng/);
  }),
  "recent-files": results("Chọn tệp văn bản UTF-8 «du-lieu-qa.txt»", "Danh sách hiển thị tên tệp và giữ nội dung tệp ngoài lịch sử", async page => {
    const title = "du-lieu-qa.txt";
    await field(page, "recent-file").setInputFiles({ name: title, mimeType: "text/plain", buffer: Buffer.from("Tệp dùng để kiểm tra") });
    await action(page, "files-add");
    await text(list(page), title);
    assert.doesNotMatch(await list(page).innerText(), /Tệp dùng để kiểm tra/);
  }),
  "pinned-tools": results("Chọn Calculator và lưu để ghim", "Mục ghim mở đường dẫn #/tools/calculator", async page => {
    await field(page, "title").selectOption({ label: "Calculator" });
    await action(page, "record-add");
    const card = list(page).locator("article").filter({ hasText: "Calculator" });
    await card.waitFor();
    assert.equal(await card.getByRole("link").getAttribute("href"), "#/tools/calculator");
  }),
  bookmark: results("Lưu liên kết JSON công khai của Hoang8.com", "Bookmark hiển thị và liên kết HTTPS đúng", async page => {
    const url = "https://hoang8.com/dinh-dang-json/";
    await create(page, "Định dạng JSON công khai", url);
    assert.equal(await list(page).locator("article").filter({ hasText: "Định dạng JSON công khai" }).getByRole("link").getAttribute("href"), url);
  }),
  "floating-quick-actions": results("Mở thanh nhanh, tải nhật ký rồi đóng thanh", "Tải all-tools-activity.json theo yêu cầu và thanh đóng được", async page => {
    const tray = studio(page).locator("[data-ut-floating]");
    await studio(page).getByRole("button", { name: "Bật/tắt thanh nhanh", exact: true }).click();
    await tray.waitFor();
    const [download] = await Promise.all([page.waitForEvent("download"), action(page, "quick-export")]);
    assert.equal(download.suggestedFilename(), "all-tools-activity.json");
    await tray.getByRole("button", { name: "Đóng", exact: true }).click();
    await tray.waitFor({ state: "hidden" });
  }),
  "focus-mode": results("Bật Focus Mode, bắt đầu 3 phút rồi kết thúc", "Thu gọn nội dung trong công cụ và trở lại giao diện bình thường", async page => {
    await field(page, "minutes").fill("3");
    await action(page, "timer-start");
    await action(page, "focus-toggle");
    assert.match(await studio(page).getAttribute("class"), /\but-focus-active\b/);
    await action(page, "focus-stop");
    assert.doesNotMatch(await studio(page).getAttribute("class"), /\but-focus-active\b/);
    assert.match(await timerValue(page), /^(02:5\d|03:00)$/);
  })
};
