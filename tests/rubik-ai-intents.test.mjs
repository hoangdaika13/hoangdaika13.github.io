
import test from "node:test";
import assert from "node:assert/strict";

import { applyMoves, inverseMoves, solvedFaces } from "../rubik-engine.mjs";
import { answerRubikAssistant, getRubikAssistantContext, recognizeRubikIntent, rubikAssistantFacts } from "../rubik-ai-intents.mjs";
import { solveBeginner3x3 } from "../rubik-beginner-solver.mjs";
import { fastSolveStages } from "../rubik-solve-method.mjs";

function makeContext(moves, index = 0, options) {
  const facelets = applyMoves(solvedFaces(3), inverseMoves(moves, 3), 3);
  const plan = { method: "fast", facelets, moves, stages: fastSolveStages(moves) };
  return getRubikAssistantContext(plan, { index, facelets: applyMoves(facelets, moves.slice(0, index), 3) }, options);
}

test("Vietnamese requests distinguish a turn, a camera observation and a method choice", () => {
  assert.equal(recognizeRubikIntent("Tôi đang ở bước nào?"), "current");
  assert.equal(recognizeRubikIntent("Mặt nào được xoay?"), "move");
  assert.equal(recognizeRubikIntent("So sánh trước và sau nước này"), "move");
  assert.equal(recognizeRubikIntent("Khối này nên giải bằng cách nào?"), "compare");
  assert.equal(recognizeRubikIntent("Mặt nào đã đối chiếu?"), "camera");
  assert.equal(recognizeRubikIntent("Tôi đã đổi cách cầm rồi xoay R thay vì R′."), "hold");
  assert.equal(recognizeRubikIntent("Tôi muốn luyện lại chặng này."), "practice");
});

