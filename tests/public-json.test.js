const { before, test } = require("node:test");
const assert = require("node:assert/strict");

let processJson;
before(async () => {
  ({ processJson } = await import("../dinh-dang-json/app.mjs"));
});

test("JSON formatting preserves exact number and string lexemes, key order and duplicates", () => {
  const input = '{"2":[],"1":{},"ma":9007199254740993,"ma":-0,"so":1E+400,"note":"dấu \\" và  hai khoảng trắng"}';
  const result = processJson(input);
  assert.equal(result.ok, true);
  assert.equal(result.output, [
    "{",
    '  "2": [],',
    '  "1": {},',
    '  "ma": 9007199254740993,',
    '  "ma": -0,',
    '  "so": 1E+400,',
    '  "note": "dấu \\" và  hai khoảng trắng"',
    "}"
  ].join("\n"));
  assert.equal(processJson(result.output, "minify").output, input);
});

test("JSON formatter handles nested structures, scalar roots and whitespace inside strings", () => {
  assert.equal(processJson('{\r\n "a" : [ 1, { "b": true } ] }').output, [
    "{", '  "a": [', "    1,", "    {", '      "b": true', "    }", "  ]", "}"
  ].join("\n"));
  assert.equal(processJson('  "Hai  khoảng\\ntrắng"  ', "minify").output, '"Hai  khoảng\\ntrắng"');
  for (const scalar of ["false", "null", "-0", "1234.5"]) {
    assert.equal(processJson("  " + scalar + "\n").output, scalar);
  }
});

test("JSON validation identifies malformed data without producing a guessed replacement", () => {
  const result = processJson('{\n  "ten": "Lan",\n}', "validate");
  assert.equal(result.ok, false);
  assert.match(result.message, /dòng 3, cột 1/);
  assert.equal(result.offset, 18);
  assert.equal(result.output, undefined);
  assert.equal(processJson('{"ten":"Lan"}', "validate").ok, true);
  assert.equal(processJson('{"ten":"Lan"}', "validate").output, undefined);
  assert.equal(processJson("{ten:1}", "format").ok, false);
  assert.equal(processJson('{"ten":"Lan"', "minify").ok, false);
});

test("JSON tool bounds blank, large and deeply nested inputs", () => {
  assert.equal(processJson("  \n").ok, false);
  assert.match(processJson(" ".repeat(200_001)).message, /200\.000/);
  const deeplyNested = "[".repeat(1500) + "0" + "]".repeat(1500);
  assert.match(processJson(deeplyNested).message, /thụt lề quá dài/);
  assert.equal(processJson(deeplyNested, "minify").output, deeplyNested);
});
