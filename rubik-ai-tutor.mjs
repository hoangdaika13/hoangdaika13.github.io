import { diagram } from "./rubik-player.mjs?v=8";
import { SOLVE_METHODS, describeMethodMove } from "./rubik-method-lessons.mjs?v=1";
import { answerRubikAssistant, recognizeRubikIntent } from "./rubik-ai-intents.mjs?v=1";

const readOnlyIntents = { position: "current", hint: "hint", turn: "move", stage: "stage" };
const modes = { hint: "Gợi ý", move: "Giải thích từng nước", stage: "Giải thích cả chặng" };
const questions = [
  "Tôi đang ở bước nào?", "Vì sao phải xoay nước này?", "Khối này nên giải bằng cách nào?", "Tôi muốn luyện lại chặng này"
];
const maxQuestion = 480;
const maxReplies = 8;

function makeText(tag, text, className = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function button(label, call) {
  const control = makeText("button", label);
  control.type = "button";
  control.addEventListener("click", call);
  return control;
}

function routeLink(path, id, label) {
  if (!/^[a-z0-9-]{1,64}$/.test(id || "")) return null;
  const link = makeText("a", label, "rb-btn");
  link.href = "#" + path + encodeURIComponent(id);
  return link;
}

function tutorUrl() {
  return String(globalThis.HH_API_BASE || location.origin).replace(/\/$/, "") + "/api/modules/rubik/actions";
}

function requestExplanation(question, context, mode, signal) {
  const token = globalThis.HHAuthSession?.token?.() || "";
  const observation = context.observation;
  return fetch(tutorUrl(), {
    method: "POST", credentials: "include", cache: "no-store", signal,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify({
      question, mode: mode === "move" ? "turn" : mode, goal: context.goal,
      context: {
        method: context.method, stageId: context.stageId, moveIndex: context.index,
        totalMoves: context.total, currentMove: context.move, observedFaces: observation?.observedFaces || []
      }
    })
  }).then(async (response) => {
    if (response.status === 401) return { login: true };
    if (!response.ok) throw new Error("Trợ lý AI chưa kết nối được.");
    const data = await response.json();
    if (!data?.ok || !data.result) throw new Error("Trợ lý AI chưa phản hồi.");
    return data.result;
  });
}

function matchesStep(first, current) {
  return Boolean(first && current && first.plan === current.plan && first.index === current.index &&
    first.position?.facelets === current.position?.facelets);
}

function explanationText(result, context) {
  if (typeof result.answer !== "string" || result.answer.length > 1100) return "";
  if (result.move && result.move !== context.move || result.stageId && result.stageId !== context.stageId ||
    result.method && result.method !== context.method) return "";
  // Plain text may refer to the verified notation for the current step.
  const notation = result.answer.match(/(?:^|[\s(\x60])([URFDLB](?:2|['’′])?)(?=$|[\s.,!?):\x60])/gu) || [];
  if (notation.some((value) => value.trim().replace(/^[\x60(]/u, "").replace(/[’′]/gu, "'") !== context.move)) return "";
  if (/https?:\/\//iu.test(result.answer)) return "";
  const text = result.answer.toLowerCase();
  if (context.move?.endsWith("2") && /\b90\s*°/u.test(text) ||
    context.move?.endsWith("'") && /thuận chiều/u.test(text) ||
    context.move && !context.move.endsWith("'") && /ngược chiều/u.test(text) ||
    context.move && !context.move.endsWith("2") && /\b180\s*°/u.test(text)) return "";
  return result.answer.trim();
}

export function mountRubikTutor({ signal, getContext, perform, compare, highlight }) {
  const panel = document.createElement("details");
  panel.className = "rb-panel rb-ai-tutor";
  panel.dataset.rbAiTutor = "";
  panel.id = "rb-solve-ai-assistant";
  panel.innerHTML = '<summary>Trợ lý Rubik AI</summary><div class="rb-ai-content">' +
    '<p class="rb-note" data-rb-ai-context></p><div class="rb-ai-preferences"><label class="rb-field">Mục tiêu<select data-rb-ai-goal>' +
    '<option value="learn">Học từng bước</option><option value="f2l">Luyện F2L</option><option value="finish">Ưu tiên ít nước</option></select></label>' +
    '<label class="rb-field">Cách giải thích<select data-rb-ai-mode></select></label></div>' +
    '<div class="rb-controls rb-ai-quick" role="group" aria-label="Câu hỏi mẫu"></div>' +
    '<div class="rb-ai-messages" role="log" aria-label="Trao đổi với Trợ lý Rubik" aria-relevant="additions text"></div>' +
    '<form class="rb-ai-form"><label class="rb-field">Hỏi trợ lý<textarea maxlength="' + maxQuestion +
    '" rows="2" placeholder="Ví dụ tôi vừa xoay R thay vì R\'"></textarea></label>' +
    '<button type="submit" class="rb-primary">Gửi câu hỏi</button></form>' +
    '<p class="rb-solve-status" data-rb-ai-status role="status"></p></div>';
  const find = (key) => panel.querySelector("[data-rb-ai-" + key + "]");
  const header = find("context");
  const goal = find("goal");
  const mode = find("mode");
  const status = find("status");
  const form = panel.querySelector("form");
  const input = form.querySelector("textarea");
  const history = panel.querySelector(".rb-ai-messages");
  const shortcuts = panel.querySelector(".rb-ai-quick");
  const records = [];
  let inFlight;
  let lastScope;
  let lastEvidence;
  let associatedTrigger;

  mode.replaceChildren(...Object.entries(modes).map(([id, label]) => new Option(label, id)));
  const current = () => getContext(goal.value);

  function updateMessages() {
    const context = current();
    header.textContent = context ? (SOLVE_METHODS[context.method]?.label || "Rubik 3×3") + " · " +
      (context.stageTitle || "Lời giải") + " · Đã xoay " + context.index + "/" + context.total + " nước" :
      "Chọn lời giải 3×3 để hỏi về khối đang xem.";
    input.disabled = form.querySelector("button").disabled = !context;
    for (const shortcut of shortcuts.children) shortcut.disabled = !context;
    const evidence = JSON.stringify(context?.observation || null);
    if (lastScope?.plan === context?.plan && lastScope?.index === context?.index && lastEvidence === evidence) return;
    lastScope = context;
    lastEvidence = evidence;
    for (const record of records) updateActions(record, context);
  }

  function updateActions(record, context = current()) {
    const stillCurrent = matchesStep(record.context, context);
    const observed = context?.observation?.confirmedFacelets;
    const conflict = Boolean(stillCurrent && record.reply.action?.type === "correction" && observed &&
      observed !== record.reply.action.facelets);
    for (const element of record.actions.querySelectorAll("button")) {
      element.disabled = !stillCurrent || conflict && element.dataset.rbAiCorrection === "yes";
    }
    record.scope.textContent = !stillCurrent ? "Câu trả lời thuộc bước trước. Hỏi lại để thao tác với bước hiện tại." :
      conflict ? "Kết quả đối chiếu sáu mặt khác trạng thái đề xuất. Kiểm tra lại khối để tiếp tục." : "";
  }

  function drawPreview(preview) {
    const chart = document.createElement("details");
    chart.className = "rb-ai-preview";
    chart.append(makeText("summary", preview.label || "Xem sơ đồ khối"));
    chart.addEventListener("toggle", () => {
      if (!chart.open || chart.querySelector(".rb-ai-figures")) return;
      const figures = document.createElement("div");
      figures.className = "rb-ai-figures";
      const states = preview.before === preview.after ? [[preview.after, preview.afterLabel || "Trạng thái đích"]] :
        [[preview.before, preview.beforeLabel || "Trước thao tác"], [preview.after, preview.afterLabel || (preview.before ? "Sau thao tác" : "Trạng thái đích")]];
      for (const [facelets, title] of states) {
        if (!/^[URFDLB]{54}$/.test(facelets || "")) continue;
        const figure = document.createElement("figure");
        figure.append(makeText("figcaption", title));
        const net = document.createElement("div");
        net.innerHTML = diagram(facelets, 3, { whiteBottom: true, labels: true, description: title });
        figure.append(net);
        figures.append(figure);
      }
      chart.append(figures);
    }, { signal });
    return chart;
  }

  function feedback(message) { status.textContent = message; }

  function dispatch(record, type, extra) {
    const context = current();
    if (!matchesStep(record.context, context)) { updateActions(record, context); return false; }
    if (perform(type, record.reply.action, context, extra) === false) {
      feedback("Chưa thể thực hiện ở bước này. Hãy đối chiếu lại khối hoặc hỏi lại trợ lý.");
      return false;
    }
    return true;
  }

  function renderActions(record) {
    const action = record.reply.action;
    if (!action) return;
    const actions = record.actions;
    if (action.type === "correction") {
      const undo = button("Hoàn tác trên khối thật", () => {
        if (dispatch(record, "undo")) feedback("Trên khối thật, làm " + action.undo + ". " + describeMethodMove(action.undo) +
          " Sau đó so lại trạng thái trước nước vừa thực hiện.");
      });
      const solve = button("Tính lời giải từ đây", () => {
        if (!dispatch(record, "preview-correction")) return;
        const confirm = button("Xác nhận trạng thái và tính lại", () => dispatch(record, "replan"));
        confirm.dataset.rbAiConfirm = "";
        confirm.dataset.rbAiCorrection = "yes";
        solve.replaceWith(confirm);
        confirm.focus();
        feedback("So khối thật với trạng thái sau thao tác trong sơ đồ, rồi xác nhận trạng thái này.");
        record.element.querySelector(".rb-ai-preview")?.setAttribute("open", "");
      });
      for (const control of [undo, solve]) control.dataset.rbAiCorrection = "yes";
      solve.dataset.rbAiReplan = "";
      actions.append(undo, solve);
    } else {
      const labels = { practice: "Mở bài luyện", camera: "Đối chiếu mặt tiếp theo", hold: "Mở hướng dẫn cầm khối", compare: "Xem bảng so sánh" };
      if (Object.hasOwn(labels, action.type)) {
        const control = button(labels[action.type], () => dispatch(record, action.type));
        control.dataset.rbAiAction = action.type;
        actions.append(control);
      }
    }
  }

  function renderRecord(record) {
    const { reply, element } = record;
    element.replaceChildren(makeText("p", record.question, "rb-ai-question"),
      makeText("p", reply.text, "rb-ai-answer"));
    record.scope = makeText("p", "", "rb-note rb-ai-scope");
    record.actions = makeText("div", "", "rb-controls rb-ai-actions");
    if (reply.intent === "hint" && record.level < 3 && record.context.move) {
      const more = button("Mở thêm gợi ý", () => {
        if (!matchesStep(record.context, current())) return;
        record.level++;
        record.reply = answerRubikAssistant(record.question, record.context, { mode: "hint", level: record.level });
        renderRecord(record);
        if (record.reply.highlight) highlight(record.reply.highlight);
        (element.querySelector("[data-rb-ai-more]") || element).focus();
      });
      more.dataset.rbAiMore = "";
      record.actions.append(more);
    }
    renderActions(record);
    const links = [routeLink("/rubik/hoc/", reply.lessonId, "Mở bài học"), routeLink("/rubik/cong-thuc/", reply.caseId, "Mở ca công thức")].filter(Boolean);
    record.actions.append(...links);
    record.extras = makeText("div", "", "rb-ai-extras");
    if (record.comparison) record.extras.append(makeText("p", record.comparison, "rb-ai-addition"));
    if (record.aiText) record.extras.append(makeText("p", record.aiText, "rb-ai-addition"));
    record.extras.append(makeText("p", record.source || "Hướng dẫn từ mô phỏng", "rb-note"));
    element.append(record.actions);
    if (reply.preview) element.append(drawPreview(reply.preview));
    element.append(record.extras, record.scope);
    updateActions(record);
  }

  function addDetail(record, { source, comparison, aiText } = {}) {
    if (!record.element.isConnected && records.indexOf(record) < 0) return;
    if (source) record.source = source;
    if (comparison) record.comparison = comparison;
    if (aiText) record.aiText = aiText;
    const nodes = [record.comparison && makeText("p", record.comparison, "rb-ai-addition"),
      record.aiText && makeText("p", record.aiText, "rb-ai-addition"),
      makeText("p", record.source || "Hướng dẫn từ mô phỏng", "rb-note")].filter(Boolean);
    record.extras.replaceChildren(...nodes);
  }

  async function ask(raw, explicitMode = "") {
    const question = raw.trim().slice(0, maxQuestion);
    const context = current();
    if (!question || !context) return;
    if (inFlight) inFlight.abort();
    const request = new AbortController();
    inFlight = request;
    const selectedMode = explicitMode || mode.value;
    const recognized = recognizeRubikIntent(question);
    const reply = answerRubikAssistant(question, context, { mode: selectedMode, level: 1 });
    if (reply.highlight) highlight(reply.highlight);
    const record = { question, context, reply, selectedMode, level: 1, element: makeText("article", "", "rb-ai-record") };
    record.element.tabIndex = -1;
    records.push(record);
    if (records.length > maxReplies) records.shift().element.remove();
    renderRecord(record);
    history.append(record.element);
    history.scrollTop = history.scrollHeight;
    input.value = "";
    feedback("");
    if (reply.action?.type === "compare") {
      Promise.resolve(compare({ ...context, goal: reply.action.goal || context.goal })).then((note) => {
        if (note && !signal.aborted) addDetail(record, { comparison: note });
      }).catch(() => {});
    }

    const timeout = setTimeout(() => request.abort(), 9000);
    try {
      const requestMode = ["hint", "move", "stage"].includes(recognized) ? recognized : selectedMode;
      const result = await requestExplanation(question, context, requestMode, request.signal);
      if (signal.aborted || inFlight !== request) return;
      if (result.login) {
        addDetail(record, { source: "Hướng dẫn từ mô phỏng · Đăng nhập để dùng AI" });
        return;
      }
      const discovered = Object.hasOwn(readOnlyIntents, result.intent) ? readOnlyIntents[result.intent] : "";
      if (recognized === "unknown" && discovered) {
        record.reply = answerRubikAssistant(question, context, { mode: selectedMode, intent: discovered, level: record.level });
        renderRecord(record);
        if (record.reply.highlight && matchesStep(context, current())) highlight(record.reply.highlight);
      }
      if (discovered) {
        const text = explanationText(result, context);
        if (text && !record.reply.action && record.reply.intent !== "hint") {
          addDetail(record, { source: "Diễn giải AI · ký hiệu lấy từ mô hình", aiText: text });
          return;
        }
      }
      addDetail(record, { source: "Hướng dẫn từ mô phỏng · AI đã đọc câu hỏi" });
    } catch {
      if (!signal.aborted && inFlight === request) addDetail(record, { source: "Hướng dẫn từ mô phỏng · AI tạm gián đoạn" });
    } finally {
      clearTimeout(timeout);
      if (inFlight === request) inFlight = undefined;
    }
  }

  for (const [index, question] of questions.entries()) {
    shortcuts.append(button(question, () => ask(question, index === 1 ? "move" : "")));
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); ask(input.value); }, { signal });
  panel.addEventListener("toggle", () => associatedTrigger?.setAttribute("aria-expanded", String(panel.open)), { signal });
  goal.addEventListener("change", updateMessages, { signal });
  signal.addEventListener("abort", () => inFlight?.abort(), { once: true });
  return {
    panel,
    attach(target, trigger) {
      target.prepend(panel);
      associatedTrigger = trigger;
      trigger.setAttribute("aria-controls", panel.id);
      trigger.setAttribute("aria-expanded", String(panel.open));
      updateMessages();
    },
    update: updateMessages,
    show() {
      panel.open = true;
      updateMessages();
      panel.scrollIntoView({ block: "nearest" });
      panel.querySelector("summary").focus({ preventScroll: true });
    }
  };
}
