import { COLORS, FACE_ORDER } from "./rubik-engine.mjs?v=6";
import { faceNames, whiteBottomSticker } from "./rubik-player.mjs?v=8";
import { cameraError, decodePhoto } from "./rubik-scan.mjs?v=2";
import { sampleScanGrid, scanBounds, scanQualityHint, SCAN_FACES, SCAN_ORDER } from "./rubik-scan-colors.mjs?v=2";

const FRAME_SIZE = 288;
const stickerName = (value) => SCAN_FACES[value]?.name || "chưa nhập";

function paintColor(node, value) {
  node.dataset.color = value;
  node.style.setProperty("--rb-check-color", COLORS[whiteBottomSticker(value)] || "transparent");
}

export function mountCheckCamera(host, { signal, face, expected = "", initialObservations, onObservation, onInvalidate, onClose } = {}) {
  if (signal?.aborted) return () => {};
  const events = new AbortController();
  const listen = (target, type, callback) => target.addEventListener(type, callback, { signal: events.signal });
  const panel = document.createElement("section");
  panel.className = "rb-check";
  panel.dataset.rbCheck = "";
  panel.innerHTML = [
    '<div class="rb-check-heading"><h4 tabindex="-1" data-rb-check-heading>Đối chiếu khối đang cầm</h4>',
    '<button type="button" data-rb-check-close>Đóng kiểm tra</button></div>',
    '<p class="rb-note">Đặt khối theo mẫu trước khi chụp. Bạn cũng có thể tô từng ô theo khối thật.</p>',
    '<nav class="rb-check-faces" aria-label="Mặt cần đối chiếu">',
    SCAN_ORDER.map((value) => '<button type="button" data-rb-check-face="' + value + '"><i aria-hidden="true"></i>' + value + '<span class="rb-check-face-indicator" aria-hidden="true"></span></button>').join(""),
    '</nav><p class="rb-check-direction"><strong data-rb-check-direction></strong><span data-rb-check-top></span></p>',
    '<div class="rb-check-media"><div class="rb-scan-view" data-rb-check-view hidden>',
    '<video data-rb-check-video autoplay muted playsinline aria-hidden="true" hidden></video>',
    '<canvas data-rb-check-image width="288" height="288" aria-label="Ảnh mặt đang đối chiếu" hidden></canvas>',
    '<div class="rb-scan-reticle" aria-hidden="true"></div></div>',
    '<div class="rb-controls"><button type="button" data-rb-check-camera>Mở camera</button>',
    '<button type="button" data-rb-check-capture hidden disabled>Chụp mặt này</button>',
    '<button type="button" data-rb-check-stop hidden>Tắt camera</button>',
    '<button type="button" data-rb-check-pick>Chọn ảnh mặt này</button>',
    '<input type="file" accept="image/*" data-rb-check-photo hidden></div>',
    '<p class="rb-note" role="status" data-rb-check-media>Ảnh được đọc trên thiết bị.</p></div>',
    '<div class="rb-check-comparison"><div><strong>Mặt đang thấy</strong>',
    '<div class="rb-check-grid" role="group" aria-label="Tô chín ô của mặt đang thấy">',
    Array.from({ length: 9 }, (_, index) => '<button type="button" data-rb-check-cell="' + index + '"><span aria-hidden="true"></span></button>').join(""),
    '</div></div>',
    '<div><strong>Mặt dự kiến</strong><div class="rb-check-grid rb-check-grid-expected" role="group" aria-label="Chín ô dự kiến sau nước xoay">',
    Array.from({ length: 9 }, (_, index) => '<span role="img" data-rb-check-expected="' + index + '"><i aria-hidden="true"></i></span>').join(""),
    '</div></div></div>',
    '<div class="rb-check-palette" role="group" aria-label="Màu dùng để tô ô">',
    SCAN_ORDER.map((value) => '<button type="button" data-rb-check-color="' + value + '"><i aria-hidden="true"></i>' + stickerName(value) + '</button>').join(""),
    '</div><p class="rb-note" data-rb-check-grid-note role="status"></p>',
    '<p class="rb-check-report" data-rb-check-report role="status" hidden></p>',
    '<div class="rb-controls"><button class="rb-primary" type="button" data-rb-check-confirm>Đối chiếu mặt này</button>',
    '<button type="button" data-rb-check-next hidden></button></div>'
  ].join("");
  host.append(panel);

  const el = (key) => panel.querySelector("[data-rb-check-" + key + "]");
  const faceButtons = [...panel.querySelectorAll("[data-rb-check-face]")];
  const cells = [...panel.querySelectorAll("[data-rb-check-cell]")];
  const expectedCells = [...panel.querySelectorAll("[data-rb-check-expected]")];
  const palette = [...panel.querySelectorAll("[data-rb-check-color]")];
  const photo = el("photo");
  const video = el("video");
  const image = el("image");
  const context = image.getContext("2d", { willReadFrequently: true });
  const records = Object.fromEntries(SCAN_ORDER.map((key) => [
    key, { colors: Array.from({ length: 9 }, (_, index) => index === 4 ? key : ""), reasons: Array(9).fill("") }
  ]));
  const confirmed = {};
  for (const side of SCAN_ORDER) {
    const colors = initialObservations?.[side];
    if (typeof colors !== "string" || !/^[URFDLB]{9}$/.test(colors) || colors[4] !== side) continue;
    confirmed[side] = colors;
    records[side].colors = [...colors];
  }
  let current = SCAN_ORDER.includes(face) ? face : "F";
  let color = current;
  let nextFace;
  let stream;
  let closed = false;
  let cameraRequest = 0;
  let photoRequest = 0;

  for (const button of [...faceButtons, ...palette]) {
    paintColor(button.querySelector("i"), button.dataset.rbCheckFace || button.dataset.rbCheckColor);
  }

  function setMedia(message) {
    el("media").textContent = message;
  }

  function showVideoCapture() {
    el("capture").disabled = !stream || video.readyState < 2 || !video.videoWidth;
  }

  function refreshView() {
    el("view").hidden = video.hidden && image.hidden;
  }

  function clearImage() {
    image.hidden = true;
    context?.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
    refreshView();
  }

  function stopCamera() {
    cameraRequest += 1;
    for (const track of stream?.getTracks() || []) track.stop();
    stream = undefined;
    if (video.srcObject) video.pause();
    video.srcObject = null;
    video.hidden = true;
    el("camera").hidden = false;
    el("camera").disabled = false;
    el("capture").hidden = true;
    el("stop").hidden = true;
    refreshView();
    showVideoCapture();
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMedia("Camera không khả dụng. Bạn có thể chọn ảnh hoặc tô màu từng ô.");
      return;
    }
    const request = ++cameraRequest;
    photoRequest += 1;
    el("camera").disabled = true;
    el("stop").hidden = false;
    setMedia("Đang chờ cấp quyền camera.");
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      if (request !== cameraRequest || closed || document.hidden) {
        opened.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = opened;
      for (const track of opened.getVideoTracks()) {
        listen(track, "ended", () => {
          if (stream !== opened) return;
          stopCamera();
          setMedia("Camera đã ngắt kết nối. Bạn có thể chọn ảnh hoặc tô từng ô.");
        });
      }
      video.srcObject = opened;
      video.hidden = false;
      el("camera").hidden = true;
      el("capture").hidden = false;
      clearImage();
      await video.play();
      if (request !== cameraRequest || closed) return;
      showVideoCapture();
      setMedia("Căn chín ô kín lưới rồi chụp.");
      el("capture").focus({ preventScroll: true });
    } catch (error) {
      if (request !== cameraRequest || closed) return;
      stopCamera();
      setMedia(cameraError(error));
    }
  }

  function showReport(report) {
    const status = el("report");
    status.textContent = report?.message || "";
    status.hidden = !status.textContent;
    status.dataset.tone = report?.tone || "";
    nextFace = SCAN_ORDER.includes(report?.nextFace) ? report.nextFace : "";
    const next = el("next");
    next.hidden = !nextFace || nextFace === current;
    next.textContent = nextFace ? "Kiểm tra thêm mặt " + stickerName(nextFace) : "";
  }

  function updateReport() {
    showReport(onObservation?.({ ...confirmed }, current));
  }

  function invalidateFace() {
    if (!Object.hasOwn(confirmed, current)) return;
    delete confirmed[current];
    onInvalidate?.(current);
    updateReport();
  }

  function updateGrid() {
    const offset = FACE_ORDER.indexOf(current) * 9;
    const target = expected.slice(offset, offset + 9);
    const { colors, reasons } = records[current];
    let mismatch = 0;
    const unclear = reasons.filter(Boolean).length;
    const missing = colors.filter((value) => !value).length;
    for (const [index, button] of cells.entries()) {
      const value = colors[index];
      const planned = target[index] || "";
      const different = Boolean(value && planned && value !== planned && !reasons[index]);
      if (different) mismatch += 1;
      paintColor(button, value);
      paintColor(expectedCells[index], planned);
      button.toggleAttribute("data-rb-check-diff", different);
      expectedCells[index].toggleAttribute("data-rb-check-diff", different);
      button.toggleAttribute("data-rb-check-uncertain", Boolean(reasons[index]));
      button.querySelector("span").textContent = reasons[index] ? "!" : different ? "×" : index === 4 ? "Tâm" : "";
      expectedCells[index].querySelector("i").textContent = different ? "×" : index === 4 ? "Tâm" : "";
      const position = index === 4 ? "Ô tâm" : "Ô " + (index + 1);
      button.setAttribute("aria-label", position + " màu " + stickerName(value) + (reasons[index] ? ". " + reasons[index] : different ? ". Dự kiến " + stickerName(planned) : ""));
      expectedCells[index].setAttribute("aria-label", position + " dự kiến màu " + stickerName(planned));
    }
    for (const button of faceButtons) {
      const value = button.dataset.rbCheckFace;
      const saved = Object.hasOwn(confirmed, value);
      button.setAttribute("aria-label", "Mặt " + faceNames[value].toLowerCase() + ", tâm " + stickerName(value) + (saved ? ", đã đối chiếu" : ""));
      button.setAttribute("aria-current", value === current ? "step" : "false");
      button.querySelector(".rb-check-face-indicator").textContent = saved ? "✓" : "";
    }
    for (const button of palette) button.setAttribute("aria-pressed", String(button.dataset.rbCheckColor === color));

    const wrongCenter = colors[4] !== current;
    const note = el("grid-note");
    if (wrongCenter) note.textContent = "Tâm của mặt này cần là màu " + stickerName(current) + ". Hãy kiểm tra cách cầm hoặc chọn lại mặt.";
    else if (unclear) note.textContent = "Có " + unclear + " ô cần kiểm tra. Chọn đúng màu rồi chạm các ô có dấu !.";
    else if (missing) note.textContent = "Chọn một màu rồi chạm vào ô cần tô. Còn " + missing + " ô.";
    else if (mismatch) note.textContent = mismatch + " ô khác dự kiến trên mặt này. Các ô khác mang dấu ×.";
    else note.textContent = "Chín ô trên mặt này trùng với hình dự kiến.";
    el("confirm").disabled = Boolean(missing || unclear || wrongCenter);
    el("next").hidden = !nextFace || current === nextFace;
  }

  function selectFace(value, focus = false) {
    photoRequest += 1;
    current = value;
    color = current;
    const { top } = SCAN_FACES[value];
    el("direction").textContent = "Hướng mặt " + stickerName(value) + " vào camera";
    el("top").textContent = "Cạnh trên giáp mặt " + stickerName(top) + ".";
    clearImage();
    setMedia(stream ? "Căn chín ô của mặt này rồi chụp." : "Chọn ảnh, mở camera hoặc tô màu cho mặt này.");
    updateGrid();
    if (focus) {
      const target = stream ? el("capture") : el("camera");
      target.focus();
    }
  }

  function readFrame(source, width, height) {
    if (!context || Math.min(width, height) < 9) {
      setMedia("Ảnh quá nhỏ hoặc không thể đọc khung hình. Hãy chọn ảnh rõ hơn hoặc tô từng ô.");
      return;
    }
    const { x, y, side } = scanBounds(width, height);
    context.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
    context.drawImage(source, x, y, side, side, 0, 0, FRAME_SIZE, FRAME_SIZE);
    const sample = sampleScanGrid(context.getImageData(0, 0, FRAME_SIZE, FRAME_SIZE));
    const record = records[current];
    record.colors = sample.map(({ code }) => code);
    record.reasons = sample.map(({ reason }) => reason);
    if (record.colors[4] !== current) record.reasons[4] = "Ảnh có thể đang hướng nhầm mặt. Kiểm tra màu tâm.";
    image.hidden = false;
    refreshView();
    invalidateFace();
    setMedia(scanQualityHint(sample) || "Đã đọc ảnh. Kiểm tra các ô và xác nhận mặt này.");
    updateGrid();
    const firstUnclear = record.reasons.findIndex(Boolean);
    cells[Math.max(0, firstUnclear)].focus({ preventScroll: true });
  }

  async function readPhoto(file) {
    if (!file) return;
    if ((file.type && !file.type.startsWith("image/")) || file.size > 25 * 1024 * 1024) {
      setMedia("Hãy chọn ảnh một mặt Rubik có dung lượng tối đa 25 MB.");
      return;
    }
    const request = ++photoRequest;
    stopCamera();
    clearImage();
    setMedia("Đang đọc ảnh trên thiết bị.");
    let decoded;
    try {
      decoded = await decodePhoto(file);
      if (request !== photoRequest || closed) return;
      readFrame(decoded.source, decoded.width, decoded.height);
    } catch {
      if (request === photoRequest && !closed) setMedia("Chưa đọc được ảnh. Hãy chọn ảnh khác hoặc tô từng ô.");
    } finally {
      decoded?.release();
    }
  }

  function dispose() {
    if (closed) return;
    closed = true;
    photoRequest += 1;
    events.abort();
    signal?.removeEventListener("abort", dispose);
    stopCamera();
    clearImage();
    panel.remove();
  }

  function close() {
    dispose();
    onClose?.();
  }

  listen(el("camera"), "click", startCamera);
  listen(el("stop"), "click", () => {
    stopCamera();
    setMedia("Đã tắt camera. Bạn vẫn có thể sửa màu đang hiển thị.");
    el("camera").focus();
  });
  listen(el("pick"), "click", () => photo.click());
  listen(photo, "change", () => {
    const file = photo.files?.[0];
    photo.value = "";
    readPhoto(file);
  });
  listen(video, "loadeddata", showVideoCapture);
  listen(video, "playing", showVideoCapture);
  listen(el("capture"), "click", () => {
    if (!el("capture").disabled) readFrame(video, video.videoWidth, video.videoHeight);
  });
  listen(el("close"), "click", close);
  listen(el("confirm"), "click", () => {
    if (el("confirm").disabled) return;
    confirmed[current] = records[current].colors.join("");
    updateReport();
    updateGrid();
  });
  listen(el("next"), "click", () => {
    if (nextFace) selectFace(nextFace, true);
  });
  listen(panel, "click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { rbCheckFace, rbCheckColor, rbCheckCell } = button.dataset;
    if (rbCheckFace) selectFace(rbCheckFace);
    else if (rbCheckColor) {
      color = rbCheckColor;
      updateGrid();
    } else if (rbCheckCell !== undefined) {
      const record = records[current];
      if (record.colors[rbCheckCell] === color && !record.reasons[rbCheckCell]) return;
      record.colors[rbCheckCell] = color;
      record.reasons[rbCheckCell] = "";
      invalidateFace();
      updateGrid();
    }
  });
  listen(panel, "keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden && (stream || el("camera").disabled)) {
      stopCamera();
      clearImage();
      setMedia("Đã tắt camera khi tab được ẩn. Mở lại để tiếp tục.");
    }
  });
  signal?.addEventListener("abort", dispose, { once: true });
  selectFace(current);
  if (Object.keys(confirmed).length) updateReport();
  el("heading").focus({ preventScroll: true });
  return Object.assign(dispose, {
    focusFace(side) {
      if (closed) return;
      if (SCAN_ORDER.includes(side) && side !== current) selectFace(side, true);
      else el("heading").focus();
    }
  });
}
