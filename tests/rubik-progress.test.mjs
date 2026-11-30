import test from "node:test";
import assert from "node:assert/strict";
import {
  averageOf, changeReview, formatTime, inspectionPenalty, isNewReviewLaunch, isReviewDue,
  loadProgress, mergeRecords, practiceWeeks, recordPractice, recordSessionResult, solveScore
} from "../rubik-progress.mjs";

test("Rubik learning, favorites and review schedules stay within a guest or account profile", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const guest = loadProgress(null, storage);
  guest.value.lessons.notation = 10000;
  const wrong = changeReview(guest.value, "oll-27", { correct: false, favorite: true }, 10000);
  assert.equal(wrong.due, 10000);
  const right = changeReview(guest.value, "oll-27", { correct: true, status: "known" }, 20000);
  assert.equal(right.due, 86420000);
  assert.equal(guest.save(), true);
  const person = loadProgress({ id: "abc" }, storage);
  assert.deepEqual(person.value.reviews, {});
  person.value.last["2x2x2"] = "2x2-beginner";
  person.save();
  const restored = loadProgress(null, storage);
  assert.equal(restored.value.lessons.notation, 10000);
  assert.equal(restored.value.reviews["oll-27"].correct, 1);
  assert.equal(restored.value.reviews["oll-27"].wrong, 1);
  assert.equal(restored.value.reviews["oll-27"].favorite, true);
  assert.equal(restored.value.last["2x2x2"], undefined);
});
test("review sessions advance once and retain results separately for each profile", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const guest = loadProgress(null, storage);
  const session = { ids: ["oll-27", "oll-28"], index: 0, results: [], group: "oll" };
  guest.value.sessions["3x3x3"] = session;
  assert.equal(recordSessionResult(session, "oll-28", "correct"), false);
  assert.equal(recordSessionResult(session, "oll-27", "incorrect"), true);
  assert.equal(recordSessionResult(session, "oll-27", "correct"), false);
  assert.equal(recordSessionResult(session, "oll-28", "skipped"), true);
  assert.equal(recordSessionResult(session, undefined, "correct"), false);
  guest.value.sessions["2x2x2"] = { ids: ["same", "same"], index: 1, results: ["correct"], group: "" };
  assert.equal(guest.save(), true);
  assert.deepEqual(loadProgress(null, storage).value.sessions, { "3x3x3": session });
  assert.deepEqual(loadProgress({ id: "abc" }, storage).value.sessions, {});
});

test("a new launch can be consumed once while preserving the completed summary across reloads", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const guest = loadProgress(null, storage);
  const token = (20000).toString(36);
  const later = (30000).toString(36);
  const session = { ids: ["oll-27"], index: 0, results: [], group: "oll", launch: token };
  guest.value.sessions["3x3x3"] = session;
  assert.equal(isNewReviewLaunch(session, null), false);
  assert.equal(isNewReviewLaunch(session, "01ab"), false);
  assert.equal(isNewReviewLaunch(session, token), false);
  assert.equal(isNewReviewLaunch(session, later), true);
  session.launch = later;
  assert.equal(recordSessionResult(session, "oll-27", "correct"), true);
  guest.value.sessions["2x2x2"] = { ids: [], index: 0, results: [], group: "", launch: token };
  guest.save();
  const restored = loadProgress(null, storage).value.sessions;
  assert.deepEqual(restored["3x3x3"], session);
  assert.equal(isNewReviewLaunch(restored["3x3x3"], token), false);
  assert.equal(isNewReviewLaunch(restored["3x3x3"], later), false);
  assert.equal(isNewReviewLaunch(restored["2x2x2"], token), false);
  assert.deepEqual(restored["2x2x2"].ids, []);
});

test("manual scheduling keeps review statistics and never postpones an overdue case", () => {
  const state = { reviews: {} };
  const favorite = changeReview(state, "oll-2", { favorite: true }, 0);
  assert.equal(isReviewDue(favorite, 0), false);
  assert.equal(isReviewDue(changeReview(state, "oll-2", { schedule: true }, 0), 0), true);
  const right = changeReview(state, "oll-27", { correct: true, favorite: true, status: "known" }, 1000);
  const manual = changeReview(state, "oll-27", { schedule: true }, 1500);
  assert.deepEqual(manual, { ...right, due: 1500, scheduled: true });
  assert.equal(isReviewDue(manual, 1500), true);
  assert.equal(changeReview(state, "oll-27", { schedule: true }, 4000).due, 1500);
  assert.equal(changeReview(state, "oll-27", { correct: true }, 4100).scheduled, undefined);
  assert.equal(isReviewDue(state.reviews["oll-27"], 4100), false);
});

