import { CFOP_STAGES, cfopWeeklySolves, completeSplitMarks, recentCfopComparison, splitDurations } from "./rubik-timing.mjs?v=1";
import * as engine from "./rubik-engine.mjs?v=6";
import { mountTrainer } from "./rubik-trainer.mjs?v=10";
import { averageOf, formatTime, inspectionPenalty, mergeRecords, saveSolveDraft, saveSolveDrill, saveSolveSession, solveScore, validRecord } from "./rubik-progress.mjs?v=9";
import { cubeSize, defaultScramble, diagram, mountPlayer, whiteBottomSticker } from "./rubik-player.mjs?v=8";
import { mountPhysicalGuide } from "./rubik-physical-guide.mjs?v=3";
import { mountRubikTutor } from "./rubik-ai-tutor.mjs?v=1";
import { mountRubikStepVoice } from "./rubik-step-voice.mjs?v=1";
import { mistakePath, mountMistakePractice, mountMistakeSession } from "./rubik-mistake-panel.mjs?v=2";
import { recordRubikMistake } from "./rubik-mistake-practice.mjs?v=1";
import { getRubikAssistantContext } from "./rubik-ai-intents.mjs?v=1";
import { mountMethodGuide } from "./rubik-method-guide.mjs?v=1";
import { SOLVE_METHODS } from "./rubik-method-lessons.mjs?v=1";
import { fastSolveStages, solveByMethod, solveMethodIds, verifySolvePlan } from "./rubik-solve-method.mjs?v=1";
import { mountComparePanel } from "./rubik-compare-panel.mjs?v=2";
import { makeMethodStageDrill, methodDrillInfo } from "./rubik-method-drill.mjs?v=1";

import { orientSolverState, solutionCheckpoints, solutionSegment } from "./rubik-solve-guide.mjs?v=1";

const scramblePuzzles = new Set(["pyraminx", "megaminx", "skewb", "square1", "square-1", "clock"]);
const paintFaces = { U: "Trên", R: "Phải", F: "Trước", D: "Dưới", L: "Trái", B: "Sau" };
const colorNames = { U: "Vàng", R: "Đỏ", F: "Xanh dương", D: "Trắng", L: "Cam", B: "Xanh lá" };
const paintOrder = ["F", "R", "B", "L", "U", "D"];

const newDrillId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);

const standardHold = '<p class="rb-paint-orientation"><span><b>D</b> Trắng dưới</span><span><b>U</b> Vàng trên</span><span><b>F</b> Xanh dương trước</span></p>';

function openSolveDrill(container, context, id) {
  const drill = context.value.solveDrills?.find((entry) => entry.id === id);
  const method = drill && methodDrillInfo(drill);
  const back = context.link("/rubik/giai-khoi", method ? "Tiếp tục lời giải" : "Giải khối khác");
  if (!drill) {
    container.innerHTML = '<div class="rb-panel rb-stack"><p>Chưa tìm thấy đoạn luyện này trong tiến trình của bạn.</p><div class="rb-controls">' + back + '</div></div>';
    return;
  }
  const heading = method?.title || "Đoạn luyện 3D";
  const instruction = method
    ? '<p class="rb-note">' + context.esc(method.methodLabel) + '</p><p>' + context.esc(method.goal) + '</p>'
    : '<p class="rb-note">Khối bắt đầu ở trạng thái trước đoạn đã lưu. Dùng các nút xoay hoặc chọn Xoay lớp để luyện.</p>';
  container.innerHTML = '<div class="rb-panel rb-stack rb-solve-drill"><div class="rb-tool-heading"><h3>' + context.esc(heading) + '</h3>' + back + '</div>' +
    instruction + standardHold +
    (method ? '<details class="rb-drill-help"><summary>Xem chuỗi nước và trạng thái đích</summary>' : "") +
    '<code class="rb-notation">' + context.esc(drill.algorithm) + '</code>' +
    (method ? '<p>' + context.esc(method.inspect) + '</p><div data-rb-stage-drill-target></div></details>' : "") +
    '<p class="rb-note">Dùng các nút xoay hoặc chọn Xoay lớp để thực hành.</p><div data-rb-solve-drill-player></div></div>';
  if (method) container.querySelector("[data-rb-stage-drill-target]").innerHTML =
    diagram(engine.applyMoves(drill.facelets, drill.algorithm, 3), 3, { whiteBottom: true, labels: true,
      description: "Trạng thái đích của chặng " + heading });
  const dispose = mountPlayer(container.querySelector("[data-rb-solve-drill-player]"), {
    puzzle: "3x3x3", facelets: drill.facelets, goalAlgorithm: drill.algorithm, free: true, guided: true, whiteBottom: true,
    labels: context.value.labels, twoD: context.value.twoD, angle: drill.camera && [drill.camera.pitch, drill.camera.yaw],
    onGoal: () => context.say("Đã hoàn thành đoạn luyện đã lưu.")
  });
  context.cleanups.push(dispose);
}

