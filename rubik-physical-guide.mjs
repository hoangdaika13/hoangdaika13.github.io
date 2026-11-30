import { applyMoves, FACE_ORDER, renderCube3D, validateFacelets } from "./rubik-engine.mjs?v=6";
import { describeCubeMove, diagram, esc, whiteBottomState } from "./rubik-player.mjs?v=8";
import { compareTurnFace, createTurnComparison, faceStickers, standardHoldTurns } from "./rubik-reconcile.mjs?v=1";
import { SCAN_FACES } from "./rubik-scan-colors.mjs?v=2";

const modes = { step: "Từng nước", faces: "Sơ đồ sáu mặt", timeline: "Toàn bộ lời giải" };
const mistakeLabels = {
  skipped: "Có thể bước vừa rồi đã bị bỏ qua.",
  opposite: "Có thể bạn đã xoay ngược chiều.",
  "wrong-face": "Có thể bạn đã xoay nhầm mặt.",
  "half-turn": "Có thể góc xoay khác với hướng dẫn."
};

function reportMessage(report) {
  if (report.status === "all-matched") return "Cả sáu mặt khớp trạng thái dự kiến.";
  if (report.candidate) return mistakeLabels[report.candidate.kind] + " Kết quả phù hợp với một trong các thao tác đã đối chiếu.";
  if (report.expectedFits && report.observedCount) return report.plausibleCount === 1
    ? "Các ô đã quan sát khớp. Bạn có thể kiểm tra thêm hoặc tự xác nhận để tiếp tục."
    : "Các ô đã quan sát khớp. Hãy kiểm tra thêm mặt gợi ý để phân biệt các trạng thái còn khả dĩ.";
  if (report.completeFacelets) return "Đã đọc đủ sáu mặt. Các ô đánh dấu khác trạng thái dự kiến.";
  if (report.observedCount) return "Có ô khác trạng thái dự kiến. Hãy kiểm tra mặt gợi ý hoặc sửa màu vừa đọc.";
  return "Hãy xem lại màu rồi đối chiếu mặt này.";
}

function mountHoldPanel(panel, signal) {
  const options = [...FACE_ORDER].map((face) => '<option value="' + face + '">' + esc(SCAN_FACES[face].name) + '</option>').join("");
  panel.innerHTML = '<summary>Tôi đã đổi cách cầm khối</summary><div class="rb-controls">' +
    '<label class="rb-field">Tâm đang hướng về bạn<select data-rb-hold-front>' + options + '</select></label>' +
    '<label class="rb-field">Tâm đang ở trên<select data-rb-hold-top>' + options + '</select></label></div>' +
    '<div class="rb-hold-board" data-rb-hold-board hidden></div><p class="rb-note" role="status" data-rb-hold-direction></p>' +
    '<button type="button" data-rb-hold-show>Xem cách xoay cả khối</button>';
  const front = panel.querySelector("[data-rb-hold-front]");
  const top = panel.querySelector("[data-rb-hold-top]");
  const board = panel.querySelector("[data-rb-hold-board]");
  const message = panel.querySelector("[data-rb-hold-direction]");
  const button = panel.querySelector("[data-rb-hold-show]");
  front.value = "F";
  top.value = "U";
  let view;
  let state;
  let moves = [];
  let step = 0;

  function clear() {
    view?.destroy();
    view = undefined;
    board.replaceChildren();
    board.hidden = true;
    moves = [];
    step = 0;
    button.textContent = "Xem cách xoay cả khối";
    message.textContent = "Chọn hai màu tâm bạn đang thấy.";
  }

  function render() {
    if (!view || step === moves.length) {
      clear();
      const orientation = standardHoldTurns(front.value, top.value);
      if (!orientation) {
        message.textContent = "Chọn hai tâm ở hai mặt kề nhau.";
        return;
      }
      state = orientation.facelets;
      moves = orientation.moves;
      board.hidden = false;
      view = renderCube3D(board, whiteBottomState(state), 3, { angle: [-25, -25] });
    } else {
      const move = moves[step++];
      state = applyMoves(state, move, 3);
      view.update(whiteBottomState(state), { move, duration: 520, preview: 120 });
    }
    if (step === moves.length) {
      message.textContent = "Hướng chuẩn: trắng dưới, vàng trên, xanh dương trước.";
      button.textContent = "Xem lại cách cầm";
      return;
    }
    message.textContent = describeCubeMove(moves[step]);
    button.textContent = "Minh họa " + moves[step];
  }

  button.addEventListener("click", render, { signal });
  front.addEventListener("change", clear, { signal });
  top.addEventListener("change", clear, { signal });
  panel.addEventListener("toggle", () => { if (!panel.open) clear(); }, { signal });
  clear();
  return clear;
}

