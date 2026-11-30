import { applyMoves, COLORS, FACE_ORDER, renderCube3D, solvedFaces } from "./rubik-engine.mjs?v=6";
import { whiteBottomState, whiteBottomSticker } from "./rubik-player.mjs?v=8";
import { checkScanFacelets, rotateScanFace, sampleScanGrid, scanBounds, scanQualityHint, SCAN_FACES, SCAN_ORDER } from "./rubik-scan-colors.mjs?v=2";

const FRAME_SIZE = 288;
const PHYSICAL_SOLVED = whiteBottomState(solvedFaces(3));

function swatch(cell, color) {
  cell.dataset.color = color;
  cell.style.setProperty("--rb-scan-swatch", color ? COLORS[whiteBottomSticker(color)] : "transparent");
}

function faceName(color) {
  return SCAN_FACES[color]?.name || "chưa tô";
}

function initialFaces(input) {
  const values = Array.from(input || []);
  return Object.fromEntries(SCAN_ORDER.map((face) => {
    const offset = FACE_ORDER.indexOf(face) * 9;
    const colors = Array.from({ length: 9 }, (_, index) => {
      if (index === 4) return face;
      const color = values[offset + index];
      return Object.hasOwn(SCAN_FACES, color) ? color : "";
    });
    return [face, { colors, reasons: Array(9).fill(""), candidates: Array.from({ length: 9 }, () => []), accepted: false }];
  }));
}