function solver(container, context) {
  const { esc, link, signal } = context;
  if (context.params?.get("on-loi") === "buoi") {
    mountMistakeSession(container, context);
    return;
  }
  const mistakeId = context.params?.get("mistake");
  if (mistakeId) {
    mountMistakePractice(container, context, mistakeId);
    return;
  }
  const drillId = context.params?.get("drill");
  if (drillId) {
    openSolveDrill(container, context, drillId);
    return;
  }
  let palette = "U";
  const tiles = [...engine.solvedFaces(3)].map((color, i) => i % 9 === 4 ? color : "");
  let pending;
  let rendered;
  let guide;
  let activePlan;
  let methodEvents;
  let scan;
  const voiceHost = document.createElement("div");
  voiceHost.className = "rb-step-voice";
  const voice = mountRubikStepVoice(voiceHost, { signal });
  const blankTiles = [...tiles];
  if (context.value.solveDraft) tiles.splice(0, tiles.length, ...context.value.solveDraft.facelets);
  const emptyResult = '<h3>Lời giải từng nước</h3><div class="rb-solve-empty"><strong>Chuẩn bị khối để giải</strong>' +
    '<p>Quét bằng camera, tô màu sáu mặt hoặc nhập chuỗi xáo để xem lời giải trên mô hình 3D.</p>' +
    link("/rubik/hoc/notation", "Học cách đọc ký hiệu") + '</div>';
  container.innerHTML = '<div class="rb-solver-scanner" data-rb-scan-host hidden></div>' +
    '<div class="rb-controls rb-solver-resume" data-rb-solver-resume hidden>' +
    '<button type="button" data-rb-resume-draft>Tiếp tục bản nháp</button><button type="button" data-rb-resume-solve>Tiếp tục lời giải</button>' +
    '<button type="button" data-rb-start-new>Nhập khối mới</button><span data-rb-recent-mistake hidden></span></div>' +
    '<section class="rb-panel rb-method-choice" data-rb-method-picker>' +
    '<div class="rb-method-choice-body"><label class="rb-field">Phương pháp giải<select data-rb-solve-method>' +
    Object.entries(SOLVE_METHODS).map(([id, entry]) => '<option value="' + id + '">' + esc(entry.label) + '</option>').join("") +
    '</select></label><div><p data-rb-method-description></p><p class="rb-note" data-rb-method-fit></p></div></div>' +
    '<div class="rb-controls rb-method-switch" data-rb-method-switch hidden>' +
    '<label class="rb-field">Tính từ<select data-rb-method-start><option value="initial">Khối ban đầu</option>' +
    '<option value="current">Trạng thái đang xem</option></select></label><button type="button" class="rb-primary" data-rb-method-apply>Tính lời giải theo phương pháp này</button>' +
    '<p class="rb-note" data-rb-method-current-start hidden>So khối đang cầm với mô hình rồi tính tiếp từ trạng thái này.</p></div>' +
    '<div class="rb-controls rb-method-switch" data-rb-compare-controls hidden>' +
    '<label class="rb-field">So sánh từ<select data-rb-compare-base><option value="initial">Khối ban đầu</option>' +
    '<option value="current">Trạng thái đang xem</option></select></label>' +
    '<button type="button" data-rb-open-comparison>So sánh sáu phương pháp</button></div>' +
    '<section class="rb-method-compare" data-rb-method-comparison hidden></section>' +
    '<p class="rb-solve-status" data-rb-method-status role="status"></p></section>' +
    '<div class="rb-study rb-tool-solver"><form class="rb-panel rb-stack rb-solve-input"><div class="rb-tool-heading">' +
    '<h3>Nhập khối 3×3</h3><label class="rb-field">Cách nhập<select data-which>' +
    '<option value="color">Tô màu sáu mặt</option><option value="scramble">Dán chuỗi xáo</option></select></label></div>' +
    '<div class="rb-controls rb-solver-input-choices"><button class="rb-primary" type="button" data-rb-open-scan aria-expanded="false">Quét bằng camera</button>' +
    '<button type="button" data-rb-solver-pick>Chọn ảnh một mặt</button><input type="file" accept="image/*" data-rb-solver-photo hidden>' +
    '<button type="button" data-rb-solver-manual>Tô màu thủ công</button></div>' +
    '<div class="rb-stack rb-paint-workspace" data-paint>' + standardHold +
    '<details class="rb-paint-directions"><summary>Cách cầm khối khi tô</summary><p>Nhìn trực diện vào từng mặt. Giữ vàng ở trên khi chuyển qua bốn mặt bên. ' +
    'Khi nhìn mặt trên U, đặt cạnh giáp mặt F ở dưới sơ đồ. Khi nhìn mặt dưới D, đặt cạnh giáp mặt F ở trên sơ đồ. Các ô tâm đã có màu cố định.</p></details>' +
    '<div><h4>Chọn màu rồi chạm vào ô</h4><div class="rb-palette" role="group" aria-label="Chọn màu tô">' + [...engine.FACE_ORDER].map((face) =>
      '<button type="button" aria-pressed="' + (face === palette) + '" data-palette="' + face + '"><i data-color="' + whiteBottomSticker(face) +
      '" aria-hidden="true"></i>' + colorNames[face] + '</button>'
    ).join("") + '</div></div><div class="rb-paint-meter" data-paint-meter><progress max="48" value="0" aria-label="Số ô đã tô"></progress><span data-paint-count>0/48 ô đã tô</span></div>' +
    '<div class="rb-paint-grid">' + paintOrder.map((face) => {
      const ix = engine.FACE_ORDER.indexOf(face) * 9;
      return '<fieldset data-rb-paint-face="' + face + '"><legend>' + paintFaces[face] + ' (' + face + ')</legend><div>' + Array.from({ length: 9 }, (_, j) =>
        '<button type="button" data-tile="' + (ix + j) + '"' + (j === 4 ? ' disabled data-color="' + whiteBottomSticker(face) + '"' : "") +
        ' aria-label="' + paintFaces[face] + ', ô ' + (j + 1) + (j === 4 ? ": " + colorNames[face] : ": chưa tô") + '">' +
        (j === 4 ? face : "·") + '</button>'
      ).join("") + '</div></fieldset>';
    }).join("") + '</div><div class="rb-controls"><button class="rb-btn" type="button" data-fill>Xếp sẵn khối đã giải</button>' +
    '<button class="rb-btn" type="button" data-clear>Xóa màu đã tô</button></div></div>' +
    '<div class="rb-stack" data-scramble-form hidden><label class="rb-field">Chuỗi xáo<textarea rows="3" maxlength="600" autocapitalize="off" spellcheck="false" placeholder="R U R\' U\'"></textarea></label>' +
    '<div class="rb-controls"><button class="rb-btn" type="button" data-sample>Tạo chuỗi xáo</button></div></div>' +
    '<div class="rb-solve-footer"><div class="rb-controls"><button type="submit" class="rb-primary">Tìm lời giải</button>' +
    '<button type="button" data-cancel hidden>Hủy</button></div><p class="rb-solve-status" role="status" data-solver-note></p></div>' +
    '</form><aside class="rb-panel rb-stack rb-solve-result" data-result>' + emptyResult + '</aside></div>';
  const get = (selector) => container.querySelector(selector);
  const form = get(".rb-solve-input");
  const note = get("[data-solver-note]");
  const result = get("[data-result]");
  const cancel = get("[data-cancel]");
  const submit = get("[type=submit]");
  const input = get("textarea");
  const which = get("[data-which]");
  const scanHost = get("[data-rb-scan-host]");
  const workspace = get(".rb-tool-solver");
  const scanLaunch = get("[data-rb-open-scan]");
  const methodPicker = get("[data-rb-method-picker]");
  const methodChoice = get("[data-rb-solve-method]");
  const methodStart = get("[data-rb-method-start]");
  const methodStatus = get("[data-rb-method-status]");
  const methodApply = get("[data-rb-method-apply]");
  const compareButton = get("[data-rb-open-comparison]");
  const compareBase = get("[data-rb-compare-base]");
  const comparison = mountComparePanel(get("[data-rb-method-comparison]"), {
    methods: solveMethodIds, signal,
    onClose: () => compareButton.focus(),
    onChoose(base, plan) {
      if (signal.aborted || pending || !activePlan) return;
      guide?.persist();
      if (base.facelets !== activePlan.facelets) installState(base.facelets, "Đã chọn lời giải từ bảng so sánh.");
      else clearResult();
      setNote("Đã chọn lời giải từ bảng so sánh.", "success");
      bindSolution(base.facelets, plan, base.angle, true, { verified: base.verified });
    }
  });
  const tutor = mountRubikTutor({
    signal,
    getContext(goal) {
      if (!activePlan || !rendered || scan || pending) return null;
      return getRubikAssistantContext(activePlan, rendered.getPosition(), { goal, observation: guide?.getEvidence() });
    },
    perform: tutorAction,
    highlight(move) {
      if (rendered && move === activePlan?.moves[rendered.getPosition().index]) rendered.pause?.();
    },
    async compare(current) {
      if (current.plan !== activePlan) return "";
      const rows = await startComparison(true, false);
      if (!rows?.length) return "";
      const ranked = [...rows].sort((first, second) => first.summary.turns - second.summary.turns);
      const learning = current.goal === "learn";
      const method = learning ? "beginner" : current.goal === "f2l" ? "cfop" : "";
      const preferred = method && rows.find((row) => row.method === method);
      if (preferred) {
        return SOLVE_METHODS[preferred.method].label + " dùng " + preferred.summary.turns + " nước trên khối này. " +
          (learning ? "Hợp để học vì chia riêng dấu cộng, góc trắng, tầng giữa và tầng vàng." : "Hợp để luyện vì tách riêng bốn cặp F2L.");
      }
      const best = ranked[0];
      return SOLVE_METHODS[best.method].label + " dùng " + best.summary.turns +
        " nước, ít nước nhất trong " + rows.length + " lời giải đã tính từ cùng trạng thái.";
    }
  });
  methodChoice.value = context.value.solveSession?.method || "fast";
  const meter = get("[data-paint-meter]");
  const paintedCount = get("[data-paint-count]");
  const paintProgress = meter.querySelector("progress");

  function updateMethods() {
    const method = SOLVE_METHODS[methodChoice.value];
    get("[data-rb-method-description]").textContent = method.description;
    get("[data-rb-method-fit]").textContent = method.fit;
    get("[data-rb-method-switch]").hidden = !activePlan || activePlan.method === methodChoice.value;
    get("[data-rb-method-current-start]").hidden = methodStart.value !== "current";
    methodPicker.hidden = Boolean(scan);
    get("[data-rb-compare-controls]").hidden = !activePlan;
    methodChoice.disabled = methodStart.disabled = methodApply.disabled = compareButton.disabled = compareBase.disabled = Boolean(pending);
  }

  function updateResume() {
    const { solveDraft, solveSession, mistakes } = context.value;
    const latest = mistakes?.[0];
    const toolbar = get("[data-rb-solver-resume]");
    toolbar.hidden = Boolean(scan) || !(solveDraft || solveSession || latest);
    get("[data-rb-resume-draft]").hidden = !solveDraft;
    get("[data-rb-resume-solve]").hidden = !solveSession || Boolean(rendered);
    get("[data-rb-start-new]").hidden = !(solveDraft || solveSession);
    const practice = get("[data-rb-recent-mistake]");
    practice.hidden = !latest;
    if (latest && practice.dataset.mistakeId !== latest.id) {
      practice.dataset.mistakeId = latest.id;
      practice.innerHTML = link(mistakePath(latest.id), "Ôn nước xoay vừa ghi nhận");
    }
    updateMethods();
  }

  function setDraft(draft) {
    saveSolveDraft(context.value, draft);
    context.store.save();
    updateResume();
  }

  function rememberPaint(index) {
    const saved = context.value.solveDraft;
    if (tiles.every((color, i) => color === blankTiles[i])) { setDraft(null); return; }
    const face = index === undefined ? "F" : engine.FACE_ORDER[Math.floor(index / 9)];
    const uncertain = saved?.uncertain?.slice();
    if (uncertain && index !== undefined) uncertain[index] = false;
    setDraft({
      facelets: [...tiles], current: face, uncertain: index !== undefined ? uncertain : undefined,
      accepted: index === undefined ? [] : (saved?.accepted || []).filter((item) => item !== face)
    });
  }

  function setNote(text, tone = "") {
    note.textContent = text;
    note.dataset.tone = tone;
  }

  function repaint() {
    paintProgress.value = tiles.filter(Boolean).length - 6;
    paintedCount.textContent = paintProgress.value + "/48 ô đã tô";
    meter.toggleAttribute("data-complete", paintProgress.value === 48);
    for (const button of container.querySelectorAll("[data-tile]")) {
      const i = Number(button.dataset.tile);
      const tile = tiles[i];
      const displayColor = whiteBottomSticker(tile);
      button.textContent = i % 9 === 4 ? tile : engine.COLOR_LABELS[displayColor] || "·";
      button.dataset.color = displayColor;
      button.setAttribute("aria-label", paintFaces[engine.FACE_ORDER[Math.floor(i / 9)]] + ", ô " + (1 + i % 9) + ": " + (colorNames[tile] || "chưa tô"));
    }
  }

  function clearValidation() {
    for (const field of form.querySelectorAll("[data-rb-paint-face][data-invalid]")) field.removeAttribute("data-invalid");
  }

  function showIssue(issue) {
    const position = /tại ([URFDLB]{2,3})\./.exec(issue)?.[1];
    const color = /^Màu ([URFDLB]) có/.exec(issue)?.[1];
    if (which.value === "color") {
      const related = position ? [...position] : color
        ? [...engine.FACE_ORDER].filter((face, index) => tiles.slice(index * 9, index * 9 + 9).includes(color)) : [];
      for (const face of related) get('[data-rb-paint-face="' + face + '"]').setAttribute("data-invalid", "");
    }
    setNote(color ? issue.replace("Màu " + color, "Màu " + colorNames[color].toLowerCase()) : issue, "error");
  }

  function setBusy(busy) {
    submit.disabled = busy;
    cancel.hidden = !busy;
    form.setAttribute("aria-busy", String(busy));
    result.setAttribute("aria-busy", String(busy));
    const progress = get("[data-rb-replan-progress]");
    if (progress) progress.hidden = !busy;
    const player = get("[data-rb-solver-player]");
    if (player) player.inert = busy;
    const hold = get("[data-rb-hold-confirm]");
    if (hold) hold.disabled = busy || hold.dataset.confirmed === "yes";
    updateMethods();
    tutor.update();
  }

  function stop() {
    pending?.abort();
    pending = undefined;
    setBusy(false);
  }

  function clearResult() {
    voice.update({ move: "", index: 0, total: 0 });
    comparison.close();
    methodEvents?.abort();
    methodEvents = undefined;
    activePlan = undefined;
    guide?.dispose();
    guide = undefined;
    rendered?.();
    rendered = undefined;
    delete result.dataset.solved;
    delete result.dataset.solveMethod;
    result.innerHTML = emptyResult;
    updateResume();
    tutor.update();
  }

  function changed() {
    stop();
    clearResult();
    clearValidation();
    setNote("");
    methodStatus.textContent = "";
  }

  function inputMode(mode) {
    which.value = mode;
    get("[data-paint]").hidden = mode !== "color";
    get("[data-scramble-form]").hidden = mode !== "scramble";
  }

  function installState(facelets, message) {
    changed();
    inputMode("color");
    for (const index of tiles.keys()) tiles[index] = facelets[index];
    repaint();
    setNote(message, "success");
  }

  function closeScan(refocus = true) {
    if (!scan) return;
    const active = scan;
    scan = undefined;
    active.controller.abort();
    active.dispose?.();
    scanHost.hidden = true;
    scanHost.replaceChildren();
    workspace.hidden = false;
    scanLaunch.setAttribute("aria-expanded", "false");
    updateResume();
    tutor.update();
    if (refocus) (active.opener.isConnected ? active.opener : scanLaunch).focus();
  }

  async function openScan(opener, initial = tiles, angle, { keepDraft = true, photoFile } = {}) {
    closeScan(false);
    const active = { opener, controller: new AbortController() };
    scan = active;
    comparison.close();
    voice.stop();
    updateResume();
    tutor.update();
    guide?.persist();
    stop();
    rendered?.pause?.();
    workspace.hidden = true;
    scanHost.hidden = false;
    scanHost.innerHTML = '<p class="rb-note" role="status">Đang mở công cụ quét…</p>';
    scanLaunch.setAttribute("aria-expanded", "true");
    try {
      const { mountRubikScan } = await import("./rubik-scan.mjs?v=2");
      if (scan !== active || signal.aborted) return;
      scanHost.replaceChildren();
      active.dispose = mountRubikScan(scanHost, {
        initial, photoFile, signal: active.controller.signal,
        draft: keepDraft ? context.value.solveDraft : undefined,
        onDraft: keepDraft ? setDraft : undefined,
        onManual: keepDraft ? (draft) => {
          setDraft(draft);
          closeScan(false);
          changed();
          inputMode("color");
          tiles.splice(0, tiles.length, ...draft.facelets);
          repaint();
          get("[data-palette]").focus();
        } : undefined,
        onConfirm(facelets) {
          if (scan !== active) return;
          const method = keepDraft ? methodChoice.value : activePlan?.method || methodChoice.value;
          closeScan(false);
          if (keepDraft) setDraft(null);
          installState(facelets, "Đã xác nhận sáu mặt.");
          solve(facelets, { angle, focusGuide: true, verified: true, method });
        },
        onClose: () => {
          const draft = keepDraft && context.value.solveDraft;
          if (draft) { tiles.splice(0, tiles.length, ...draft.facelets); repaint(); }
          closeScan();
        }
      });
    } catch {
      if (scan === active && !signal.aborted) {
        closeScan();
        setNote("Chưa mở được công cụ quét. Bạn vẫn có thể tô màu thủ công.", "error");
      }
    }
  }

  function bindSolution(facelets, plan, angle, focusGuide, { savedSession, verified } = {}) {
    const { method, algorithm: solution, moves, stages } = plan;
    activePlan = { ...plan, facelets };
    methodEvents = new AbortController();
    methodChoice.value = method;
    result.dataset.solved = "";
    result.dataset.solveMethod = method;
    result.innerHTML = '<div class="rb-tool-heading"><h3>' + esc(SOLVE_METHODS[method].label) + '</h3><span class="rb-tool-label">' + moves.length + ' nước xoay</span></div>' +
      '<p class="rb-solve-status" role="status" data-rb-replan-progress hidden>Đang tính lại lời giải cho trạng thái đã chọn…</p>' +
      (moves.length ? '<div class="rb-solve-hold rb-stack rb-solved-viz">' +
        standardHold + '<div class="rb-controls"><button type="button" data-rb-hold-confirm>Đúng hướng, bắt đầu</button></div>' +
        '<p class="rb-note" data-rb-hold-note>Giữ các mặt tâm đúng vị trí. Xoay góc nhìn trên màn hình để so từng mặt với khối đang cầm.</p></div>' : "") +
      '<div data-rb-solver-player></div><section class="rb-method-guide" data-rb-method-guide></section><div data-rb-saved-drill role="status" hidden></div>' +
      '<details class="rb-solve-reconcile rb-stack" data-rb-reconcile><summary>Đối chiếu khối đang cầm</summary>' +
      '<p class="rb-note" data-rb-reconcile-position></p><div data-rb-reconcile-preview></div>' +
      '<div class="rb-controls"><button type="button" data-rb-reconcile-colors>Sửa màu từ trạng thái này</button>' +
      '<button type="button" data-rb-reconcile-scan>Quét lại sáu mặt</button></div>' +
      '<form class="rb-stack" data-rb-reconcile-form><label class="rb-field">Nước đã xoay trên khối thật' +
      '<input name="correction" maxlength="600" autocapitalize="off" spellcheck="false" placeholder="Ví dụ R U\'"></label>' +
      '<p class="rb-note">Nhập các nước đã thực hiện kể từ trạng thái được hiển thị ở trên. Nếu không nhớ, hãy sửa màu hoặc quét lại.</p>' +
      '<div class="rb-controls"><button type="submit" data-rb-reconcile-solve>Tính tiếp từ nước đã xoay</button></div>' +
      '<p class="rb-solve-status" role="status" data-rb-reconcile-feedback></p></form></details>' +
      (moves.length ? '<code class="rb-notation">' + esc(solution) + '</code><div class="rb-controls"><button type="button" class="rb-btn" data-copy>Sao chép lời giải</button></div>' : "") +
      '<div class="rb-controls">' + link("/rubik/hoc/notation", "Học cách đọc ký hiệu") + '</div>';
    const compare = get("[data-rb-reconcile]");
    const positionNote = get("[data-rb-reconcile-position]");
    const preview = get("[data-rb-reconcile-preview]");
    const saved = get("[data-rb-saved-drill]");
    let savedId;
    function saveLoop(range) {
      if (!range) {
        if (!savedId) return false;
        context.value.solveDrills = context.value.solveDrills.filter((drill) => drill.id !== savedId);
        context.store.save();
        savedId = undefined;
        saved.hidden = true;
        saved.replaceChildren();
        return true;
      }
      const { first, last } = range;
      const segment = solutionSegment(facelets, moves, first, last, rendered?.getPosition?.().angle);
      if (!segment || signal.aborted) return false;
      const existing = context.value.solveDrills?.find((drill) => !drill.method && drill.facelets === segment.facelets && drill.algorithm === segment.algorithm);
      const id = existing?.id || newDrillId();
      const drill = saveSolveDrill(context.value, { ...segment, id, time: Date.now() });
      saved.hidden = false;
      if (!drill) {
        saved.textContent = "Chưa lưu được đoạn luyện này.";
        return false;
      }
      savedId = drill.id;
      context.store.save();
      saved.innerHTML = '<div class="rb-controls"><span>Đã lưu nước ' + first + '–' + last + ' thành bài luyện.</span>' +
        link("/rubik/giai-khoi?drill=" + encodeURIComponent(drill.id), "Mở đoạn luyện") + '</div>';
      return true;
    }

    function syncComparison(position = rendered?.getPosition?.()) {
      if (!compare.open || !position) return;
      positionNote.textContent = "Mô hình sau " + position.index + "/" + moves.length + " nước. Kiểm tra khối thật theo hướng trắng dưới, vàng trên, xanh dương trước.";
      preview.innerHTML = diagram(position.facelets, 3, { whiteBottom: true, labels: context.value.labels, description: "Trạng thái dự kiến tại nước " + position.index });
    }

    const playerHost = get("[data-rb-solver-player]");
    let updateMethod;
    rendered = mountPlayer(playerHost, {
      puzzle: "3x3x3", facelets, algorithm: solution, labels: context.value.labels, twoD: context.value.twoD, whiteBottom: true,
      angle, walkPhysical: true, onSaveLoop: saveLoop,
      onPosition(position) {
        syncComparison(position);
        guide?.update(position);
        updateMethod?.(position);
        voice.update({ move: moves[position.index], index: position.index, total: moves.length });
        tutor.update();
      }
    });
    if (savedSession?.index) rendered.seek(savedSession.index);
    const mode = savedSession?.mode || "step";
    const checkpoint = savedSession?.checkpoint || (verified ? { index: 0, faces: [...engine.FACE_ORDER] } : undefined);
    function persistPosition(position, view = mode, point = checkpoint) {
      const existing = context.value.solveSession;
      const angle = position.angle && [position.angle[0], ((position.angle[1] % 360) + 540) % 360 - 180];
      if (existing?.facelets === facelets && existing.algorithm === solution && existing.method === method && existing.index === position.index &&
        existing.mode === view && (existing.angle || []).join() === (angle || []).join() &&
        existing.checkpoint?.index === point?.index &&
        (existing.checkpoint?.faces || []).join() === (point?.faces || []).join()) return;
      if (saveSolveSession(context.value, { facelets, algorithm: solution, method, stages, index: position.index, angle, mode: view, checkpoint: point })) {
        context.store.save();
      }
    }
    persistPosition(rendered.getPosition());
    if (moves.length) {
      guide = mountPhysicalGuide(playerHost, {
        player: rendered, facelets, moves, mode, checkpoint,
        onPersist: persistPosition,
        onEvidenceChange: () => tutor.update(),
        onVerifyAll() {
          const position = rendered.getPosition();
          openScan(get("[data-rb-check-trigger]"), position.facelets, position.angle, { keepDraft: false });
        },
        onResolve(next, angle, verified, mistake) {
          solve(next, { angle, corrected: true, focusGuide: true, verified, method, mistake: mistakeForStage(plan, mistake) });
        },
        onMatch() { context.say("Đã đối chiếu đủ sáu mặt."); }
      });
    }
    const methodGuide = get("[data-rb-method-guide]");
    if (guide) playerHost.querySelector(".rb-physical-details").before(methodGuide);
    updateMethod = mountMethodGuide(methodGuide, {
      plan, initial: facelets, link, signal: methodEvents.signal,
      onJump: (index) => rendered.seek(index), onPractice: practiceStage
    });
    const ask = document.createElement("button");
    ask.type = "button";
    ask.dataset.rbAiOpen = "";
    ask.textContent = "Hỏi trợ lý";
    const physicalCheck = playerHost.querySelector("[data-rb-check-trigger]");
    (physicalCheck || playerHost.querySelector(".rb-player-controls").lastElementChild).after(ask);
    if (moves.length) playerHost.querySelector(".rb-player-controls").after(voiceHost);
    physicalCheck?.addEventListener("click", voice.stop, { signal: methodEvents.signal });
    ask.addEventListener("click", () => { voice.stop(); rendered.pause?.(); tutor.show(); }, { signal: methodEvents.signal });
    tutor.attach(playerHost.querySelector(".rb-physical-details") || playerHost, ask);
    updateMethod(rendered.getPosition());
    updateResume();
    get("[data-rb-hold-confirm]")?.addEventListener("click", (event) => {
      event.currentTarget.dataset.confirmed = "yes";
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = "Đã xác nhận hướng cầm";
      get("[data-rb-hold-note]").textContent = "Làm theo chỉ dẫn và bấm Đã xoay. Bạn có thể kiểm tra khối bằng camera trước khi tiếp tục.";
      get('[data-rb-solver-player] [data-player="next"]')?.focus();
    }, { signal });
    get("[data-copy]")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(solution);
        context.say("Đã sao chép lời giải.");
      } catch {
        context.say("Bạn có thể chọn và sao chép chuỗi nước đi.");
      }
    }, { signal });

    const checkpoints = solutionCheckpoints(facelets, moves);
    if (method === "fast" && checkpoints.some(({ index }) => index !== moves.length)) {
      const panel = document.createElement("details");
      panel.className = "rb-solve-checkpoints";
      panel.innerHTML = '<summary>Mốc do mô phỏng xác nhận</summary><div class="rb-controls">' +
        checkpoints.map(({ index, label }) => '<button type="button" data-rb-solve-step="' + index + '">' + esc(label) + ' · ' +
          (index ? "nước " + index : "trạng thái đầu") + '</button>').join("") + '</div>';
      panel.addEventListener("click", (event) => {
        const button = event.target.closest("[data-rb-solve-step]");
        if (button) rendered?.seek?.(Number(button.dataset.rbSolveStep));
      }, { signal });
      compare.before(panel);
    }

    compare.addEventListener("toggle", () => {
      if (!compare.open) return;
      rendered?.pause?.();
      syncComparison();
    }, { signal });
    get("[data-rb-reconcile-colors]").addEventListener("click", () => {
      rendered?.pause?.();
      const state = rendered?.getPosition?.().facelets;
      if (!state) return;
      installState(state, "Đã chép trạng thái trên màn hình. Hãy sửa các ô khác với khối đang cầm, rồi tìm lời giải.");
      get("[data-palette]").focus();
    }, { signal });
    get("[data-rb-reconcile-scan]").addEventListener("click", (event) => {
      rendered?.pause?.();
      const position = rendered?.getPosition?.();
      openScan(event.currentTarget, position?.facelets || facelets, position?.angle, { keepDraft: false });
    }, { signal });
    get("[data-rb-reconcile-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const correction = event.currentTarget.elements.correction;
      const feedback = get("[data-rb-reconcile-feedback]");
      const position = rendered?.getPosition?.();
      rendered?.pause?.();
      if (!position || !correction.value.trim()) {
        feedback.textContent = "Nhập ít nhất một nước đã xoay trên khối thật.";
        correction.focus();
        return;
      }
      try {
        const update = engine.parseMoves(correction.value, 3);
        if (!update.length) throw new Error("Hãy nhập ít nhất một ký hiệu xoay.");
        const next = engine.applyMoves(position.facelets, update, 3);
        solve(next, { angle: position.angle, corrected: true, focusGuide: true, method });
      } catch (error) {
        feedback.textContent = error.message || "Chuỗi xoay chưa hợp lệ.";
        feedback.dataset.tone = "error";
        correction.focus();
      }
    }, { signal });
    if (focusGuide) (get("[data-rb-hold-confirm]") || compare.querySelector("summary")).focus();
  }

  function practiceStage(stageId) {
    if (!activePlan || !rendered || pending) return false;
    const segment = makeMethodStageDrill(activePlan.facelets, activePlan, stageId, rendered.getPosition().angle);
    if (!segment) return false;
    const existing = context.value.solveDrills?.find((entry) => entry.method === segment.method && entry.stageId === stageId &&
      entry.facelets === segment.facelets && entry.algorithm === segment.algorithm);
    guide?.persist();
    const previous = context.value.solveDrills;
    const drill = saveSolveDrill(context.value, { ...segment, id: existing?.id || newDrillId(), time: Date.now() });
    if (!drill) return false;
    if (!context.store.save()) {
      context.value.solveDrills = previous;
      return false;
    }
    location.hash = "/rubik/giai-khoi?drill=" + encodeURIComponent(drill.id);
    return true;
  }

  function mistakeForStage(plan, movement) {
    if (!movement) return undefined;
    const stage = plan.stages.find(({ start, end }) => movement.index >= start && movement.index < end);
    return stage && { ...movement, method: plan.method, stageId: stage.id };
  }

  function saveMistake(movement) {
    if (!movement) return false;
    const previous = context.value.mistakes;
    const saved = recordRubikMistake(previous, { ...movement, id: newDrillId(), time: Date.now() });
    if (!saved) return false;
    context.value.mistakes = saved.items;
    if (context.store.save()) return true;
    context.value.mistakes = previous;
    return false;
  }

  function tutorAction(type, action, current) {
    if (!action || current.plan !== activePlan || !rendered || pending || scan) return false;
    const position = rendered.getPosition();
    if (position.index !== current.index || position.facelets !== current.position.facelets) return false;
    if (type === "practice") return practiceStage(action.stageId || current.stageId);
    if (type === "compare") {
      if (!comparison.reveal(position.facelets)) startComparison(true);
      return true;
    }
    if (type === "camera") {
      if (!guide) return false;
      voice.stop();
      guide.openCamera({ face: guide.getEvidence()?.nextFace || action.face, resume: true });
      return true;
    }
    if (type === "hold") {
      if (!guide) return false;
      voice.stop();
      guide.openHold();
      return true;
    }
    if (action.type !== "correction" || !/^[URFDLB](?:'|2)?$/.test(action.reportedMove || "") ||
        ![position.index, position.index - 1].includes(action.basisIndex) || action.basisIndex < 0) return false;
    const before = engine.applyMoves(activePlan.facelets, activePlan.moves.slice(0, action.basisIndex), 3);
    const corrected = engine.applyMoves(before, action.reportedMove, 3);
    const evidence = guide?.getEvidence()?.confirmedFacelets;
    if (corrected !== action.facelets || evidence && evidence !== corrected || !engine.validateFacelets(corrected).ok) return false;
    if (type === "replan") {
      const verified = evidence === corrected;
      const mistake = mistakeForStage(activePlan, {
        before, index: action.basisIndex, intendedMove: activePlan.moves[action.basisIndex], reportedMove: action.reportedMove,
        source: verified ? "camera" : "manual", confirmedFacelets: verified ? evidence : undefined
      });
      solve(corrected, { angle: position.angle, corrected: true, focusGuide: true, verified,
        method: activePlan.method, mistake });
    }
    return ["undo", "preview-correction", "replan"].includes(type);
  }

  async function solve(raw, { angle, corrected = false, focusGuide = false, verified = false,
    method = methodChoice.value, switching = false, mistake } = {}) {
    if (pending || signal.aborted) return;
    voice.stop();
    comparison.close();
    guide?.closeCheck();
    rendered?.pause?.();
    clearValidation();
    const validity = engine.validateFacelets(raw);
    if (!validity.ok) {
      showIssue(validity.error || "Khối không hợp lệ. Hãy kiểm tra màu và hướng cầm.");
      return;
    }
    const facelets = orientSolverState(raw);
    if (!facelets) {
      showIssue("Chưa đưa được các tâm về hướng trắng dưới, vàng trên, xanh dương trước. Hãy kiểm tra lại cách nhập.");
      return;
    }
    const request = new AbortController();
    pending = request;
    setBusy(true);
    setNote("Đang tính lời giải…");
    if (switching) {
      delete methodStatus.dataset.tone;
      methodStatus.textContent = "Đang tính lời giải theo " + SOLVE_METHODS[method].label + "…";
    }
    try {
      const plan = await solveByMethod(method, facelets, { signal: request.signal });
      if (pending !== request || signal.aborted) return;
      // Applying a corrected input after the worker finishes keeps the old route available if solving fails.
      if (corrected) {
        stop();
        installState(facelets, "Đã cập nhật khối.");
      } else {
        clearResult();
      }
      const success = plan.moves.length ? "Đã kiểm tra lời giải trên trạng thái vừa nhập." : "Khối của bạn đã được giải.";
      const recorded = saveMistake(mistake);
      setNote(success + (recorded ? " Đã lưu nước xoay nhầm để ôn." : ""), "success");
      if (!switching && !corrected && context.value.solveDraft) setDraft(null);
      bindSolution(facelets, plan, angle, focusGuide, { verified });
      if (switching) {
        methodStatus.dataset.tone = "success";
        methodStatus.textContent = SOLVE_METHODS[method].label + " · " + plan.moves.length + " nước đã kiểm tra bằng mô phỏng.";
      }
    } catch (error) {
      if (!request.signal.aborted && !signal.aborted) {
        const message = error.message || "Chưa tìm được lời giải. Hãy thử lại.";
        setNote(message, "error");
        if (switching) {
          methodStatus.dataset.tone = "error";
          methodStatus.textContent = message;
        }
      }
    } finally {
      if (pending === request) stop();
    }
  }

  form.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button === scanLaunch) {
      openScan(button, which.value === "color" ? [...tiles] : undefined);
    } else if (button.hasAttribute("data-rb-solver-pick")) {
      get("[data-rb-solver-photo]").click();
    } else if (button.hasAttribute("data-rb-solver-manual")) {
      inputMode("color");
      get("[data-palette]").focus();
    } else if (button.hasAttribute("data-palette")) {
      palette = button.dataset.palette;
      for (const tile of form.querySelectorAll("[data-palette]")) tile.setAttribute("aria-pressed", String(tile === button));
    } else if (button.hasAttribute("data-tile")) {
      const index = Number(button.dataset.tile);
      tiles[index] = palette;
      changed();
      repaint();
      rememberPaint(index);
    } else if (button.matches("[data-fill], [data-clear]")) {
      const fill = button.hasAttribute("data-fill");
      for (const i of tiles.keys()) tiles[i] = fill || i % 9 === 4 ? engine.FACE_ORDER[Math.floor(i / 9)] : "";
      changed();
      repaint();
      rememberPaint();
    } else if (button.hasAttribute("data-sample")) {
      input.value = engine.scramble(3);
      changed();
    } else if (button === cancel) {
      stop();
      setNote("Đã hủy tính lời giải.");
      methodStatus.textContent = "";
      submit.focus();
    }
  }, { signal });
  which.addEventListener("change", () => {
    closeScan(false);
    inputMode(which.value);
    changed();
  }, { signal });
  input.addEventListener("input", changed, { signal });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (pending) return;
    if (which.value === "color") {
      const blank = tiles.findIndex((color) => !color);
      if (blank < 0) {
        solve(tiles.join(""));
        return;
      }
      setNote("Còn ô chưa tô ở mặt " + paintFaces[engine.FACE_ORDER[Math.floor(blank / 9)]].toLowerCase() + ".", "error");
      get('[data-tile="' + blank + '"]').focus();
      return;
    }
    if (!input.value.trim()) {
      setNote("Hãy nhập chuỗi xáo để bắt đầu.", "error");
      input.focus();
      return;
    }
    try {
      solve(engine.applyMoves(engine.solvedFaces(3), input.value, 3));
    } catch (error) {
      setNote(error.message || "Chuỗi xáo chưa hợp lệ.", "error");
    }
  }, { signal });
  get("[data-rb-solver-photo]").addEventListener("change", (event) => {
    const [photoFile] = event.target.files;
    event.target.value = "";
    if (photoFile) openScan(get("[data-rb-solver-pick]"), tiles, undefined, { photoFile });
  }, { signal });
  get("[data-rb-resume-draft]").addEventListener("click", (event) => openScan(event.currentTarget), { signal });

  methodChoice.addEventListener("change", () => {
    methodStatus.textContent = "";
    updateMethods();
  }, { signal });
  methodStart.addEventListener("change", updateMethods, { signal });
  function startComparison(useCurrent, focus = true) {
    if (!activePlan || !rendered || pending) return;
    rendered.pause?.();
    const position = rendered.getPosition();
    const checked = context.value.solveSession?.checkpoint;
    return comparison.open({
      label: useCurrent ? "Khối đang xem sau " + position.index + " nước · cùng một trạng thái cho cả sáu cách" :
        "Khối ban đầu · cùng một trạng thái cho cả sáu cách",
      facelets: useCurrent ? position.facelets : activePlan.facelets,
      angle: position.angle,
      verified: checked?.index === (useCurrent ? position.index : 0) && checked.faces.length === 6,
      plan: !useCurrent || position.index === 0 ? activePlan : undefined
    }, { focus });
  }

  compareButton.addEventListener("click", () => startComparison(compareBase.value === "current"), { signal });
  methodApply.addEventListener("click", () => {
    if (!activePlan || !rendered || methodChoice.value === activePlan.method) return;
    const useCurrent = methodStart.value === "current";
    const position = rendered.getPosition();
    const index = useCurrent ? position.index : 0;
    const checked = context.value.solveSession?.checkpoint;
    solve(useCurrent ? position.facelets : activePlan.facelets, {
      angle: position.angle, corrected: useCurrent, focusGuide: true, switching: true,
      verified: checked?.index === index && checked.faces.length === 6
    });
  }, { signal });

  function resumeSolve(focus = false) {
    const savedSession = context.value.solveSession;
    if (!savedSession) return;
    clearResult();
    setNote("Đã khôi phục phiên giải trên thiết bị này.", "success");
    const { facelets, algorithm, angle } = savedSession;
    const moves = engine.parseMoves(algorithm, 3);
    let plan;
    if (savedSession.method) {
      try { plan = verifySolvePlan(savedSession.method, facelets, { algorithm, stages: savedSession.stages }); }
      catch { /* Use the validated turn sequence if old phase metadata cannot be restored. */ }
    }
    plan ||= { method: "fast", algorithm, moves, stages: fastSolveStages(moves) };
    bindSolution(facelets, plan, angle, focus, { savedSession });
  }

  get("[data-rb-resume-solve]").addEventListener("click", () => resumeSolve(true), { signal });
  get("[data-rb-start-new]").addEventListener("click", () => {
    if (!window.confirm("Bắt đầu khối mới và xóa bản nháp cùng vị trí giải hiện tại?")) return;
    closeScan(false);
    changed();
    saveSolveSession(context.value, null);
    setDraft(null);
    input.value = "";
    inputMode("color");
    tiles.splice(0, tiles.length, ...blankTiles);
    repaint();
    scanLaunch.focus();
  }, { signal });
  context.cleanups.push(() => {
    closeScan(false);
    pending?.abort();
    guide?.persist();
    guide?.dispose();
    methodEvents?.abort();
    rendered?.();
  });
  repaint();
  resumeSolve();
  updateResume();
}

