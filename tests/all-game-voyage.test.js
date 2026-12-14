"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { CATALOG, validSnapshot } = require("../all-game.js");
const C = require("../all-game-campaign-core.js");
const V = require("../all-game-voyage.js");
const { validJSON } = require("../all-game-campaign-store.js");

const packs = new Map();
const load = name => {
  if (!packs.has(name)) packs.set(name, require("../all-game-" + name + ".js"));
  return packs.get(name);
};
const command = id => ({ type: "command", id });
const originalFor = entry => {
  const pack = load(entry.bundle), base = pack.games[entry.id];
  return { base, source: base.campaign || load("campaign-" + entry.bundle).games[entry.id], replay: pack.replays?.[entry.id] };
};
const keys = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "action", " ": "action" };

test("all 609 games have four additive missions and retain old progress and IDs", () => {
  for (const entry of CATALOG) {
    const { base, source } = originalFor(entry);
    const spec = V.extend(entry, source);
    const original = source.missions[0], [first, next, third, last] = spec.missions.slice(-V.stageCount);
    assert.equal(spec.contentVersion, C.voyageVersion(source.contentVersion), entry.id);
    assert.deepEqual(spec.missions.slice(0, -V.stageCount), source.missions, entry.id);
    assert.equal(spec.missions.length, source.missions.length + 4, entry.id);

    const progress = C.applyCompletion(source, original, null, { complete: true, score: 42, outcome: "won" }, 1);
    const restored = C.normalizeProgress(spec, JSON.parse(JSON.stringify(progress)));
    assert.deepEqual(restored.completed[original.id], progress.completed[original.id], entry.id);
    assert.equal(C.available(spec, first, restored), true, entry.id);
    assert.equal(C.available(spec, next, restored), false, entry.id);

    const launch = C.createEngine(spec, base, first.id, { progress: restored });
    const offered = launch.create();
    const pathA = launch.step(offered, command("story-voyage-harbor"));
    const pathB = launch.step(launch.create(), command("story-voyage-beacon"));
    assert.equal(pathA.voyage.phase, "play", entry.id);
    assert.equal(pathB.voyage.phase, "play", entry.id);
    assert.notEqual(launch.describe(pathA).summary, launch.describe(pathB).summary, entry.id);
    assert.ok(V.stateValid(pathB, first.id), entry.id);
    assert.ok(validSnapshot(pathB, entry.id) && validJSON(pathB), entry.id);
    for (const mission of [next, third, last]) {
      const engine = C.createEngine(spec, base, mission.id, { progress: restored });
      const snapshot = engine.create();
      assert.ok(V.stateValid(snapshot, mission.id) && validJSON(snapshot), entry.id + "/" + mission.id);
      assert.ok(engine.describe(snapshot).stats.some(stat => stat[0] === "Chặng"), entry.id);
    }
  }
});

function finishAtlasStage(engine, state, replay) {
  let inputs = 0;
  while (state.status === "playing" && inputs++ < 10000) {
    switch (state.voyage.phase) {
      case "between":
        state = engine.step(JSON.parse(JSON.stringify(state)), command("voyage-next-round"));
        break;
      case "play": {
        const move = replay({ ...state, score: state.voyage.roundScore });
        assert.ok(move, engine.id + " has a legal continuation");
        const timed = move.type === "tick" || move.type === "wait";
        const action = timed ? { type: "tick", held: {}, elapsed: .05 }
          : move.type === "key" ? { type: keys[move.key] || move.key } : move;
        state = engine.step(state, action, timed ? .05 : 0);
        break;
      }
      default:
        assert.fail(engine.id + " unexpectedly entered " + state.voyage.phase + ": " + engine.describe(state).summary);
    }
  }
  assert.equal(state.status, "won", engine.id);
  return state;
}

