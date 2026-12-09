const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

const tool = import("../projects/hh-voice-studio/srt-shift.mjs");

test("the public SRT example matches the actual shifted output", async () => {
  const { shiftSrt } = await tool;
  const html = readFileSync(resolve(__dirname, "../projects/hh-voice-studio/index.html"), "utf8");
  function readExample(id) {
    const opening = `<pre id="${id}">`;
    return html.slice(html.indexOf(opening) + opening.length).split("</pre>", 1)[0].replaceAll("&gt;", ">");
  }
  assert.deepEqual(shiftSrt(readExample("srt-example-source"), "+1500"), { text: readExample("srt-example-result") + "\n", count: 2 });
});

test("SRT shifts forward and behind across minute and hour boundaries without renumbering or rewriting text", async () => {
  const { shiftSrt } = await tool;
  const original = "\uFEFF\r\n 07 \r\n00:59:59,900 --> 01:00:00,000\r\n Chào bạn! \r\n<i>Một dòng nữa</i>\r\n \r\n9\r\n01:00:12,001 --> 01:00:13,002\r\n日本語\r\n";
  const later = " 07 \n01:00:00,100 --> 01:00:00,200\n Chào bạn! \n<i>Một dòng nữa</i>\n\n9\n01:00:12,201 --> 01:00:13,202\n日本語\n";
  assert.deepEqual(shiftSrt(original, 200), { text: later, count: 2 });
  assert.deepEqual(shiftSrt(later, "-200"), { text: " 07 \n00:59:59,900 --> 01:00:00,000\n Chào bạn! \n<i>Một dòng nữa</i>\n\n9\n01:00:12,001 --> 01:00:13,002\n日本語\n", count: 2 });
});

test("SRT can land on timestamp zero or on the maximum and reports out of range", async () => {
  const { shiftSrt } = await tool;
  assert.match(shiftSrt("1\n00:00:00,001 --> 00:00:00,010\nBắt đầu", -1).text, /00:00:00,000 --> 00:00:00,009/);
  assert.match(shiftSrt("1\n99:59:59,997 --> 99:59:59,998\nKết thúc", 1).text, /99:59:59,998 --> 99:59:59,999/);
  assert.throws(() => shiftSrt("1\n00:00:00,001 --> 00:00:00,010\nBắt đầu", -2), /mốc mới sớm hơn/);
  assert.throws(() => shiftSrt("1\n99:59:59,997 --> 99:59:59,998\nKết thúc", 2), /mốc mới vượt/);
});

test("SRT rejects malformed blocks and values instead of returning a partial result", async () => {
  const { shiftSrt } = await tool;
  const valid = "1\n00:00:00,100 --> 00:00:01,000\nHợp lệ.";
  for (const [block, error] of [
    ["00:00:01,100 --> 00:00:02,000\nThiếu số.", /thứ 2.*số thứ tự/],
    ["2\n00:60:01,100 --> 00:60:02,000\nSai giờ.", /thứ 2.*mốc giờ/],
    ["2\n00:00:01.100 --> 00:00:02.000\nSai dấu.", /thứ 2.*mốc giờ/],
    ["2\n00:00:02,000 --> 00:00:01,100\nĐảo thời gian.", /thứ 2.*kết thúc/],
    ["2\n00:00:01,100 --> 00:00:02,000", /thứ 2.*nội dung/]
  ]) assert.throws(() => shiftSrt(`${valid}\n\n${block}`, 1500), error);
  for (const offset of ["1.5", "1e2", "", "360000000"]) {
    assert.throws(() => shiftSrt(valid, offset), /số mili giây nguyên/);
  }
  assert.throws(() => shiftSrt(" ".repeat(500001), 0), /500.000/);
  assert.throws(() => shiftSrt(Array(5001).fill(valid).join("\n\n"), 0), /5.000/);
});
