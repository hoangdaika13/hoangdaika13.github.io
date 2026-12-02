import { CASES, CASE_GROUPS } from "./rubik-cases.mjs?v=6";
import { SPECIAL_DIAGRAMS } from "./rubik-media.mjs?v=3";
import {
  changeReview, isNewReviewLaunch, isReviewDue, recordPractice, recordSessionResult,
  reviewSessionCount, REVIEW_QUEUE_NAMES, REVIEW_SESSION_COUNTS
} from "./rubik-progress.mjs?v=8";
import { applyMoves, parseMoves } from "./rubik-engine.mjs?v=6";
import { loadSpecialPractice } from "./rubik-special.mjs?v=6";
import { cubeSize, diagram, esc, mountFormulaPreview, mountPlayer, snapshot } from "./rubik-player.mjs?v=8";

const STEP_CHOICES = {
  pyraminx: ["U", "R'", "L", "u'"],
  megaminx: ["R", "U'", "F", "U2"],
  skewb: ["R", "L'", "U", "B'"],
  square1: ["(1,0)", "(-1,0)", "(0,1)", "/"],
  clock: ["UR1+", "D1-", "ALL3+", "y2"],
  cube: ["R", "U'", "F", "R2", "U2"]
};

function randomOrder(items, random) {
  const choices = [...items];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export function practiceChoices(answer, alternatives, random = Math.random) {
  const distractors = [...new Set(alternatives)].filter((value) => value && value !== answer);
  return randomOrder([answer, ...randomOrder(distractors, random).slice(0, 3)], random);
}

export function pickPracticeCase(pool, reviews, { previous, priority, now = Date.now(), random = Math.random } = {}) {
  const eligible = pool.length > 1 ? pool.filter((item) => item.id !== previous) : pool;
  if (!eligible.length) return undefined;
  const due = priority === "due" && eligible.filter((item) => isReviewDue(reviews[item.id], now));
  const ordered = due?.length ? due.slice().sort((a, b) => reviews[b.id].wrong - reviews[a.id].wrong ||
    reviews[a.id].due - reviews[b.id].due).slice(0, 6) : eligible;
  return ordered[Math.floor(random() * ordered.length)];
}

const REVIEW_DATE = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });
const RECENT_SKIP = 30 * 86_400_000;
const validTimestamp = (value) => Number.isFinite(value) && value > 0 && value <= 8.64e15;
const statCount = (value) => Number.isSafeInteger(value) && value > 0 ? value : 0;

export function reviewSessionPlan(cases, reviews, { kind = "due", count, now = Date.now() } = {}) {
  const ordered = [...new Set(cases.map(({ id }) => id))].map((id) => ({ id, review: reviews[id] }));
  const rows = (items, reason) => items.map(({ id }) => ({ id, reason }));
  let plan;
  if (kind === "misses") {
    plan = rows(ordered.filter(({ review }) => statCount(review?.wrong))
      .sort((a, b) => b.review.wrong - a.review.wrong || (b.review.lastWrong || b.review.last || 0) - (a.review.lastWrong || a.review.last || 0)), "misses");
  } else if (kind === "skips") {
    plan = rows(ordered.filter(({ review }) => validTimestamp(review?.lastSkipped) &&
      review.lastSkipped <= now && review.lastSkipped >= now - RECENT_SKIP && review.lastSkipped > (review.last || 0))
      .sort((a, b) => b.review.lastSkipped - a.review.lastSkipped), "skips");
  } else if (kind === "favorite") {
    plan = rows(ordered.filter(({ review }) => review?.favorite)
      .sort((a, b) => Number(isReviewDue(b.review, now)) - Number(isReviewDue(a.review, now)) ||
        (a.review.last || 0) - (b.review.last || 0)), "favorite");
  } else {
    const due = ordered.filter(({ review }) => isReviewDue(review, now)).sort((a, b) => a.review.due - b.review.due);
    const unseen = ordered.filter(({ review }) => !(isReviewDue(review, now) || review?.last > 0 ||
      review?.correct > 0 || review?.wrong > 0 || review?.due > 0 || review?.status === "known"));
    plan = [...rows(due, "due"), ...rows(unseen, "new")];
  }
  return plan.slice(0, reviewSessionCount(count));
}

export function reviewSessionCases(cases, reviews, now = Date.now()) {
  return reviewSessionPlan(cases, reviews, { now }).map(({ id }) => id);
}