test("old profiles load with empty new fields and keep a longer review plan through reload", () => {
  const oldSession = { ids: ["oll-27", "oll-28"], index: 1, results: ["correct"], group: "oll" };
  const data = new Map([["hh.rubik.v1.guest", JSON.stringify({
    version: 1, last: { "3x3x3": "notation" }, lessons: { notation: 1000 },
    reviews: { "oll-27": { correct: 2, favorite: true } }, sessions: { "3x3x3": oldSession },
    records: [], labels: true, twoD: false
  })]]);
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const profile = loadProgress({ guest: true }, storage);
  assert.deepEqual(profile.value.sessions["3x3x3"], oldSession);
  assert.deepEqual(profile.value.lessonSteps, {});
  assert.deepEqual(profile.value.lessonHints, {});
  assert.deepEqual(profile.value.loops, {});
  assert.deepEqual(profile.value.history, []);
  const session = {
    ids: Array.from({ length: 10 }, (_, i) => "oll-" + (i + 1)),
    index: 0, results: [], group: "oll", kind: "favorite", count: 10,
    reasons: Array(10).fill("favorite"), launch: "abcd"
  };
  profile.value.sessions["3x3x3"] = session;
  profile.value.sessions["2x2x2"] = { ...session, count: 6 };
  profile.value.lessonSteps.notation = { index: -1, mode: "practice" };
  profile.value.lessonHints["notation--exercise"] = 3;
  profile.value.lessonHints["notation--0"] = 4;
  profile.value.loops["oll-27--1"] = { first: 2, last: 4, algorithm: "R U R' U R U2 R'", updatedAt: 5000 };
  profile.value.loops["oll-27--0"] = { first: 5, last: 2, algorithm: "R U" };
  assert.equal(recordSessionResult(session, "oll-1", "incorrect"), true);
  assert.equal(recordSessionResult(session, "oll-1", "incorrect"), false);
  assert.equal(recordSessionResult(session, "oll-2", "skipped"), true);
  assert.equal(profile.save(), true);
  const { value } = loadProgress(null, storage);
  assert.deepEqual(value.sessions, { "3x3x3": session });
  assert.deepEqual(value.last, { "3x3x3": "notation" });
  assert.deepEqual(value.lessons, { notation: 1000 });
  assert.deepEqual(value.reviews, { "oll-27": { correct: 2, favorite: true } });
  assert.deepEqual(value.lessonSteps, { notation: { index: -1, mode: "practice" } });
  assert.deepEqual(value.lessonHints, { "notation--exercise": 3 });
  assert.deepEqual(value.loops, { "oll-27--1": { first: 2, last: 4, algorithm: "R U R' U R U2 R'", updatedAt: 5000 } });
  assert.equal(value.labels, true);
  assert.deepEqual(loadProgress({ id: "different-profile" }, storage).value.sessions, {});
});

test("weekly practice uses local Monday boundaries, retains hints and excludes skips from grades", () => {
  const state = { history: [], reviews: {} };
  const monday = +new Date(2026, 2, 2);
  const now = +new Date(2026, 2, 4, 12);
  for (const [puzzle, id, result, hint, time] of [
    ["3x3x3", "oll-27", "correct", 0, monday - 60_000],
    ["3x3x3", "oll-27", "incorrect", 2, monday],
    ["3x3x3", "oll-28", "correct", 3, monday + 60_000],
    ["3x3x3", "oll-29", "skipped", 1, monday + 120_000],
    ["2x2x2", "ortega-a", "correct", 1, monday + 120_000],
    ["3x3x3", "oll-30", "correct", 0, now + 60_000]
  ]) assert.equal(recordPractice(state, puzzle, id, result, hint, time), true);
  assert.equal(recordPractice(state, "3x3x3", "oll-28", "correct", 4, now), false);
  const [earlier, current] = practiceWeeks(state.history, "3x3x3", { now, weeks: 2 });
  assert.equal(earlier.end, monday);
  assert.equal(current.start, monday);
  assert.deepEqual([earlier.count, earlier.correct, earlier.wrong, earlier.skipped], [1, 1, 0, 0]);
  assert.deepEqual([current.count, current.correct, current.wrong, current.skipped], [2, 1, 1, 1]);
  const [pocket] = practiceWeeks(state.history, "2x2x2", { now, weeks: 1 });
  assert.deepEqual([pocket.count, pocket.correct, pocket.wrong, pocket.skipped], [1, 1, 0, 0]);
  assert.equal(state.history.find((entry) => entry.id === "oll-28").hint, 3);
  changeReview(state, "oll-27", { correct: false, hint: 2 }, monday);
  const skip = changeReview(state, "oll-27", { skipped: true, hint: 0 }, monday + 1);
  assert.equal(skip.wrong, 1);
  assert.equal(skip.lastWrong, monday);
  assert.equal(skip.lastSkipped, monday + 1);
  assert.equal(skip.lastHint, 0);
});

test("timed solves honor penalty, DNF and trimmed averages without duplicate imports", () => {
  const base = { puzzle: "3x3x3", scramble: "R U", penalty: "ok" };
  const rows = [8000, 9000, 10000, 11000, 12000].map((ms, i) => ({ ...base, id: "r"+i, time: i+1, ms }));
  rows[1].penalty = "+2";
  rows[4].penalty = "DNF";
  const merged = mergeRecords(rows, [{ ...rows[1], ms: 5 }, { invalid: true }]);
  assert.equal(merged.length, 5);
  assert.equal(solveScore(rows[1]), 11000);
  assert.equal(averageOf(merged, 5), 32000 / 3);
  assert.equal(averageOf(merged, 12), null);
  rows[3].penalty = "DNF";
  assert.equal(averageOf(rows, 5), Infinity);
  assert.equal(inspectionPenalty(14999), "ok");
  assert.equal(inspectionPenalty(15000), "+2");
  assert.equal(inspectionPenalty(17000), "DNF");
  assert.equal(formatTime(65400), "1:05,40 s");
});
