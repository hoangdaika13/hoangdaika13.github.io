import { diagram, mountPlayer } from "./rubik-player.mjs?v=8";
import { describeMethodMove, methodPhase, SOLVE_METHODS } from "./rubik-method-lessons.mjs?v=1";
import { completeRubikMistake, makeMistakeDrill } from "./rubik-mistake-practice.mjs?v=1";
import { createMistakeSession, currentMistakeId, gradeMistakeSession, isMistakeDue, orderMistakes } from "./rubik-mistake-session.mjs?v=1";

const sessionPath = "/rubik/giai-khoi?on-loi=buoi";
const progressPath = "/rubik/tien-trinh";
const solvePath = "/rubik/giai-khoi";
export const mistakePath = (id) => solvePath + "?mistake=" + encodeURIComponent(id);

function caseLabel(row) {
  return row.reportedMove + " thay vì " + row.intendedMove;
}

function methodLabel(row) {
  return [SOLVE_METHODS[row.method].label, methodPhase(row.method, row.stageId)?.title].filter(Boolean).join(" · ");
}

export function mistakeQueue({ value, link, esc }) {
  const items = value.mistakes;
  const due = items.filter(isMistakeDue);
  const ordered = orderMistakes(items);
  const session = value.mistakeSession;
  function list(rows) {
    return '<ul class="rb-review-queue">' + rows.map((row) => {
      const practice = row.completions ? "Đúng " + row.completions + " lượt" : "Chưa luyện";
      return '<li data-rb-mistake-item><div><strong>' + esc(caseLabel(row)) + '</strong><p>' + esc(methodLabel(row)) +
        '</p><p class="rb-note">' + esc(row.occurrences + " lần ghi nhận · " + practice) + '</p></div>' +
        link(mistakePath(row.id), isMistakeDue(row) ? "Ôn nước xoay" : "Luyện lại") + '</li>';
    }).join("") + '</ul>';
  }

  const start = currentMistakeId(session) ? '<div class="rb-controls">' +
    link(sessionPath, "Tiếp tục buổi ôn", "rb-primary") + '</div>' :
    '<form class="rb-mistake-session-form" data-rb-mistake-session-form><div class="rb-controls">' +
    '<label class="rb-field">Tình huống<select name="mode"><option value="priority"' + (due.length ? "" : " disabled") +
    '>Cần ôn (' + due.length + ')</option><option value="all"' + (due.length ? "" : " selected") +
    '>Tất cả (' + items.length + ')</option></select></label><label class="rb-field">Số tình huống<select name="limit">' +
    '<option value="3">3</option><option value="5" selected>5</option><option value="10">10</option></select></label>' +
    '<button type="submit" class="rb-primary">Bắt đầu buổi ôn</button>' +
    (session ? link(sessionPath, "Xem kết quả buổi trước") : "") +
    '</div><p class="rb-solve-status" role="status"></p></form>';

  return '<article class="rb-panel rb-progress-mistakes" data-rb-mistake-queue><h3>Ôn nước xoay hay nhầm</h3>' +
    (items.length ? '<p class="rb-note">' + due.length + ' tình huống cần ôn · ' + items.length + ' đã lưu trên thiết bị này</p>' +
      start + list(ordered.slice(0, 6)) + (ordered.length > 6 ? '<details><summary>Xem thêm ' + (ordered.length - 6) +
        ' tình huống</summary>' + list(ordered.slice(6)) + '</details>' : "") :
      '<p class="rb-note">Khi bạn xác nhận một nước xoay nhầm và tính lại lời giải, Rubik sẽ lưu tình huống để bạn luyện sau.</p>') +
    '</article>';
}

export function bindMistakeQueue(host, { value, store, signal }) {
  const form = host.querySelector("[data-rb-mistake-session-form]");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = form.querySelector('[role="status"]');
    const session = createMistakeSession(value.mistakes, {
      mode: form.elements.namedItem("mode").value, limit: Number(form.elements.namedItem("limit").value)
    });
    if (!session) {
      status.textContent = "Chưa có tình huống phù hợp cho buổi ôn.";
      return;
    }
    const previous = value.mistakeSession;
    value.mistakeSession = session;
    if (!store.save()) {
      value.mistakeSession = previous;
      status.textContent = "Chưa lưu được buổi ôn trên thiết bị này.";
      return;
    }
    location.hash = "#" + sessionPath;
  }, { signal });
}