export function cameraError(error) {
  if (["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(error?.name)) {
    return "Quyền camera chưa được cấp. Hãy kiểm tra quyền của trang, chọn ảnh hoặc tô màu bên dưới.";
  }
  if (error?.name === "NotFoundError") return "Thiết bị này không có camera khả dụng. Hãy chọn ảnh hoặc tô màu bên dưới.";
  return "Camera chưa sẵn sàng. Hãy kiểm tra ứng dụng đang dùng camera hoặc chọn ảnh một mặt.";
}

export async function decodePhoto(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // The browser image decoder may support formats unavailable to ImageBitmap.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release() {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function mountRubikScan(host, { signal, initial, draft, photoFile, onDraft, onManual, onConfirm, onClose } = {}) {
  if (signal?.aborted) return () => {};
  const events = new AbortController();
  const listen = (node, type, fn) => node.addEventListener(type, fn, { signal: events.signal });
  const panel = document.createElement("section");
  panel.className = "rb-panel rb-scan";
  panel.dataset.rbScan = "";
  panel.innerHTML = [
    '<header class="rb-scan-head"><div><h3 tabindex="-1" data-rb-scan-title>Quét Rubik 3×3</h3>',
    '<p>Chụp từng mặt hoặc chọn ảnh. Ảnh được xử lý ngay trên thiết bị.</p></div>',
    '<div class="rb-scan-actions">' + (onManual ? '<button type="button" data-rb-scan-manual>Chuyển sang tô màu</button>' : '') +
    '<button type="button" data-rb-scan-close>Đóng quét</button></div></header>',
    '<nav class="rb-scan-faces" aria-label="Sáu mặt Rubik">',
    SCAN_ORDER.map((face) => '<button type="button" data-rb-scan-face="' + face + '"><i aria-hidden="true"></i><span>' + faceName(face) + '</span><b aria-hidden="true"></b></button>').join(""),
    '</nav>',
    '<div data-rb-scan-work>',
    '<div class="rb-scan-workspace"><div class="rb-scan-card">',
    '<h4 tabindex="-1" data-rb-scan-step></h4>',
    '<p data-rb-scan-direction></p><div class="rb-scan-orientation" data-rb-scan-model></div>',
    '<p class="rb-scan-top"><i aria-hidden="true"></i><strong data-rb-scan-top></strong></p>',
    '</div><div class="rb-scan-card">',
    '<div class="rb-scan-view" aria-label="Vùng căn ảnh một mặt Rubik">',
    '<video data-rb-scan-video autoplay muted playsinline aria-hidden="true" hidden></video>',
    '<canvas data-rb-scan-image width="288" height="288" aria-label="Ảnh một mặt đã lấy mẫu" hidden></canvas>',
    '<span data-rb-scan-placeholder>Đưa đủ chín ô vào khung</span>',
    '<div class="rb-scan-reticle" aria-hidden="true"></div></div>',
    '<div class="rb-scan-actions">',
    '<button type="button" data-rb-scan-camera>Mở camera</button>',
    '<button type="button" data-rb-scan-capture hidden disabled>Chụp mặt này</button>',
    '<button type="button" data-rb-scan-stop hidden>Tắt camera</button>',
    '<button type="button" data-rb-scan-pick>Chọn ảnh</button>',
    '<input type="file" accept="image/*" data-rb-scan-photo hidden>',
    '</div><p data-rb-scan-media role="status">Căn mặt khối thẳng vào lưới và tránh bóng phản chiếu.</p>',
    '</div><div class="rb-scan-card"><h4>Kiểm tra và tô màu</h4>',
    '<p>Chọn một màu rồi chạm ô cần sửa. Tâm có màu cố định theo mặt đang quét.</p>',
    '<div class="rb-scan-cells" aria-label="Chín ô của mặt đang quét">',
    Array.from({ length: 9 }, (_, index) => '<button type="button" data-rb-scan-cell="' + index + '"' + (index === 4 ? ' disabled' : '') + '><span aria-hidden="true"></span></button>').join(""),
    '</div><div class="rb-scan-palette" aria-label="Màu để tô ô">',
    SCAN_ORDER.map((face) => '<button type="button" data-rb-scan-color="' + face + '"><i aria-hidden="true"></i>' + faceName(face) + '</button>').join(""),
    '</div><p class="rb-scan-notice" data-rb-scan-uncertainty role="status" hidden></p>',
    '<div class="rb-scan-actions" data-rb-scan-alternatives hidden></div>',
    '<div class="rb-scan-actions">',
    '<button type="button" data-rb-scan-rotate aria-expanded="false" aria-controls="rb-scan-rotation">Xoay lưới 90°</button>',
    '<button type="button" class="rb-primary" data-rb-scan-accept-face>Lưu mặt này</button>',
    '</div><section id="rb-scan-rotation" class="rb-scan-rotation" data-rb-scan-rotation hidden aria-label="Xem trước hướng xoay">',
    '<p>Xem trước khi xoay 90° theo chiều kim đồng hồ</p><div class="rb-scan-mini" data-rb-scan-rotated></div>',
    '<div class="rb-scan-actions"><button type="button" data-rb-scan-cancel-rotation>Hủy</button><button type="button" class="rb-primary" data-rb-scan-apply-rotation>Áp dụng</button></div></section></div></div>',
    '<div class="rb-scan-foot"><p data-rb-scan-progress role="status"></p>',
    '<button type="button" data-rb-scan-review>Kiểm tra sáu mặt</button></div></div>',
    '<div class="rb-scan-summary" data-rb-scan-summary hidden>',
    '<h4 tabindex="-1" data-rb-scan-review-title>Xác nhận sáu mặt</h4>',
    '<p>Đối chiếu thứ tự ô và các cạnh trên với khối đang cầm. Chọn một mặt để sửa hoặc chụp lại.</p>',
    '<div class="rb-scan-review-faces" data-rb-scan-review-faces></div>',
    '<p class="rb-scan-notice" data-rb-scan-validation role="status"></p>',
    '<div class="rb-scan-actions"><button type="button" class="rb-primary" data-rb-scan-confirm>Xác nhận và tìm lời giải</button></div></div>'
  ].join("");
  host.append(panel);

  const find = (selector) => panel.querySelector("[data-rb-scan-" + selector + "]");
  const faceButtons = [...panel.querySelectorAll("[data-rb-scan-face]")];
  const cells = [...panel.querySelectorAll("[data-rb-scan-cell]")];
  const palette = [...panel.querySelectorAll("[data-rb-scan-color]")];
  const canvas = find("image");
  const video = find("video");
  const photo = find("photo");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const faces = initialFaces(draft?.facelets || initial);
  for (const face of SCAN_ORDER) {
    faces[face].accepted = draft?.accepted?.includes(face) && faces[face].colors.every(Boolean) || false;
    const offset = FACE_ORDER.indexOf(face) * 9;
    faces[face].reasons = faces[face].reasons.map((_, index) =>
      draft?.uncertain?.[offset + index] ? "Ô cần đối chiếu với khối thật" : "");
  }
  let current = SCAN_ORDER.includes(draft?.current) ? draft.current : SCAN_ORDER[0];
  let selected = current;
  let reviewing = false;
  let closed = false;
  let model;
  let stream;
  let cameraRequest = 0;
  let photoRequest = 0;
  let acceptedFacelets = "";
  const references = {};
  let sampledCenter;
  let suggestedCell = -1;
  for (const button of faceButtons) swatch(button.querySelector("i"), button.dataset.rbScanFace);
  for (const button of palette) swatch(button.querySelector("i"), button.dataset.rbScanColor);

  function snapshot() {
    const order = [...FACE_ORDER];
    return {
      facelets: order.flatMap((face) => faces[face].colors),
      uncertain: order.flatMap((face) => faces[face].reasons.map(Boolean)),
      accepted: order.filter((face) => faces[face].accepted),
      current
    };
  }

  function saveDraft() { onDraft?.(snapshot()); }

  function closeRotation() {
    find("rotation").hidden = true;
    find("rotate").setAttribute("aria-expanded", "false");
  }

  function updateFaceButtons() {
    const accepted = SCAN_ORDER.filter((face) => faces[face].accepted).length;
    find("progress").textContent = "Đã lưu " + accepted + " / " + SCAN_ORDER.length + " mặt";
    for (const button of faceButtons) {
      const face = button.dataset.rbScanFace;
      button.setAttribute("aria-current", reviewing || face !== current ? "false" : "step");
      button.setAttribute("aria-label", "Mặt " + faceName(face) + (faces[face].accepted ? ", đã lưu" : ", chưa lưu"));
      button.querySelector("b").textContent = faces[face].accepted ? "✓" : "";
    }
  }

  function clearImage() {
    canvas.hidden = true;
    context?.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
    find("placeholder").hidden = Boolean(stream);
  }

  function updateCapture() {
    find("capture").disabled = !stream || video.readyState < 2 || !video.videoWidth;
  }

  function stopCamera() {
    cameraRequest += 1;
    for (const track of stream?.getTracks() || []) track.stop();
    stream = undefined;
    if (video.srcObject) video.pause();
    video.srcObject = null;
    video.hidden = true;
    find("camera").hidden = false;
    find("camera").disabled = false;
    find("capture").hidden = true;
    find("stop").hidden = true;
    find("placeholder").hidden = !canvas.hidden;
    updateCapture();
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      find("media").textContent = "Camera không khả dụng trên trình duyệt này. Hãy chọn ảnh hoặc tô màu bên dưới.";
      return;
    }
    const id = ++cameraRequest;
    photoRequest += 1;
    find("camera").disabled = true;
    find("stop").hidden = false;
    find("media").textContent = "Đang chờ cấp quyền camera.";
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      if (id !== cameraRequest || closed) {
        opened.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = opened;
      for (const track of opened.getVideoTracks()) {
        listen(track, "ended", () => {
          if (stream !== opened) return;
          stopCamera();
          find("media").textContent = "Camera đã ngắt kết nối. Bạn vẫn có thể chọn ảnh hoặc tô màu.";
        });
      }
      clearImage();
      video.srcObject = opened;
      video.hidden = false;
      find("camera").hidden = true;
      find("capture").hidden = false;
      await video.play();
      if (id !== cameraRequest) return;
      updateCapture();
      find("media").textContent = "Căn mặt khối kín lưới, giữ đúng cạnh trên rồi chụp.";
    } catch (error) {
      if (id !== cameraRequest || closed) return;
      stopCamera();
      find("media").textContent = cameraError(error);
    }
  }

  function updateGrid() {
    const face = faces[current];
    const uncertain = face.reasons.filter(Boolean).length;
    for (const button of cells) {
      const index = Number(button.dataset.rbScanCell);
      const { colors, reasons } = face;
      const reason = reasons[index];
      swatch(button, colors[index]);
      button.toggleAttribute("data-rb-scan-uncertain", Boolean(reason));
      button.querySelector("span").textContent = reason ? "!" : index === 4 ? "Tâm" : "";
      button.setAttribute("aria-label", "Ô " + (index + 1) + (index === 4 ? ", tâm mặt" : "") + ", " +
        faceName(colors[index]) + (reason ? ". " + reason + ". Cần kiểm tra." : ""));
      button.title = reason || "";
    }
    const suggestions = face.candidates[suggestedCell] || [];
    for (const button of palette) {
      const color = button.dataset.rbScanColor;
      button.setAttribute("aria-pressed", String(color === selected));
      button.toggleAttribute("data-rb-scan-suggested", suggestions.includes(color));
    }
    const notice = find("uncertainty");
    notice.hidden = !uncertain;
    notice.textContent = (face.reasons[4] ? face.reasons[4] + ". " : "") +
      (uncertain ? "Kiểm tra " + uncertain + " ô có dấu ! trước khi lưu." : "") +
      (suggestions.length > 1 ? " Ô " + (suggestedCell + 1) + " có thể là " + suggestions.map(faceName).join(" hoặc ") + "." : "");
    const alternatives = find("alternatives");
    alternatives.hidden = suggestions.length < 2;
    const previousChoices = [...alternatives.children].map((button) => button.dataset.rbScanAlternative);
    if (suggestions.join() !== previousChoices.join()) alternatives.replaceChildren(...suggestions.map((color) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.rbScanAlternative = color;
      button.textContent = "Chọn " + faceName(color);
      return button;
    }));
    find("accept-face").disabled = !face.colors.every(Boolean);
    find("rotate").disabled = !face.colors.some((color, index) => index !== 4 && color);
    updateFaceButtons();
  }

  function selectFace(face, focus = false) {
    photoRequest += 1;
    reviewing = false;
    current = face;
    selected = face;
    suggestedCell = -1;
    sampledCenter = undefined;
    closeRotation();
    clearImage();
    find("summary").hidden = true;
    find("work").hidden = false;
    const { name, top, turn } = SCAN_FACES[face];
    const step = find("step");
    step.textContent = "Mặt " + name + " · " + (SCAN_ORDER.indexOf(face) + 1) + " / 6";
    find("direction").textContent = top === "U"
      ? "Giữ mặt vàng ở trên. Xoay cả khối để mặt " + name + " hướng về camera."
      : "Bắt đầu với mặt xanh dương ở trước. Nghiêng cả khối cho mặt " + name + " hướng vào camera và đặt cạnh giáp mặt " + faceName(top) + " ở phía trên ảnh.";
    find("top").textContent = "Cạnh trên giáp mặt " + faceName(top);
    swatch(find("top").previousElementSibling, top);
    find("media").textContent = stream
      ? "Căn mặt khối kín lưới, giữ đúng cạnh trên rồi chụp."
      : "Căn mặt khối thẳng vào lưới và tránh bóng phản chiếu.";
    model?.destroy();
    model = renderCube3D(find("model"), applyMoves(PHYSICAL_SOLVED, turn, 3), 3, { angle: [-24, -18] });
    find("model").firstElementChild.setAttribute("aria-label", "Khối mẫu với mặt " + name + " hướng về bạn. Cạnh trên giáp mặt " + faceName(top) + ".");
    updateGrid();
    if (focus) {
      step.focus();
      saveDraft();
    }
  }

  function readFrame(source, width, height) {
    closeRotation();
    if (!context || Math.min(width, height) < 9) {
      find("media").textContent = "Ảnh quá nhỏ hoặc trình duyệt không đọc được khung hình. Hãy dùng ảnh rõ hơn hoặc tô màu.";
      return;
    }
    const { x, y, side } = scanBounds(width, height);
    context.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
    context.drawImage(source, x, y, side, side, 0, 0, FRAME_SIZE, FRAME_SIZE);
    const result = sampleScanGrid(context.getImageData(0, 0, FRAME_SIZE, FRAME_SIZE), references);
    const face = faces[current];
    const center = result[4];
    face.colors = result.map(({ code }, index) => index === 4 ? current : code);
    face.reasons = result.map(({ reason }) => reason);
    face.candidates = result.map(({ alternatives }) => alternatives);
    sampledCenter = center.code === current && !center.reason ? center.features : undefined;
    suggestedCell = result.findIndex(({ alternatives }, index) => index !== 4 && alternatives.length > 1);
    if (center.code !== current) {
      face.reasons[4] = "Tâm trong ảnh giống màu " + faceName(center.code) + ". Hãy kiểm tra mặt " + faceName(current) + " và chụp lại nếu cần";
    }
    face.accepted = false;
    canvas.hidden = false;
    find("placeholder").hidden = true;
    const hint = scanQualityHint(result);
    find("media").textContent = hint || (face.reasons.some(Boolean)
      ? "Đã đọc ảnh. Hãy kiểm tra những ô được đánh dấu và chỉnh màu nếu cần."
      : "Đã đọc chín ô. So sánh với khối thật rồi lưu mặt này.");
    updateGrid();
    saveDraft();
    (cells[suggestedCell] || cells.find((cell) => !cell.disabled && cell.hasAttribute("data-rb-scan-uncertain")) || cells[0]).focus();
  }

  async function readPhoto(file) {
    if (!file) return;
    const id = ++photoRequest;
    if ((file.type && !file.type.startsWith("image/")) || file.size > 25 * 1024 * 1024) {
      find("media").textContent = "Hãy chọn ảnh của một mặt Rubik có dung lượng tối đa 25 MB.";
      return;
    }
    stopCamera();
    clearImage();
    find("media").textContent = "Đang đọc ảnh ngay trên thiết bị.";
    let image;
    try {
      image = await decodePhoto(file);
      if (id !== photoRequest || closed) return;
      readFrame(image.source, image.width, image.height);
    } catch {
      if (id === photoRequest && !closed) {
        find("media").textContent = "Không đọc được ảnh này. Hãy chọn ảnh khác hoặc tô màu bên dưới.";
      }
    } finally {
      image?.release();
    }
  }

  function showReview() {
    reviewing = true;
    photoRequest += 1;
    stopCamera();
    clearImage();
    model?.destroy();
    model = undefined;
    find("work").hidden = true;
    find("summary").hidden = false;
    const state = [...FACE_ORDER].flatMap((face) => faces[face].colors);
    const validation = checkScanFacelets(state);
    const allAccepted = SCAN_ORDER.every((face) => faces[face].accepted);
    const grid = find("review-faces");
    grid.replaceChildren();
    for (const face of SCAN_ORDER) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.rbScanEdit = face;
      button.toggleAttribute("data-rb-scan-issue", Boolean(validation.faces?.includes(face)));
      const label = document.createElement("strong");
      label.textContent = faceName(face);
      const mini = document.createElement("span");
      mini.className = "rb-scan-mini";
      mini.setAttribute("aria-hidden", "true");
      for (const code of faces[face].colors) {
        const cell = document.createElement("i");
        swatch(cell, code);
        mini.append(cell);
      }
      const status = document.createElement("small");
      status.textContent = validation.faces?.includes(face) ? "Cần kiểm tra" : faces[face].accepted ? "Đã lưu" : "Chưa lưu";
      button.append(label, mini, status);
      grid.append(button);
    }
    acceptedFacelets = validation.ok && allAccepted ? validation.facelets : "";
    const result = find("validation");
    result.toggleAttribute("data-rb-scan-valid", Boolean(acceptedFacelets));
    result.textContent = validation.ok ? allAccepted
      ? "Trạng thái khối hợp lệ. Xác nhận để mở trình giải từng nước."
      : "Trạng thái khối hợp lệ. Mở và lưu từng mặt trước khi xác nhận."
      : validation.error;
    if (validation.rotations?.length) {
      const possible = validation.faces.map(faceName).join(", ");
      result.textContent += " Hãy đối chiếu cạnh trên của mặt " + possible + " và dùng nút Xoay lưới 90° khi cần.";
    }
    find("confirm").disabled = !acceptedFacelets;
    updateFaceButtons();
    find("review-title").focus();
  }

  function dispose() {
    if (closed) return;
    closed = true;
    photoRequest += 1;
    events.abort();
    signal?.removeEventListener("abort", dispose);
    stopCamera();
    clearImage();
    model?.destroy();
    panel.remove();
  }

  listen(find("camera"), "click", startCamera);
  listen(find("stop"), "click", () => {
    stopCamera();
    find("media").textContent = "Camera đã tắt.";
  });
  listen(find("pick"), "click", () => photo.click());
  listen(find("close"), "click", () => { dispose(); onClose?.(); });
  if (onManual) listen(find("manual"), "click", () => { const draft = snapshot(); dispose(); onManual(draft); });
  listen(video, "loadeddata", updateCapture);
  listen(video, "playing", updateCapture);
  listen(find("capture"), "click", () => {
    if (!stream || video.readyState < 2 || !video.videoWidth) return;
    readFrame(video, video.videoWidth, video.videoHeight);
  });
  listen(photo, "change", () => {
    const file = photo.files?.[0];
    photo.value = "";
    readPhoto(file);
  });
  function paintSticker(index, color) {
    if (index < 0 || index === 4) return;
    const face = faces[current];
    face.colors[index] = color;
    face.reasons[index] = "";
    face.candidates[index] = [];
    suggestedCell = face.candidates.findIndex((options, index) => index !== 4 && options.length > 1);
    face.accepted = false;
    closeRotation();
    updateGrid();
    saveDraft();
  }

  listen(panel, "click", (event) => {
    const faceButton = event.target.closest("[data-rb-scan-face], [data-rb-scan-edit]");
    const colorButton = event.target.closest("[data-rb-scan-color]");
    const sticker = event.target.closest("[data-rb-scan-cell]");
    const alternative = event.target.closest("[data-rb-scan-alternative]");
    if (faceButton) selectFace(faceButton.dataset.rbScanFace || faceButton.dataset.rbScanEdit, true);
    if (colorButton) {
      selected = colorButton.dataset.rbScanColor;
      updateGrid();
    }
    if (sticker && !sticker.disabled) paintSticker(Number(sticker.dataset.rbScanCell), selected);
    if (alternative) {
      const index = suggestedCell;
      paintSticker(index, alternative.dataset.rbScanAlternative);
      (cells[suggestedCell] || cells[index])?.focus();
    }
  });
  listen(find("rotate"), "click", () => {
    const grid = find("rotated");
    grid.replaceChildren(...rotateScanFace(faces[current].colors).map((color) => {
      const tile = document.createElement("i");
      swatch(tile, color);
      return tile;
    }));
    find("rotation").hidden = false;
    find("rotate").setAttribute("aria-expanded", "true");
    find("apply-rotation").focus();
  });
  listen(find("cancel-rotation"), "click", () => {
    closeRotation();
    find("rotate").focus();
  });
  listen(find("apply-rotation"), "click", () => {
    const face = faces[current];
    face.colors = rotateScanFace(face.colors);
    face.reasons = rotateScanFace(face.reasons);
    face.candidates = rotateScanFace(face.candidates);
    suggestedCell = face.candidates.findIndex((options, index) => index !== 4 && options.length > 1);
    face.accepted = false;
    closeRotation();
    updateGrid();
    saveDraft();
    find("rotate").focus();
  });
  listen(find("accept-face"), "click", () => {
    faces[current].accepted = true;
    if (sampledCenter) references[current] = sampledCenter;
    const start = SCAN_ORDER.indexOf(current) + 1;
    const next = [...SCAN_ORDER.slice(start), ...SCAN_ORDER.slice(0, start)].find((face) => !faces[face].accepted);
    if (next) selectFace(next, true);
    else {
      saveDraft();
      showReview();
    }
  });
  listen(find("review"), "click", showReview);
  listen(find("confirm"), "click", () => {
    if (!acceptedFacelets) return;
    dispose();
    onConfirm?.(acceptedFacelets);
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden && (stream || find("camera").disabled)) {
      stopCamera();
      find("media").textContent = "Camera đã tắt khi tab được ẩn. Mở lại để tiếp tục.";
    }
  });
  signal?.addEventListener("abort", dispose, { once: true });
  selectFace(current);
  if (!photoFile && draft?.accepted?.length === SCAN_ORDER.length) showReview();
  else find("title").focus();
  if (photoFile) readPhoto(photoFile);
  return dispose;
}
