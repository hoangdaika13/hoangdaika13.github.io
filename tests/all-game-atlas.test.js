"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { CATALOG, validSnapshot } = require("../all-game.js");
const campaign = require("../all-game-campaign-core.js");
const { validJSON } = require("../all-game-campaign-store.js");

const packs = Object.fromEntries(["motion", "strategy", "play"].map(name => {
  const bundle = "atlas-" + name;
  return [bundle, require("../all-game-" + bundle + ".js")];
}));
const atlas = CATALOG.filter(game => game.release === "atlas");
const keyActions = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "action", " ": "action" };

test("400 Atlas games have distinct routes, original titles and 10 waves of 40", () => {
  assert.equal(atlas.length, 400);
  const rounds = Map.groupBy(atlas, game => game.wave);
  const genres = Map.groupBy(atlas, game => game.genreNumber);
  assert.equal(rounds.size, 10);
  assert.equal(genres.size, 25);
  for (const games of rounds.values()) assert.equal(games.length, 40);
  for (const games of genres.values()) assert.equal(games.length, 16);
  assert.equal(new Set(CATALOG.map(game => game.route)).size, 609);
  assert.equal(new Set(atlas.map(game => game.title)).size, 400);
  const draft = fs.readFileSync(path.join(__dirname, "../docs/ALL_GAME_ATLAS_DESIGN.md"), "utf8");
  assert.equal(draft.split("\n").filter(line => /\| \d+ \|/.test(line)).length, 400);
});

test("all authored Atlas stages reach a result by applying ordinary game inputs", () => {
  const failures = [];
  let checked = 0;
  for (const game of atlas) {
    const pack = packs[game.bundle], base = pack.games[game.id], spec = base.campaign;
    assert.ok(campaign.validateSpec(spec).ok, game.id);
    const openingStates = new Set();
    for (const mission of spec.missions) {
      try {
        const engine = campaign.createEngine(spec, base, mission.id);
        let state = engine.create({ seed: 2363, difficulty: "normal" });
        const { atlasStage, level, campaign: campaignState, ...initialConditions } = state;
        const layout = JSON.stringify(initialConditions);
        assert.ok(!openingStates.has(layout), game.id + " has repeated stage conditions");
        openingStates.add(layout);
        assert.ok(validSnapshot(state, game.id), game.id + " can resume");
        let inputs = 0;
        for (let i = 0; i < 2500 && state.status === "playing"; i++) {
          const move = pack.replays[game.id](state);
          assert.ok(move, "No legal input was proposed");
          if (move.type === "tick" || move.type === "wait") {
            state = engine.step(state, { type: "tick", held: {}, elapsed: .05 }, .05);
          } else {
            const before = JSON.stringify(state);
            const action = move.type === "key" ? { type: keyActions[move.key] || move.key } : move;
            state = engine.step(state, action, 0);
            assert.notEqual(JSON.stringify(state), before, "Input did not change the simulation " + JSON.stringify(move));
            inputs++;
          }
        }
        assert.equal(state.status, "won", state.message || "Unfinished or lost");
        assert.ok(inputs > 0);
        assert.equal(campaign.outcome(spec, state, mission).complete, true);
        assert.ok(validJSON(state));
        checked++;
      } catch (error) { failures.push(game.id + "/" + mission.id + " " + error.message.split("\n")[0]); }
    }
  }
  console.log(checked + " Atlas stages completed through game inputs");
  assert.deepEqual(failures, []);
});

test("the RPG route choice changes the encounter and carries supplies to the next stage", () => {
  const pack = packs["atlas-motion"], base = pack.games["party-river"], spec = base.campaign;
  const [first, next] = spec.missions, seed = 2363;
  const engine = campaign.createEngine(spec, base, first.id);
  const depart = route => engine.step(engine.create({ seed }), { type: "command", id: route });
  const ally = depart("ally"), shortcut = depart("short");
  assert.notEqual(ally.encounters[0], shortcut.encounters[0]);
  assert.ok(shortcut.health < ally.health);
  const nextState = state => {
    for (let i = 0; i < 16 && state.status === "playing"; i++) {
      state = engine.step(state, pack.replays[base.id](state));
    }
    assert.equal(state.status, "won", state.message);
    const progress = campaign.applyCompletion(spec, first, null, campaign.outcome(spec, state, first));
    return campaign.createEngine(spec, base, next.id, { progress }).create({ seed });
  };
  const afterAlly = nextState(ally), afterShortcut = nextState(shortcut);
  assert.equal(afterAlly.trust, afterShortcut.trust + 2);
  assert.equal(afterShortcut.gear, afterAlly.gear + 2);
});

test("every new thumbnail is a distinct local WebP", () => {
  const previews = new Set();
  for (const game of atlas) {
    const bytes = fs.readFileSync(path.join(__dirname, "../assets/all-game/atlas", game.id + ".webp"));
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    assert.ok(bytes.length < 100000, game.id + " thumbnail budget");
    previews.add(crypto.createHash("sha256").update(bytes).digest("hex"));
  }
  assert.equal(previews.size, 400);
});
