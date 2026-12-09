const TIMING = /^(\d{2}):([0-5]\d):([0-5]\d),(\d{3})[ \t]+-->[ \t]+(\d{2}):([0-5]\d):([0-5]\d),(\d{3})$/;
const MAX_TIMESTAMP = 359999999;
const MAX_SOURCE_LENGTH = 500000;
const MAX_FILE_BYTES = 2000000;
const MAX_CUES = 5000;

function milliseconds(hours, minutes, seconds, fractional) {
  return Number(hours) * 3600000 + Number(minutes) * 60000 + Number(seconds) * 1000 + Number(fractional);
}

function formatTimestamp(value) {
  const hours = String(Math.floor(value / 3600000)).padStart(2, "0");
  const minutes = String(Math.floor(value / 60000) % 60).padStart(2, "0");
  const seconds = String(Math.floor(value / 1000) % 60).padStart(2, "0");
  const fractional = String(value % 1000).padStart(3, "0");
  return `${hours}:${minutes}:${seconds},${fractional}`;
}

function parseOffset(value) {
  const input = String(value).trim();
  const offset = Number(input);
  if (!/^[+-]?\d+$/.test(input) || !Number.isSafeInteger(offset) || Math.abs(offset) > MAX_TIMESTAMP) {
    throw new Error("Nhập số mili giây nguyên, ví dụ 1500 hoặc -1500, trong khoảng ±359.999.999.");
  }
  return offset;
}

function validateSource(source) {
  if (source.length > MAX_SOURCE_LENGTH) throw new Error("Phụ đề vượt 500.000 ký tự.");
  if (!source.trim()) throw new Error("Dán nội dung SRT hoặc chọn một tệp phụ đề.");
  if (source.includes("\0")) throw new Error("Nguồn phụ đề chứa ký tự điều khiển. Hãy lưu tệp bằng mã hóa UTF-8.");
}

export function shiftSrt(source, value) {
  validateSource(source);
  const offset = parseOffset(value);
  const sourceLines = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const first = sourceLines.findIndex((line) => line.trim());
  const last = sourceLines.findLastIndex((line) => line.trim());
  const blocks = sourceLines.slice(first, last + 1).join("\n").split(/\n(?:[ \t]*\n)+/);
  if (blocks.length > MAX_CUES) throw new Error("Phụ đề vượt 5.000 khối.");
  const result = blocks.map((block, index) => {
    const [ordinal, range, ...lines] = block.split("\n");
    const timing = range?.trim().match(TIMING);
    const location = `Khối phụ đề thứ ${index + 1}`;
    if (!/^\d+$/.test(ordinal.trim()) || /^0+$/.test(ordinal.trim())) {
      throw new Error(`${location}: cần một số thứ tự nguyên dương ở dòng đầu.`);
    }
    if (!timing) throw new Error(`${location}: cần mốc giờ dạng HH:MM:SS,mmm --> HH:MM:SS,mmm.`);
    if (!lines.some((line) => line.trim())) throw new Error(`${location}: cần nội dung phụ đề.`);

    const start = milliseconds(...timing.slice(1, 5));
    const end = milliseconds(...timing.slice(5, 9));
    if (end <= start) throw new Error(`${location}: mốc kết thúc phải sau mốc bắt đầu.`);
    if (start + offset < 0) {
      throw new Error(`${location}: mốc mới sớm hơn 00:00:00,000. Hãy giảm mức dịch về trước.`);
    }
    if (end + offset > MAX_TIMESTAMP) {
      throw new Error(`${location}: mốc mới vượt 99:59:59,999. Hãy giảm mức dịch về sau.`);
    }
    return [ordinal, `${formatTimestamp(start + offset)} --> ${formatTimestamp(end + offset)}`, ...lines].join("\n");
  });
  return { text: `${result.join("\n\n")}\n`, count: result.length };
}

const form = globalThis.document?.querySelector("[data-srt-shift-form]");
if (form) {
  const fieldset = form.querySelector("fieldset");
  const file = form.querySelector("#srt-shift-file");
  const source = form.querySelector("#srt-shift-source");
  const offsetInput = form.querySelector("#srt-shift-offset");
  const output = form.querySelector("#srt-shift-output");
  const notice = form.querySelector("[data-srt-shift-status]");
  const copy = form.querySelector("[data-srt-shift-copy]");
  const download = form.querySelector("[data-srt-shift-download]");
  let fileRevision = 0;
  let resultRevision = 0;

  function setNotice(message, error = false) {
    notice.textContent = message;
    notice.classList.toggle("srt-error", error);
  }

  function clearOutput() {
    resultRevision += 1;
    output.value = "";
    copy.disabled = true;
    download.disabled = true;
  }

  source.addEventListener("input", () => {
    fileRevision += 1;
    clearOutput();
    setNotice("");
  });
  offsetInput.addEventListener("input", () => {
    clearOutput();
    setNotice("");
  });

  form.querySelector("[data-srt-shift-sample]").addEventListener("click", () => {
    fileRevision += 1;
    source.value = document.querySelector("#srt-example-source").textContent.trim();
    offsetInput.value = "1500";
    clearOutput();
    setNotice("Đã nạp mẫu. Chọn Dịch mốc thời gian để xem kết quả.");
    source.focus();
  });

  file.addEventListener("change", async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = "";
    const revision = ++fileRevision;
    if (selected.size > MAX_FILE_BYTES) {
      setNotice("Tệp phụ đề vượt 2 MB.", true);
      return;
    }
    let content;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(await selected.arrayBuffer());
    } catch {
      if (revision === fileRevision) setNotice("Chưa đọc được tệp UTF-8. Hãy lưu lại với mã hóa UTF-8 rồi chọn tệp.", true);
      return;
    }
    if (revision !== fileRevision) return;
    try {
      validateSource(content);
    } catch (error) {
      setNotice(error.message, true);
      return;
    }
    source.value = content;
    clearOutput();
    setNotice("Đã nạp tệp. Nhập số mili giây cần dịch.");
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearOutput();
    let result;
    try {
      validateSource(source.value);
      const offset = parseOffset(offsetInput.value);
      globalThis.HHPublicSeoEvents?.record("srt-shift", "started");
      result = shiftSrt(source.value, offset);
    } catch (error) {
      setNotice(error.message, true);
      return;
    }
    output.value = result.text;
    copy.disabled = false;
    download.disabled = false;
    setNotice(`Đã xử lý ${result.count} khối phụ đề. Bạn có thể sao chép hoặc tải tệp SRT.`);
    globalThis.HHPublicSeoEvents?.record("srt-shift", "completed");
  });

  copy.addEventListener("click", async () => {
    const revision = resultRevision;
    try {
      await navigator.clipboard.writeText(output.value);
      if (revision === resultRevision) setNotice("Đã sao chép phụ đề.");
    } catch {
      if (revision !== resultRevision) return;
      output.select();
      setNotice("Đã chọn kết quả. Dùng lệnh sao chép trên thiết bị của bạn.");
    }
  });

  download.addEventListener("click", () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([output.value], { type: "application/x-subrip;charset=utf-8" }));
    link.download = "phu-de-da-dich.srt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  fieldset.disabled = false;
}
