
import { applyMoves, FACE_ORDER, inverseMoves, parseMoves, validateFacelets } from "./rubik-engine.mjs?v=6";
import { describeMethodMove, methodPhase, SOLVE_METHODS } from "./rubik-method-lessons.mjs?v=1";
import { createTurnComparison } from "./rubik-reconcile.mjs?v=1";
import { SCAN_FACES } from "./rubik-scan-colors.mjs?v=2";

const goals = new Set(["learn", "f2l", "finish"]);
const readOnlyIntents = new Set(["current", "hint", "move", "stage"]);
const faceTurn = /^[URFDLB](?:'|2)?$/;
const standardHold = "Giữ trắng dưới, vàng trên, xanh dương hướng về bạn.";
const facePositions = { U: "trên", R: "phải", F: "trước", D: "dưới", L: "trái", B: "sau" };

const normalizedText = (value) => String(value || "").slice(0, 800).normalize("NFD")
  .replace(/\p{M}/gu, "").replace(/[Đđ]/g, "d").replace(/[’‘′´]/g, "'").replace(/\x60/g, "").toLowerCase().trim();
const wordText = (value) => normalizedText(value).replace(/[^a-z0-9]+/g, " ").trim();
const containsWords = (text, pattern) => (" " + text + " ").includes(" " + pattern + " ");

const aliases = {
  "white-cross": ["dau cong trang", "chu thap trang", "cross"],
  "first-layer": ["tang trang", "lop trang", "goc trang", "tang dau"],
  "middle-layer": ["tang giua", "lop giua", "canh giua"],
  "yellow-cross": ["dau cong vang", "chu thap vang"],
  "yellow-face": ["mat vang", "huong goc vang"],
  "last-corners": ["hoan vi goc", "sap goc vang", "vi tri goc vang"],
  "last-edges": ["hoan vi canh", "sap canh vang", "vi tri canh vang"],
  "f2l-fr": ["khe truoc phai", "cap truoc phai", "f2l 1"],
  "f2l-fl": ["khe truoc trai", "cap truoc trai", "f2l 2"],
  "f2l-bl": ["khe sau trai", "cap sau trai", "f2l 3"],
  "f2l-br": ["khe sau phai", "cap sau phai", "f2l 4"],
  "oll-edges": ["oll luot 1", "dinh huong canh vang", "dau cong vang", "chu thap vang"],
  "oll-corners": ["oll luot 2", "dinh huong goc vang", "huong goc vang", "mat vang"],
  "pll-corners": ["pll luot 1", "hoan vi goc", "sap goc vang"],
  "pll-edges": ["pll luot 2", "hoan vi canh", "sap canh vang"],
  "zz-line": ["eoline", "eo line", "duong trang"],
  "zz-left": ["khoi trai", "khoi ben trai"],
  "zz-right": ["khoi phai", "khoi ben phai"],
  "petrus-block": ["2x2x2", "2 2 2", "khoi goc", "khoi nho"],
  "petrus-wide": ["2x2x3", "2 2 3", "khoi dai", "mo rong khoi"],
  "petrus-eo": ["dinh huong canh", "eo"],
  "petrus-f2l": ["hai tang dau", "hai tang duoi", "f2l"]
};

export function recognizeRubikIntent(question) {
  const words = wordText(question);
  if (/\b(?:doi cach cam|xoay ca khoi|doi huong cam|huong cam|cam nguoc|doi mat truoc)\b/.test(words)) return "hold";
  if (/\b(?:xoay|quay|lam)\b.*\b(?:thay vi|thay cho|dang le|le ra)\b/.test(words) ||
    /\b(?:xoay nham|quay nham|lo xoay|lo quay|xoay sai|sai nuoc)\b/.test(words)) return "correction";
  if (/\b(?:camera|quet|chup|mau khop|mat trung mau|mau trung|mat nao da doi chieu)\b/.test(words) ||
    /\bdoi chieu (?:khoi|cac mat|mat nao|mau)\b/.test(words)) return "camera";
  if (/\b(?:so sanh (?:sau |6 |cac )?(?:phuong phap|cach giai)|phuong phap nao|cach giai nao|it nuoc|toi uu|nen giai|giai nhanh nhat)\b/.test(words)) return "compare";
  if (/\b(?:luyen|bai tap|on lai|thuc hanh)\b/.test(words)) return "practice";
  if (/\b(?:goi y|manh moi|tim vien|bat dau tim)\b/.test(words)) return "hint";
  if (/\b(?:dang o|dang giai o|dang lam buoc|buoc nao|chang nao|den dau|tien do)\b/.test(words)) return "current";
  if (/\b(?:giai thich (?:ca )?chang|xem chang|trang thai dich)\b/.test(words)) return "stage";
  if (/\b(?:vi sao|tai sao|xoay mat nao|mat nao (?:dang|duoc|can) xoay|nuoc nay|nuoc tiep|ky hieu|chieu xoay|xoay the nao|truoc va sau)\b/.test(words)) return "move";
  if (/\b(?:chang|giai doan|muc tieu|oll|pll|f2l|eoline|dau cong (?:trang|vang)|mat vang|tang giua)\b/.test(words)) return "stage";
  return "unknown";
}

function checkedObservation(observation, index) {
  if (!observation) return null;
  const positionIndex = observation.positionIndex ?? observation.index;
  if (Number.isInteger(positionIndex) && positionIndex !== index) return null;
  const source = observation.observedFaces ?? observation.coverageFaces;
  const faces = Array.isArray(source) ? [...new Set(source.filter((key) => typeof key === "string" && Object.hasOwn(SCAN_FACES, key)))] : [];
  const next = observation.nextFace;
  const reported = observation.reportStatus ?? observation.status;
  const status = ["all-matched", "ambiguous", "partial-match", "likely-mistake", "mismatch", "unread"].includes(reported) ? reported : "unread";
  const fullyRead = faces.length === FACE_ORDER.length;
  const observed = fullyRead && typeof observation.confirmedFacelets === "string" ? validateFacelets(observation.confirmedFacelets) : null;
  const confirmedFacelets = observed?.ok && observed.facelets === observation.confirmedFacelets ? observed.facelets : null;
  return {
    observedFaces: faces,
    remainingFaces: [...FACE_ORDER].filter((face) => !faces.includes(face)),
    nextFace: typeof next === "string" && Object.hasOwn(SCAN_FACES, next) ? next : "",
    scope: fullyRead ? "full" : "partial",
    status,
    expectedFits: observation.expectedFits === true,
    confirmed: Boolean(confirmedFacelets && status === "all-matched"),
    confirmedFacelets
  };
}

export function getRubikAssistantContext(plan, position, { goal = "learn", observation } = {}) {
  if (!plan || !Object.hasOwn(SOLVE_METHODS, plan.method) || !Array.isArray(plan.moves) ||
    !Array.isArray(plan.stages) || !plan.stages.length ||
    !Number.isInteger(position?.index) || position.index < 0 || position.index > plan.moves.length) return null;
  const { index, facelets, angle } = position;
  const initial = validateFacelets(plan.facelets);
  if (!initial.ok || initial.facelets !== plan.facelets || !plan.moves.every((move) => typeof move === "string" && faceTurn.test(move)) ||
    facelets !== applyMoves(plan.facelets, plan.moves.slice(0, index), 3)) return null;
  const stage = plan.stages.find((entry) => index >= entry.start && index < entry.end) ?? plan.stages.at(-1);
  const lesson = methodPhase(plan.method, stage);
  if (!lesson) return null;

  return {
    method: plan.method,
    methodLabel: SOLVE_METHODS[plan.method].label,
    index, total: plan.moves.length, move: plan.moves[index] || "",
    stageId: stage.id, stageTitle: lesson.title, goal: goals.has(goal) ? goal : "learn",
    stageGoal: lesson.goal, inspect: lesson.inspect, stageReason: lesson.reason,
    position: { index, facelets, angle }, plan, stage,
    observation: checkedObservation(observation, index)
  };
}

export function rubikAssistantFacts(context) {
  if (!context) return null;
  const { method, methodLabel, index, total, move, stageId, stageTitle, goal, stageGoal, inspect, stageReason, observation } = context;
  const safeObservation = observation ? {
    observedFaces: observation.observedFaces, nextFace: observation.nextFace, status: observation.status,
    confirmed: observation.confirmed
  } : null;
  return { method, methodLabel, index, total, move, stageId, stageTitle, goal, stageGoal, inspect, stageReason, observation: safeObservation };
}

function pickStage(context, question) {
  const words = wordText(question);
  const numbered = /\b(?:chang|giai doan)\s+(?:so\s+)?(\d+)\b/.exec(words);
  if (numbered) return context.plan.stages[Number(numbered[1]) - 1] || null;
  const candidates = context.plan.stages.flatMap((stage) => {
    const title = methodPhase(context.method, stage)?.title;
    return [wordText(title), wordText(stage.id), ...(aliases[stage.id] || [])].filter(Boolean)
      .filter((alias) => containsWords(words, alias)).map((alias) => ({ stage, length: alias.length }));
  });
  candidates.sort((a, b) => b.length - a.length || Number(b.stage.id === context.stageId) - Number(a.stage.id === context.stageId));
  if (candidates.length) return candidates[0].stage;
  for (const group of ["oll", "pll", "f2l"]) {
    if (!containsWords(words, group)) continue;
    const matches = context.plan.stages.filter((stage) => stage.id === group || stage.id.startsWith(group + "-"));
    if (matches.length) return matches.find((stage) => stage.id === context.stageId) || matches[0];
    return null;
  }
  if (/\b(?:chang|giai doan)\s+(?!(?:nay|hien tai|dang|day)\b)[a-z0-9]/.test(words)) return null;
  return context.stage;
}

function stagePreview(context, stage) {
  const { moves, facelets } = context.plan;
  const { start, end } = stage;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || end > moves.length) return null;
  return {
    before: applyMoves(facelets, moves.slice(0, start), 3),
    after: applyMoves(facelets, moves.slice(0, end), 3),
    label: methodPhase(context.method, stage)?.title,
    beforeLabel: "Đầu chặng",
    afterLabel: "Đích cuối chặng"
  };
}