function mountMistakeDrill(host, { value, esc, say }, record, drill, onGoal) {
  const source = record.source === "camera" ? "Đã đối chiếu đủ sáu mặt" : "Theo nước bạn đã xác nhận";
  host.innerHTML = '<p class="rb-note">' + esc(methodLabel(record) + " · " + source) + '</p>' +
    '<div class="rb-mistake-layout"><div class="rb-stack rb-mistake-guide">' +
    '<h4>Nước cần làm</h4><p><code class="rb-notation">' + esc(record.intendedMove) + '</code> ' +
    esc(describeMethodMove(record.intendedMove)) + '</p><p class="rb-note">Giữ trắng dưới, vàng trên và xanh dương trước.</p>' +
    '<p class="rb-solve-status" data-rb-mistake-feedback role="status"></p></div>' +
    '<div data-rb-mistake-player></div><details class="rb-mistake-review" data-rb-mistake-preview>' +
    '<summary>So kết quả của hai nước</summary></details></div>';
  const overview = host.querySelector("[data-rb-mistake-preview]");
  const status = host.querySelector("[data-rb-mistake-feedback]");
  function showComparison() {
    if (!overview.open || overview.childElementCount > 1) return;
    overview.insertAdjacentHTML("beforeend", '<div class="rb-mistake-figures"><figure><figcaption>Nước đã ghi nhận ' +
      esc(record.reportedMove) + '</figcaption>' + diagram(drill.wrongState, 3, { whiteBottom: true, labels: true }) +
      '</figure><figure><figcaption>Đích của nước ' + esc(record.intendedMove) + '</figcaption>' +
      diagram(drill.target, 3, { whiteBottom: true, labels: true }) + '</figure></div>');
  }
  overview.addEventListener("toggle", showComparison);
  const dispose = mountPlayer(host.querySelector("[data-rb-mistake-player]"), {
    puzzle: "3x3x3", facelets: drill.facelets, goal: drill.target, goalAlgorithm: drill.algorithm, free: true,
    guided: { criterion: "sequence" }, whiteBottom: true, labels: value.labels, twoD: value.twoD,
    onGoal() {
      const saved = onGoal();
      if (saved === undefined) return;
      status.dataset.tone = saved ? "success" : "error";
      status.textContent = saved ? "Đã xoay đúng và lưu vào Tiến trình." :
        "Đã xoay đúng. Chưa lưu được kết quả. Hãy đặt lại khối để thử lại.";
      say(status.textContent);
    }
  });
  return () => {
    overview.removeEventListener("toggle", showComparison);
    dispose();
  };
}

function saveResult({ value, store }, id, result) {
  const { mistakes, mistakeSession } = value;
  const review = result !== "skipped" && completeRubikMistake(mistakes, id, Date.now());
  if (result !== "skipped" && !review) return;
  if (result) {
    const graded = gradeMistakeSession(mistakeSession, id, result);
    if (!graded) return;
    value.mistakeSession = graded;
  }
  if (review) value.mistakes = review.items;
  if (store.save()) return true;
  value.mistakeSession = mistakeSession;
  value.mistakes = mistakes;
  return false;
}

function navigationLinks(link) {
  return '<div class="rb-controls">' + link(solvePath, "Tiếp tục lời giải") +
    link(progressPath, "Mở Tiến trình") + '</div>';
}

export function mountMistakePractice(host, context, id) {
  const { value, link, cleanups } = context;
  const record = value.mistakes.find((item) => item.id === id);
  const drill = record && makeMistakeDrill(record);
  const links = navigationLinks(link);
  if (!drill) {
    host.innerHTML = '<div class="rb-panel rb-stack"><p>Chưa tìm thấy tình huống ôn trong tiến trình của bạn.</p>' + links + '</div>';
    return;
  }
  host.innerHTML = '<section class="rb-panel rb-stack rb-mistake-practice" data-rb-mistake-practice>' +
    '<div class="rb-tool-heading"><h3>Ôn nước xoay hay nhầm</h3>' + links + '</div><div class="rb-stack" data-rb-mistake-drill></div></section>';
  cleanups.push(mountMistakeDrill(host.querySelector("[data-rb-mistake-drill]"), context, record, drill,
    () => saveResult(context, id)));
}