function priorityReason(reason, review) {
  if (reason === "due") return "Ca này đã đến hạn ôn.";
  if (reason === "new") return "Ca mới trong bộ công thức.";
  if (reason === "favorite") return "Ca này có trong danh sách yêu thích.";
  if (reason === "misses") return "Ca này đã trả lời sai " + statCount(review?.wrong) + " lần.";
  if (reason === "skips" && validTimestamp(review?.lastSkipped)) {
    return "Bạn đã bỏ qua ca này ngày " + REVIEW_DATE.format(review.lastSkipped) + ".";
  }
  return reason === "retry" ? "Ôn lại ca sai hoặc bỏ qua trong buổi trước." : "";
}

async function exerciseModel(item) {
  const size = cubeSize(item.puzzle);
  if (!size) return { ...await loadSpecialPractice(item.puzzle, item.setup, item.algorithm), size };
  const start = snapshot(item.puzzle, item.setup);
  const end = snapshot(item.puzzle, item.algorithm, start);
  return {
    size, start, end,
    moves: parseMoves(item.algorithm, size),
    matches: (notation) => applyMoves(start, notation, size) === end
  };
}

function imageFor(item, model, side, labels) {
  const before = side === "before";
  const caption = before ? "Khối lúc bắt đầu" : "Kết quả cần đạt";
  if (SPECIAL_DIAGRAMS.has(item.id)) {
    return '<img class="rb-puzzle-image" width="332" height="210" src="assets/rubik/diagrams/' +
      encodeURIComponent(item.id) + "-" + side + '.webp" alt="' + caption + '">';
  }
  const state = before ? model.start : model.end;
  const changed = before ? undefined : new Set([...model.start].flatMap((color, i) => color === state[i] ? [] : [i]));
  return diagram(state, model.size, { description: caption, labels, changed, whiteBottom: !item.nativePalette });
}