test("all 400 Atlas games finish both routes using native gameplay inputs", () => {
  const failures = [];
  let completed = 0;
  for (const entry of CATALOG.filter(game => game.release === "atlas")) {
    const { base, source, replay } = originalFor(entry), spec = V.extend(entry, source);
    for (const route of ["harbor", "beacon"]) {
      let progress = C.normalizeProgress(spec, null);
      for (const mission of spec.missions.slice(-V.stageCount)) {
        try {
          assert.ok(C.available(spec, mission, progress));
          const engine = C.createEngine(spec, base, mission.id, { progress });
          let state = engine.create();
          if (state.voyage.phase === "choose") state = engine.step(state, command("story-voyage-" + route));
          assert.equal(state.voyage.route, route);
          state = finishAtlasStage(engine, state, replay);
          assert.ok(state.score >= 0);
          assert.equal(state.voyage.round + 1, mission.setup.rounds);
          const result = C.outcome(spec, state, mission);
          assert.equal(result.complete, true);
          progress = C.applyCompletion(spec, mission, progress, result, 1);
          completed++;
        } catch (error) {
          failures.push(entry.id + "/" + route + "/" + mission.id + " " + error.message.split("\n")[0]);
          break;
        }
      }
    }
  }
  console.log(completed + " playable Atlas voyage missions completed across both routes");
  assert.deepEqual(failures, []);
  assert.equal(completed, 400 * 2 * V.stageCount);
});

test("a legacy memory journey plays linked rounds without losing the original checkpoint", () => {
  const entry = CATALOG.find(game => game.id === "memory"), { base, source } = originalFor(entry);
  const originalEngine = C.createEngine(source, base, source.missions[0].id);
  const savedOriginal = JSON.parse(JSON.stringify(originalEngine.create({ seed: 11 })));
  const spec = V.extend(entry, source), mission = spec.missions.at(-3);
  const engine = C.createEngine(spec, base, mission.id);
  let state = engine.create();
  assert.equal(state.voyage.phase, "play");
  for (let turn = 0; turn < 100 && state.status === "playing"; turn++) {
    if (state.voyage.phase === "between") {
      const restored = JSON.parse(JSON.stringify(state));
      assert.ok(V.stateValid(restored, mission.id) && validSnapshot(restored, entry.id));
      state = C.createEngine(spec, base, mission.id).step(restored, command("voyage-next-round"));
      continue;
    }
    while (state.previewRemaining > 0) state = engine.step(state, { type: "tick", held: {} }, .05);
    const shownOrder = /Thứ tự biểu tượng: ([^.]+)/.exec(engine.describe(state).summary)?.[1];
    const target = shownOrder?.split(" → ").map(Number)[state.matchedPairs];
    const first = state.board.findIndex(card => !card.matched && (target === undefined || card.face + 1 === target));
    const second = state.board.findIndex((card, i) => i !== first && !card.matched && card.face === state.board[first].face);
    assert.ok(first >= 0 && second >= 0);
    state = engine.step(state, { type: "cell", index: first });
    state = engine.step(state, { type: "cell", index: second });
  }
  assert.equal(state.status, "won");
  assert.equal(C.outcome(spec, state, mission).complete, true);
  const migrated = C.createEngine(spec, base, savedOriginal.campaign.mission).create({ seed: 11 });
  assert.deepEqual(migrated, { ...savedOriginal, campaign: { ...savedOriginal.campaign, contentVersion: spec.contentVersion } });
});

test("retry consumes the shared reserve and a lost finale never completes a racing season", () => {
  const entry = CATALOG.find(game => game.id === "atlas-race-tidal-sprint"), { base, source } = originalFor(entry);
  const spec = V.extend(entry, source), mission = spec.missions.at(-3), engine = C.createEngine(spec, base, mission.id);
  let state = engine.create();
  const bad = current => engine.step({ ...current, timeLeft: 0 }, command("throttle"));
  for (let i = 2; i >= 0; i--) {
    assert.equal(state.voyage.reserves, i);
    state = bad(state);
    if (i > 0) {
      assert.equal(state.voyage.phase, "retry");
      assert.equal(state.voyage.round, 0);
      assert.ok(validSnapshot(state, entry.id));
      state = engine.step(JSON.parse(JSON.stringify(state)), command("voyage-retry-round"));
    }
  }
  assert.equal(state.status, "lost");
  assert.equal(C.outcome(spec, state, mission).complete, false);
});
