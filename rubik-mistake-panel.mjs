import { diagram, mountPlayer } from "./rubik-player.mjs?v=8";
import { describeMethodMove, methodPhase, SOLVE_METHODS } from "./rubik-method-lessons.mjs?v=1";
import { completeRubikMistake, makeMistakeDrill } from "./rubik-mistake-practice.mjs?v=1";

export const mistakePath = (id) => "/rubik/giai-khoi?mistake=" + encodeURIComponent(id);

export function mistakeQueue(context) {
  const { value, link, esc } = context;
  const items = value.mistakes || [];
  const due = items.filter((item) => !item.lastPracticed || item.lastPracticed < item.time);
  const ordered = [...due, ...items.filter((item) => !due.includes(item))];
  function list(rows) {
    return '<ul class="rb-review-queue">' + rows.map((row) => {
      const stage = methodPhase(row.method, row.stageId)?.title;
      const info = [SOLVE_METHODS[row.method].label, stage].filter(Boolean).join(" · ");
      const practice = row.completions ? "Đúng " + row.completions + " lượt" : "Chưa luyện";
      const needs = !row.lastPracticed || row.lastPracticed < row.time;
      return '<li data-rb-mistake-item><div><strong>' + esc(row.reportedMove) + ' thay vì ' + esc(row.intendedMove) +
        '</strong><p>' + esc(info) + '</p><p class="rb-note">' + esc(row.occurrences + " lần ghi nhận · " + practice) + '</p></div>' +
        link(mistakePath(row.id), needs ? "Ôn nước xoay" : "Luyện lại") + '</li>';
    }).join("") + '</ul>';
  }

  return '<article class="rb-panel rb-progress-mistakes" data-rb-mistake-queue><h3>Ôn nước xoay hay nhầm</h3>' +
    (items.length ? '<p class="rb-note">' + due.length + ' tình huống cần ôn · ' + items.length + ' đã lưu trên thiết bị này</p>' +
      list(ordered.slice(0, 6)) + (ordered.length > 6 ? '<details><summary>Xem thêm ' + (ordered.length - 6) +
        ' tình huống</summary>' + list(ordered.slice(6)) + '</details>' : "") :
      '<p class="rb-note">Khi bạn xác nhận một nước xoay nhầm và tính lại lời giải, Rubik sẽ lưu tình huống để bạn luyện sau.</p>') +
    '</article>';
}

export function mountMistakePractice(host, context, id) {
  const { value, store, link, esc, cleanups, say, signal } = context;
  const record = value.mistakes?.find((item) => item.id === id);
  const drill = record && makeMistakeDrill(record);
  const links = '<div class="rb-controls">' + link("/rubik/giai-khoi", "Tiếp tục lời giải") +
    link("/rubik/tien-trinh", "Mở Tiến trình") + '</div>';
  if (!drill) {
    host.innerHTML = '<div class="rb-panel rb-stack"><p>Chưa tìm thấy tình huống ôn trong tiến trình của bạn.</p>' + links + '</div>';
    return;
  }
  const source = record.source === "camera" ? "Đã đối chiếu đủ sáu mặt" : "Theo nước bạn đã xác nhận";
  host.innerHTML = '<section class="rb-panel rb-stack rb-mistake-practice" data-rb-mistake-practice>' +
    '<div class="rb-tool-heading"><h3>Ôn nước xoay hay nhầm</h3>' + links + '</div>' +
    '<p class="rb-note">' + esc(SOLVE_METHODS[record.method].label + (drill.stageTitle ? " · " + drill.stageTitle : "") + " · " + source) + '</p>' +
    '<div class="rb-mistake-layout"><div class="rb-stack rb-mistake-guide">' +
    '<h4>Nước cần làm</h4><p><code class="rb-notation">' + esc(record.intendedMove) + '</code> ' +
    esc(describeMethodMove(record.intendedMove)) + '</p><p class="rb-note">Giữ trắng dưới, vàng trên và xanh dương trước.</p>' +
    '<p class="rb-solve-status" data-rb-mistake-feedback role="status"></p></div>' +
    '<div data-rb-mistake-player></div><details class="rb-mistake-review" data-rb-mistake-preview>' +
    '<summary>So kết quả của hai nước</summary></details></div></section>';
  const overview = host.querySelector("[data-rb-mistake-preview]");
  const status = host.querySelector("[data-rb-mistake-feedback]");
  overview.addEventListener("toggle", () => {
    if (!overview.open || overview.childElementCount > 1) return;
    overview.insertAdjacentHTML("beforeend", '<div class="rb-mistake-figures"><figure><figcaption>Nước đã ghi nhận ' +
      esc(record.reportedMove) + '</figcaption>' + diagram(drill.wrongState, 3, { whiteBottom: true, labels: true }) +
      '</figure><figure><figcaption>Đích của nước ' + esc(record.intendedMove) + '</figcaption>' +
      diagram(drill.target, 3, { whiteBottom: true, labels: true }) + '</figure></div>');
  }, { signal });
  const dispose = mountPlayer(host.querySelector("[data-rb-mistake-player]"), {
    puzzle: "3x3x3", facelets: drill.facelets, goal: drill.target, goalAlgorithm: drill.algorithm, free: true,
    guided: { criterion: "sequence" }, whiteBottom: true, labels: value.labels, twoD: value.twoD,
    onGoal() {
      const review = completeRubikMistake(value.mistakes, id, Date.now());
      if (!review) return;
      const previous = value.mistakes;
      value.mistakes = review.items;
      const saved = store.save();
      if (!saved) value.mistakes = previous;
      status.dataset.tone = saved ? "success" : "";
      status.textContent = saved ? "Đã xoay đúng và lưu vào Tiến trình." : "Đã xoay đúng trong phiên này.";
      say(status.textContent);
    }
  });
  cleanups.push(dispose);
}