export function mountPhysicalGuide(host, { player, facelets, moves, mode: initialMode, checkpoint: initialCheckpoint,
  onPersist, onResolve, onVerifyAll, onMatch } = {}) {
  const events = new AbortController();
  const { signal } = events;
  const controls = host.querySelector(".rb-player-controls");
  const next = controls.querySelector('[data-player="next"]');
  const modesBar = document.createElement("div");
  modesBar.className = "rb-controls rb-physical-modes";
  modesBar.setAttribute("role", "group");
  modesBar.setAttribute("aria-label", "Chế độ xem lời giải");
  modesBar.innerHTML = Object.entries(modes).map(([id, label]) =>
    '<button type="button" data-rb-solve-mode="' + id + '" aria-pressed="false">' + label + '</button>').join("");
  host.prepend(modesBar);
  const faces = document.createElement("div");
  faces.className = "rb-physical-faces";
  faces.hidden = true;
  host.querySelector(".rb-board").after(faces);
  const check = document.createElement("button");
  check.type = "button";
  check.dataset.rbCheckTrigger = "";
  check.textContent = "Kiểm tra bằng camera";
  next.after(check);
  const details = document.createElement("div");
  details.className = "rb-physical-details";
  details.innerHTML = '<div data-rb-check-host hidden></div><div class="rb-physical-recovery rb-stack" data-rb-recovery hidden></div>' +
    '<p class="rb-note" data-rb-check-message role="status"></p><div class="rb-controls" data-rb-checkpoint hidden>' +
    '<button type="button" data-rb-checkpoint-jump>Xem điểm đối chiếu gần nhất</button><span class="rb-note"></span></div>' +
    '<details class="rb-solve-reconcile rb-physical-hold"></details>';
  const playerColumn = document.createElement("div");
  playerColumn.className = "rb-physical-player";
  playerColumn.append(...host.childNodes);
  host.append(playerColumn, details);

  const find = (selector) => details.querySelector(selector);
  const cameraHost = find("[data-rb-check-host]");
  const recovery = find("[data-rb-recovery]");
  const feedback = find("[data-rb-check-message]");
  const checkpointPanel = find("[data-rb-checkpoint]");
  const checkpointText = checkpointPanel.querySelector("span");
  const undoHold = mountHoldPanel(find("details"), signal);
  let checkpoint = initialCheckpoint;
  let position = player.getPosition();
  let mode;
  let opened;
  let checked;
  let recoveryView;
  let persistTimer = 0;

  function persist() {
    clearTimeout(persistTimer);
    onPersist(player.getPosition(), mode, checkpoint);
  }

  function clearRecovery() {
    recoveryView?.destroy();
    recoveryView = undefined;
    recovery.hidden = true;
    recovery.replaceChildren();
  }

  function closeCheck({ restoreFocus = false, keepReport = false } = {}) {
    if (opened) opened.dispose?.();
    opened = undefined;
    if (!keepReport) checked = undefined;
    cameraHost.hidden = true;
    cameraHost.replaceChildren();
    check.setAttribute("aria-expanded", "false");
    clearRecovery();
    if (restoreFocus && !check.hidden) check.focus();
  }

  function refreshCheckpoint() {
    checkpointPanel.hidden = !checkpoint;
    if (checkpoint) checkpointText.textContent = "Sau nước " + checkpoint.index + " · Đã đối chiếu " + checkpoint.faces.length + "/6 mặt";
  }

  function refreshFaces() {
    if (mode !== "faces") return;
    faces.innerHTML = diagram(position.facelets, 3, {
      whiteBottom: true, labels: true, description: "Sơ đồ sáu mặt sau nước " + position.index
    });
  }

  function update(nextPosition) {
    if (nextPosition.index !== position.index) closeCheck();
    position = nextPosition;
    refreshFaces();
    refreshCheckpoint();
    persist();
  }

  function changeMode(requested, save = true) {
    player.pause();
    mode = Object.hasOwn(modes, requested) ? requested : "step";
    host.dataset.rbSolveView = mode;
    faces.hidden = mode !== "faces";
    for (const button of modesBar.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.rbSolveMode === mode));
    }
    next.textContent = mode === "timeline" ? "Tiến một nước" : "Đã xoay";
    next.setAttribute("aria-label", next.textContent);
    refreshFaces();
    if (save) persist();
  }

  function acceptCheck(index, report) {
    if (!report?.expectedFits || !report.coverageFaces.length) return;
    checkpoint = { index, faces: report.coverageFaces };
    refreshCheckpoint();
    if (report.status === "all-matched") onMatch?.();
  }

  function renderRecovery(report, session, face) {
    clearRecovery();
    if (!report.observedCount || report.expectedFits) return;
    recovery.hidden = false;
    const candidate = report.candidate;
    const observed = report.completeFacelets;
    const full = observed && validateFacelets(observed).ok ? observed : null;
    const canContinue = full || candidate?.facelets;
    const differences = report.mismatches.length ? "Khác " + report.mismatches.length + " ô ở mặt " + SCAN_FACES[face].name + "." :
      "Xem những ô được đánh dấu ở các mặt đã đối chiếu.";
    recovery.innerHTML = '<div><h4>Cách tiếp tục</h4><p><strong>Nước được hướng dẫn</strong> <code>' + esc(session.model.move) + '</code></p></div>' +
      '<p class="rb-note">' + esc(differences) + '</p>' +
      (canContinue ? '<div class="rb-hold-board" data-rb-recovery-model></div>' : "") +
      '<div class="rb-controls">' +
      (candidate?.undo ? '<button type="button" data-rb-recovery-undo>Hoàn tác trên khối thật</button>' : '') +
      (canContinue ? '<button type="button" class="rb-primary" data-rb-recovery-solve>Tìm lời giải từ trạng thái này</button>' : '') +
      '<button type="button" data-rb-recovery-scan>Quét lại sáu mặt</button></div>';
    if (canContinue) {
      recoveryView = renderCube3D(recovery.querySelector("[data-rb-recovery-model]"), whiteBottomState(canContinue), 3, { angle: [-24, -26] });
      const solve = recovery.querySelector("[data-rb-recovery-solve]");
      solve.addEventListener("click", () => {
        if (!full && solve.dataset.confirmed !== "yes") {
          solve.dataset.confirmed = "yes";
          solve.textContent = "Xác nhận khối của tôi giống mô hình";
          feedback.textContent = "So cả sáu mặt của khối thật với mô hình đề xuất, rồi xác nhận để tính lại.";
          return;
        }
        closeCheck();
        onResolve(canContinue, player.getPosition().angle, Boolean(full));
      }, { signal });
    }
    recovery.querySelector("[data-rb-recovery-undo]")?.addEventListener("click", () => {
      const undo = candidate.undo;
      closeCheck();
      if (player.getPosition().index !== session.index) player.seek(session.index);
      feedback.textContent = "Trên khối thật, làm " + undo + " để hoàn tác. " + describeCubeMove(undo) +
        " Sau đó làm lại " + session.model.move + " hoặc kiểm tra bằng camera.";
      check.focus();
    }, { signal });
    recovery.querySelector("[data-rb-recovery-scan]").addEventListener("click", () => {
      closeCheck();
      onVerifyAll();
    }, { signal });
  }

  async function openCheck() {
    if (opened) { closeCheck({ restoreFocus: true, keepReport: true }); return; }
    player.pause();
    checked = undefined;
    feedback.textContent = "";
    const current = player.getPosition();
    const index = Math.min(current.index, moves.length - 1);
    if (index < 0) return;
    try {
      const model = createTurnComparison(applyMoves(facelets, moves.slice(0, index), 3), moves[index]);
      const session = { index, model, dispose: undefined };
      opened = session;
      cameraHost.hidden = false;
      check.setAttribute("aria-expanded", "true");
      cameraHost.innerHTML = '<p class="rb-note" role="status">Đang mở đối chiếu…</p>';
      const { mountCheckCamera } = await import("./rubik-check-camera.mjs?v=1");
      if (opened !== session || signal.aborted) return;
      cameraHost.replaceChildren();
      session.dispose = mountCheckCamera(cameraHost, {
        signal, face: model.initialFace, expected: model.expected,
        onObservation(observations, face) {
          if (opened !== session) return;
          const report = compareTurnFace(model, observations, face);
          checked = { index: session.index + 1, report };
          renderRecovery(report, session, face);
          if (current.index === session.index + 1) {
            acceptCheck(checked.index, report);
            persist();
          }
          return {
            message: reportMessage(report),
            tone: report.expectedFits ? "match" : report.mismatches.length ? "error" : "caution",
            nextFace: report.nextFace
          };
        },
        onInvalidate() {
          checked = undefined;
          clearRecovery();
        },
        onClose: () => closeCheck({ restoreFocus: true, keepReport: true })
      });
    } catch (error) {
      closeCheck({ restoreFocus: true });
      feedback.textContent = error?.message || "Hãy đối chiếu bằng sơ đồ sáu mặt hoặc quét lại toàn bộ khối.";
    }
  }

  next.addEventListener("click", () => {
    if (checked?.index === player.getPosition().index + 1) acceptCheck(checked.index, checked.report);
    feedback.textContent = "";
  }, { capture: true, signal });
  check.setAttribute("aria-expanded", "false");
  check.addEventListener("click", openCheck, { signal });
  modesBar.addEventListener("click", (event) => {
    const button = event.target.closest("[data-rb-solve-mode]");
    if (button) changeMode(button.dataset.rbSolveMode);
  }, { signal });
  find("[data-rb-checkpoint-jump]").addEventListener("click", () => {
    if (!checkpoint) return;
    player.seek(checkpoint.index);
    changeMode("faces");
    feedback.textContent = "Đang xem trạng thái tại điểm đối chiếu. Hãy so khối đang cầm trước khi tiếp tục.";
  }, { signal });

  function schedulePersist() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(persist, 100);
  }
  host.addEventListener("pointerup", schedulePersist, { signal });
  host.addEventListener("keyup", schedulePersist, { signal });
  window.addEventListener("pagehide", persist, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) persist(); }, { signal });
  changeMode(initialMode, false);
  refreshCheckpoint();

  return {
    update,
    persist,
    closeCheck,
    dispose() {
      clearTimeout(persistTimer);
      closeCheck();
      undoHold();
      events.abort();
    }
  };
}