function timer(container, context) {
  const { esc, selectPuzzle, signal, value, store } = context;
  const puzzle = context.puzzle;
  const supportsCfop = puzzle === "3x3x3";
  container.innerHTML = '<div class="rb-tool-timer"><section class="rb-panel rb-stack rb-timer-session" aria-label="Lượt giải">' +
    '<div class="rb-filters">' + selectPuzzle(puzzle) +
    '<label class="rb-check rb-inspection-toggle"><input type="checkbox" data-inspection> Quan sát khối 15 giây</label>' +
    (supportsCfop ? '<label class="rb-field">Chế độ đồng hồ<select data-split-mode><option value="regular">Bấm giờ thường</option><option value="cfop">Bấm giờ theo chặng (CFOP)</option></select></label>' : '') + '</div>' +
    '<div class="rb-scramble"><h3>Chuỗi xáo</h3><code class="rb-notation" data-timer-scramble></code></div>' +
    '<div class="rb-clock-station" data-timer-state="idle"><div class="rb-clock" role="timer" tabindex="0" aria-label="Đồng hồ. Dùng phím cách để bắt đầu hoặc dừng." data-clock>0,00 s</div>' +
    '<p class="rb-note" data-timer-phase>Bấm nút hoặc phím cách khi đặt tiêu điểm ở đồng hồ.</p>' +
    '<div class="rb-inspection-track" aria-hidden="true"></div></div>' +
    '<div class="rb-controls rb-timer-actions"><button class="rb-primary" type="button" data-start>Bắt đầu</button><button type="button" data-new-scramble>Xáo mới</button>' +
    (supportsCfop ? '<button type="button" data-split hidden disabled>Đánh dấu Dấu cộng</button>' : '') + '</div>' +
    (supportsCfop ? '<section class="rb-timer-splits" data-split-panel hidden aria-label="Các chặng CFOP">' +
      '<p class="rb-note">Mốc do bạn đánh dấu khi giải khối thật. Bấm M hoặc nút đánh dấu khi xong mỗi chặng. Bấm Space trên đồng hồ để bắt đầu hoặc dừng.</p>' +
      '<ol class="rb-timer-split-marks" data-split-marks></ol><p class="rb-note" data-split-status role="status"></p></section>' : '') +
    '<p class="rb-timer-feedback" role="status" data-timer-feedback hidden></p></section>' +
    '<section class="rb-panel rb-stack rb-timer-history" data-history></section></div>';
  const get = (selector) => container.querySelector(selector);
  const readout = get("[data-clock]");
  const phase = get("[data-timer-phase]");
  const station = get("[data-timer-state]");
  const feedback = get("[data-timer-feedback]");
  const startButton = get("[data-start]");
  const refresh = get("[data-new-scramble]");
  const check = get("[data-inspection]");
  const splitMode = get("[data-split-mode]");
  const splitPanel = get("[data-split-panel]");
  const splitButton = get("[data-split]");
  let splitInUse = false;
  let marks = [];
  let scramble = "";
  let started = 0;
  let status = "idle";
  let penalty = "ok";
  let frame = 0;
  let request = 0;
  let lastRecord;
  const supported = cubeSize(puzzle) || scramblePuzzles.has(puzzle);

  async function newScramble() {
    const token = ++request;
    scramble = "";
    startButton.disabled = true;
    const sequence = get("[data-timer-scramble]");
    sequence.textContent = "Đang tạo chuỗi…";
    try {
      const next = supported ? await defaultScramble(puzzle) : "";
      if (token !== request || signal.aborted) return;
      scramble = next || "";
    } catch { /* An unsupported type remains gated. */ }
    if (token !== request || signal.aborted) return;
    sequence.textContent = scramble || "Khối này chưa hỗ trợ tạo chuỗi xáo.";
    startButton.disabled = !scramble;
  }

  function cfopHistory(rows) {
    const reference = rows.find((row) => splitDurations(row));
    const weeks = cfopWeeklySolves(rows, puzzle);
    const weekMax = Math.max(1, ...weeks.map((week) => week.count));
    const showWeeks = weeks.some((week) => week.count);
    if (!reference && !showWeeks && splitMode?.value !== "cfop") return "";

    let results = '<p class="rb-note">Hoàn thành đủ bốn mốc để xem thời gian từng chặng.</p>';
    if (reference) {
      const durations = splitDurations(reference);
      const { count, averages } = recentCfopComparison(rows, reference);
      const slowest = CFOP_STAGES[durations.indexOf(Math.max(...durations))];
      const scale = Math.max(1, ...durations, ...averages);
      results = '<p class="rb-note">Lượt đủ mốc gần nhất · ' + esc(new Date(reference.time).toLocaleString("vi-VN")) +
        (count ? ' · So với trung bình ' + count + ' lượt CFOP 3×3 trước đó.' : ' · Cần thêm một lượt đủ mốc để so sánh.') + '</p>' +
        '<ul class="rb-timer-split-breakdown">' + CFOP_STAGES.map(({ label }, i) =>
          '<li><div><strong>' + label + '</strong><span>' + formatTime(durations[i]) + '</span></div>' +
          '<meter min="0" max="' + scale + '" value="' + durations[i] + '" aria-label="' + label + ' · lượt vừa giải"></meter>' +
          (count ? '<div class="rb-timer-split-average"><span>Trung bình</span><span>' + formatTime(averages[i]) + '</span></div>' +
            '<meter min="0" max="' + scale + '" value="' + averages[i] + '" aria-label="' + label + ' · trung bình"></meter>' : '') + '</li>'
        ).join("") + '</ul><p class="rb-note">Chặng dài nhất là <strong>' + slowest.label + '</strong>. ' +
        context.link(slowest.path, slowest.action) + '</p>' +
        (reference.penalty === "+2" ? '<p class="rb-note">Hai giây phạt được cộng vào tổng lượt giải.</p>' : '');
    }
    const weekly = showWeeks ? '<h4>Lượt CFOP theo tuần</h4><ul class="rb-timer-weeks">' +
      weeks.map(({ start, count }) => {
        const date = new Date(start).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
        return '<li><meter min="0" max="' + weekMax + '" value="' + count + '" aria-label="Tuần ' + esc(date) + '"></meter>' +
          '<div><span>' + esc(date) + '</span><strong>' + count + ' lượt</strong></div></li>';
      }).join("") + '</ul>' : '<p class="rb-note">Số lượt luyện theo tuần sẽ hiện sau lượt CFOP đầu tiên.</p>';
    return '<section class="rb-timer-analysis" data-split-analysis><h4>Thời gian theo chặng · CFOP 3×3</h4>' +
      '<p class="rb-note">Mốc tự đánh dấu. Bộ giải xác nhận trạng thái mô hình riêng.</p>' + results + weekly + '</section>';
  }

  function history() {
    const rows = value.records.filter((row) => row.puzzle === puzzle);
    const best = rows.length ? Math.min(...rows.map(solveScore)) : null;
    get("[data-history]").innerHTML = '<div class="rb-tool-heading"><h3>Lịch sử lượt giải</h3>' +
      '<span class="rb-tool-label">' + rows.length + ' lượt</span></div><div class="rb-stats">' + [
      ["Kỷ lục", best], ["ao5", averageOf(rows, 5)], ["ao12", averageOf(rows, 12)]
    ].map(([label, ms]) => '<div><strong>' + formatTime(ms) + '</strong><span>' + label + '</span></div>').join("") +
      '</div><details class="rb-timer-help"><summary>Cách tính ao5 và ao12</summary><p class="rb-note">Lấy 5 hoặc 12 lượt gần nhất, bỏ lượt nhanh nhất và chậm nhất, rồi tính trung bình. ' +
      '+2 cộng hai giây. Nếu còn lượt DNF sau khi bỏ lượt chậm nhất, kết quả trung bình là DNF.</p></details>' +
      (supportsCfop ? cfopHistory(rows) : '') +
      (rows.length ? '<ul class="rb-timer-list">' + rows.slice(0, 60).map((row) => (
        '<li><div><strong>' + formatTime(solveScore(row)) + '</strong> <time datetime="' + new Date(row.time).toISOString() + '">' +
        esc(new Date(row.time).toLocaleString("vi-VN")) + '</time><code>' + esc(row.scramble) + '</code>' +
        (row.method === "cfop" ? '<small>CFOP · ' + (row.splits?.length ?? 0) + '/4 mốc tự đánh dấu</small>' : '') + '</div>' +
        '<label class="rb-field">Phạt<select data-penalty="' + esc(row.id) + '">' + [["ok", "Không"], ["+2", "+2"], ["DNF", "DNF"]].map(([key, label]) =>
          '<option value="' + key + '"' + (key === row.penalty ? " selected" : "") + '>' + label + '</option>'
        ).join("") + '</select></label></li>'
      )).join("") + '</ul>' : '<p class="rb-history-empty">Hoàn thành một lượt giải để có thống kê.</p>') +
      '<div class="rb-controls"><button type="button" data-export>Xuất lịch sử</button>' +
      '<label class="rb-file">Nhập lịch sử<input type="file" accept=".json,application/json" data-import aria-label="Nhập lịch sử"></label></div>';
  }

  function tick(now) {
    const ms = Math.max(0, now - started);
    if (status === "running") readout.textContent = formatTime(ms);
    else if (status === "inspection") {
      readout.textContent = ms >= 17000 ? "DNF" : ms >= 15000 ? "+2" : formatTime(15000 - ms);
      station.style.setProperty("--rb-time-remaining", String(Math.max(0, 1 - ms / 15000)));
    }
    if (status !== "idle") frame = requestAnimationFrame(tick);
  }

  function refreshRecordFeedback(saved) {
    if (status !== "idle" || feedback.hidden || !lastRecord) return;
    const row = value.records.find((entry) => entry.id === lastRecord);
    if (row) announceRecord(row, saved);
  }

  function announceRecord(row, saved) {
    const score = solveScore(row);
    const previous = value.records.filter((entry) => entry.id !== row.id && entry.puzzle === puzzle && Number.isFinite(solveScore(entry)));
    const best = Number.isFinite(score) && previous.every((entry) => solveScore(entry) > score);
    const title = best ? (previous.length ? "Kỷ lục mới" : "Lượt giải đầu tiên") : "Đã ghi lượt giải";
    readout.textContent = formatTime(score);
    feedback.dataset.tone = best ? "best" : "success";
    feedback.textContent = title + " · " + formatTime(score) + (saved ? "" : ". Kết quả được giữ trong phiên này.");
    feedback.hidden = false;
  }

  function renderSplitMarks() {
    if (!supportsCfop) return;
    const show = splitMode.value === "cfop";
    splitPanel.hidden = !show;
    splitButton.hidden = !show;
    splitMode.disabled = status !== "idle";
    splitButton.disabled = status !== "running" || !splitInUse;
    if (!show) {
      readout.setAttribute("aria-label", "Đồng hồ. Dùng phím cách để bắt đầu hoặc dừng.");
      return;
    }
    readout.setAttribute("aria-label", "Đồng hồ theo chặng. Dùng phím cách để bắt đầu hoặc dừng, phím M để đánh dấu.");
    const next = CFOP_STAGES[marks.length];
    splitButton.textContent = next?.id === "pll" ? "PLL · Dừng và lưu" : "Đánh dấu " + (next?.label || CFOP_STAGES[0].label);
    get("[data-split-marks]").innerHTML = CFOP_STAGES.map(({ label }, i) => {
      const marked = i < marks.length;
      const active = status === "running" && i === marks.length;
      return '<li' + (active ? ' aria-current="step"' : '') + ' data-marked="' + marked + '"><span>' + label + '</span><strong>' +
        (marked ? formatTime(marks[i] - (marks[i - 1] ?? 0)) : "—") + '</strong></li>';
    }).join("");
    get("[data-split-status]").textContent = status === "running" ? "Đang giải chặng " + next.label + "." :
      marks.length ? "Đã ghi " + marks.length + "/4 mốc." : "Bắt đầu bấm giờ để đánh dấu mốc.";
  }

  function markSplit() {
    if (status !== "running" || !splitInUse) return;
    const now = performance.now();
    if (marks.length === CFOP_STAGES.length - 1) {
      finish(now);
      return;
    }
    marks.push(Math.round(now - started));
    renderSplitMarks();
  }

  function action() {
    if (!scramble) return;
    const now = performance.now();
    if (status === "idle") {
      feedback.hidden = true;
      splitInUse = splitMode?.value === "cfop";
      marks = [];
      station.style.removeProperty("--rb-time-remaining");
      started = now;
      status = check.checked ? "inspection" : "running";
      penalty = "ok";
      refresh.disabled = true;
      check.disabled = true;
      phase.textContent = check.checked ? "Quan sát khối. Nhấn bắt đầu giải khi sẵn sàng." : "Đang bấm giờ.";
      startButton.textContent = check.checked ? "Bắt đầu giải" : "Dừng và lưu";
      frame = requestAnimationFrame(tick);
    } else if (status === "inspection") {
      penalty = inspectionPenalty(now - started);
      started = now;
      status = "running";
      phase.textContent = "Đang bấm giờ" + (penalty !== "ok" ? " · " + penalty : "") + ".";
      startButton.textContent = "Dừng và lưu";
    } else {
      finish(now);
      return;
    }
    station.dataset.timerState = status;
    renderSplitMarks();
  }

  function finish(now) {
    status = "idle";
    cancelAnimationFrame(frame);
    lastRecord = undefined;
    const row = { id: crypto.randomUUID(), puzzle, ms: Math.round(now - started), time: Date.now(), scramble, penalty };
    if (splitInUse) {
      marks = completeSplitMarks(marks, row.ms);
      Object.assign(row, { method: "cfop", splitSource: "manual", splits: marks });
    }
    if (validRecord(row)) {
      lastRecord = row.id;
      value.records = mergeRecords(value.records, [row]);
      announceRecord(row, store.save());
      phase.textContent = "Bắt đầu lượt giải tiếp theo khi sẵn sàng.";
      history();
    } else {
      marks = [];
      phase.textContent = "Sẵn sàng cho lượt mới.";
      feedback.dataset.tone = "error";
      feedback.textContent = "Lượt vừa rồi vượt thời lượng có thể lưu.";
      feedback.hidden = false;
    }
    startButton.textContent = "Bắt đầu";
    refresh.disabled = false;
    check.disabled = false;
    station.dataset.timerState = status;
    if (document.activeElement === splitButton) readout.focus({ preventScroll: true });
    renderSplitMarks();
    newScramble();
  }
  startButton.addEventListener("click", action, { signal });
  readout.addEventListener("keydown", (event) => {
    if (event.code !== "Space") return;
    event.preventDefault();
    if (!event.repeat) action();
  }, { signal });
  splitButton?.addEventListener("click", markSplit, { signal });
  splitMode?.addEventListener("change", () => {
    marks = [];
    renderSplitMarks();
    history();
  }, { signal });
  if (supportsCfop) container.addEventListener("keydown", (event) => {
    if (!splitInUse || status !== "running" || event.key.toLowerCase() !== "m" || event.metaKey || event.ctrlKey || event.altKey ||
      event.target.closest("input, select, textarea, [contenteditable]")) return;
    event.preventDefault();
    if (!event.repeat) markSplit();
  }, { signal });
  refresh.addEventListener("click", newScramble, { signal });
  get("[data-history]").addEventListener("change", async (event) => {
    const target = event.target;
    if (target.matches("[data-penalty]")) {
      const row = value.records.find((item) => item.id === target.dataset.penalty);
      if (row && ["ok", "+2", "DNF"].includes(target.value)) {
        row.penalty = target.value;
        const saved = store.save();
        refreshRecordFeedback(saved);
        history();
        [...container.querySelectorAll("[data-penalty]")].find((input) => input.dataset.penalty === row.id)?.focus();
      }
    } else if (target.matches("[data-import]")) {
      try {
        const file = target.files[0];
        if (!file || file.size > 2_500_000) throw new Error("Tệp vượt quá giới hạn.");
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data.records) || data.version !== 1 || !data.records.every(validRecord)) throw new Error("Dữ liệu lịch sử chưa hợp lệ.");
        if (signal.aborted) return;
        value.records = mergeRecords(value.records, data.records);
        refreshRecordFeedback(store.save());
        history();
        context.say("Đã nhập lịch sử.");
      } catch (error) {
        if (!signal.aborted) context.say(error.message);
      }
    }
  }, { signal });
  get("[data-history]").addEventListener("click", (event) => {
    if (!event.target.closest("[data-export]")) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, records: value.records }, null, 2)], { type: "application/json" }));
    const file = document.createElement("a");
    file.href = url;
    file.download = "rubik-lich-su.json";
    file.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }, { signal });
  newScramble();
  history();
  context.cleanups.push(() => cancelAnimationFrame(frame));
}

export function mountTool(container, page, context) {
  if (page === "giai-khoi") solver(container, context);
  if (page === "luyen-tap") mountTrainer(container, context);
  if (page === "dong-ho") timer(container, context);
}
