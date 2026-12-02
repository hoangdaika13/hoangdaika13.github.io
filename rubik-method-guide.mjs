import { applyMoves, COLORS, FACE_ORDER } from "./rubik-engine.mjs?v=6";
import { diagram, esc, whiteBottomSticker } from "./rubik-player.mjs?v=8";
import { SCAN_FACES } from "./rubik-scan-colors.mjs?v=2";
import { describeMethodMove, describePhaseProgress, methodPhase } from "./rubik-method-lessons.mjs?v=1";

const phaseLabel = (method, stage) => methodPhase(method, stage)?.title || stage.title;
const faceOffsets = [...FACE_ORDER].map((face, index) => ({ face, offset: index * 9 }));

function compareTurn(before, after, move) {
  const changed = faceOffsets.map(({ face, offset }) => ({
    face, offset, indices: [...before.slice(offset, offset + 9)].flatMap((cell, i) => cell === after[offset + i] ? [] : [i])
  })).filter((side) => side.indices.length);
  const side = changed.find(({ face }) => face === move[0]) || changed[0];
  if (!side) return "";
  const grids = [before, after].map((state, index) => '<div><b>' + (index ? "Sau nước" : "Trước nước") +
    '</b><span class="rb-method-mini-grid" role="list" aria-label="' + esc(index ? "Màu sau nước" : "Màu trước nước") + '">' +
    [...state.slice(side.offset, side.offset + 9)].map((cell, i) =>
      '<i role="listitem" aria-label="Ô ' + (i + 1) + ', ' + esc(SCAN_FACES[cell].name) + '" style="--rb-method-color:' +
      COLORS[whiteBottomSticker(cell)] + '"' + (side.indices.includes(i) ? ' data-changed' : '') + '>' +
      (side.indices.includes(i) ? '•' : '') + '</i>').join("") + '</span></div>').join("");
  return '<p class="rb-note">Mặt tâm ' + esc(SCAN_FACES[side.face].name) + ' · ' + side.indices.length +
    ' ô đổi màu được đánh dấu.</p><div class="rb-method-mini-comparison">' + grids + '</div>';
}

