(function (scope) {
  "use strict";

  function stagesFor(group, game) {
    const stages = group.stages(game);
    const minimum = group.modeCount ? 3 : 5;
    if (!Array.isArray(stages) || stages.length < minimum ||
        stages.some(stage => !stage.title || !stage.objective)) {
      throw new Error(game.id + " chưa đủ màn hoặc chế độ có mục tiêu.");
    }
    return stages;
  }

  const categories = [
    "Phản xạ", "Hành động", "Phiêu lưu", "Hành động", "Phiêu lưu",
    "Chiến thuật", "Phiêu lưu", "Trí tuệ", "Chiến thuật", "Chiến thuật",
    "Chiến thuật", "Quản lý", "Thiết kế", "Logic", "Ngôn ngữ",
    "Trí tuệ", "Chiến thuật", "Chiến thuật", "Đua xe", "Thể thao",
    "Âm nhạc", "Mô phỏng", "Giáo dục", "Hợp tác", "Sáng tạo"
  ];
  const accents = ["#5de3e2", "#a998ff", "#ff9f92", "#ffda85", "#77e9b8", "#8dbaff"];

  function createGame(group, game, stages) {
    const stageAt = state => stages[state.atlasStage];
    const playable = {
      id: game.id,
      realtime: Boolean(game.realtime ?? group.realtime),
      create(options = {}) {
        const requested = Number.isInteger(options.atlasStage) ? options.atlasStage : 0;
        const index = Math.max(0, Math.min(stages.length - 1, requested));
        const state = group.create(game, stages[index], options);
        return {
          status: "playing", score: 0, ...state, id: game.id,
          difficulty: options.difficulty || "normal", level: index + 1, atlasStage: index
        };
      },
      step(state, action, dt = 0) {
        if (state.status !== "playing") return state;
        return group.step(state, action, dt, game, stageAt(state)) || state;
      },
      describe(state) {
        const stage = stageAt(state);
        return { summary: stage.objective, ...group.describe(state, game, stage) };
      },
      draw(ctx, state, options) {
        group.draw?.(ctx, state, options, game, stageAt(state));
      }
    };
    const chapters = group.modeCount
      ? [{ id: "modes", title: "Chọn chế độ", summary: "Mỗi chế độ có mục tiêu và kỷ lục riêng." }]
      : [
          { id: "opening", title: "Làm quen", summary: game.description },
          { id: "challenge", title: "Thử thách", summary: game.decision }
        ];
    const missions = stages.map((stage, index) => ({
      id: (group.modeCount ? "mode-" : "stage-") + (index + 1),
      chapter: group.modeCount ? "modes" : index < 2 ? "opening" : "challenge",
      title: stage.title, objective: stage.objective,
      mechanicIntroduced: stage.mechanic || (index === 0 ? game.loop : stage.objective),
      hintSteps: [stage.hint || game.loop, game.decision],
      setup: { index },
      ...(group.modeCount ? { prerequisites: [] } : {})
    }));
    const campaign = {
      id: game.id, contentVersion: 1, model: group.modeCount ? "atlas-modes" : "atlas-stages",
      chapters, missions,
      createEngine(_base, mission) {
        return { ...playable, create: options => playable.create({ ...options, atlasStage: mission.setup.index }) };
      }
    };
    return Object.freeze({ ...playable, campaign });
  }

  function pack(bundle, groups) {
    const catalog = [], designs = [], games = Object.create(null), replays = Object.create(null);
    for (const group of groups) {
      if (!Number.isInteger(group.number) || group.number < 1 || group.number > categories.length ||
          group.games.length !== 16) throw new Error("Mỗi nhóm Atlas cần 16 game.");
      for (const [index, game] of group.games.entries()) {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(game.id) || games[game.id]) {
          throw new Error("ID game Atlas sai hoặc trùng: " + game.id);
        }
        const stages = stagesFor(group, game);
        const model = game.model || group.model;
        const renderer = game.renderer || group.renderer || "2D";
        games[game.id] = createGame(group, game, stages);
        replays[game.id] = state => group.replay(state, game, stages[state.atlasStage]);
        catalog.push(Object.freeze({
          id: game.id, title: game.title, description: game.description, controls: game.controls || group.controls,
          bundle, category: categories[group.number - 1], genre: group.label, genreNumber: group.number,
          wave: Math.floor(((group.number - 1) * 16 + index) / 40) + 1,
          theme: game.theme || group.theme, art: game.art || group.art || group.number,
          accent: game.accent || group.accent || accents[(group.number - 1) % accents.length],
          route: "/all-game/" + game.id, release: "atlas", isNew: true,
          mechanic: game.loop, tags: [group.label, game.decision],
          length: group.modeCount ? stages.length + " chế độ" : stages.length + " màn",
          duration: game.duration || group.duration || "",
          players: game.players || group.players || "",
          input: game.input || group.input || (games[game.id].realtime ? "hybrid" : "board"),
          realtime: games[game.id].realtime, boardNavigation: game.boardNavigation ?? group.boardNavigation ?? true,
          journey: { model, contentVersion: 1, missions: stages.length, chapters: games[game.id].campaign.chapters.length, renderer, modes: Boolean(group.modeCount) }
        }));
        designs.push({
          id: game.id, title: game.title, genre: group.label, genreNumber: group.number,
          goal: game.description, loop: game.loop, decision: game.decision,
          success: game.success, fail: game.fail, closest: game.closest, difference: game.difference,
          stages: stages.length, rules: game.rules || {}, modes: Boolean(group.modeCount)
        });
      }
    }
    return Object.freeze({ catalog: Object.freeze(catalog), designs: Object.freeze(designs), games: Object.freeze(games), replays: Object.freeze(replays) });
  }

  const api = Object.freeze({ pack });
  if (typeof module === "object" && module.exports) module.exports = api;
  scope.HHAllGameAtlasCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