export function mountTrainer(container, context) {
  const { selectPuzzle, signal, value, store } = context;
  const cases = CASES.filter((item) => item.puzzle === context.puzzle && item.setup && item.algorithm &&
    (cubeSize(item.puzzle) || SPECIAL_DIAGRAMS.has(item.id)));
  const groupParam = context.params.get("group");
  let requestedCase = cases.find((item) => item.id === context.params.get("case"));
  const groups = CASE_GROUPS.filter((group) => cases.some((item) => group.id === item.group));
  const caseById = new Map(cases.map((item) => [item.id, item]));
  const getGroup = (id) => groups.find((group) => group.id === id)?.id || "";
  const requestedGroup = getGroup(groupParam);
  const requestedKind = context.params.get("session");
  const requestedCount = reviewSessionCount(context.params.get("count"));
  const sessionMode = !requestedCase && Object.hasOwn(REVIEW_QUEUE_NAMES, requestedKind);
  const savedSession = value.sessions[context.puzzle];
  const validCases = (current) => current?.ids.every((id) => caseById.has(id) && (!current.group || caseById.get(id).group === current.group));
  let session = sessionMode ? savedSession : null;
  if (sessionMode) {
    const launch = context.params.get("start");
    const freshLaunch = isNewReviewLaunch(session, launch);
    if (!validCases(session) || (session.index === session.ids.length && freshLaunch)) {
      beginSession(requestedGroup, { kind: requestedKind, count: requestedCount, launch: freshLaunch ? launch : session?.launch });
    } else if (freshLaunch) {
      // Mark this link as visited without replacing the session already in progress.
      session.launch = launch;
      store.save();
    }
  }

  function beginSession(group, { kind = "due", count = reviewSessionCount(), launch = session?.launch, retry } = {}) {
    const plan = retry ? retry.map((id) => ({ id, reason: "retry" })) :
      reviewSessionPlan(cases.filter((item) => !group || item.group === group), value.reviews, { kind, count });
    session = { ids: plan.map(({ id }) => id), reasons: plan.map(({ reason }) => reason), index: 0, results: [], group, kind, count };
    if (launch) session.launch = launch;
    if (plan.length || launch) value.sessions[context.puzzle] = session;
    else delete value.sessions[context.puzzle];
    store.save();
  }

  const freePath = "/rubik/luyen-tap?puzzle=" + encodeURIComponent(context.puzzle);
  const freeLink = context.link(freePath, "Luyện tự do");
  const makeReviewPath = (kind, group, count) => freePath + "&session=" + encodeURIComponent(kind) +
    (group ? "&group=" + encodeURIComponent(group) : "") + "&count=" + count;

  function planForm({ kind = "due", group = requestedGroup, count = reviewSessionCount(), restart = false } = {}) {
    const option = (value, name, active) => '<option value="' + esc(value) + '"' + (value === active ? ' selected' : '') + '>' + esc(name) + '</option>';
    return '<form class="rb-stack" data-rb-review-plan><div class="rb-filters">' +
      '<label class="rb-field">Nhóm ưu tiên<select name="queue">' +
      Object.entries(REVIEW_QUEUE_NAMES).map(([value, name]) => option(value, name, kind)).join("") + '</select></label>' +
      '<label class="rb-field">Bộ để ôn<select name="group">' + option("", "Tất cả", group) +
      groups.map((item) => option(item.id, item.name, group)).join("") + '</select></label>' +
      '<label class="rb-field">Số ca tối đa<select name="count">' +
      REVIEW_SESSION_COUNTS.map((size) => option(size, size + " ca", count)).join("") + '</select></label></div>' +
      '<div class="rb-controls"><button class="rb-primary" type="submit"' + (restart ? ' data-rb-session-restart' : '') + '>' +
      (restart ? "Bắt đầu buổi mới" : "Bắt đầu buổi ôn") + '</button></div></form>';
  }

  const activeSaved = validCases(savedSession) && savedSession.index < savedSession.ids.length;
  const planPanel = requestedCase ? "" : '<section class="rb-panel" aria-label="Lập buổi ôn"><h3>Buổi ôn 3D</h3>' +
    (activeSaved ? '<p class="rb-note">Ca ' + (savedSession.index + 1) + "/" + savedSession.ids.length + '</p><div class="rb-controls">' +
      context.link(makeReviewPath(savedSession.kind || "due", savedSession.group, reviewSessionCount(savedSession.count)), "Tiếp tục buổi ôn", "rb-primary") + '</div>' :
      planForm()) + '</section>';
  container.innerHTML = '<div class="rb-stack rb-tool-practice">' + (sessionMode ?
    '<section class="rb-panel rb-session-header" aria-label="Buổi ôn"><div><h3>Buổi ôn 3D</h3>' +
    '<p class="rb-note" data-rb-review-scope></p></div>' + freeLink + '</section>' :
    planPanel + '<section class="rb-panel rb-practice-filters" aria-label="Chọn bài luyện">' +
    '<div class="rb-filters">' + selectPuzzle(context.puzzle) +
    '<label class="rb-field">Bộ công thức<select data-set><option value="">Tất cả</option>' +
    groups.map((group) => '<option value="' + esc(group.id) + '"' + (group.id === (requestedCase?.group || groupParam) ? " selected" : "") +
      '>' + esc(group.name) + '</option>').join("") + '</select></label>' +
    '<label class="rb-field">Bài tập<select data-exercise><option value="recognize">Nhìn hình đoán trường hợp</option>' +
    '<option value="step">Chọn nước mở đầu</option><option value="recall">Nhập công thức</option>' +
    '<option value="turn">Tự xoay đến mục tiêu</option></select></label>' +
    '<label class="rb-field">Ưu tiên<select data-priority><option value="due">Đến hạn ôn</option><option value="all">Ngẫu nhiên</option>' +
    '<option value="favorite">Yêu thích</option></select></label></div></section>') +
    '<section class="rb-panel rb-practice-session" aria-label="Buổi luyện">' +
    '<div class="rb-practice-toolbar"><p class="rb-tool-label rb-practice-tally" data-rb-tally></p>' +
    '<div class="rb-controls"><button type="button" data-rb-hint hidden>Gợi ý</button>' +
    (sessionMode ? '<button type="button" data-rb-session-skip>Bỏ qua ca</button>' : '') +
    '<button type="button" data-new-exercise>Đổi trường hợp</button></div></div>' +
    (sessionMode ? '<div class="rb-session-position"><label for="rb-review-track" data-rb-session-position></label>' +
      '<progress id="rb-review-track" data-rb-session-track value="0" max="1"></progress></div>' : '') +
    '<p class="rb-note" data-rb-case-review-stats hidden></p><div data-trainer-body class="rb-stack"></div><p class="rb-practice-feedback" role="status" data-trainer-feedback></p>' +
    '<div class="rb-stack rb-practice-review" data-rb-answer-review hidden></div></section></div>';

  let generation = 0;
  let disposePlayer;
  let disposeDemo;
  let disposePreview;
  let selected;
  let model;
  let correctChoice;
  let caseReason;
  let answered = false;
  let hintLevel = 0;
  let attempts = 0;
  let successes = 0;
  const get = (selector) => container.querySelector(selector);
  const body = get("[data-trainer-body]");
  const feedback = get("[data-trainer-feedback]");
  const review = get("[data-rb-answer-review]");
  const hint = get("[data-rb-hint]");
  const tally = get("[data-rb-tally]");
  const modeControl = get("[data-exercise]");
  const nextButton = get("[data-new-exercise]");
  const skipButton = get("[data-rb-session-skip]");
  const position = get("[data-rb-session-position]");
  const track = get("[data-rb-session-track]");
  const scope = get("[data-rb-review-scope]");
  const stats = get("[data-rb-case-review-stats]");
  const modeParam = context.params.get("mode");
  if (modeControl && ["recognize", "step", "recall", "turn"].includes(modeParam)) modeControl.value = modeParam;
  else if (requestedCase) modeControl.value = "turn";

  function showTally() {
    if (!sessionMode) {
      tally.textContent = attempts ? successes + "/" + attempts + " lượt đúng" : "Buổi luyện mới";
      return;
    }
    scope.textContent = (groups.find((group) => group.id === session.group)?.name || "Tất cả bộ công thức") +
      " · " + REVIEW_QUEUE_NAMES[session.kind || "due"];
    const total = session.ids.length;
    const current = Math.min(total, session.index + (answered ? 0 : 1));
    const correct = session.results.filter((result) => result === "correct").length;
    tally.textContent = correct + " lượt đúng";
    track.max = total || 1;
    track.value = session.index;
    position.textContent = total ? "Ca " + current + "/" + total + " · Đã xử lý " + session.index : "Chưa có ca cần ôn";
  }

  function showReviewStats() {
    stats.hidden = !selected;
    if (!selected) return;
    const entry = value.reviews[selected.id];
    const dueText = isReviewDue(entry) ? "Đến hạn ôn" : validTimestamp(entry?.due)
      ? "Lịch ôn " + REVIEW_DATE.format(entry.due) : "Chưa hẹn ôn";
    const last = validTimestamp(entry?.last) ? "Luyện gần nhất " + REVIEW_DATE.format(entry.last) : "Chưa luyện";
    stats.textContent = [
      priorityReason(caseReason, entry), "Đúng " + statCount(entry?.correct), "Sai " + statCount(entry?.wrong), last, dueText
    ].filter(Boolean).join(" · ");
  }

  function savedLoopVariant(item) {
    const prefix = item.id + "--";
    const saved = Object.entries(value.loops || {}).filter(([key, range]) => {
      if (!key.startsWith(prefix)) return false;
      const index = Number(key.slice(prefix.length));
      const variant = index === 0 ? item.algorithm : item.variants?.[index - 1];
      return range.algorithm === (typeof variant === "string" ? variant : variant?.algorithm);
    }).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
    return saved.length ? saved[0][0].slice(prefix.length) : "";
  }

  function showSummary(focus) {
    const correct = session.results.filter((result) => result === "correct").length;
    const skipped = session.results.filter((result) => result === "skipped").length;
    const incorrect = session.index - correct - skipped;
    const recap = session.ids.flatMap((id, index) => {
      const result = session.results[index];
      const item = caseById.get(id);
      if (!item || result === "correct") return [];
      const mode = cases.some((peer) => peer.group === item.group && peer.id !== id && peer.name !== item.name) ? "recognize" : "step";
      const practice = freePath + "&case=" + encodeURIComponent(id) + "&mode=" + mode;
      const variant = savedLoopVariant(item);
      return '<li class="rb-panel"><strong>' + esc(item.name) + '</strong><p class="rb-note">' +
        (result === "skipped" ? "Đã bỏ qua" : "Chưa đúng") + '</p><div class="rb-controls">' +
        context.link(practice, mode === "recognize" ? "Nhận diện lại" : "Luyện nước mở đầu") +
        context.link(freePath + "&case=" + encodeURIComponent(id) + "&mode=turn", "Tự xoay") +
        (variant ? context.link(context.casePath(id) + "?variant=" + encodeURIComponent(variant), "Mở đoạn lặp đã lưu") :
          context.link(context.casePath(id), "Xem công thức")) + '</div></li>';
    }).join("");
    body.innerHTML = '<section class="rb-session-summary" data-rb-session-summary><h3 tabindex="-1">' +
      (session.ids.length ? "Đã hoàn thành buổi ôn" : session.kind === "due" ? "Chưa có ca đến hạn hoặc ca mới" : "Chưa có công thức trong nhóm này") + '</h3>' +
      (session.ids.length ? '<ul class="rb-session-results"><li><strong>' + correct + '</strong> Đúng</li><li><strong>' +
        incorrect + '</strong> Chưa đúng</li><li><strong>' + skipped + '</strong> Bỏ qua</li></ul>' : '') +
      (recap ? '<h4>Ca cần luyện lại</h4><ul class="rb-session-results" data-rb-session-recap>' + recap + '</ul>' : '') +
      (incorrect || skipped ? '<div class="rb-controls"><button class="rb-primary" type="button" data-rb-session-retry>' +
        (skipped ? "Ôn lại ca chưa hoàn thành" : "Ôn lại ca sai") + '</button></div>' : '') +
      planForm({ kind: session.kind, group: session.group, count: session.count, restart: true }) + '</section>';
    nextButton.hidden = true;
    skipButton.hidden = true;
    if (focus) body.querySelector("h3").focus();
  }

  function keepHint(level) {
    if (!Number.isInteger(level) || level <= hintLevel || level > 3 || !selected || answered) return;
    hintLevel = level;
    changeReview(value, selected.id, { hint: level });
    store.save();
  }

  function check(correct, picked) {
    if (answered || !selected || !model) return;
    if (sessionMode && !recordSessionResult(session, selected.id, correct ? "correct" : "incorrect")) return;
    answered = true;
    attempts++;
    if (correct) successes++;
    const now = Date.now();
    changeReview(value, selected.id, { correct, hint: hintLevel }, now);
    recordPractice(value, selected.puzzle, selected.id, correct ? "correct" : "incorrect", hintLevel, now);
    const saved = store.save();
    showTally();
    showReviewStats();
    hint.hidden = true;
    nextButton.textContent = sessionMode && session.index === session.ids.length ? "Xem kết quả" : "Ca tiếp theo";
    nextButton.disabled = false;
    if (skipButton) skipButton.hidden = true;
    nextButton.classList.add("rb-primary");
    feedback.dataset.result = correct ? "correct" : "incorrect";
    feedback.textContent = (correct ? "Đúng. " : "Chưa đúng. ") + selected.name +
      (saved ? "" : " Kết quả chỉ được giữ trong buổi này.");
    const focused = document.activeElement;
    const advanceFocus = body.contains(focused) && focused.matches(":focus-visible");
    for (const button of body.querySelectorAll("[data-answer], [data-check-recall]")) {
      const expected = button.hasAttribute("data-answer") && button.dataset.answer === correctChoice;
      const submittedRecall = button === picked && button.hasAttribute("data-check-recall");
      if (expected || (submittedRecall && correct)) {
        button.dataset.result = "correct";
        button.append(" ✓");
      } else if (button === picked) {
        button.dataset.result = "incorrect";
        button.append(" ✗");
      }
      button.disabled = true;
    }
    review.hidden = false;
    review.innerHTML = '<h3>Đối chiếu hai trạng thái</h3><div class="rb-comparisons">' + ["before", "after"].map((side) =>
      '<figure>' + imageFor(selected, model, side, value.labels) + '<figcaption>' +
      (side === "before" ? "Khối lúc bắt đầu" : "Kết quả cần đạt") + '</figcaption></figure>').join("") + '</div>' +
      '<p>' + esc(selected.tip || "Đối chiếu kết quả với ảnh ban đầu.") + '</p><code class="rb-notation">' + esc(selected.algorithm) +
      '</code><div class="rb-controls"><button type="button" data-rb-demo>Xem từng nước</button>' +
      (sessionMode ? "" : '<button type="button" data-rb-retry>Thử lại ca này</button>') + context.link(context.casePath(selected.id), "Xem công thức và video") + '</div><div data-rb-review-player hidden></div>';
    if (advanceFocus) nextButton.focus();
  }

  async function newExercise({ retry = false, focus = false } = {}) {
    const token = ++generation;
    disposePlayer?.();
    disposePlayer = undefined;
    disposeDemo?.();
    disposeDemo = undefined;
    disposePreview?.();
    disposePreview = undefined;
    if (sessionMode) selected = caseById.get(session.ids[session.index]);
    else if (!retry) {
      const set = get("[data-set]").value;
      const priority = get("[data-priority]").value;
      const pool = cases.filter((item) => (!set || item.group === set) && (priority !== "favorite" || value.reviews[item.id]?.favorite));
      selected = requestedCase || pickPracticeCase(pool, value.reviews, { previous: selected?.id, priority });
      requestedCase = null;
    }
    const item = selected;
    model = null;
    correctChoice = undefined;
    caseReason = sessionMode ? session.reasons?.[session.index] : undefined;
    answered = false;
    hintLevel = 0;
    showReviewStats();
    delete feedback.dataset.result;
    feedback.textContent = "";
    nextButton.textContent = sessionMode ? "Ca tiếp theo" : "Đổi trường hợp";
    nextButton.hidden = false;
    nextButton.disabled = sessionMode;
    nextButton.classList.remove("rb-primary");
    review.hidden = true;
    review.replaceChildren();
    hint.hidden = true;
    if (sessionMode) {
      showTally();
      if (!item) {
        delete body.dataset.rbSessionCase;
        showSummary(focus);
        return;
      }
      skipButton.hidden = false;
      skipButton.disabled = true;
      body.dataset.rbSessionCase = item.id;
    }
    if (!item) {
      body.textContent = get("[data-priority]").value === "favorite" ? "Chưa có công thức yêu thích trong bộ này." : "Bộ lọc hiện tại chưa có trường hợp để luyện.";
      return;
    }
    body.innerHTML = '<p role="status">Đang dựng khối…</p>';
    try {
      const next = await exerciseModel(item);
      if (signal.aborted || generation !== token) return;
      model = next;
    } catch {
      if (!signal.aborted && generation === token) {
        body.textContent = "Chưa dựng được bài này. Hãy chọn trường hợp khác.";
        if (skipButton) skipButton.disabled = false;
      }
      return;
    }
    const related = cases.filter((candidate) => candidate.group === item.group && candidate.id !== item.id);
    const hasRecognitionChoices = related.some((candidate) => candidate.name !== item.name);
    const mode = sessionMode ? (hasRecognitionChoices ? "recognize" : "step") : modeControl.value;
    const before = imageFor(item, model, "before", value.labels);
    const modelStage = '<div class="rb-practice-preview"><div class="rb-case-model rb-practice-model" data-rb-practice-model>' +
      before + '</div><p class="rb-note" data-rb-practice-orbit>Kéo hoặc dùng phím mũi tên để quan sát khối.</p></div>';
    const title = (text) => '<h3 tabindex="-1">' + esc(text) + '</h3>';
    const challenge = (text, actions) => title(text) + '<div class="rb-practice-challenge">' + modelStage +
      '<div class="rb-practice-answer">' + actions + '</div></div>';
    if (mode === "turn") {
      body.innerHTML = title(item.name) + '<p>Tự xoay từ trạng thái mẫu. Mọi chuỗi nước đưa khối đến đúng hình mục tiêu đều được chấp nhận.</p>' +
        '<details><summary>Xem hình mục tiêu</summary><div class="rb-practice-net">' + imageFor(item, model, "after", value.labels) +
        '</div></details><div data-turn-practice></div>';
      disposePlayer = mountPlayer(get("[data-turn-practice]"), {
        puzzle: item.puzzle, group: item.group, setup: item.setup, free: true, goal: model.end,
        goalAlgorithm: item.algorithm, labels: value.labels, twoD: value.twoD, whiteBottom: !item.nativePalette,
        guided: { criterion: "target", focus: item.tip || item.name, previousHint: value.reviews[item.id]?.lastHint },
        onHint: (level) => { if (generation === token) keepHint(level); },
        onGoal: () => { if (generation === token) check(true); }
      });
    } else if (mode === "recall") {
      body.innerHTML = challenge("Nhập công thức cho " + item.name,
        '<form class="rb-stack" data-rb-recall-form><label class="rb-field">Chuỗi nước đi<input data-recall maxlength="600" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' +
        '<div class="rb-controls"><button type="submit" class="rb-primary" data-check-recall>Kiểm tra</button></div></form>');
    } else {
      correctChoice = mode === "step" ? model.moves[0] : item.name;
      const options = practiceChoices(correctChoice, mode === "step" ? STEP_CHOICES[item.puzzle] || STEP_CHOICES.cube :
        related.map((candidate) => candidate.name));
      if (options.length < 2) {
        body.innerHTML = challenge(item.name, '<p>Bộ này có một hình mẫu. Hãy thử chọn nước mở đầu hoặc tự xoay.</p>' +
          '<button type="button" class="rb-btn" data-rb-single-step>Thử chọn nước mở đầu</button>');
      } else {
        body.innerHTML = challenge(mode === "step" ? "Nước mở đầu của " + item.name + " là gì?" : "Đây là trường hợp nào?",
          '<div class="rb-practice-options">' + options.map((option) =>
            '<button type="button" class="rb-btn" data-answer="' + esc(option) + '">' + esc(option) + '</button>'
          ).join("") + '</div>');
      }
    }
    const stage = get("[data-rb-practice-model]");
    if (stage) {
      const fallback = () => {
        stage.innerHTML = before;
        get("[data-rb-practice-orbit]").hidden = true;
      };
      try { disposePreview = mountFormulaPreview(stage, item, { labels: value.labels, fallback }); }
      catch { fallback(); }
    }
    hint.hidden = mode === "turn" || !item.tip;
    if (skipButton) skipButton.disabled = false;
    if (focus) body.querySelector("h3")?.focus();
  }

  container.addEventListener("change", (event) => {
    if (!event.target.matches("[data-set], [data-exercise], [data-priority]")) return;
    newExercise({ retry: event.target === modeControl && Boolean(selected) });
  }, { signal });
  container.addEventListener("submit", (event) => {
    if (event.target.matches("[data-rb-review-plan]")) {
      event.preventDefault();
      const fields = new FormData(event.target);
      const kind = fields.get("queue");
      const group = getGroup(fields.get("group"));
      const count = reviewSessionCount(fields.get("count"));
      if (!Object.hasOwn(REVIEW_QUEUE_NAMES, kind)) return;
      const token = Date.now().toString(36);
      location.hash = "#" + makeReviewPath(kind, group, count) + "&start=" + token;
      return;
    }
    if (!event.target.matches("[data-rb-recall-form]")) return;
    event.preventDefault();
    if (!model || answered) return;
    const input = get("[data-recall]");
    if (!input.value.trim()) {
      feedback.textContent = "Hãy nhập công thức trước khi kiểm tra.";
      input.focus();
      return;
    }
    try {
      check(model.matches(input.value.trim()), get("[data-check-recall]"));
    } catch (error) {
      feedback.textContent = error.message || "Chuỗi vừa nhập chưa hợp lệ.";
      input.focus();
    }
  }, { signal });
  container.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (sessionMode && button === skipButton && selected && recordSessionResult(session, selected.id, "skipped")) {
      const now = Date.now();
      changeReview(value, selected.id, { skipped: true, hint: hintLevel }, now);
      recordPractice(value, selected.puzzle, selected.id, "skipped", hintLevel, now);
      store.save();
      newExercise({ focus: true });
    } else if (sessionMode && button.hasAttribute("data-rb-session-retry")) {
      const missed = session.ids.filter((_, i) => session.results[i] !== "correct");
      beginSession(session.group, { kind: session.kind, count: session.count, retry: missed });
      newExercise({ focus: true });
    } else if (button.matches("[data-new-exercise], [data-rb-retry]")) newExercise({ retry: button.hasAttribute("data-rb-retry"), focus: true });
    else if (button.hasAttribute("data-rb-single-step")) {
      modeControl.value = "step";
      newExercise({ retry: true, focus: true });
    } else if (button.hasAttribute("data-answer")) check(button.dataset.answer === correctChoice, button);
    else if (button === hint && selected?.tip) {
      keepHint(1);
      feedback.textContent = selected.tip;
    }
    else if (button.hasAttribute("data-rb-demo") && selected) {
      disposeDemo?.();
      const player = get("[data-rb-review-player]");
      player.hidden = false;
      disposeDemo = mountPlayer(player, {
        puzzle: selected.puzzle, group: selected.group, setup: selected.setup, algorithm: selected.algorithm,
        labels: value.labels, twoD: value.twoD, whiteBottom: !selected.nativePalette
      });
      player.scrollIntoView({ block: "nearest" });
    }
  }, { signal });
  showTally();
  newExercise();
  context.cleanups.push(() => { generation++; disposePlayer?.(); disposeDemo?.(); disposePreview?.(); });
}