export function mountMistakeSession(host, context) {
  const { value, link, esc, cleanups } = context;
  const links = navigationLinks(link);
  let dispose;
  cleanups.push(() => dispose?.());

  function show(focus = false) {
    dispose?.();
    dispose = undefined;
    const session = value.mistakeSession;
    if (!session) {
      host.innerHTML = '<section class="rb-panel rb-stack" data-rb-mistake-session><h3>Chưa có buổi ôn đang lưu</h3>' +
        '<p>Chọn số tình huống trong mục Tiến trình để bắt đầu.</p>' + links + '</section>';
      return;
    }
    const id = currentMistakeId(session);
    const record = value.mistakes.find((item) => item.id === id);
    const drill = record && makeMistakeDrill(record);
    const total = session.ids.length;
    const completed = Object.keys(session.results).length;
    if (!id) {
      const skipped = session.ids.filter((key) => session.results[key] === "skipped");
      const revisit = skipped.map((key) => {
        const item = value.mistakes.find((row) => row.id === key);
        return '<li><span>' + esc(caseLabel(item)) + '</span>' + link(mistakePath(key), "Luyện lại") + '</li>';
      }).join("");
      host.innerHTML = '<section class="rb-panel rb-stack" data-rb-mistake-session><div data-rb-mistake-session-results>' +
        '<div class="rb-tool-heading"><h3 tabindex="-1">Kết quả buổi ôn</h3>' + links + '</div>' +
        '<p>Đúng ' + (total - skipped.length) + ' · Bỏ qua ' + skipped.length + '</p>' +
        (skipped.length ? '<h4>Tình huống đã bỏ qua</h4><ul class="rb-review-queue">' + revisit + '</ul>' : '') +
        '</div></section>';
      if (focus) host.querySelector("h3").focus();
      return;
    }
    if (!drill) {
      host.innerHTML = '<section class="rb-panel rb-stack"><p>Chưa tìm thấy tình huống đang ôn.</p>' + links + '</section>';
      return;
    }

    host.innerHTML = '<section class="rb-panel rb-stack rb-mistake-practice" data-rb-mistake-session>' +
      '<div class="rb-tool-heading"><h3 tabindex="-1">Buổi ôn lỗi 3×3</h3>' + links + '</div>' +
      '<div class="rb-mistake-session-bar"><div><p data-rb-mistake-session-position>Tình huống ' + (completed + 1) + '/' + total +
      '</p><progress aria-label="Số tình huống đã xử lý" max="' + total + '" value="' + completed + '"></progress></div>' +
      '<div class="rb-controls"><button type="button" data-rb-mistake-skip>Bỏ qua</button>' +
      '<button type="button" class="rb-primary" data-rb-mistake-next disabled>' + (completed + 1 === total ? "Xem kết quả" : "Ca tiếp theo") +
      '</button></div></div><p class="rb-solve-status" role="status" data-rb-mistake-session-status></p>' +
      '<div class="rb-stack" data-rb-mistake-drill></div></section>';
    const skip = host.querySelector("[data-rb-mistake-skip]");
    const next = host.querySelector("[data-rb-mistake-next]");
    const notice = host.querySelector("[data-rb-mistake-session-status]");
    dispose = mountMistakeDrill(host.querySelector("[data-rb-mistake-drill]"), context, record, drill, () => {
      const saved = saveResult(context, id, "correct");
      if (saved) {
        host.querySelector("progress").value = completed + 1;
        skip.disabled = true;
        next.disabled = false;
        notice.textContent = "";
      }
      return saved;
    });
    skip.addEventListener("click", () => {
      if (saveResult(context, id, "skipped")) show(true);
      else {
        notice.dataset.tone = "error";
        notice.textContent = "Chưa lưu được lựa chọn. Hãy thử lại.";
      }
    });
    next.addEventListener("click", () => show(true));
    if (focus) host.querySelector("h3").focus();
  }

  show();
}