function turnPreview(context) {
  if (!context.move) return null;
  const before = context.position.facelets;
  return {
    before, after: applyMoves(before, context.move, 3),
    label: "Nước " + (context.index + 1) + " · " + context.move,
    beforeLabel: "Trước khi xoay",
    afterLabel: "Sau khi xoay"
  };
}

const correctionPattern = /(?:^|\b)(?:xoay|quay|lam)(?:\s+nham)?\s+(?:nuoc\s+)?["\x60]?([urfdlb](?:'|2)?)(?![a-z0-9'2])["\x60]?\s*[,;]?\s*(?:thay\s+(?:vi|cho)|(?:nhung\s+)?(?:dang\s+le|le\s+ra)(?:\s+phai)?(?:\s+(?:la|xoay))?)\s+(?:nuoc\s+)?["\x60]?([urfdlb](?:'|2)?)(?![a-z0-9'2])/;

function resolveCorrection(question, context) {
  const message = normalizedText(question);
  const report = correctionPattern.exec(message);
  const remaining = report ? message.slice(report.index + report[0].length) : "";
  const extraMove = /^\s*(?:["']\s*)?(?:,\s*|va\s+)?[urfdlb](?:'|2)?(?![a-z0-9'])/.test(remaining);
  if (!report || extraMove) return { text: "Hãy cho mình biết cả hai ký hiệu. Ví dụ, “Tôi vừa xoay R thay vì R'”. Nếu ký hiệu xuất hiện ở hai bước liền nhau, hãy ghi thêm số nước." };
  const [reportedMove, intendedMove] = report.slice(1).map((move) => parseMoves(move.toUpperCase(), 3)[0]);
  if (reportedMove === intendedMove) return { text: "Hai ký hiệu bạn nhập giống nhau. Hãy kiểm tra lại chiều xoay hoặc số lần xoay trước khi đối chiếu." };

  const numbered = /\b(?:o|tai|trong|sau|buoc|nuoc)\s+(?:(?:buoc|nuoc)\s+)?(\d+)\b/.exec(wordText(question));
  const beforeIndex = context.index;
  const moves = context.plan.moves;
  const choices = [
    { basis: "current", index: beforeIndex, expected: context.move },
    { basis: "previous", index: beforeIndex - 1, expected: moves[beforeIndex - 1] }
  ].filter((candidate) => candidate.expected === intendedMove &&
    (!numbered || candidate.index + 1 === Number(numbered[1])));
  if (choices.length !== 1) {
    const text = choices.length > 1
      ? "Nước " + intendedMove + " nằm ở hai bước liền nhau. Thêm “ở nước " + (beforeIndex + 1) + "” hoặc “ở nước " + beforeIndex + "” vào câu báo xoay nhầm."
      : "Hãy kiểm tra số nước và ký hiệu dự kiến. Mô hình đang ở sau " + beforeIndex +
        " nước" + (context.move ? " và đang hướng dẫn " + context.move : "") + ".";
    return { text };
  }

  const { basis, index } = choices[0];
  const base = basis === "current" ? context.position.facelets : applyMoves(context.plan.facelets, moves.slice(0, index), 3);
  const expected = applyMoves(base, intendedMove, 3);
  const calculated = applyMoves(base, reportedMove, 3);
  const undo = inverseMoves(reportedMove, 3);
  const hypothetical = /\b(?:neu|gia su|vi du|chua|khong|dung)\b/.test(wordText(message.slice(0, report.index)));
  return {
    text: hypothetical
      ? "Xem hình để so hai kết quả trên mô hình. Nếu việc xoay nhầm đã xảy ra trên khối thật, hãy báo nước bạn vừa thực hiện."
      : "Đối chiếu sơ đồ với khối đang cầm. Mình đã mô phỏng nước " + (index + 1) + " với " + reportedMove +
        " theo mô tả của bạn. Nếu các mặt khớp, bạn có thể xoay " + undo + " để trở lại trước nước đó hoặc chọn tính lời giải từ đây.",
    ...(hypothetical ? {} : { action: { type: "correction", basis, basisIndex: index, reportedMove, intendedMove, facelets: calculated, undo } }),
    preview: {
      before: expected, after: calculated, label: "Đối chiếu nước " + (index + 1),
      beforeLabel: "Sau nước dự kiến " + intendedMove, afterLabel: "Mô phỏng theo nước đã báo " + reportedMove
    }
  };
}

function cameraAnswer(context) {
  const observation = context.observation;
  const faces = observation?.observedFaces || [];
  if (observation?.confirmed) {
    return { text: "Ở lần đối chiếu này, cả sáu mặt đều khớp với trạng thái dự kiến. Hãy đưa khối về hướng cầm chuẩn rồi tiếp tục." };
  }
  let next = observation?.nextFace;
  if (!next && !faces.length && context.move) {
    next = createTurnComparison(context.position.facelets, context.move).initialFace;
  }
  const coverage = faces.length ? "Đã đọc " + faces.length + "/6 mặt · " + faces.map((face) => SCAN_FACES[face].name).join(", ") + "." :
    "Hãy mở bảng đối chiếu để kiểm tra khối đang cầm.";
  const request = next
    ? "Hướng mặt có tâm " + SCAN_FACES[next].name + " vào camera. Giữ cạnh giáp tâm " + SCAN_FACES[SCAN_FACES[next].top].name + " ở trên."
    : "Dùng bảng đối chiếu để kiểm tra lại các ô và xem các khả năng đang trùng màu.";
  return {
    text: coverage + " " + request + (faces.length && faces.length < 6 ? " Những mặt đã đọc chỉ xác nhận được các ô nhìn thấy." : ""),
    action: { type: "camera", ...(next ? { face: next } : {}) }
  };
}

function hintAnswer(context, level) {
  if (!context.move) return { text: "Mô hình đã đi hết lời giải. Hãy đối chiếu các tâm và dải màu liền nhau của cả sáu mặt." };
  const requested = Number(level);
  const depth = Number.isInteger(requested) ? Math.min(3, Math.max(1, requested)) : 1;
  const part = context.stage.steps?.find(({ start, end }) => context.index >= start && context.index < end);
  const face = context.move[0];
  const targetFace = "Tìm mặt " + facePositions[face] + " có tâm " + SCAN_FACES[face].name + ". ";
  const first = targetFace + (part?.title ? "Mục tiêu nhóm nước là " + part.title.toLowerCase() + ". " : "") + context.inspect;
  if (depth === 1) return { text: first };
  if (depth === 2) {
    const motion = context.move.endsWith("2") ? "nửa vòng" : context.move.endsWith("'") ? "một phần tư vòng ngược chiều kim đồng hồ" :
      "một phần tư vòng thuận chiều kim đồng hồ";
    return { text: "Nhìn thẳng vào tâm " + SCAN_FACES[face].name + ". Chuẩn bị xoay lớp ngoài " + motion + ".", highlight: context.move };
  }
  return { text: "Nước " + (context.index + 1) + " là " + context.move + ". " + describeMethodMove(context.move),
    highlight: context.move, preview: turnPreview(context) };
}

function comparisonAnswer(question, context) {
  const words = wordText(question);
  const goal = /\b(?:it nuoc|toi uu|nhanh|giai xong)\b/.test(words) ? "finish" :
    /\b(?:f2l|ghep cap)\b/.test(words) ? "f2l" : /\b(?:de hoc|moi hoc|nguoi moi)\b/.test(words) ? "learn" : context.goal;
  const purpose = goal === "f2l" ? "Xem CFOP và CFOP 2-look để luyện ghép cặp F2L." :
    goal === "finish" ? "Xem cột số nước để tìm lời giải ngắn nhất trong những kết quả đã tính." :
    "Xem cách Từng tầng nếu muốn theo dõi từng dấu hiệu nhỏ theo thứ tự.";
  return { text: "Mở bảng để tính sáu lời giải từ cùng một trạng thái. " + purpose, action: { type: "compare", goal } };
}

export function answerRubikAssistant(question, context, { mode = "hint", level = 1, intent } = {}) {
  if (!context) return { intent: "unknown", text: "Hãy nhập hoặc quét một khối 3×3, rồi mở lời giải để mình theo dõi đúng trạng thái." };
  const explicit = recognizeRubikIntent(question);
  const chosen = explicit !== "unknown" ? explicit : readOnlyIntents.has(intent) ? intent :
    mode === "stage" ? "stage" : mode === "move" ? "move" : "hint";
  const response = { intent: chosen };
  if (chosen === "correction") return { ...response, ...resolveCorrection(question, context) };
  if (chosen === "hold") return { ...response, text: standardHold + " Nếu vừa đổi cách cầm, đưa cả khối về ba tâm này trước khi áp dụng nước tiếp theo.", action: { type: "hold" } };
  if (chosen === "camera") return { ...response, ...cameraAnswer(context) };
  if (chosen === "compare") return { ...response, ...comparisonAnswer(question, context) };
  if (chosen === "hint") {
    const lesson = methodPhase(context.method, context.stage);
    return { ...response, lessonId: lesson?.lessonId, caseId: context.stage.caseId, ...hintAnswer(context, level) };
  }

  if (chosen === "stage" || chosen === "practice") {
    const stage = pickStage(context, question);
    const info = stage && methodPhase(context.method, stage);
    if (!info) return { ...response, text: "Hãy chọn một chặng thuộc lời giải đang mở. Bạn có thể ghi số chặng hoặc tên trong trình hướng dẫn." };
    const preview = stagePreview(context, stage);
    const start = chosen === "stage" ? info.goal + " " + info.inspect :
      stage.end > stage.start ? "Hãy luyện " + info.title + " từ trạng thái đầu chặng. Đối chiếu khối với hình đích khi làm xong." :
        "Chặng " + info.title + " đã đạt ngay từ trạng thái đầu. Chọn chặng khác để luyện các nước xoay.";
    return {
      ...response, text: start, preview,
      ...(chosen === "practice" && stage.end > stage.start && preview ? { action: { type: "practice", stageId: stage.id } } : {}),
      lessonId: info.lessonId, caseId: stage.caseId
    };
  }

  const info = methodPhase(context.method, context.stage);
  const footer = { lessonId: info?.lessonId, caseId: context.stage.caseId };
  if (!context.move) return {
    ...response, ...footer, text: "Bạn đã đi hết " + context.total + " nước của phương pháp " + context.methodLabel +
      ". Hãy so cả sáu mặt của khối thật với mô hình đã giải."
  };
  const part = context.stage.steps?.find(({ start, end }) => context.index >= start && context.index < end);
  return {
    ...response, ...footer, highlight: context.move, preview: turnPreview(context),
    text: chosen === "current"
      ? "Bạn đang ở " + context.stageTitle + " theo " + context.methodLabel + ". Nước tiếp theo là " + context.move +
        " ở vị trí " + (context.index + 1) + "/" + context.total + ". " + context.inspect
      : describeMethodMove(context.move) + " " + (part?.detail || context.stageReason) + " " + standardHold
  };
}