test("the three hint levels reveal the relevant face, direction, then notation and preview", () => {
  const context = makeContext(["F'"]);
  const first = answerRubikAssistant("Cho tôi một gợi ý", context, { level: 1 });
  const second = answerRubikAssistant("Cho tôi một gợi ý", context, { level: 2 });
  const third = answerRubikAssistant("Cho tôi một gợi ý", context, { level: 3 });
  assert.match(first.text, /tâm xanh dương/);
  assert.doesNotMatch(first.text, /F'/);
  assert.equal(first.preview, undefined);
  assert.match(second.text, /ngược chiều/);
  assert.doesNotMatch(second.text, /F'/);
  assert.match(third.text, /F'/);
  assert.equal(third.preview.before, context.position.facelets);
  assert.equal(third.preview.after, solvedFaces(3));
  assert.equal(third.highlight, "F'");
});

test("local comparison suggests the chosen learning goal and provider intents cannot perform edits", () => {
  const context = makeContext(["F'"], 0, { goal: "learn" });
  const compare = answerRubikAssistant("Tôi muốn so sánh các phương pháp để luyện ghép cặp F2L", context);
  assert.deepEqual(compare.action, { type: "compare", goal: "f2l" });
  assert.match(compare.text, /CFOP 2-look/);
  const injected = answerRubikAssistant("xin chào", context, { intent: "correction" });
  assert.equal(injected.action, undefined);
  assert.equal(answerRubikAssistant("xin chào", context, { intent: "move" }).preview.after, solvedFaces(3));
});

test("explicit reports simulate a current or previous mistaken face turn without seeking", () => {
  const upcoming = makeContext(["R'", "F"]);
  const after = makeContext(["R'", "F"], 1);
  for (const [context, basis] of [[upcoming, "current"], [after, "previous"]]) {
    const result = answerRubikAssistant("Tôi vừa xoay R thay vì R′.", context);
    assert.equal(result.action.type, "correction");
    assert.equal(result.action.basis, basis);
    assert.equal(result.action.basisIndex, 0);
    assert.equal(result.action.reportedMove, "R");
    assert.equal(result.action.intendedMove, "R'");
    assert.equal(result.preview.after, applyMoves(context.plan.facelets, "R", 3));
    assert.equal(applyMoves(result.action.facelets, result.action.undo, 3), context.plan.facelets);
  }
  assert.equal(after.index, 1);
});

test("ambiguous, unmatched, wide and multi-turn reports wait for clarification", () => {
  const repeated = makeContext(["R'", "R'", "U"], 1);
  assert.match(answerRubikAssistant("Tôi vừa xoay R thay vì R'.", repeated).text, /hai bước/);
  assert.equal(answerRubikAssistant("Tôi vừa xoay R thay vì R'.", repeated).action, undefined);
  assert.equal(answerRubikAssistant("Ở nước 2, tôi vừa xoay R thay vì R'.", repeated).action.basis, "current");
  for (const query of [
    "Tôi lỡ xoay R.",
    "Tôi vừa xoay Rw thay vì R'.",
    "Tôi vừa xoay R thay vì U'.",
    "Tôi vừa xoay R thay vì R' U2.",
    "Tôi vừa xoay R U thay vì R'.",
    "Nếu tôi xoay R thay vì R' ở nước 2 thì sao?",
    "Tôi chưa xoay R thay vì R' ở nước 2."
  ]) {
    assert.equal(answerRubikAssistant(query, repeated).action, undefined, query);
  }
});

test("a partial camera read names the observed face and the discriminating face", () => {
  const context = makeContext(["F'"], 0, {
    observation: { positionIndex: 0, observedFaces: ["F"], nextFace: "L", reportStatus: "ambiguous", expectedFits: true }
  });
  const answer = answerRubikAssistant("Mặt trùng màu thì đã đúng chưa?", context);
  assert.deepEqual(answer.action, { type: "camera", face: "L" });
  assert.match(answer.text, /1\/6 mặt · xanh dương/);
  assert.match(answer.text, /tâm cam vào camera/);
  assert.match(answer.text, /chỉ xác nhận được các ô nhìn thấy/);
  const facts = rubikAssistantFacts(context);
  assert.equal(Object.hasOwn(facts, "facelets"), false);
  assert.equal(Object.hasOwn(facts, "plan"), false);
  assert.equal(facts.observation.confirmed, false);
});

test("a camera report from a different position cannot confirm the current observation", () => {
  const context = makeContext(["F'", "R"], 1, {
    observation: { positionIndex: 0, observedFaces: [..."URFDLB"], reportStatus: "all-matched" }
  });
  assert.equal(context.observation, null);
  assert.equal(answerRubikAssistant("Kiểm tra camera", context).action.type, "camera");
});

test("an authenticated local full reading remains separate from exportable context", () => {
  const full = makeContext(["F'"], 0, {
    observation: { positionIndex: 0, observedFaces: [..."URFDLB"], confirmedFacelets: solvedFaces(3), reportStatus: "all-matched" }
  });
  assert.equal(full.observation.confirmedFacelets, solvedFaces(3));
  assert.equal(full.observation.confirmed, true);
  assert.equal(Object.hasOwn(rubikAssistantFacts(full).observation, "confirmedFacelets"), false);
  assert.match(answerRubikAssistant("Đối chiếu camera", full).text, /cả sáu mặt đều khớp/);

  const unverified = makeContext(["F'"], 0, {
    observation: { positionIndex: 0, observedFaces: ["F"], confirmedFacelets: solvedFaces(3), reportStatus: "all-matched" }
  });
  assert.equal(unverified.observation.confirmedFacelets, null);
  assert.equal(unverified.observation.confirmed, false);
});

test("named stage previews and drills use the verified stage range without altering the solve", () => {
  const facelets = applyMoves(solvedFaces(3), "R U F2 L D' B R2", 3);
  const plan = { ...solveBeginner3x3(facelets), facelets, method: "beginner" };
  const context = getRubikAssistantContext(plan, { index: 0, facelets });
  const stage = plan.stages.find(({ id }) => id === "middle-layer");
  const answer = answerRubikAssistant("Xem chặng tầng giữa", context);
  assert.equal(answer.action, undefined);
  assert.equal(answer.preview.after, applyMoves(facelets, plan.moves.slice(0, stage.end), 3));
  assert.equal(answer.preview.before, applyMoves(facelets, plan.moves.slice(0, stage.start), 3));
  const drill = answerRubikAssistant("Tôi muốn luyện lại chặng tầng giữa", context);
  assert.deepEqual(drill.action, { type: "practice", stageId: "middle-layer" });
  assert.equal(drill.preview.after, answer.preview.after);
  assert.equal(answerRubikAssistant("Xem chặng 40", context).preview, undefined);
  assert.equal(context.position.index, 0);
});
