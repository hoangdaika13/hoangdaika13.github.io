(function (scope) {
  "use strict";

  const C = scope.HHAllGameCampaignCore || (typeof require === "function" ? require("./all-game-campaign-core.js") : null);
  const CHAPTER = "return-voyage";
  const ROUTE_FLAG = "voyage-route";
  const routes = Object.freeze({
    harbor: { title: "Đi qua các trạm", detail: "Có thêm một lượt thử lại ở đoạn nối." },
    beacon: { title: "Lần theo đèn hiệu", detail: "Vào chặng khó sớm hơn và đổi thứ tự các điểm đến." }
  });

  // Titles, stakes and conclusions belong to the game’s genre. The evidence
  // and objectives in each round come from that individual game’s engine.
  const atlasStories = [
    ["Đường truyền dưới mưa", "Điều phối viên", "Một tín hiệu lạ xuất hiện giữa những chuỗi vốn ổn định.", "Theo vệt sáng về nguồn trước khi hai trạm mất liên lạc.", "Hai trạm lại dùng chung một nhịp."],
    ["Đường cao phía sau mây", "Người giữ bản đồ", "Các bậc thấp khuất sau một đợt sương.", "Thăm từng mốc ở đường cao để người đi sau có lối an toàn.", "Dấu mốc cuối được treo trên lối vượt qua mây."],
    ["Lối về sau cánh cửa", "Người dẫn đường", "Dấu vết dừng ngay trước khu vực từng bị phong tỏa.", "Mở các lối còn lại và tìm người biết vì sao cánh cửa đã đóng.", "Lối trở về mở cả từ hai phía."],
    ["Vòng đấu dưới đèn mới", "Trọng tài", "Hai đối thủ xin đổi địa điểm trước lúc trận cuối bắt đầu.", "Đọc lại thế đứng của đối thủ qua từng sân.", "Hai bên bắt tay khi bảng điểm được công bố."],
    ["Dấu phấn giữa những ngã rẽ", "Người vẽ mê cung", "Một dấu phấn từ chuyến trước dẫn vào nhánh chưa đánh dấu.", "Lần theo các lối còn lại để mở đường quay về.", "Tấm bản đồ mới có đủ đường đi và đường trở lại."],
    ["Đêm giữ mái nhà", "Người trực trạm", "Gió đổi hướng sau khi các nhóm đã chia hết đồ dự trữ.", "Giữ từng trạm hoạt động đến khi lực lượng hỗ trợ tới.", "Chuyến hàng đầu tiên đến khi đèn trạm còn sáng."],
    ["Lời hẹn sau chuyến đi", "Người chép chuyện", "Một người từng giúp đoàn gửi lại lời nhắn trước lúc trời tối.", "Chọn người đi cùng và giữ lời hẹn ở từng điểm dừng.", "Lời nhắn được trả lời ở đúng nơi nó bắt đầu."],
    ["Bằng chứng đến muộn", "Người giữ hồ sơ", "Một lời khai mới làm đảo thứ tự các sự kiện đã ghi.", "Đối chiếu dấu vết theo hai hướng trước khi mở lại hồ sơ.", "Lời khai cuối được nối với đúng vật chứng."],
    ["Ca trực ở ngã ba", "Chỉ huy đội", "Một đường tiếp cận bị khóa khi các đội đã vào vị trí.", "Dùng từng lượt để nối lại đường hỗ trợ và đưa đội rời trạm.", "Các đội hội đủ trước khi đóng ca."],
    ["Tuyến chi viện thứ hai", "Điều phối chiến trường", "Tín hiệu từ hai mặt trận đến lệch nhau một nhịp.", "Giữ lực lượng cơ động cho thời điểm cả hai tuyến cần hỗ trợ.", "Tuyến chi viện chạy thông qua các mốc đã giữ."],
    ["Phòng tuyến khi trời sáng", "Đội trưởng gác", "Đợt cuối đổi đường sau khi các chốt đã vào ca.", "Điều chỉnh từng lớp phòng thủ theo hướng tiến thực tế.", "Chuông đổi ca vang khi điểm cuối còn nguyên."],
    ["Phiên chợ mở lại", "Quản lý xưởng", "Những đơn đến muộn mang theo yêu cầu khác hẳn sổ cũ.", "Sắp xếp nguyên liệu và nhịp làm việc để kịp phiên chợ.", "Mẻ cuối được giao ngay trước giờ mở cửa."],
    ["Khu phố bên đường mới", "Kỹ sư quy hoạch", "Khu bên kia cần nối với đường đã xây nhưng nền đất vừa thay đổi.", "Thử từng cấu hình rồi giữ phương án vượt qua các lần kiểm định.", "Cư dân qua lối mới bằng công trình đã được thử tải."],
    ["Thí nghiệm ngoài bản vẽ", "Kỹ thuật viên", "Mẫu đầu đúng trên giấy nhưng gặp một điều kiện bất ngờ khi lắp.", "Dùng kết quả từng phép thử để xác định nguyên nhân.", "Bản vẽ cuối khớp với thứ đã quan sát trên bàn thử."],
    ["Bản nháp trước giờ in", "Biên tập viên", "Một trang quan trọng vừa được gửi tới sát giờ chốt nội dung.", "Kiểm tra từng chi tiết rồi ghép lại phần thông tin còn thiếu.", "Bản in ra mang theo lời giải thích cho những lựa chọn khó."],
    ["Bộ sưu tập thất lạc", "Người giữ hiện vật", "Các mảnh của một bộ sưu tập nằm lẫn trong hai ngăn.", "Ghi đúng dấu hiệu trước khi đổi ngăn và ghép lại chuỗi.", "Các mảnh tìm được trở về đúng vị trí trưng bày."],
    ["Ván cờ đổi thế", "Thư ký bàn đấu", "Một nước đi bỏ lỡ được phát hiện trong biên bản cũ.", "Giải lại các thế trận theo hai cách chuẩn bị khác nhau.", "Hai phía tìm được lời đáp cho thế cờ dở dang."],
    ["Những lá bài cuối đường", "Người trao bài", "Bộ bài đi qua trạm mới với số lá hữu ích ít hơn dự kiến.", "Giữ lựa chọn có thể nối sang vòng sau và thử lại khi ghép sai.", "Tay bài cuối hoàn thành chuỗi đã bắt đầu ở trạm đầu."],
    ["Đèn đích trên đường xa", "Điều phối đường đua", "Mặt đường phía trước đổi độ bám trong lúc đội đang gom xe.", "Chọn tuyến theo dõi riêng rồi đưa xe qua các đoạn đến đích.", "Đèn đích sáng khi chặng cuối còn đủ nhiên liệu."],
    ["Buổi thi đấu sau giờ tập", "Huấn luyện viên", "Sân thi đổi hướng gió ngay trước lượt đầu.", "Giữ nhịp thi đấu qua các thử thách cần cách chuẩn bị khác nhau.", "Đội thu lại cả bảng điểm và kinh nghiệm cho lượt sau."],
    ["Khúc nhạc trước giờ diễn", "Người giữ nhịp", "Một đoạn chuyển chưa khớp giữa hai bè.", "Đọc tín hiệu trong từng phần và ghép lại qua lần tổng duyệt.", "Hai bè vào cùng lúc ở nốt chuyển cuối."],
    ["Ca trực qua nửa đêm", "Điều phối ca", "Bảng ca có thêm một việc khi các trạm đã chạy đúng lịch.", "Đưa phương tiện đến đúng điểm và bàn giao từng đầu việc.", "Ca sáng nhận đủ phương tiện và hồ sơ vận hành."],
    ["Mẫu đo thứ hai", "Người phụ trách phòng thử", "Kết quả mới khiến dự đoán ban đầu cần kiểm tra lại.", "Thay đúng một điều kiện rồi theo dõi kết quả ở các chặng.", "Lần đo cuối giải thích được chỗ khác với dự đoán."],
    ["Cùng về một trạm", "Bạn cùng đội", "Hai người nhận hai nửa khác nhau của cùng một hướng dẫn.", "Bàn giao đúng lúc để cả hai có thể hoàn thành phần còn lại.", "Hai nửa hướng dẫn được ghép ở vạch cuối."],
    ["Góc nhỏ mở cửa", "Chủ xưởng", "Không gian đã sẵn đồ nhưng còn thiếu cách sắp xếp dùng được.", "Thử trong các điều kiện khác nhau trước khi chọn bản trưng bày.", "Người đầu tiên ghé qua có thể dùng món đồ vừa hoàn thành."]
  ];
  const legacyProfiles = {
    action: 3, puzzle: 14, board: 17, learning: 23, season: 20, music: 21, creative: 25, strategy: 9, story: 7, coop: 24
  };
  const themeByProfile = [
    "space", "alpine", "temple", "stadium", "temple", "alpine", "forest", "city", "river", "city",
    "solar", "cafe", "garden", "workshop", "workshop", "temple", "garden", "cafe", "alpine", "stadium",
    "city", "city", "sea", "river", "garden"
  ];
  const stages = [
    { id: "voyage-signal", title: "Tín hiệu đầu tiên", rounds: 1, reserves: 1, note: "Chọn tuyến. Lựa chọn này quyết định các chặng bạn sẽ gặp tiếp theo." },
    { id: "voyage-crossing", title: "Hai điểm dừng", rounds: 2, reserves: 1, note: "Hoàn thành hai chặng liên tiếp. Số lượt thử lại được dùng chung." },
    { id: "voyage-turn", title: "Đổi kế hoạch", rounds: 2, reserves: 1, note: "Chuyển sang một chuỗi thử thách khác và mang kết quả về điểm hẹn." },
    { id: "voyage-finale", title: "Chuyến trở về", rounds: 3, reserves: 0, note: "Vượt ba chặng trong cùng một lượt để mở hồi kết của tuyến đã chọn." }
  ];
  if (stages.length !== C.VOYAGE_MISSIONS) throw new Error("Số màn của chương mới không khớp.");
  const stageById = new Map(stages.map((stage, index) => [stage.id, { ...stage, index }]));
  const choicePrefix = "story-voyage-";
  const phases = new Set(["choose", "play", "between", "retry", "won", "lost"]);

  function profileFor(entry, source) {
    const number = entry.genreNumber || legacyProfiles[source.model] || 3;
    const [title, speaker, opening, middle, closing] = atlasStories[number - 1];
    return { title, speaker, opening, middle, closing, theme: themeByProfile[number - 1] };
  }

  function itinerary(source, entry, stage, route) {
    const count = source.missions.length;
    const pivot = 1 + C.hash(entry.id + ":voyage") % Math.max(1, Math.floor((count - 1) / 2));
    const middle = Math.floor((count - 1) / 2);
    const late = count - 1;
    const after = Math.min(late, Math.max(middle + 1, late - 1));
    const planned = route === "beacon"
      ? [[after], [late, pivot], [0, late], [middle, late, 0]]
      : [[0], [pivot, late], [late, middle], [late, 0, middle]];
    return planned[stage.index].map(index => source.missions[index]);
  }

  function stateValid(state, missionId) {
    const voyage = state?.voyage, stage = stageById.get(missionId);
    if (!stage || voyage?.version !== 1 || voyage.id !== missionId) return false;
    if (!Object.hasOwn(routes, voyage.route) || !phases.has(voyage.phase)) return false;
    if (!Number.isInteger(voyage.round) || voyage.round < 0 || voyage.round >= stage.rounds) return false;
    if (!Number.isInteger(voyage.reserves) || voyage.reserves < 0 || voyage.reserves > 2) return false;
    return ["playing", "won", "lost"].includes(voyage.nativeStatus) &&
      Number.isFinite(voyage.roundScore) && Number.isFinite(voyage.total) &&
      voyage.flags !== null && typeof voyage.flags === "object" && !Array.isArray(voyage.flags);
  }

  function makeEngine(source, base, entry, mission, context, profile) {
    const stage = stageById.get(mission.id), progress = C.normalizeProgress(source, context.progress);
    const plans = new Map(Object.keys(routes).map(route => [route, itinerary(source, entry, stage, route)]));
    const stored = progress.flags[ROUTE_FLAG];
    const defaultRoute = Object.hasOwn(routes, stored) ? stored : "harbor";
    let cachedSource, cachedFlags, cachedEngine;
    function roundFor(voyage) {
      return plans.get(voyage.route)[voyage.round];
    }
    function roundEngine(voyage) {
      const round = roundFor(voyage);
      if (cachedSource !== round || cachedFlags !== voyage.flags) {
        cachedSource = round;
        cachedFlags = voyage.flags;
        cachedEngine = C.createEngine(source, base, round.id, {
          progress: { ...progress, flags: { ...progress.flags, ...voyage.flags } }
        });
      }
      return cachedEngine;
    }
    function nativeState(state, voyage) {
      const { voyage: ignoredVoyage, campaign: ignoredCampaign, ...native } = state;
      const round = roundFor(voyage);
      return {
        ...native, status: voyage.nativeStatus, score: voyage.roundScore, result: voyage.nativeResult,
        campaign: { version: C.VERSION, gameId: source.id, mission: round.id, chapter: round.chapter, contentVersion: source.contentVersion || 1 }
      };
    }
    function layer(native, voyage) {
      return {
        ...native,
        status: voyage.phase === "won" || voyage.phase === "lost" ? voyage.phase : "playing",
        result: voyage.phase === "play" ? native.result ?? null : null,
        score: voyage.total + (voyage.phase === "play" ? Number(native.score) || 0 : 0),
        voyage: { ...voyage, nativeStatus: native.status, nativeResult: native.result ?? null, roundScore: Number(native.score) || 0 }
      };
    }
    function initialize(voyage) {
      const native = roundEngine(voyage).create({ difficulty: "normal" });
      return layer(native, voyage);
    }
    function budget(route) {
      return stage.reserves + Number(stage.index === 1 && route === "harbor");
    }
    function startRoute(voyage, route) {
      return initialize({ ...voyage, route, phase: "play", reserves: budget(route) });
    }
    function advance(voyage) {
      return initialize({ ...voyage, round: voyage.round + 1, phase: "play" });
    }
    function resolveRound(native, voyage) {
      if (native.status === "playing") return layer(native, voyage);
      const result = C.outcome(source, native, roundFor(voyage));
      if (result.complete) {
        const roundProgress = { ...progress, flags: { ...progress.flags, ...voyage.flags } };
        const flags = C.applyCompletion(source, roundFor(voyage), roundProgress, result, 0).flags;
        return layer(native, {
          ...voyage, flags, total: voyage.total + Math.max(0, Number(result.score) || 0),
          phase: voyage.round + 1 === stage.rounds ? "won" : "between"
        });
      }
      return layer(native, { ...voyage, phase: voyage.reserves > 0 ? "retry" : "lost" });
    }
    function ending(route) {
      return profile.closing + (route === "harbor"
        ? " Các trạm giữ lại bản ghi để dùng trong lần sau."
        : " Đường theo đèn hiệu được bổ sung vào bản đồ.");
    }

    return {
      realtime: base.realtime,
      create() {
        return initialize({
          id: mission.id, version: 1, route: defaultRoute, round: 0, total: 0, flags: {},
          reserves: budget(defaultRoute), phase: stage.index === 0 ? "choose" : "play"
        });
      },
      step(state, action, elapsed) {
        const voyage = state.voyage;
        const command = action.type === "command" ? action.id : "";
        if (voyage.phase === "choose") {
          const picked = command.startsWith(choicePrefix) ? command.slice(choicePrefix.length) : "";
          return Object.hasOwn(routes, picked) ? startRoute(voyage, picked) : state;
        }
        if (voyage.phase === "between") return command === "voyage-next-round" ? advance(voyage) : state;
        if (voyage.phase === "retry") {
          return command === "voyage-retry-round" ? initialize({ ...voyage, reserves: voyage.reserves - 1, phase: "play" }) : state;
        }
        if (voyage.phase !== "play") return state;
        const native = roundEngine(voyage).step(nativeState(state, voyage), action, elapsed);
        return resolveRound(native, voyage);
      },
      describe(state) {
        const voyage = state.voyage, round = roundFor(voyage);
        const description = roundEngine(voyage).describe(nativeState(state, voyage));
        const route = routes[voyage.route];
        const progressLabel = "Chặng " + (voyage.round + 1) + "/" + stage.rounds;
        const stats = [["Chặng", (voyage.round + 1) + "/" + stage.rounds], ["Thử lại còn", voyage.reserves], ...(description.stats || [])];
        const summary = progressLabel + " · " + round.title;
        if (voyage.phase === "play") {
          const original = description.story;
          return {
            ...description, stats, summary: summary + " · " + (description.summary || round.objective),
            story: {
              ...original, speaker: original?.speaker || profile.speaker,
              text: original?.text || (voyage.round === 0 ? profile.middle : round.objective),
              summary: original?.summary || route.title + " · " + round.objective
            }
          };
        }
        const paused = {
          ...description, stats, textInput: null, actions: [], touchControls: false, needsFrame: false
        };
        if (voyage.phase === "choose") {
          return {
            ...paused, summary: stage.note,
            story: {
              speaker: profile.speaker, text: profile.opening,
              choices: Object.entries(routes).map(([id, option]) => ({ id: "voyage-" + id, label: option.title + " · " + option.detail }))
            }
          };
        }
        if (voyage.phase === "between") {
          const next = plans.get(voyage.route)[voyage.round + 1];
          return {
            ...paused, summary: "Đã xong " + round.title + ". Sắp tới " + next.title + ".",
            story: { speaker: profile.speaker, text: next.objective, summary: "Bạn có thể tạm dừng tại đây." },
            actions: [{ id: "voyage-next-round", label: "Sang chặng tiếp", key: "Enter" }]
          };
        }
        if (voyage.phase === "retry") {
          return {
            ...paused, summary: description.summary || "Chặng này chưa đạt mục tiêu.",
            story: { speaker: profile.speaker, text: "Thử lại chặng này với một lượt dự phòng.", summary },
            actions: [{ id: "voyage-retry-round", label: "Thử lại chặng", key: "Enter" }]
          };
        }
        return {
          ...paused, summary: voyage.phase === "won" ? ending(voyage.route) : "Hết lượt thử lại. Bạn có thể chơi lại nhiệm vụ.",
          story: { speaker: profile.speaker, text: voyage.phase === "won" ? ending(voyage.route) : description.summary, summary: route.title }
        };
      },
      draw(ctx, state, options) {
        roundEngine(state.voyage).draw(ctx, nativeState(state, state.voyage), options);
      }
    };
  }

  function extend(entry, source) {
    const profile = profileFor(entry, source);
    const chapter = { id: CHAPTER, title: profile.title, summary: profile.opening + " " + profile.middle, theme: profile.theme };
    const missions = stages.map((stage, index) => ({
      id: stage.id, chapter: CHAPTER, title: stage.title, objective: stage.note,
      mechanicIntroduced: stage.note, hintSteps: [stage.note, entry.controls],
      setup: { rounds: stage.rounds }, prerequisites: index ? [stages[index - 1].id] : []
    }));
    return C.defineSpec({
      ...source, contentVersion: C.voyageVersion(source.contentVersion || 1),
      previousContentVersion: source.contentVersion || 1,
      chapters: [...source.chapters, chapter], missions: [...source.missions, ...missions],
      createEngine(base, mission, context) {
        return mission.chapter === CHAPTER
          ? makeEngine(source, base, entry, mission, context, profile)
          : source.createEngine(base, mission, context);
      },
      complete(state, mission) {
        if (mission.chapter !== CHAPTER) return source.complete?.(state, mission);
        if (state.status !== "won") return { complete: false };
        const finale = mission.id === stages[stages.length - 1].id;
        return {
          complete: true, outcome: "won", score: Number(state.score) || 0,
          flags: { [ROUTE_FLAG]: state.voyage.route, ...(finale ? { "voyage-finale": state.voyage.route } : {}) }
        };
      }
    });
  }

  const api = Object.freeze({ CHAPTER, stageCount: stages.length, extend, stateValid });
  scope.HHAllGameVoyage = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