export function mountMethodGuide(host, { plan, initial, link, onJump, onPractice, signal }) {
  const { method, stages, moves } = plan;
  const chooser = '<label class="rb-field">Xem chặng <select data-rb-method-stage>' +
    '<option value="">Theo bước đang giải</option>' +
    stages.map((stage, index) => '<option value="' + index + '">' + (index + 1) + '. ' +
      esc(phaseLabel(method, stage)) + '</option>').join("") + '</select></label>';
  host.innerHTML = '<div class="rb-tool-heading"><h4>Hướng dẫn theo chặng</h4>' +
    (stages.length > 1 ? chooser : "") + '</div><div class="rb-method-phase" data-rb-method-phase></div>' +
    '<details data-rb-method-explain><summary>Mục tiêu và dấu hiệu hoàn thành</summary><div data-rb-method-explanation></div><ul class="rb-method-checklist" data-rb-method-checklist></ul></details>' +
    '<details data-rb-method-preview><summary>So màu trước và sau nước này</summary><div data-rb-method-turn></div></details>' +
    '<details data-rb-method-goal><summary>Xem trạng thái cuối chặng</summary><div data-rb-method-target></div></details>' +
    '<p class="rb-solve-status" data-rb-method-practice-note role="status"></p>';
  const find = (part) => host.querySelector("[data-rb-method-" + part + "]");
  const select = find("stage");
  const phase = find("phase");
  const explanation = find("explanation");
  const checklist = find("checklist");
  const preview = find("preview");
  const turn = find("turn");
  const goal = find("goal");
  const target = find("target");
  const practiceNote = find("practice-note");
  let position;
  let stageToShow;
  let targetStage;
  let previousStage;
  let previousExplanation;

  function refreshPreview() {
    if (!position || preview.hidden || !preview.open) return;
    const move = moves[position.index];
    if (!move) return;
    turn.innerHTML = compareTurn(position.facelets, applyMoves(position.facelets, move, 3), move);
  }

  function refreshTarget() {
    if (!goal.open || !stageToShow || targetStage === stageToShow.id) return;
    targetStage = stageToShow.id;
    const state = applyMoves(initial, moves.slice(0, stageToShow.end), 3);
    target.innerHTML = diagram(state, 3, { whiteBottom: true, labels: true,
      description: "Trạng thái sau chặng " + phaseLabel(method, stageToShow) });
  }

  function update(nextPosition = position) {
    if (!nextPosition) return;
    position = nextPosition;
    const { index, facelets } = position;
    const active = stages.findIndex((stage) => index >= stage.start && index < stage.end);
    const chosen = select?.value;
    const viewing = chosen !== undefined && chosen !== "";
    const stageIndex = viewing ? Number(chosen) : active < 0 ? stages.length - 1 : active;
    const stage = stages[stageIndex];
    if (stageToShow?.id !== stage.id) practiceNote.textContent = "";
    stageToShow = stage;
    const lesson = methodPhase(method, stage);
    if (!lesson) return;
    const step = viewing ? null : stage.steps?.find((entry) => index >= entry.start && index < entry.end);
    const move = !viewing && moves[index];
    const solved = index === moves.length;
    const stageLength = stage.end - stage.start;
    const completed = Math.max(0, Math.min(stageLength, index - stage.start));
    const phaseProgress = !viewing && describePhaseProgress(method, stage, facelets);
    const phaseMessage = viewing
      ? (stageLength ? "Nước " + (stage.start + 1) + "–" + stage.end + " trong lời giải" : "Mục tiêu đã đạt khi đến chặng này")
      : solved ? "Đã hoàn thành " + moves.length + "/" + moves.length + " nước" :
        "Chặng " + (stageIndex + 1) + "/" + stages.length + " · Xong " + completed + "/" + stageLength + " nước";
    phase.innerHTML = '<p class="rb-note">' + esc(phaseMessage) + '</p><h5>' + esc(lesson.title) + '</h5>' +
      (phaseProgress?.total ? '<p class="rb-method-metric">Đạt ' + phaseProgress.done + '/' + phaseProgress.total + ' dấu hiệu · kiểm tra trên mô hình</p>' : '') +
      (move ? '<p class="rb-method-current"><code>' + esc(move) + '</code><span>' + esc(describeMethodMove(move)) + '</span></p>' : '') +
      (step?.title ? '<p class="rb-note"><strong>' + esc(step.title) + '</strong> ' + esc(step.detail) + '</p>' : '') +
      '<div class="rb-controls rb-method-stage-actions">' +
      (viewing && stage.start !== index ? '<button type="button" data-rb-method-jump="' + stage.start + '">Xem mô phỏng ở đầu chặng</button>' : '') +
      (stageLength > 0 ? '<button type="button" data-rb-stage-practice="' + esc(stage.id) + '">Luyện riêng chặng này</button>' : '') +
      '</div>';
    if (previousExplanation !== stage.id || (method === "fast" && previousStage !== index)) {
      previousExplanation = stage.id;
      previousStage = index;
      const fastNote = method === "fast" && stage.phaseTwo < moves.length && moves.length && index < moves.length
        ? (index >= stage.phaseTwo
          ? "Từ nước này, chuỗi còn lại dùng các nước U, D và xoay nửa vòng ở bốn mặt bên."
          : "Từ nước " + (stage.phaseTwo + 1) + ", chuỗi chỉ dùng các nước U, D và xoay nửa vòng ở bốn mặt bên.") : "";
      explanation.innerHTML = '<dl><dt>Mục tiêu</dt><dd>' + esc(lesson.goal) + '</dd>' +
        '<dt>Quan sát</dt><dd>' + esc(lesson.inspect) + '</dd><dt>Vì sao</dt><dd>' + esc(lesson.reason) + '</dd>' +
        '<dt>Lưu ý</dt><dd>' + esc(lesson.caution) + '</dd></dl>' +
        (fastNote ? '<p class="rb-note">' + esc(fastNote) + '</p>' : '') +
        '<div class="rb-controls">' + (lesson.lessonId ? link("/rubik/hoc/" + lesson.lessonId, "Mở bài học chặng này") : "") +
        (stage.caseId ? link("/rubik/cong-thuc/" + stage.caseId, "Xem ca công thức") : "") + '</div>';
    }
    checklist.innerHTML = phaseProgress?.items?.map(({ label, checked }) => '<li data-checked="' + checked + '"><span aria-hidden="true">' +
      (checked ? "✓" : "○") + '</span> ' + esc(label) + '<span class="rb-visually-hidden">' + (checked ? " đã đúng" : " cần kiểm tra") + '</span></li>').join("") || "";
    checklist.hidden = !checklist.childElementCount;
    preview.hidden = !move;
    refreshPreview();
    refreshTarget();
  }

  host.addEventListener("click", (event) => {
    const practice = event.target.closest("[data-rb-stage-practice]");
    if (practice) {
      if (!onPractice(practice.dataset.rbStagePractice)) practiceNote.textContent = "Chặng này chưa thể mở thành bài luyện. Bạn có thể chọn một đoạn ngắn bằng Lặp đoạn.";
      return;
    }
    const button = event.target.closest("[data-rb-method-jump]");
    if (!button) return;
    select.value = "";
    onJump(Number(button.dataset.rbMethodJump));
    select.focus({ preventScroll: true });
  }, { signal });
  select?.addEventListener("change", () => update(), { signal });
  preview.addEventListener("toggle", refreshPreview, { signal });
  goal.addEventListener("toggle", refreshTarget, { signal });
  return update;
}
