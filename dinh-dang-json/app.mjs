const MAX_INPUT = 200_000;
const MAX_OUTPUT = 1_000_000;
const TOKEN = /"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^{}\[\],:" \t\r\n]+/g;

function getSyntaxIssue(source, message) {
  const position = /position\s+(\d+)/i.exec(message);
  const located = /line\s+(\d+)\s+(?:and\s+)?column\s+(\d+)/i.exec(message);
  const incomplete = /unexpected end|end of data|end of input|unterminated/i.test(message);
  const offset = position ? Math.min(source.length, Number(position[1])) : incomplete && !located ? source.length : null;
  let location = "";
  if (offset !== null) {
    const lines = source.slice(0, offset).split(/\r\n|\n|\r/);
    location = " ở dòng " + lines.length + ", cột " + (lines.at(-1).length + 1);
  } else if (located) {
    location = " ở dòng " + located[1] + ", cột " + located[2];
  }
  let hint = "Kiểm tra dấu phẩy, dấu ngoặc và dấu nháy kép gần vị trí lỗi.";
  if (/property name|double-quoted property/i.test(message)) {
    hint = "Đặt tên khóa trong dấu nháy kép và kiểm tra dấu phẩy sau mục cuối.";
  } else if (incomplete) {
    hint = "Kiểm tra dấu nháy hoặc dấu ngoặc đóng ở cuối dữ liệu.";
  }
  return { ok: false, message: "JSON chưa hợp lệ" + location + ". " + hint, offset };
}

function pretty(tokens) {
  const lines = [];
  let depth = 0;
  let size = 0;
  const write = (piece) => {
    size += piece.length;
    if (size > MAX_OUTPUT) return false;
    lines.push(piece);
    return true;
  };
  const breakLine = () => write("\n" + "  ".repeat(depth));
  for (const [index, token] of tokens.entries()) {
    if (token === "{" || token === "[") {
      depth++;
      const closing = token === "{" ? "}" : "]";
      if (!write(token) || (tokens[index + 1] !== closing && !breakLine())) return null;
      continue;
    }
    if (token === "}" || token === "]") {
      depth--;
      const opening = token === "}" ? "{" : "[";
      if ((tokens[index - 1] !== opening && !breakLine()) || !write(token)) return null;
      continue;
    }
    if (!write(token === ":" ? ": " : token) || (token === "," && !breakLine())) return null;
  }
  return lines.join("");
}

export function processJson(source, mode = "format") {
  if (source.length > MAX_INPUT) {
    return { ok: false, message: "JSON vượt giới hạn 200.000 ký tự. Hãy kiểm tra từng phần hợp lệ riêng." };
  }
  if (!source.trim()) return { ok: false, message: "Dán JSON hoặc chọn Dùng ví dụ để bắt đầu." };

  try {
    JSON.parse(source);
  } catch (error) {
    return getSyntaxIssue(source, error.message);
  }

  if (mode === "validate") return { ok: true, message: "JSON hợp lệ." };

  // Parse checks syntax. Change only whitespace between tokens to retain exact numbers and keys.
  const tokens = Array.from(source.matchAll(TOKEN), ([token]) => token);
  const output = mode === "minify" ? tokens.join("") : pretty(tokens);
  if (output === null) {
    return { ok: false, message: "Kết quả thụt lề quá dài. Hãy thử Thu gọn hoặc xử lý từng phần JSON riêng." };
  }
  return { ok: true, output, message: mode === "minify" ? "JSON hợp lệ. Đã thu gọn thành một dòng." : "JSON hợp lệ. Đã thụt lề 2 dấu cách." };
}

function mount(tool) {
  const input = tool.querySelector("#json-input");
  const output = tool.querySelector("#json-output");
  const status = tool.querySelector("#json-status");
  const copy = tool.querySelector('[data-json-action="copy"]');
  const clear = () => {
    output.value = "";
    copy.disabled = true;
    input.removeAttribute("aria-invalid");
    status.textContent = "";
    delete status.dataset.tone;
  };

  input.addEventListener("input", clear);
  tool.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-json-action]");
    if (!button || button.disabled) return;
    const action = button.dataset.jsonAction;
    if (action === "example") {
      input.value = input.defaultValue;
      clear();
      input.focus();
      return;
    }

    if (action === "copy") {
      const text = output.value;
      try {
        await navigator.clipboard.writeText(text);
        if (output.value === text) status.textContent = "Đã sao chép kết quả.";
      } catch {
        if (output.value !== text) return;
        output.focus();
        output.select();
        status.textContent = "Kết quả đã được chọn. Dùng lệnh sao chép trên thiết bị.";
      }
      return;
    }

    clear();
    if (input.value.length <= MAX_INPUT && input.value.trim()) {
      window.HHPublicSeoEvents?.record("json-formatter", "started");
    }
    const result = processJson(input.value, action);
    status.textContent = result.message;
    status.dataset.tone = result.ok ? "success" : "error";
    if (!result.ok) {
      input.setAttribute("aria-invalid", "true");
      input.focus();
      if (Number.isInteger(result.offset)) input.setSelectionRange(result.offset, result.offset);
      return;
    }
    if (result.output !== undefined) {
      output.value = result.output;
      copy.disabled = false;
    }
    window.HHPublicSeoEvents?.record("json-formatter", "completed");
  });
  tool.hidden = false;
}

const tool = globalThis.document?.querySelector("#json-tool");
if (tool) mount(tool);
