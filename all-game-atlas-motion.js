
(function (scope) {
  'use strict';

  const Atlas = scope.HHAllGameAtlasCore || (typeof require === 'function' ? require('./all-game-atlas-core.js') : null);
  const Studio = scope.HHAllGameStudio || (typeof require === 'function' ? require('./all-game-studio-core.js') : null);
  const { W, H, hash, random, shuffle, circle, rect, line, poly, text, panel, gem, unit, scene, bar, clamp, layout, at, path, neighbors } = Studio;
  const colors = ['#71e4ff', '#ffbb83', '#92f1ab', '#d8a5ff', '#ffd66d', '#ffa6c9'];
  const command = id => ({ type: 'command', id });
  const button = (id, label, key, disabled = false) => ({ id, label, key, disabled });
  const actionId = a => a.type === 'command' ? a.id : a.type;
  const indexedAction = (a, prefix, limit) => {
    if (a.type === 'cell') return Number.isInteger(a.index) && a.index >= 0 && a.index < limit ? a.index : -1;
    if (a.type !== 'command' || !a.id?.startsWith(prefix)) return -1;
    const index = Number(a.id.slice(prefix.length));
    return Number.isInteger(index) && index >= 0 && index < limit ? index : -1;
  };
  const entropy = (game, stage, seed) => hash([game.id, stage.title, seed ?? 1].join('/'));
  const roll = (s, n) => Math.floor(random(s) * n);
  const won = (s, message) => { s.status = 'won'; s.score += 500; s.message = message; };
  const lost = (s, message) => { s.status = 'lost'; s.message = message; };
  const record = (s, message = '') => { s.moves++; s.message = message; };
  const difficultyDelta = mode => mode === 'hard' ? 1 : mode === 'easy' ? -1 : 0;
  const entries = (rows, unpack) => rows.map(unpack);
  const makeEntry = (id, title, description, loop, decision, success, fail, closest, difference, rules, extra = {}) =>
    ({ id, title, description, loop, decision, success, fail, closest, difference, rules, ...extra });
  function makeStages(name, targets) {
    return targets.map(([title, objective, setup], index) => ({ title: title + ' · ' + name, objective, index, ...setup }));
  }
  function colorFor(game) { return colors[hash(game.id) % colors.length]; }
  function boardCell(index, label, value, selected = false, disabled = false, color) {
    return { index, text: value, label, pressed: selected, disabled, ...(color ? { background: color } : {}) };
  }
  function frame(ctx, s, opt, game, label, footer) {
    scene(ctx, s, opt);
    rect(ctx, 12, 12, W - 24, H - 24, '#10182e35', colorFor(game) + '65', 19);
    rect(ctx, 23, 19, W - 46, 29, '#111b35d9', '#e0eeff1d', 8);
    text(ctx, label, 36, 33, 18, '#f3f7ff', 'left', W - 72);
    if (footer) text(ctx, footer, 30, H - 19, 16, '#d0e5ff', 'left', W - 60);
  }

  // Three rounds of signal reading. Each ruleset computes a different signal
  // from current values, previous gates or a finite resource.
  const arcadeRules = {
    phase(s, n) { return ['Cổng cùng pha với tín hiệu ' + n + '.', n, ['Pha 0', 'Pha 1', 'Pha 2']]; },
    mirror(s, n) { return ['Tia chạm gương ở vị trí ' + (n + 1) + '. Chọn vị trí đối xứng.', 2 - n, ['Trái', 'Giữa', 'Phải']]; },
    load(s, n) { return ['Kiện ' + (n + 2) + ' kg. Chọn giàn nhỏ nhất tải được kiện.', n, ['Tải 2 kg', 'Tải 3 kg', 'Tải 4 kg']]; },
    compass(s, n) { return ['Đèn nằm bên ' + ['trái', 'giữa', 'phải'][n] + '. Gió thổi sang phải 1 khoang, vòng từ cuối về đầu.', (n + 1) % 3, ['Trái', 'Giữa', 'Phải']]; },
    reserve(s, n) { const charge = 2 - s.progress % 3; return ['Pin còn ' + charge + ' vạch. Xung cần ' + n + '; đủ thì trả đúng, thiếu thì sạc.', charge < n ? 2 : n === 0 ? 0 : 1, ['Giữ pin', 'Phóng xung', 'Sạc pin']]; },
    parity(s, n) { const count = (n + s.moves) % 7; return ['Máy đo ghi ' + count + ' xung. Phân luồng riêng tín hiệu 0.', count === 0 ? 2 : count % 2, ['Số chẵn', 'Số lẻ', 'Không xung']]; },
    echo(s, n) { return ['Bộ đệm giữ cổng ' + (s.last + 1) + '. Lưu tín hiệu mới ' + (n + 1) + ' sau khi nhắc lại cổng đang giữ.', s.last, ['Cổng 1', 'Cổng 2', 'Cổng 3']]; },
    pulse(s, n) { const step = s.progress % 2 ? 2 : 1; return ['Bắt đầu ở ' + (n + 1) + ', nhảy thêm ' + step + ' ô theo vòng ba.', (n + step) % 3, ['Ô 1', 'Ô 2', 'Ô 3']]; },
    thermal(s, n) { const value = 4 + n * 6; return ['Mẫu đang ở ' + value + ' °C. Giữ trong khoảng 8–12 °C.', n, ['Hâm', 'Giữ', 'Làm mát']]; },
    fuse(s, n) { return ['Hai tải là ' + n + ' và ' + s.last + ' đơn vị. Chọn bộ gộp theo tổng nhỏ hơn 2, bằng 2 hoặc lớn hơn 2.', Math.sign(n + s.last - 2) + 1, ['Nhỏ hơn 2', 'Bằng 2', 'Lớn hơn 2']]; },
    beat(s, n) { return ['Nhịp hiện tại ' + (n + 1) + '. Phát đáp ngay trước nó trong vòng 1 → 2 → 3.', (n + 2) % 3, ['Nốt 1', 'Nốt 2', 'Nốt 3']]; },
    delta(s, n) { return ['Mức trước ' + s.last + ', mức hiện tại ' + n + '. So sánh mức hiện tại.', Math.sign(n - s.last) + 1, ['Giảm', 'Giữ nguyên', 'Tăng']]; },
    blackout(s, n) { return ['Hai cổng bị tắt là ' + (n + 1) + ' và ' + ((n + 1) % 3 + 1) + '. Chọn cổng còn hoạt động.', (n + 2) % 3, ['Cổng 1', 'Cổng 2', 'Cổng 3']]; },
    shift(s, n) { const reverse = s.progress % 2 === 1; return ['Mũi tên ' + ['trái', 'giữa', 'phải'][n] + '. Bảng đang ở chế độ ' + (reverse ? 'đảo gương' : 'thuận') + '.', reverse ? 2 - n : n, ['Trái', 'Giữa', 'Phải']]; },
    crossover(s, n) { const part = (s.progress + n) % 3; return ['Điện ' + n + ', khe ' + part + '. Trả đúng độ lệch tuyệt đối giữa chúng.', Math.abs(n - part), ['Lệch 0', 'Lệch 1', 'Lệch 2']]; },
    brake(s, n) { const desired = (s.progress + 1) % 3; return ['Tốc độ ' + n + ', đích ' + desired + '. Chọn lệnh để tiến về mức đích.', Math.sign(desired - n) + 1, ['Phanh', 'Giữ ga', 'Tăng ga']]; }
  };
  const arcade = {
    number: 1, label: 'Arcade và phản xạ', model: 'action', theme: 'space', art: 'arcade', modeCount: 3, realtime: true, duration: '2–4 phút',
    controls: 'Đọc tín hiệu, chạm một trong ba cổng hoặc bấm 1, 2, 3 trước khi đồng hồ về 0.',
    games: entries([
      ['phase', 'Cổng Cùng Pha', 'Cân pha cho từng tín hiệu trước lúc ba cổng đóng lại.', 'Đọc mã pha rồi đóng đúng cổng trước thời hạn.', 'Chọn pha bằng đúng mã hiển thị.', 'lock-timing', 'Có ba lựa chọn điều khiển bằng mã pha thay cho dừng kim ở vùng trúng.'],
      ['mirror', 'Gương Đèn Sao', 'Đưa tia ló ra cổng đối xứng để cứu chuyến tàu ngang qua đài gương.', 'Đọc tia tới rồi đổi sang vị trí đối xứng.', 'Tia ở giữa giữ nguyên; hai đầu phải đổi chỗ.', 'blackbox-rays', 'Ra quyết định từng xung có hạn giờ từ vị trí đã biết, không suy đoán vật cản trong hộp.'],
      ['load', 'Giàn Chuyền Quỹ Đạo', 'Phân kiện vào giàn nhẹ nhất chịu được tải để tránh nghẽn đường.', 'Đọc khối lượng từng kiện và chọn tải trọng tối thiểu.', 'Cổng dư tải và cổng thiếu tải đều tiêu tốn mạng.', 'factory-flow', 'Phân kiện theo mức chịu tải dưới áp lực thời gian thay cho xây dây chuyền cố định.'],
      ['compass', 'La Bàn Gió Ngang', 'Chuyển khoang thật nhanh khi gió đưa tín hiệu tiếp bến lệch một ô.', 'Dự đoán khoang đèn sau khi gió dời nó.', 'Tính vòng từ khoang cuối về đầu.', 'road-rush', 'Đọc quan hệ vòng theo gió cho từng lượt, không chạy làn tránh xe.'],
      ['reserve', 'Mạch Pin Luân Phiên', 'Quyết định giây nào cần bơm xung, giữ pin hoặc nạp lại mạch.', 'So yêu cầu xung với năng lượng còn lại trước khi bấm.', 'Xung bằng không giữ pin; thiếu pin phải nạp.', 'logic-circuit', 'Ra lệnh điều độ pin cho từng tín hiệu có đếm ngược, thay cho lắp mạch logic.'],
      ['parity', 'Máy Chia Xung Chẵn Lẻ', 'Lọc từng cụm xung thành số chẵn, số lẻ và đường không tín hiệu.', 'Đếm xung trên thẻ rồi phân luồng bằng một phím.', 'Mức 0 luôn đi tuyến riêng.', 'math-sprint', 'Ba loại tín hiệu được phân luồng liên tục với kỷ lục theo cách chơi.'],
      ['echo', 'Đài Vọng Có Đệm', 'Gọi lại tín hiệu cũ khi đài mới đang phát một cổng khác.', 'Nhắc lại cổng trong bộ đệm rồi nhận tín hiệu tiếp theo.', 'Bấm cổng cũ trước, đừng bấm thẳng mã mới.', 'simon-sequence', 'Bộ đệm thay đổi sau mỗi gói; người chơi cập nhật một cổng thay cho phát lại toàn chuỗi.'],
      ['pulse', 'Bước Nhảy Vòng Ba', 'Dò ô đích khi bộ chia luôn đổi giữa nhảy một và hai bước.', 'Lần theo số bước hiện tại để tìm ô trong vòng.', 'Một vòng đủ ba bước quay về ô đầu.', 'orbital-transfer', 'Dịch chỉ số theo bước xen kẽ dưới giới hạn thời gian, không mô phỏng chuyển quỹ đạo.'],
      ['thermal', 'Ca Trực Buồng Nhiệt', 'Chọn làm mát, làm ấm hoặc giữ cho mẫu đang qua buồng thử nhanh.', 'Đọc nhiệt độ và xếp mẫu theo dải an toàn.', 'So giá trị với cả giới hạn trên và dưới.', 'thermal-transit', 'Phân loại nhiệt từng lượt, thay cho điều chuyển nhiệt liên tục giữa vật liệu.'],
      ['fuse', 'Cầu Chì Tổng Tải', 'Gộp hai nguồn điện đúng cổng trước khi mạch đưa sang nhánh tiếp.', 'Cộng hai tải rồi chọn dưới, bằng hoặc trên ngưỡng.', 'Đường bằng ngưỡng là một tuyến riêng.', 'power-grid', 'Tính tổng từng lần qua bộ gộp, không đặt mạng điện trên bản đồ.'],
      ['beat', 'Nhịp Lùi Ba Phách', 'Đáp vào phách ngay trước tín hiệu nghe nhìn trong vòng ba nốt.', 'Nhìn hoặc nghe phách rồi đánh nốt liền trước.', 'Trước nốt đầu là nốt cuối.', 'rhythm-tap', 'Chọn nốt lùi theo vòng, thời điểm gõ chỉ là hạn chứ không phải cửa sổ khớp nhạc.'],
      ['delta', 'Đèn Dò Xu Hướng', 'Phân loại xung tăng, giảm hoặc giữ nguyên trên chuỗi đo ngẫu nhiên.', 'So hai lần đo liên tiếp rồi bấm hướng đúng.', 'Hai mức bằng nhau cần lệnh giữ.', 'confidence-estimator', 'Thu nhận từng hiệu mức và có giới hạn thời gian, không ước lượng độ tin cậy.'],
      ['blackout', 'Khoang Còn Sáng', 'Trong đợt mất điện nhanh, mở đúng một trong ba khoang còn cấp sáng.', 'Loại hai khoang đã tắt trong từng đợt.', 'Chọn phần bù, không chọn số hiện trong cảnh báo.', 'odd-one-out', 'Hai địa chỉ tắt được phát từ thiết bị, người chơi tìm cổng còn lại qua nhiều đợt.'],
      ['shift', 'Bản Điều Hướng Đảo', 'Lái tín hiệu đi đúng cổng khi bảng mạch luân phiên thuận rồi lật gương.', 'Đọc đồng thời hướng mũi tên và trạng thái bảng.', 'Chế độ thuận giữ hướng, chế độ gương đổi hai biên.', 'color-word', 'Trạng thái gương quyết định trục điều khiển, không chọn màu từ chữ gây nhiễu.'],
      ['crossover', 'Bộ Bù Khe Điện', 'Chọn độ lệch cần bù khi các khe điện đổi đồng thời từng lượt.', 'Đọc hai giá trị rồi chọn độ lệch giữa chúng.', 'Thứ tự lớn nhỏ không ảnh hưởng độ lệch tuyệt đối.', 'reaction-stop', 'So sánh hai luồng dữ liệu mỗi lượt, thay cho một phản ứng đúng thời điểm.'],
      ['brake', 'Ba Độ Ga Tiếp Tế', 'Đưa cỗ máy tới mức tốc độ mới trước mỗi cửa kiểm soát.', 'Chọn phanh, giữ hoặc tăng theo mức đích.', 'Đang đúng tốc độ thì giữ ga.', 'apex-drift', 'Phân loại lệnh ga chính xác ở từng cửa dựa trên hai mốc, không lái xe quanh đường đua.']
    ], ([kind, title, description, loop, decision, closest, difference]) =>
      makeEntry('arc-' + kind, title, description, loop, decision, 'Xử lý đủ cổng của chế độ trong khi còn mạng.', 'Hết mạng vì chọn sai hoặc bỏ lỡ tín hiệu.', closest, difference, { kind })),
    stages(game) {
      return makeStages(game.title, [
        ['Hiệu chỉnh', 'Qua 6 tín hiệu, có 12 giây đọc mỗi tín hiệu.', { count: 6, window: 12, lives: 4 }],
        ['Trực tốc độ', 'Qua 9 tín hiệu, mỗi tín hiệu chỉ mở 7 giây.', { count: 9, window: 7, lives: 3 }],
        ['Một lần nhầm', 'Qua 12 tín hiệu với một cơ hội dự phòng, mỗi tín hiệu 9 giây.', { count: 12, window: 9, lives: 2 }]
      ]);
    },
    create(game, stage, opt) {
      const s = { rng: entropy(game, stage, opt.seed), age: 0, clock: 0, last: 0, progress: 0, target: stage.count, lives: stage.lives, window: stage.window - difficultyDelta(opt.difficulty), moves: 0, message: '' };
      s.signal = 1 + roll(s, 2);
      return s;
    },
    step(s, a, dt, game, stage) {
      if (a.type === 'tick') {
        s.age += dt;
        s.clock += dt;
        if (s.age < s.window) return s;
        s.lives--;
        s.age = 0;
        s.signal = (s.signal + 1 + roll(s, 2)) % 3;
        if (s.lives <= 0) lost(s, 'Cổng khép lại. Bạn đã dùng hết số lượt dự phòng.');
        else s.message = 'Bỏ lỡ tín hiệu. Một tín hiệu mới vừa tới.';
        return s;
      }
      const [, answer] = arcadeRules[game.rules.kind](s, s.signal);
      const i = a.type === 'pointer' && a.phase === 'down' && a.y >= 184 && a.y < 385 ? Math.floor((a.x - 40) / 216) : indexedAction(a, 'gate-', 3);
      if (i < 0 || i >= 3) return s;
      record(s);
      if (i !== answer) {
        s.lives--;
        s.message = 'Cổng chưa phù hợp. Đọc lại tín hiệu hiện tại.';
        if (s.lives === 0) lost(s, 'Hết lượt dự phòng sau lựa chọn vừa rồi.');
        return s;
      }
      s.score += 100 + Math.floor(Math.max(0, s.window - s.age) * 2);
      s.progress++;
      s.last = s.signal;
      s.age = 0;
      const next = (s.signal + 1 + roll(s, 2)) % 3;
      s.signal = next;
      s.message = 'Cổng mở. Đọc tín hiệu tiếp theo.';
      if (s.progress >= stage.count) won(s, 'Đã chuyển qua trọn chuỗi tín hiệu.');
      return s;
    },
    describe(s, game) {
      const [cue, , labels] = arcadeRules[game.rules.kind](s, s.signal);
      const result = { summary: (s.status === 'playing' ? cue : '') + (s.message ? ' ' + s.message : ''), actions: labels.map((label, i) => button('gate-' + i, label, String(i + 1))), stats: [['Chuỗi', s.progress + '/' + s.target], ['Cửa còn mở', Math.ceil(Math.max(0, s.window - s.age)) + ' giây']], touchControls: false, needsFrame: true };
      if (game.rules.kind === 'beat') result.audio = { clock: s.clock, running: s.status === 'playing', revision: s.progress, voices: [{ key: s.progress, time: s.clock - s.age + .14, freq: [294, 370, 440][s.signal], duration: .2 }] };
      return result;
    },
    draw(ctx, s, opt, game) {
      const [cue, , labels] = arcadeRules[game.rules.kind](s, s.signal);
      frame(ctx, s, opt, game, 'Tín hiệu ' + Math.min(s.target, s.progress + 1) + ' / ' + s.target, 'Chọn cổng trước khi thanh thời gian cạn.');
      bar(ctx, 40, 60, 640, Math.max(0, s.window - s.age), s.window, colorFor(game));
      panel(ctx, 40, 83, 640, 70, '#213453');
      text(ctx, cue, 360, 117, 16, '#fff', 'center', 615);
      labels.forEach((label, i) => {
        const x = 40 + i * 216;
        panel(ctx, x, 185, 210, 185, '#203758');
        rect(ctx, x + 15, 197, 180, 135, '#102640', colors[i], 27);
        circle(ctx, x + 105, 258, 32, '#132e4b', colors[i], 6);
        text(ctx, String(i + 1), x + 105, 258, 31);
        text(ctx, label, x + 105, 345, 21, '#f2f9ff', 'center', 194);
      });
    },
    replay(s, game) { return command('gate-' + arcadeRules[game.rules.kind](s, s.signal)[1]); }
  };

  const platform = {
    number: 2, label: 'Platformer và parkour', model: 'action', theme: 'alpine', art: 'platform', realtime: true, duration: '3–6 phút',
    controls: 'Nhảy tới bục thấp, giữa hoặc cao bằng phím 1, 2, 3. Dùng thiết bị bằng F; xem mốc cao, gió và khóa trước khi nhảy.',
    games: entries([
      ['magnet', 'Bước Neo Từ', 'Bật cực nam châm đúng lúc để đáp lên các bục giữ cực đối nghịch.', 'Đọc độ cao và cực của bục rồi đổi cực hoặc nhảy.', 'Dùng trường hút lên bục khóa, để dành điện cho đoạn sau.', 'polarity-workshop', 'Người chơi qua chuỗi vách theo độ cao và cực bám, không dựng trường lực cho hạt.', { lift: 1, skill: 'Đổi cực', charge: 3, flag: 'Từ tính', effect: 'flip' }],
      ['dash', 'Sải Gió San Hô', 'Dồn xung lực để bay ngang bục gió giật khi khoảng hở quá lớn.', 'Chọn bậc đáp rồi dùng xung lực cho bước leo hai tầng.', 'Xung lực tăng tầm cao nhưng tiêu hao điện.', 'laser-dash', 'Lướt để đổi độ cao và tiếp đất trên bục có giới hạn thay cho né tia laser.', { lift: 1, skill: 'Dồn xung', charge: 5, flag: 'Gió giật', effect: 'boost' }],
      ['spring', 'Lò Xo Vách Đồng', 'Tích lò xo trên bục trũng để bật lên các mỏm cao hơn.', 'Chọn bục thấp để tích lực hoặc nhả lò xo để leo cao.', 'Đi thấp nạp lại lực; đường cao có thưởng nhưng tốn lực.', 'jump-tower', 'Chủ động chọn cao độ và nguồn lực nhảy thay vì leo qua chướng ngại sinh liên tục.', { lift: 1, skill: 'Nén lò xo', charge: 3, flag: 'Bậc cao', effect: 'boost' }],
      ['lantern', 'Bậc Đèn Tắt Mở', 'Thắp đèn để nhìn bục bóng tối, rồi chạy qua những vách đá mất sáng.', 'Quan sát màu bục và chuyển công tắc đèn trước cú nhảy.', 'Đèn mở cửa bóng nhưng chỉ hoạt động ở một pha.', 'portal-courier', 'Ánh sáng đổi điều kiện đáp và chia khóa qua cả tuyến, không đặt cổng dịch chuyển.', { lift: 2, skill: 'Đổi đèn', charge: 3, flag: 'Bóng tối', effect: 'flip' }],
      ['glass', 'Gót Nhẹ Cầu Kính', 'Hạ trọng tâm khi cần chạm bục kính, đổi tư thế trước đoạn phải leo cao.', 'Đọc vật liệu bục rồi hạ trọng tâm hoặc giữ lực leo.', 'Tư thế nhẹ qua kính nhưng hạ tầm nhảy.', 'ball-balance', 'Độ bền của bậc phụ thuộc tư thế người nhảy, không giữ thăng bằng viên bi.', { lift: 2, skill: 'Hạ trọng tâm', charge: 3, flag: 'Kính', effect: 'low' }],
      ['tether', 'Móc Rêu Vòm Núi', 'Neo dây vào bục cao, bắc qua các vòm rêu trơn phía dưới.', 'Chọn bục gần để lấy lại dây hoặc neo tới bậc xa.', 'Bộ neo bỏ qua đúng một giới hạn cao độ.', 'grapple-sky', 'Bục đáp theo lựa chọn cao độ và neo có lượt sử dụng, không đu liên tục theo con trỏ.', { lift: 1, skill: 'Quăng neo', charge: 4, flag: 'Bục trơn', effect: 'boost' }],
      ['echo', 'Dấu Chân Hồi Ảnh', 'Ghi lại một bước an toàn và dùng dư âm để qua các bục biến mất.', 'Đổi pha trước khi bước lên bục chỉ hiện theo nhịp.', 'Giữ đúng màu pha ở các mốc hồi ảnh.', 'rewind-warden', 'Mở mặt bậc theo pha trước cú nhảy, không tua lại trạng thái thế giới.', { lift: 2, skill: 'Bắt dư âm', charge: 2, flag: 'Bục ảo', effect: 'flip' }],
      ['float', 'Đệm Khí Thung Lũng', 'Điều tiết đệm khí để vượt vũng trũng và neo trên bục có gió.', 'Dùng đệm trước bước leo cao, hạ thấp để tích khí.', 'Bục chắn gió tiêu tốn thêm một lượng nhỏ khi đáp.', 'sky-glider', 'Chọn từng điểm hạ cánh và tính cao độ, không bay vô tận nhờ góc lượn.', { lift: 1, skill: 'Bơm đệm khí', charge: 4, flag: 'Gió xoáy', effect: 'boost' }],
      ['mirror', 'Mặt Bên Kia Vách', 'Gập bảng để chuyển pha các bậc đối xứng trên một vách đứng.', 'Đối chiếu ký hiệu bậc khi bảng ở mặt trước và mặt sau.', 'Gập mặt mới sẽ đổi bậc khóa có thể tiếp đất.', 'gravity-flip', 'Đổi mặt của các mốc hạ cánh trong lộ trình hữu hạn, không đảo trọng lực để né chướng ngại liên tục.', { lift: 2, skill: 'Gập vách', charge: 4, flag: 'Mặt sau', effect: 'flip' }],
      ['hoof', 'Nhịp Hoẵng Vượt Suối', 'Chuyển bước nhẹ qua bờ lún và chọn tuyến đá để giữ lực.', 'Luân phiên bước nhẹ và bước dài theo nền đá.', 'Bước nhẹ tránh lún nhưng chỉ lên được bậc kề.', 'river-cross', 'Độ cao bậc và hai tư thế tiếp đất thay cho đường ngang có gỗ trôi.', { lift: 2, skill: 'Bước nhẹ', charge: 3, flag: 'Bờ lún', effect: 'low' }],
      ['drill', 'Mũi Khoan Lên Tầng', 'Mở mốc đá kẹt trên đường lên và chọn bậc không làm quá tải bộ khoan.', 'Đổi chế độ đục để chạm mốc khóa hoặc bỏ qua bằng đường vòng.', 'Chế độ đục mở mốc pha và đường thấp nạp lực.', 'crystal-excavator', 'Khoan phục vụ lựa chọn điểm đáp có cao độ, không đào ô lấy tài nguyên.', { lift: 1, skill: 'Đổi đầu khoan', charge: 6, flag: 'Mạch đá', effect: 'flip' }],
      ['sail', 'Buồm Bậc Vân', 'Mở buồm trước bước nhảy lớn hoặc thu buồm để hạ lên bậc sát.', 'Đọc cao độ và chọn tác động của buồm trước cú nhảy.', 'Mỗi lần bung buồm đổi thêm một tầng với số lần hữu hạn.', 'sail-regatta', 'Dùng buồm như xung leo giữa bục tĩnh, không đua thuyền đổi hướng theo gió.', { lift: 1, skill: 'Bung buồm', charge: 7, flag: 'Bậc lộng gió', effect: 'boost' }],
      ['sand', 'Giày Trượt Cồn Cát', 'Đổi đế giày để bám cát lún rồi vượt sang bậc gió khô.', 'Chọn đế bám ở bậc yếu và tránh bước nhảy quá tầm.', 'Đi bám được cát lún nhưng giảm giới hạn lên cao.', 'trial-rider', 'Tính lựa chọn bước bám hoặc bước dài theo nền, không giữ xe thăng bằng trên dốc.', { lift: 2, skill: 'Bám cát', charge: 5, flag: 'Cát lún', effect: 'low' }],
      ['pulse', 'Vòng Cộng Hưởng Vách Lam', 'Bấm tín hiệu pha cho trận leo dốc khi bậc cộng hưởng đổi khóa.', 'Đọc dấu I/II hoặc đi vòng qua nhánh ít thưởng.', 'Mỗi tầng mới có thể yêu cầu trạng thái cộng hưởng khác.', 'rune-gesture', 'Thay khóa ở điểm đáp toàn tuyến thay thế vẽ ký hiệu để chống địch.', { lift: 1, skill: 'Đảo cộng hưởng', charge: 5, flag: 'Bậc cộng hưởng', effect: 'flip' }],
      ['pack', 'Balo Phản Lực Đá Vôi', 'Tiết kiệm xung đẩy để leo qua các hốc nhô, tận dụng bục hạ thấp để nạp lại.', 'Giữ bình cho bước leo hai tầng hoặc nhận điểm từ mốc cao.', 'Tụt xuống bậc thấp để nạp; cú đẩy được dùng đúng một lần.', 'lunar-lander', 'Điểm đáp có thứ tự và leo bằng xung ngắn, không mô phỏng hạ cánh phi thuyền liên tục.', { lift: 1, skill: 'Đẩy phản lực', charge: 2, flag: 'Hốc cao', effect: 'boost' }],
      ['reed', 'Chân Sậy Vượt Đê', 'Gấp gậy xuống để bám được bục lau và duỗi ra khi gặp bậc cao.', 'Chọn tư thế để mỗi lần tiếp đất cân giữa lực bám và tầm.', 'Gấp gậy mới bám được mốc lau nhưng lên cao chậm hơn.', 'titan-ascent', 'Chuyển hai tư thế theo mốc lau trên đường chọn nhánh, không đấu trùm leo dọc.', { lift: 2, skill: 'Gấp gậy', charge: 4, flag: 'Lau trơn', effect: 'low' }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('vault-' + kind, title, description, loop, decision, 'Đặt chân lên bục cuối sau khi vượt tất cả cụm bậc.', 'Rơi quá số lượt cứu hoặc hết sức bền.', closest, difference, { kind, ...rules })),
    stages(game) {
      return makeStages(game.title, [
        ['Đường thử', 'Đến bục cuối. Mỗi cụm luôn có một bậc dễ đáp.', { columns: 4, hazard: 1, layout: 'rise' }],
        ['Mỏm khuất', 'Đi theo hàng bậc lượn, đọc hai bục khóa đầu tiên.', { columns: 5, hazard: 2, layout: 'wave' }],
        ['Chỗ tiếp đất hẹp', 'Tích điện trên lối thấp rồi xử lý những đoạn cần đổi tư thế.', { columns: 6, hazard: 2, layout: 'deep' }],
        ['Vách đan tầng', 'Vượt các bậc cao có thưởng và giữ ít nhất một lượt cứu chân.', { columns: 7, hazard: 3, layout: 'split' }],
        ['Đỉnh cuối', 'Ghép độ cao và dấu khóa qua sáu cụm liên tiếp.', { columns: 8, hazard: 4, layout: 'crest' }]
      ]);
    },
    create(game, stage, opt) {
      const s = { rng: entropy(game, stage, opt.seed), column: 0, lane: 0, phase: 0, boost: false, battery: game.rules.charge, health: 4 - difficultyDelta(opt.difficulty), moves: 0, age: 1, message: '', progress: 0, target: stage.columns };
      s.rungs = [[{ height: 0, gate: 0, refill: false }, { height: 1, gate: 0, refill: false }, { height: 2, gate: 0, refill: false }]];
      for (let col = 1; col <= stage.columns; col++) {
        const offset = stage.layout === 'deep' ? Math.floor(col / 2) % 2 : stage.layout === 'split' ? col % 2 : stage.layout === 'crest' ? (col + 1) % 3 > 0 ? 1 : 0 : 0;
        const safe = roll(s, 3), reserve = (safe + 1 + roll(s, 2)) % 3;
        const steps = Array.from({ length: 3 }, (_, lane) => ({
          height: lane === safe ? offset : lane === reserve ? offset + 1 : offset + 2,
          refill: lane === safe,
          gate: lane !== safe && (col + lane + stage.hazard) % 3 <= (stage.hazard > col ? 1 : 0) ? 1 + (lane + col) % 2 : 0
        }));
        s.rungs.push(steps.sort((a, b) => a.height - b.height));
      }
      return s;
    },
    step(s, a, dt, game, stage) {
      const { skill, effect, lift, charge } = game.rules;
      if (a.type === 'tick') { s.age = Math.min(1, s.age + dt); return s; }
      if (actionId(a) === 'skill') {
        if (effect !== 'boost') s.phase = 1 - s.phase;
        else if (s.battery > 0 && !s.boost) { s.battery--; s.boost = true; }
        else return s;
        record(s, skill + ' đã sẵn sàng.');
        return s;
      }
      const i = indexedAction(a, 'jump-', 3);
      if (i < 0 || s.column >= stage.columns) return s;
      const position = s.rungs[s.column][s.lane];
      const destination = s.rungs[s.column + 1][i];
      const limit = lift + Number(s.boost) - (effect === 'low' && s.phase ? 1 : 0);
      const unlocked = destination.gate === 0 || (effect === 'boost' ? s.boost : effect === 'low' ? !!s.phase : destination.gate === s.phase + 1);
      record(s);
      s.boost = false;
      if (destination.height - position.height > limit || !unlocked) {
        s.health--;
        s.message = unlocked ? 'Bậc quá cao với tư thế hiện tại.' : 'Bậc đang khóa với tư thế hiện tại.';
        if (s.health <= 0) lost(s, 'Không còn lượt đỡ chân. Thử bậc thấp để nạp lực.');
        return s;
      }
      s.previous = [s.column, s.lane];
      s.column++;
      s.progress = s.column;
      s.lane = i;
      s.age = 0;
      if (destination.refill) s.battery = Math.min(charge, s.battery + 1);
      s.score += 35 + i * 35 + (destination.gate ? 25 : 0);
      s.message = destination.refill ? 'Đáp an toàn và nạp một vạch lực.' : 'Đã tiếp đất trên bục cao.';
      if (s.column === stage.columns) won(s, 'Đặt chân lên đỉnh và mang theo toàn bộ điểm đã thu.');
      return s;
    },
    describe(s, game) {
      const { skill, effect, flag, lift } = game.rules;
      const limit = lift + Number(s.boost) - (effect === 'low' && s.phase ? 1 : 0);
      const targets = s.rungs[s.column + 1] || [];
      const label = i => ['Bục thấp', 'Bục giữa', 'Bục cao'][i];
      return {
        summary: 'Độ cao hiện tại ' + s.rungs[s.column][s.lane].height + ' · Tầm leo ' + limit + '. ' + s.message,
        actions: targets.map((node, i) => button('jump-' + i, label(i) + ' ' + node.height + (node.gate ? ' · ' + flag + ' ' + (node.gate === 1 ? 'I' : 'II') : ''), String(i + 1)))
          .concat(button('skill', skill, 'f', effect === 'boost' && (s.battery < 1 || s.boost))),
        stats: [['Vạch lực', s.battery], ['Thiết bị', effect === 'boost' ? (s.boost ? 'Đã kích hoạt' : 'Đang giữ') : s.phase ? 'Pha II' : 'Pha I']],
        touchControls: false, needsFrame: s.age < .4
      };
    },
    draw(ctx, s, opt, game) {
      frame(ctx, s, opt, game, 'Đường leo · ' + s.column + '/' + s.target, 'Thiết bị: ' + game.rules.skill + '   ·   Bục thấp nạp lại lực');
      const position = (col, lane) => ({ x: 48 + col * 623 / s.target, y: 360 - s.rungs[col][lane].height * 56 });
      for (let col = 0; col < s.rungs.length; col++) {
        s.rungs[col].forEach((node, lane) => {
          const { x, y } = position(col, lane);
          const paint = node.gate ? '#805a82' : node.refill ? '#328779' : '#3c638f';
          poly(ctx, [[x - 26, y], [x + 15, y], [x + 27, y - 8], [x - 15, y - 8]], col <= s.column ? '#597496' : paint, '#b4d4f3');
          poly(ctx, [[x - 26, y], [x + 15, y], [x + 15, y + 12], [x - 26, y + 12]], '#162e50', '#8cb4e380');
          if (node.gate && col > s.column) text(ctx, node.gate === 1 ? 'I' : 'II', x, y + 5, 11);
          if (col === s.column + 1) text(ctx, String(node.height), x, y - 26, 15);
        });
      }
      const p = position(s.column, s.lane);
      const prev = s.previous && !opt.reducedMotion ? position(...s.previous) : p;
      const t = Math.min(1, s.age / .34);
      const x = prev.x + (p.x - prev.x) * t, y = prev.y + (p.y - prev.y) * t - 30 - 32 * Math.sin(Math.PI * t);
      unit(ctx, x, y, colorFor(game), 'robot', .83);
    },
    replay(s) { return command('jump-' + s.rungs[s.column + 1].findIndex(node => node.refill)); }
  };


  const adventureMaps = [
    ['@..#..', '.#...*', '.#g#..', '...!..', '..#g#.', '*....E'],
    ['@!.#..', '..#..*', '.g!..#', '.##g..', '.*..!.', '#....E'],
    ['@..g.*', '##.#!.', '..g...', '.!###.', '*...g.', '.#..*E'],
    ['@..#.*', '.#...!', '.g!#..', '..g..#', '.*.!g*', '.....E'],
    ['@.!..*', '.#g##.', '..*!g.', '.##.!.', '*g...*', '.....E']
  ];
  const adventure = {
    number: 3, label: 'Hành động và phiêu lưu', model: 'action', theme: 'forest', art: 'adventure', duration: '5–10 phút',
    controls: 'Chạm ô kề để di chuyển. Dùng công cụ theo nút hiện bên dưới để qua cửa, lấy vật đánh dấu trước khi ra cửa cuối.',
    games: entries([
      ['survey', 'Trinh Sát Vòm Ngọc', 'Dò cột đo rồi mang dữ liệu ra khỏi vòm, dùng tấm đệm ở các mốc rung.', 'Di chuyển giữa cột đo, chắn chấn động và mở khóa cục bộ.', 'Tấm đệm chặn hai ô rủi ro sau mỗi lần dùng.', 'cartographer-expedition', 'Ô rung gây hao sức bền, có công cụ bảo vệ và cửa mở tại chỗ.', { tool: 'Trải đệm', shield: 2, gate: 1, hurt: 2, objective: 'Cột đo' }],
      ['courier', 'Người Đưa Thư Vách Rêu', 'Gom các túi thư giữa vách rêu ẩm và chở ra trạm gió.', 'Mở các khóa vật liệu, đi đường nhẹ để hộ tống hàng.', 'Đệm không có sẵn; mở cửa hồi sức một đơn vị.', 'portal-courier', 'Chở nhiều túi qua cổng buộc tầm với giữa các ô, không đặt hai điểm dịch chuyển liên tục.', { tool: 'Cạy khóa', heal: 1, gate: 1, hurt: 1, objective: 'Túi thư' }],
      ['clean', 'Robot Rửa Đài Hoa', 'Dọn các hạt phấn dày, lấy ống mẫu và nạp lại máy trước khi về nhà.', 'Dùng bình xịt để dọn cửa và nhận điện từ ống mẫu.', 'Cửa đôi phải trả hai vạch; mỗi ống mẫu hoàn trả một vạch.', 'garden-care', 'Một lộ trình thăm dò và khóa bằng điện, không tưới/chăm cây định kỳ.', { tool: 'Phun rửa', recharge: 1, gate: 2, hurt: 1, objective: 'Ống mẫu' }],
      ['ruins', 'Thám Hiểm Mái Vòm Vàng', 'Tìm ổ chữ trong mái vòm và mở cửa khóa bằng hiệu ứng ký âm.', 'Thu biểu tượng, dùng vang âm tại hai bên đường khóa.', 'Vang âm dùng ít lực nhưng khó đi qua nền dội.', 'relic-room', 'Di chuyển nhân vật quanh bản đồ và bảo toàn sức bền qua nhiều khóa.', { tool: 'Vang âm', range: 2, gate: 1, hurt: 2, objective: 'Ổ chữ' }],
      ['rescue', 'Hộ Tống Đom Đóm', 'Dẫn nhóm đom đóm thoát hang khi đường tắt có sương dày.', 'Mở cửa ánh sáng rồi nhận từng nhóm để được hồi sức.', 'Đường sương nhanh nhưng giảm sức; mỗi nhóm giúp hồi.', 'abyss-rescue', 'Cửa và lựa chọn đường đi theo ô với hồi sức từ mục tiêu, không bơi lặn liên tục.', { tool: 'Rọi đèn', rest: 1, gate: 1, hurt: 2, objective: 'Nhóm sáng' }],
      ['bridge', 'Người Gác Sông Lam', 'Khôi phục các hộp tín hiệu còn sót lại dọc nhánh sông lũ.', 'Mở van từ xa và mang hộp tín hiệu về cửa thoát.', 'Van có tầm hai ô nhưng tốn hai vạch mỗi lần mở.', 'water-utility', 'Hành trình mang hộp trong khu vực lũ với lựa chọn đường đi và sức bền.', { tool: 'Vặn van', range: 2, gate: 2, hurt: 2, objective: 'Hộp tín hiệu' }],
      ['moth', 'Cánh Bướm Qua Mưa', 'Đưa bướm đi tìm các ổ nhựa rồi mở đường vòng tránh mưa ngang.', 'Tích lực từ ổ nhựa và dùng áo mưa khi vào ô mưa.', 'Áo che đúng một lần; ổ nhựa bù thêm điện.', 'wildlife-tracker', 'Đi đường nguy hiểm có đệm hao dần, không nhận diện dấu chân động vật.', { tool: 'Mở áo mưa', shield: 1, recharge: 1, gate: 1, hurt: 2, objective: 'Ổ nhựa' }],
      ['wind', 'Túi Gió Qua Hang', 'Nhặt các chuông gió trong hang, đi vòng qua khe có gió quật mạnh.', 'Dùng túi gió mở cửa rồi vượt nền xoáy khi có khiên.', 'Khóa tốn hai vạch nhưng buông túi tạo hai lượt che gió.', 'sky-hoist', 'Đường hang lưới và dây chuyền bảo vệ dùng hạn, không tời vật bằng trực thăng.', { tool: 'Buông gió', shield: 2, gate: 2, hurt: 1, objective: 'Chuông gió' }],
      ['rune', 'Gom Bản Khắc Đá Lam', 'Gom bản khắc nằm rải trong các ngách, mở ngàm đá từ xa nếu đủ lực.', 'Đọc khoảng cách tới ngàm, mở đường và đem bản khắc ra ngoài.', 'Tầm mở xa nhất đổi lấy hao lực lớn hơn.', 'rune-gesture', 'Dùng một công cụ theo khoảng cách và thu bản khắc, không luyện vẽ ký hiệu.', { tool: 'Mở ngàm', range: 3, gate: 3, hurt: 1, objective: 'Bản khắc' }],
      ['sun', 'Hành Lang Nắng Lệch', 'Lấy các hạt giống qua hành lang đầy nền nóng, tránh tiêu hao trước lúc thoát.', 'Chọn đường mát rồi xoay tấm chắn để ra khỏi cửa đá.', 'Tấm chắn hồi sức khi dùng và giảm nhiệt hai lượt.', 'thermal-transit', 'Tiến thân qua bản đồ có ô nóng và chỗ hồi sức, không truyền nhiệt giữa bộ kiện.', { tool: 'Xoay mái', heal: 1, shield: 1, gate: 1, hurt: 3, objective: 'Hạt giống' }],
      ['reef', 'Thợ Sửa Vòm San Hô', 'Mang van áp suất khỏi vòm san hô rò nước mà vẫn giữ đủ bình cứu.', 'Phục hồi áp suất và thu van để hồi sức từng đoạn.', 'Van mở xa nhưng đòi hai vạch, van thu được hồi sức.', 'fluid-gates', 'Đi bộ qua phòng, tránh ô rò và mang mục tiêu; không cân mực nước nhiều bình.', { tool: 'Khóa áp', range: 2, rest: 2, gate: 2, hurt: 2, objective: 'Van áp' }],
      ['beacon', 'Cứu Hải Đăng Sương Muối', 'Tìm bóng đèn dự phòng và giữ tuyến an toàn giữa các vách sương.', 'Mở từng chắn sương, nhặt đèn để tiếp điện và sức bền.', 'Vượt sương có thể rút ngắn đường khi còn nhiều điện.', 'shield-defense', 'Sương giới hạn bằng tính mạng theo ô, cần thu nhiều bóng đèn trước khi ra cửa.', { tool: 'Xua sương', recharge: 2, rest: 1, gate: 2, hurt: 2, objective: 'Bóng đèn' }],
      ['spore', 'Đội Mũ Nấm Đỏ', 'Tìm các hòm bào tử và kích thiết bị lọc để mở ngách nấm.', 'Mở khóa tại chỗ rồi ưu tiên đường tránh lưới bào tử độc.', 'Đổi lối vòng lấy điểm, bộ lọc bổ sung lá chắn nếu cần đi tắt.', 'survivor-camp', 'Mục tiêu đường đi hữu hạn với hàng hóa và ô độc, không sinh tồn qua nhiều ngày.', { tool: 'Lọc khí', shield: 3, gate: 2, hurt: 2, objective: 'Hòm bào tử' }],
      ['lamp', 'Chuông Canh Sao Bạc', 'Ngắt những giàn chuông rung quá sức, đi nhặt ngôi sao qua lộ trình ánh bạc.', 'Cất tiếng gọi để mở ra cửa rung trong phạm vi hai ô.', 'Gọi từ xa tốn ít điện nhưng ô rung hao ba sức bền.', 'orbit-collect', 'Mỗi bản đồ có điểm đích, khóa, địa hình và rủi ro ở ô rung.', { tool: 'Gọi cộng hưởng', range: 2, gate: 1, hurt: 3, objective: 'Sao bạc' }],
      ['drone', 'Chuyến Khuân Vỏ Trứng', 'Điều khiển robot mang vỏ trứng nguyên trạng qua lối hẹp đổi khóa.', 'Mở cổng có vạch và lấy vỏ tích thêm điện từ vách.', 'Cần tiếp lại năng lượng trước các ngàm nặng.', 'drone-programmer', 'Điều khiển trực tiếp với mục tiêu thu và phí mở cửa, không lập chương trình drone.', { tool: 'Xoay chốt', recharge: 3, gate: 3, hurt: 2, objective: 'Vỏ trứng' }],
      ['fog', 'Người Tìm Cờ Mù', 'Đi theo khuôn dấu trên tường và lấy cờ về trước khi sương quá lạnh.', 'Dùng đệm hơi qua sương, mở cửa và hồi lại sức ở cờ.', 'Cờ bổ sung sức bền nhưng phải tìm đủ trước khi thoát.', 'knights-tour', 'Có cửa thoát, công cụ, mục tiêu cụ thể và ô hao sức thay cho phủ bàn cờ.', { tool: 'Bơm hơi', shield: 1, rest: 2, gate: 1, hurt: 3, objective: 'Lá cờ' }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('trail-' + kind, title, description, loop, decision, 'Lấy đủ mục tiêu được đánh dấu và đứng ở cửa ra.', 'Hết sức bền do vào quá nhiều ô nguy hiểm.', closest, difference, { range: 1, ...rules })),
    stages(game) {
      return makeStages(game.title, adventureMaps.map((map, i) => [
        ['Giếng mở', 'Lối gấp', 'Đường ngàm đôi', 'Phòng rủi ro', 'Bản đồ cuối'][i],
        'Thu đủ ' + map.join('').split('*').length / 1 + ' dấu mục tiêu'.replace(/^/, ''),
        { map, threat: i > 2 ? 1 : 0, index: i }
      ])).map(stage => ({ ...stage, objective: 'Thu ' + (stage.map.join('').split('*').length - 1) + ' ' + game.rules.objective.toLowerCase() + ' và rời cửa cuối.' }));
    },
    create(game, stage, opt) {
      const tiles = stage.map.join('').split('');
      return {
        cols: 6, pos: tiles.indexOf('@'), exit: tiles.indexOf('E'), tiles,
        energy: game.rules.gate * 4 + 2, maxEnergy: game.rules.gate * 6 + 2, shield: 0,
        health: 9 - difficultyDelta(opt.difficulty), maxHealth: 9 - difficultyDelta(opt.difficulty),
        progress: 0, target: tiles.filter(tile => tile === '*').length, moves: 0, message: ''
      };
    },
    step(s, a, dt, game, stage) {
      const rules = game.rules;
      const tool = indexedAction(a, 'tool-', s.tiles.length);
      if (a.type === 'command' && tool >= 0) {
        const near = adventureGateRange(s, rules, tool);
        if (s.tiles[tool] !== 'g' || !near || s.energy < rules.gate) return s;
        s.tiles[tool] = '.';
        s.energy -= rules.gate;
        s.health = Math.min(s.maxHealth, s.health + (rules.heal || 0));
        if (rules.shield) s.shield = rules.shield;
        s.score += 15;
        record(s, 'Đã mở lối bằng ' + rules.tool.toLowerCase() + '.');
        return s;
      }
      const index = a.type === 'pointer' ? Studio.pick(a, s.cols) : indexedAction(a, 'go-', s.tiles.length);
      if (index < 0 || !neighbors(s.pos, s.cols).includes(index)) return s;
      const tile = s.tiles[index];
      if (tile === '#' || tile === 'g') { s.message = 'Chọn một ô đi được hoặc dùng công cụ ở cửa có chốt.'; return s; }
      if (tile === 'E' && s.progress < s.target) { s.message = 'Còn mục tiêu trên bản đồ. Chưa thể rời cửa.'; return s; }
      s.pos = index;
      record(s);
      if (tile === '!') {
        if (s.shield) { s.shield--; s.message = 'Lá chắn đã chặn nguy hiểm vừa rồi.'; }
        else { s.health -= rules.hurt + stage.threat; s.message = 'Ô nền nguy hiểm làm hao sức bền.'; }
      }
      if (tile === '*') {
        s.progress++;
        s.tiles[index] = '.';
        s.energy = Math.min(s.maxEnergy, s.energy + (rules.recharge || 0));
        s.health = Math.min(s.maxHealth, s.health + (rules.rest || 0));
        s.score += 100;
        s.message = 'Đã lấy ' + rules.objective.toLowerCase() + '.';
      }
      if (s.health <= 0) lost(s, 'Đã kiệt sức trước khi về cửa.');
      else if (tile === 'E') won(s, 'Mang toàn bộ ' + rules.objective.toLowerCase() + ' về nơi an toàn.');
      return s;
    },
    describe(s, game) {
      const rules = game.rules;
      const actions = s.tiles.flatMap((tile, i) => tile === 'g' && adventureGateRange(s, rules, i)
        ? [button('tool-' + i, rules.tool + ' · ô ' + (i + 1), undefined, s.energy < rules.gate)] : []);
      actions[0] && (actions[0].key = 'f');
      const cells = s.tiles.map((tile, i) => {
        const name = i === s.pos ? 'Người chơi' : ({ '#': 'Vách', 'g': 'Khóa', '!': 'Nền nguy hiểm', '*': rules.objective, E: 'Cửa ra' })[tile] || 'Lối đi';
        const symbol = i === s.pos ? '●' : ({ '#': '■', g: '◆', '!': '!', '*': '✦', E: '↗' })[tile] || '·';
        const blocked = !neighbors(s.pos, s.cols).includes(i) || tile === '#' || tile === 'g' || tile === 'E' && s.progress < s.target;
        return boardCell(i, 'Ô ' + (i + 1) + ' · ' + name, symbol, i === s.pos, blocked);
      });
      return { summary: 'Vị trí ' + (s.pos + 1) + ' · ' + rules.objective + ' ' + s.progress + '/' + s.target + '. ' + s.message, columns: s.cols, cells, actions,
        stats: [['Năng lượng', s.energy], ['Lá chắn', s.shield]], showCanvas: true, paintedBoard: true, touchControls: false, needsFrame: false };
    },
    draw(ctx, s, opt, game) {
      frame(ctx, s, opt, game, '', '');
      const l = layout(s.cols);
      for (let i = 0; i < s.tiles.length; i++) {
        const p = at(i, l), tile = s.tiles[i], half = l.size * .46;
        const palette = { '#': '#162a43', 'g': '#744f87', '!': '#823e40', '*': '#397774', E: '#267852' };
        const fill = palette[tile] || (i % 2 === 0 ? '#253d5b' : '#294563');
        panel(ctx, p.x - half, p.y - half - 2, half * 2, half * 2 - 3, fill, '#a4c2e970', 7);
        if (i === s.pos) unit(ctx, p.x, p.y + 3, colorFor(game), 'robot', 1);
        else if (tile === '*') gem(ctx, p.x, p.y, 18, '#ffd66d');
        else if (tile === 'E') text(ctx, '↗', p.x, p.y, 28);
        else if (tile === '!') text(ctx, '!', p.x, p.y, 25, '#ffd2a9');
        else if (tile === 'g') text(ctx, '◆', p.x, p.y, 22, '#efd8fb');
      }
    },
    replay(s, game) {
      const goals = s.progress === s.target ? [s.exit] : s.tiles.flatMap((tile, i) => tile === '*' ? [i] : []);
      const getPaths = allowHazards => goals.map(end => path(s.pos, end, i => neighbors(i, s.cols), j => s.tiles[j] !== '#' && (allowHazards || s.tiles[j] !== '!') && (j !== s.exit || end === s.exit))).filter(p => p.length > 1).sort((a, b) => a.length - b.length);
      const [first] = getPaths(false).length ? getPaths(false) : getPaths(true);
      const next = first?.[1];
      if (!Number.isInteger(next)) return null;
      return s.tiles[next] === 'g' ? command('tool-' + next) : { type: 'cell', index: next };
    }
  };
  function adventureGateRange(s, rules, index) {
    const dx = s.pos % s.cols - index % s.cols;
    const dy = Math.floor(s.pos / s.cols) - Math.floor(index / s.cols);
    return (Math.abs(dx) + Math.abs(dy)) <= rules.range && (rules.range === 1 || dx === 0 || dy === 0 || neighbors(s.pos, s.cols).includes(index));
  }

  const intents = {
    jab: { label: 'Đòn nhanh', hurt: 2 },
    slam: { label: 'Đòn nặng', hurt: 4 },
    ward: { label: 'Dựng chắn', hurt: 0 },
    rush: { label: 'Áp sát', hurt: 3 },
    charge: { label: 'Tụ lực', hurt: 0 }
  };
  const arena = {
    number: 4, label: 'Đối kháng và đấu trường', model: 'action', theme: 'stadium', art: 'arena', realtime: true, duration: '3–6 phút',
    controls: 'Đọc ý định đối thủ rồi chọn Đánh, Đỡ, Né, Tụ lực hoặc kỹ năng riêng. Bấm 1–5 để chọn nhanh bằng bàn phím.',
    games: entries([
      ['bloom', 'Đấu Sĩ Nở Hoa', 'Đỡ đòn đúng nhịp để nuôi bông hoa, rồi tung phản công khi bị áp sát.', 'Chặn ý định nhanh, đổi tích điểm phòng thủ thành đòn đánh.', 'Kỹ năng trả lực cao khi đã đỡ hai đòn.', 'blade-duel', 'Phản công tích từ đòn đỡ theo lượt, địch báo ý định thực.', { skill: 'Tung hoa', tech: 'parry', power: 4 }],
      ['glide', 'Đấu Trường Nai Bạc', 'Dùng lướt né để tích lực trên vành đấu trường và phản lại đòn ép góc.', 'Né khi địch sắp áp sát để nuôi kỹ năng băng sân.', 'Lướt gây thêm hai điểm khi vừa né thành công.', 'ring-sumo', 'Dùng ý định địch và trạng thái né để chọn phản đòn, không hất máy khỏi vòng địa lý.', { skill: 'Lướt băng', tech: 'dodge', power: 4 }],
      ['mirror', 'Hiệp Sĩ Mảnh Gương', 'Chọn lúc giật phản chiếu để lấy chính sức nặng của đối thủ đánh lại.', 'Giữ bình tĩnh khi đối thủ dựng chắn, dùng gương khi họ ra đòn.', 'Gương cộng sát thương theo đúng loại đòn đang tới.', 'returning-blade', 'Phản chiếu ý định xác định được ở lượt hiện tại, không ném vật thể rồi bắt về.', { skill: 'Phản chiếu', tech: 'reflect', power: 2 }],
      ['root', 'Cận Vệ Rễ Đá', 'Ghim rễ qua tấm chắn, ngăn đối thủ hồi sức ở lượt tụ lực.', 'Chờ đối thủ tụ lực hoặc dựng chắn rồi dùng rễ.', 'Rễ làm chậm hồi phục hơn đánh thường.', 'street-vanguard', 'Quyết định dựa vào dự báo từng lượt, thay cho chiến đấu cuộn ngang.', { skill: 'Ghim rễ', tech: 'pierce', power: 4 }],
      ['ember', 'Đấu Lò Than Hồng', 'Giữ nhiệt nhờ hồi sức trước khi bùng xung lên đối thủ né xa.', 'Tụ lực để mở sát thương theo dung lượng hiện có.', 'Nhiều lực trước lượt đánh làm sức công tăng.', 'forge-expedition', 'Tụ lực và tiêu hao trong hiệp đấu, không chế tác trang bị.', { skill: 'Xung nhiệt', tech: 'stored', power: 3 }],
      ['tempo', 'Trận Nhịp Kim Đồng', 'Vào nhịp ba lượt để ra đòn kép đúng lúc đối thủ sắp tăng tốc.', 'Đọc số lượt, đợi đến lượt thứ ba để đẩy điểm công.', 'Lượt thứ ba của chu kỳ cho hệ số riêng.', 'rhythm-tap', 'Nhịp đếm gắn với AI và chênh lệch sức bền thay cho gõ đúng nhạc.', { skill: 'Đòn phách ba', tech: 'tempo', power: 3 }],
      ['weave', 'Vũ Sĩ Dệt Lụa', 'Luân phiên thủ và công để tạo nút lụa rồi bứt điểm qua lớp chắn.', 'Dùng nước đi khác lượt trước để phát đòn đan xen.', 'Đánh lặp lại làm mất thưởng đa dạng.', 'time-slice-arena', 'Hiệp theo lượt với thưởng đổi nước, không dùng nhịp thời gian thực.', { skill: 'Dệt móc', tech: 'weave', power: 3 }],
      ['lion', 'Tung Hứng Sư Tử Lam', 'Tập trung điểm công khi đối thủ vừa tấn công và bỏ ngỏ khả năng đỡ.', 'Né đòn áp sát rồi phản công khi đối thủ hụt chân.', 'Kỹ năng giữ điểm khi né trước đòn nhanh và đòn áp sát.', 'kinetic-arena', 'Tấn công theo ý định và ghi nhận nước né thay cho ném vật có quán tính.', { skill: 'Hất sư tử', tech: 'dodge', power: 5 }],
      ['shell', 'Thách Đấu Mai Khắc', 'Dựng mai để nuôi phản công, giữ sức bền qua nhiều hiệp liên tiếp.', 'Tìm thời điểm hồi máy khi sức bền tụt một nửa.', 'Kỹ năng hồi hai sức bền cùng với phản công.', 'shield-defense', 'Đối thủ đối kháng có tốc độ và đòn báo trước, không dùng khiên đỡ đạn từ một hướng.', { skill: 'Hồi mai', tech: 'restore', power: 3 }],
      ['bolt', 'Võ Đài Sét Bọc', 'Gom điện từ đòn nặng, xuyên chắn khi đối thủ đứng yên.', 'Đổi ý định của máy thành đòn phản xạ điện.', 'Phản sét mạnh nhất lúc máy ra đòn nặng.', 'sky-interceptor', 'Đấu cận chiến đọc ý định, không dùng tên lửa đánh chặn mục tiêu bay.', { skill: 'Xả sét', tech: 'reflect', power: 3 }],
      ['foil', 'Hiệp Nắng Rìa Sân', 'Tước giáp bằng đòn giả rồi dùng đòn thật khi đối thủ giữ chắn.', 'Lừa chắn vào lượt ward để nhận thưởng xuyên phòng thủ.', 'Xuyên chắn giúp giảm số vòng phải đánh vào giáp.', 'squad-draft', 'Điều khiển từng hành động đối kháng, thay cho xếp đội tự đánh.', { skill: 'Đâm xuyên', tech: 'pierce', power: 5 }],
      ['crescent', 'Trăng Khuyết Giao Võ', 'Đo năng lượng của mình rồi tung nửa vòng khi sắp đầy.', 'Giữ đủ lực cho cú được cộng từ phần năng lượng chưa xài.', 'Kỹ năng nhận lợi ích theo mức pin lúc chọn.', 'blade-duel', 'Quản lý pin hữu hạn cho đòn theo lượt, có trạng thái giữ và phần thưởng theo pin.', { skill: 'Quét lưỡi trăng', tech: 'stored', power: 2 }],
      ['boomer', 'Vòng Rơi Bậc Thềm', 'Dùng nhịp vào số chẵn lẻ để xoay vật thi đấu về phía đối thủ.', 'Luân phiên giữ lực và phản đòn ở đúng chu kỳ.', 'Kỹ năng trúng mạnh ở pha ba, hụt lợi khi bấm sớm.', 'returning-blade', 'Chu kỳ tổ hợp theo lượt đối kháng, không mô phỏng vật bay theo con trỏ.', { skill: 'Quét vòng', tech: 'tempo', power: 4 }],
      ['silt', 'Bàn Tay Bùn Gốm', 'Nặn sức mạnh bằng hai nước khác nhau để gây đòn biến hóa.', 'Đổi giữa né, đỡ và công để tránh lặp động tác.', 'Đòn dệt mạnh lên sau thao tác khác loại.', 'pottery-wheel', 'Hành động đối kháng có AI và quy tắc biến hóa đòn, không nặn bình.', { skill: 'Tạo thế gốm', tech: 'weave', power: 4 }],
      ['plume', 'Chắn Cánh Chim Mỏ Ngọc', 'Chặn xung rồi dùng lực từ phía đối thủ để đưa điểm tới ngưỡng thắng.', 'Tập trung vào hai lần phòng thủ trước khi dùng cánh.', 'Ưu tiên giữ sinh lực ở các lượt đấu kéo dài.', 'paddle-duel', 'Đỡ tạo cộng dồn kỹ năng khác với biến góc trả bóng liên tục.', { skill: 'Xòe cánh', tech: 'parry', power: 5 }],
      ['sprout', 'Cây Mầm Giữa Vòng Đấu', 'Giữ quyền đứng sân bằng kỹ năng hồi điểm giữa các đợt đối thủ lên lực.', 'Cân nhắc hồi sức và phá máu hơn lựa chọn rút lui.', 'Cây mầm hồi hai sức bền mỗi lần nở kỹ năng.', 'living-world', 'Tài nguyên là sức bền và đòn AI theo hiệp, không mô phỏng quần thể.', { skill: 'Nảy mầm', tech: 'restore', power: 4 }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('arena-' + kind, title, description, loop, decision, 'Giảm sức bền đối thủ về 0 trong giới hạn lượt.', 'Hết sức bền hoặc hết lượt của hiệp.', closest, difference, rules)),
    stages(game) {
      return makeStages(game.title, [
        ['Hiệp đấu đầu', 'Hạ đối thủ chủ yếu áp sát. Quan sát đòn báo.', { hp: 18, sequence: ['jab', 'ward', 'rush', 'charge'], armor: 0, limit: 16 }],
        ['Sàn liên hoàn', 'Đối thủ ghép hai đòn áp sát rồi dựng chắn.', { hp: 22, sequence: ['rush', 'rush', 'ward', 'jab', 'charge'], armor: 0, limit: 21 }],
        ['Đổi nhịp kép', 'Đối thủ lấy lại sức khi tụ lực. Giữ đòn mạnh cho lúc phá.', { hp: 24, sequence: ['ward', 'charge', 'slam', 'rush', 'jab'], armor: 1, limit: 22 }],
        ['Vòng khóa', 'Xuyên chắn dày và phản lại hai đòn nặng liền nhau.', { hp: 28, sequence: ['slam', 'ward', 'slam', 'charge', 'jab'], armor: 2, limit: 26 }],
        ['Võ đài cuối', 'Hạ đối thủ đổi nhịp sau từng lần hồi phục.', { hp: 30, sequence: ['charge', 'slam', 'rush', 'jab', 'ward', 'slam'], armor: 2, limit: 30 }]
      ]);
    },
    create(game, stage, opt) {
      const delta = difficultyDelta(opt.difficulty);
      return { health: 17 - delta, maxHealth: 17 - delta, opponent: stage.hp + delta * 2, enemyMax: stage.hp + delta * 2, energy: 3, guard: 0, rounds: 0, moves: 0, last: '', message: '', age: 1, impact: 0, intentOffset: stage.index === 0 ? 0 : entropy(game, stage, opt.seed) % stage.sequence.length };
    },
    step(s, a, dt, game, stage) {
      if (a.type === 'tick') { s.age = Math.min(1, s.age + dt); return s; }
      const id = actionId(a);
      if (!['strike', 'guard', 'evade', 'gather', 'tech'].includes(id) || id === 'tech' && s.energy < 2) return s;
      const intent = currentIntent(s, stage), rule = game.rules;
      let attack = id === 'strike' ? 3 : 0;
      let incoming = intents[intent].hurt;
      if (id === 'guard') {
        if (incoming) { s.guard = Math.min(3, s.guard + 1); s.energy = Math.min(6, s.energy + 1); }
        incoming = Math.max(0, incoming - 3);
      }
      if (id === 'evade') incoming = intent === 'jab' ? 1 : 0;
      if (id === 'gather') s.energy = Math.min(6, s.energy + 2);
      if (id === 'tech') {
        attack = rule.power;
        const bonus = {
          parry: s.guard * 2, dodge: s.last === 'evade' ? 3 : 0, reflect: incoming,
          pierce: intent === 'ward' || intent === 'charge' ? 3 : 0,
          stored: Math.max(0, s.energy - 2), tempo: (s.rounds + 1) % 3 === 0 ? 3 : 0,
          weave: s.last === 'strike' || s.last === 'gather' ? 3 : 0, restore: s.health < s.maxHealth - 2 ? 1 : 0
        }[rule.tech] || 0;
        attack += bonus;
        s.energy -= 2;
        if (rule.tech === 'parry') s.guard = 0;
        if (rule.tech === 'restore') s.health = Math.min(s.maxHealth, s.health + 2);
        incoming = Math.max(0, incoming - 1);
      }
      if (intent === 'ward' && !(id === 'tech' && rule.tech === 'pierce')) attack = Math.max(0, attack - 1 - stage.armor);
      if (intent === 'charge' && attack === 0) s.opponent = Math.min(s.enemyMax, s.opponent + stage.armor + 1);
      s.opponent -= attack;
      s.health -= s.opponent > 0 ? incoming : 0;
      s.rounds++;
      s.score += attack * 24 + (incoming === 0 && id === 'guard' ? 10 : 0);
      s.impact = attack;
      s.age = 0;
      s.last = id;
      record(s, 'Gây ' + attack + ' · nhận ' + (s.opponent > 0 ? incoming : 0) + ' sức bền.');
      if (s.opponent <= 0) won(s, 'Bạn kiểm soát hiệp đấu và đưa sức bền đối thủ về 0.');
      else if (s.health <= 0 || s.rounds >= stage.limit) lost(s, 'Đã hết sức bền hoặc hết lượt trong hiệp.');
      return s;
    },
    describe(s, game, stage) {
      return { summary: 'Đối thủ báo ' + intents[currentIntent(s, stage)].label.toLowerCase() + '. ' + s.message,
        actions: [
          button('strike', 'Đánh', '1'), button('guard', 'Đỡ', '2'), button('evade', 'Né', '3'), button('gather', 'Tụ lực', '4'),
          button('tech', game.rules.skill + ' · 2 lực', '5', s.energy < 2)
        ], stats: [['Sức đối thủ', Math.max(0, s.opponent)], ['Lực', s.energy + '/6'], ['Thủ đang tích', s.guard], ['Lượt', s.rounds + '/' + stage.limit]],
        touchControls: false, needsFrame: s.age < .34 };
    },
    draw(ctx, s, opt, game, stage) {
      frame(ctx, s, opt, game, 'Hiệp đấu · Lượt ' + (s.rounds + 1), 'Đọc đòn rồi chọn hành động phù hợp.');
      poly(ctx, [[126, 291], [573, 291], [686, 392], [35, 392]], '#142f51', '#76d5ef99');
      for (const x of [126, 238, 350, 462, 573]) line(ctx, [[x, 291], [350 + (x - 350) * 1.42, 392]], '#8ac7e75e', 1.5);
      for (const y of [309, 337, 373]) line(ctx, [[146 - (y - 290), y], [573 + (y - 290), y]], '#8ac7e75e', 1.5);
      bar(ctx, 36, 67, 248, s.health, s.maxHealth, '#87f5b3');
      bar(ctx, 436, 67, 248, s.opponent, s.enemyMax, '#ffa4b8');
      text(ctx, 'Bạn · ' + Math.max(0, s.health), 42, 93, 17, '#d6f9eb', 'left');
      text(ctx, 'Đối thủ · ' + Math.max(0, s.opponent), 677, 93, 17, '#ffe3e9', 'right');
      const snap = opt.reducedMotion ? 0 : Math.max(0, 1 - s.age / .31) * s.impact * 3;
      unit(ctx, 190 + snap, 287, colorFor(game), 'soldier', 2);
      unit(ctx, 529 + snap * .3, 287, '#ffa9c1', 'robot', 2);
      if (s.last === 'guard') circle(ctx, 190, 274, 45, '#92f1ab20', '#92f1ab', 4);
      panel(ctx, 224, 128, 272, 49, '#233c60');
      text(ctx, intents[currentIntent(s, stage)].label, 360, 152, 23);
      if (snap) line(ctx, [[243 + snap, 264], [503, 276]], '#ffdb9f', 7);
    },
    replay(s, game, stage) {
      // Search legal action sequences against the real intent and energy rules.
      const verbs = ['tech', 'strike', 'guard', 'gather', 'evade'];
      let search = [{ state: { ...s }, start: null }];
      for (let depth = 0; depth < 7; depth++) {
        const next = [];
        for (const node of search) {
          for (const verb of verbs) {
            if (verb === 'tech' && node.state.energy < 2) continue;
            const state = { ...node.state };
            arena.step(state, command(verb), 0, game, stage);
            const start = node.start || verb;
            if (state.status === 'won') return command(start);
            if (state.status === 'playing') next.push({ state, start });
          }
        }
        const value = row => -row.state.opponent * 1.5 + row.state.health * .9 + row.state.energy * .5 + row.state.guard * .3;
        next.sort((a, b) => value(b) - value(a));
        if (!next.length) break;
        const best = new Map();
        for (const row of next) {
          const key = [row.state.opponent, row.state.health, row.state.energy, row.state.guard, row.state.last].join('/');
          if (!best.has(key)) best.set(key, row);
          if (best.size >= 12) break;
        }
        search = [...best.values()];
      }
      return command(search[0]?.start || 'strike');
    }
  };
  function currentIntent(s, stage) { return stage.sequence[(s.rounds + s.intentOffset) % stage.sequence.length]; }


  const roomLabels = {
    refuge: 'Trạm nghỉ', relic: 'Dấu cổ', market: 'Quán trao đổi', clash: 'Cửa thử thách', vault: 'Kho sâu', scout: 'Bản đồ nhánh'
  };
  const roguelite = {
    number: 5, label: 'Roguelite và mê cung', model: 'story', theme: 'temple', art: 'maze', duration: '6–12 phút',
    controls: 'Chọn một phòng ở mỗi tầng. Đọc lợi ích, phí và mục tiêu trước khi tiến tới cửa cuối. Có thể xem các nhánh bằng nút số 1–3.',
    games: entries([
      ['seals', 'Mê Cung Dấu Đồng', 'Chọn nhánh trong hầm ngầm để lấy đủ dấu đồng mà vẫn còn sinh lực ở cánh cửa.', 'Gom ấn từ phòng cổ, nghỉ hoặc đổi tiền lấy dấu nếu thiếu.', 'Nhánh cổ cho ấn miễn phí, kho sâu cho tiền với cái giá sức bền.', 'dungeon-chronicle', 'Rẽ đường, giao dịch và đủ ấn để thoát; lựa chọn phòng thay cho giao tranh theo ô.', { goal: 'seals', perk: 'market', gift: 1, risk: 1 }],
      ['warden', 'Gian Sâu Hộ Mạch', 'Qua hầm nhiều đường rẽ, giữ sức bền và gom khiên trước lối sâu.', 'Chọn trạm nghỉ để tích một lần giảm tổn thương.', 'Dự trữ lá chắn từ trạm nghỉ giúp qua kho nhiều nguy hiểm.', 'rewind-warden', 'Lá chắn kiếm bằng nhánh nghỉ, một chiều từng tầng mà không tua lại.', { goal: 'vigor', perk: 'shield', gift: 2, risk: 1 }],
      ['furnace', 'Ngách Lò Luyện Hơi', 'Thu dầu lửa ở nhánh cổ hay mạo hiểm lấy nhiều hơn từ buồng nóng.', 'Tích dầu làm tiền và dùng cửa an toàn để bảo toàn sinh lực.', 'Buồng nóng trả nhiều tiền nhưng lượng đau tăng theo độ sâu.', 'forge-expedition', 'Quản trị đường nhánh và vật phẩm trong lượt chạy, không có bước nung rèn vật thể.', { goal: 'coins', perk: 'riskpay', gift: 2, risk: 2 }],
      ['scribe', 'Ký Lục Lối Xoắn', 'Qua mỗi tầng học một mảnh mật mã, kết sổ khi đạt dấu cần thiết.', 'Dò bản đồ để nhận dấu và giảm hậu quả ở nhánh nguy hiểm.', 'Lấy bản đồ cộng ấn nhưng bớt chỗ đi kho tiền.', 'clockloop-story', 'Mỗi lần rẽ sinh tài nguyên và phải đạt ngưỡng, không lặp thời gian kể chuyện.', { goal: 'seals', perk: 'scout', gift: 2, risk: 1 }],
      ['blue', 'Hầm Nước Lưng Đồi', 'Tìm luồng nước sạch trước khi ngập kho và mở cửa thoát bằng nhật ký ấn.', 'Dùng trạm nghỉ để lọc nước và giảm nguy hiểm bước kế.', 'Trạm sạch hồi sức nhiều, kho sâu dễ đẩy người chơi quá ngưỡng chịu.', 'relic-room', 'Có lựa chọn đường theo nguồn lực và kết quả sinh tồn qua tầng.', { goal: 'vigor', perk: 'rest', gift: 3, risk: 2 }],
      ['merchant', 'Mười Hòm Hoàng Sa', 'Mang đủ giá trị khỏi chuỗi kho, đổi lộ phí theo lượng tiền đang giữ.', 'Dùng chợ mua thêm hiệu quả khi đã có nhiều đồng.', 'Chợ nhân lợi ích nếu trả đủ vốn, còn kho tiêu sinh lực.', 'tide-merchants', 'Một lượt rẽ nhánh không quay lại với sức bền và phí chợ, không chạy tuyến hàng hóa nhiều cảng.', { goal: 'coins', perk: 'compound', gift: 1, risk: 1 }],
      ['crest', 'Ngã Rẽ Mỏm Sơn Ca', 'Phá cửa thử thách trong hốc đá để kiếm ấn theo tuyến khó.', 'Cân nhắc phòng giao tranh, vốn cho ấn vì chọn đường chủ động.', 'Mạo hiểm mang thêm ấn sớm nhưng tốn sức ở đoạn sau.', 'dungeon-chronicle', 'Phần thưởng ấn riêng theo loại phòng và nhánh rẽ được chọn.', { goal: 'seals', perk: 'brave', gift: 1, risk: 2 }],
      ['canopy', 'Bản Đồ Vòm Lá', 'Giữ đủ sức qua các lối vòm, dùng bản đồ nhánh để tích gió nhẹ.', 'Tìm bản đồ thay cho nghỉ khi cần vừa tránh hại vừa kiếm tiền.', 'Đường khảo sát giảm hao sức của lần mạo hiểm kế tiếp.', 'cartographer-expedition', 'Cảnh báo nhánh và lá chắn cho lượt chạy, không điền lưới bản đồ.', { goal: 'vigor', perk: 'shield-scout', gift: 2, risk: 2 }],
      ['echo', 'Hốc Vang Kho Dưới', 'Tích tiền từ các kho nối nhau nhưng kẹt trần sức bền khi vào nhánh xuống sâu.', 'Lặp tuyến kho để nhân thưởng hoặc ngắt chuỗi để nghỉ.', 'Hai kho liên tiếp thêm lợi ích và tăng tổn thương.', 'crystal-excavator', 'Hiệp chọn phòng theo chuỗi có rủi ro cộng dồn, không đào ô.', { goal: 'coins', perk: 'chain', gift: 2, risk: 1 }],
      ['glass', 'Kính Xanh Lối Bí', 'Tích dấu từ hai loại phòng bằng cách giữ cặp nhánh khác nhau.', 'Xen kẽ phòng cổ và bản đồ để mở khóa thưởng.', 'Không giữ chuỗi một loại phòng lâu nếu muốn thêm dấu.', 'blackbox-rays', 'Chọn phòng để tích ấn liên kết, không suy đoán tia trong hộp kín.', { goal: 'seals', perk: 'switch', gift: 1, risk: 1 }],
      ['dune', 'Đường Nham Xích', 'Giữ sinh lực trên cát nóng bằng cách đổi tiền để trữ nước ở quán.', 'Thay vì luôn nghỉ, dành một phần tiền mua hồi lực ở quán.', 'Chợ chữa lành nếu còn vốn nhưng làm chậm tích tiền.', 'frontier-trail', 'Room graph nhiều lối một chiều và thị trường cứu sức, không hành trình bản đồ trực tiếp.', { goal: 'vigor', perk: 'merchant-rest', gift: 3, risk: 3 }],
      ['harbor', 'Kho Muối Chín Ngăn', 'Gom đồng kho muối qua các nhánh có phí, giữ đủ tiền mở lối cuối.', 'Đọc biến động phí rồi đánh đổi kho sâu hoặc nhánh lời ít.', 'Dấu cổ sinh tiền ngay, phối hợp được với cửa quán.', 'auction-guild', 'Mỗi nhánh đem lại một trạng thái và có thể gây mất sức, không đấu giá tài sản.', { goal: 'coins', perk: 'sell-relic', gift: 2, risk: 2 }],
      ['hollow', 'Hốc Ngà Tam Ấn', 'Gặp vết dấu nhiều lớp, dùng khảo sát để chặn hao hụt do bẫy ánh sáng.', 'Thu ấn, dựng phòng thủ khi đào nhánh nguy hiểm.', 'Khảo sát cho khiên; kho sâu nạp dấu thay vì chỉ nạp tiền.', 'treasure-grid', 'Có tuyến lựa chọn, bảo vệ và ngưỡng ấn ở cửa, không mở các ô đoán kho báu.', { goal: 'seals', perk: 'deep-seal', gift: 1, risk: 1 }],
      ['winter', 'Hành Lang Mưa Đá', 'Để lối trên qua ngày lạnh, dùng trạm giữa để gom sức trước kho sâu.', 'Tính ngưỡng sức bền và chọn đường hồi phục song song.', 'Trạm nghỉ trao bổ sung năng lượng nếu đang yếu.', 'survivor-camp', 'Chọn phòng trong đường rẽ hữu hạn với mở cửa cuối, không phân phối lương thực theo ngày.', { goal: 'vigor', perk: 'secondwind', gift: 2, risk: 2 }],
      ['rift', 'Bến Rạn Ngũ Khoang', 'Kiếm phí qua bến bằng những cửa thử thách liên tiếp, tránh trả hai lần cùng một lối.', 'Nhận phí mỗi lần vượt cửa thử thách và đổi thành điểm cao hơn.', 'Vượt phòng đối đầu có lời, nghỉ giảm rủi ro trước đoạn sâu.', 'maze-path', 'Tối ưu nhánh lấy tiền với sức bền hữu hạn, không chỉ tìm đường tới đích.', { goal: 'coins', perk: 'contract', gift: 3, risk: 1 }],
      ['lantern', 'Hầm Thắp Đèn Ba Nhánh', 'Đi với ít điện, giữ dấu và đổi nhánh nhờ một lần bật đèn sớm.', 'Lấy dấu cùng chiếc khiên khi chọn đúng lúc phòng cổ.', 'Phòng cổ đầu tiên tạo một lượt bảo vệ cho phòng sau.', 'relic-room', 'Pha rẽ nhánh có nhận ấn và lá chắn theo lượt, thay cho thao tác câu đố phòng cố định.', { goal: 'seals', perk: 'first-relic', gift: 2, risk: 2 }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('fork-' + kind, title, description, loop, decision, 'Đến cửa cuối với đủ chỉ số mà lượt chạy yêu cầu.', 'Hết sức bền hoặc mở cửa khi thiếu chỉ số mục tiêu.', closest, difference, rules)),
    stages(game) {
      return makeStages(game.title, [
        ['Mê cung khai môn', 'Chọn phòng để đạt chỉ số cửa, có trạm nghỉ đều đặn.', { depth: 5, goal: 3, baseRisk: 0 }],
        ['Kho quanh chân dốc', 'Cửa cần nhiều tài nguyên hơn, kho sâu xuất hiện ngay tầng hai.', { depth: 6, goal: 4, baseRisk: 1 }],
        ['Giếng nhánh lệch', 'Qua các nhánh nguy hiểm che lối tắt và thường xuyên dùng khảo sát.', { depth: 7, goal: 4, baseRisk: 2 }],
        ['Vực ngân vang', 'Xử lý đường rẽ ngắn có bẫy để chốt đủ tài nguyên.', { depth: 8, goal: 5, baseRisk: 1 }],
        ['Cửa vàng cuối', 'Đến cửa sau chín tầng, giữ lại đủ chỉ số và sinh lực.', { depth: 9, goal: 6, baseRisk: 2 }]
      ]);
    },
    create(game, stage, opt) {
      const delta = difficultyDelta(opt.difficulty);
      const s = { rng: entropy(game, stage, opt.seed), floor: 0, health: 10 - delta, maxHealth: 11 - delta, coins: 2, seals: 0, shield: 0, last: '', path: [], moves: 0,
        goal: stage.goal * (game.rules.goal === 'coins' ? 2 : 1), message: 'Lối sau khép lại mỗi khi bạn tiến lên.' };
      s.rooms = Array.from({ length: stage.depth }, (_, i) => {
        const pace = game.rules.goal === 'seals' ? 'relic' : game.rules.goal === 'coins' ? 'clash' : 'refuge';
        return shuffle(s, [pace, i % 2 === 0 ? 'scout' : 'market', ['vault', 'clash', 'relic', 'market', 'refuge'][roll(s, 5)]]);
      });
      return s;
    },
    step(s, a, dt, game, stage) {
      if (actionId(a) === 'exit' && s.floor === stage.depth) {
        record(s);
        if (rogueAmount(s, game) >= s.goal && s.health > 0) {
          s.score += s.coins * 10 + s.seals * 45 + s.health * 8;
          won(s, 'Cửa mở. Bạn mang theo thành quả qua ' + stage.depth + ' tầng.');
        } else lost(s, 'Cửa chưa nhận đủ chỉ số. Lần sau hãy chọn thử một nhánh khác.');
        return s;
      }
      const i = indexedAction(a, 'room-', 3);
      const room = i >= 0 ? s.rooms[s.floor]?.[i] : null;
      if (!room) return s;
      const { perk, gift, risk } = game.rules;
      let hurt = 0;
      if (room === 'refuge') {
        s.health = Math.min(s.maxHealth, s.health + 2 + (perk === 'rest' || perk === 'secondwind' && s.health < 5 ? gift : 0));
        if (perk === 'shield') s.shield++;
      } else if (room === 'relic') {
        s.seals++;
        if (perk === 'sell-relic') s.coins += gift;
        if (perk === 'first-relic' && s.seals === 1) s.shield += gift;
        if (perk === 'switch' && s.last === 'scout') s.seals += gift;
      } else if (room === 'market') {
        if (s.coins >= 2) {
          if (perk === 'compound') s.coins += gift + (s.coins >= 4 ? 1 : 0);
          else if (perk === 'merchant-rest') { s.coins -= 2; s.health = Math.min(s.maxHealth, s.health + gift + 1); }
          else { s.coins -= 2; s.seals += perk === 'market' ? 2 : 1; }
        } else s.coins += 2;
      } else if (room === 'scout') {
        s.coins++;
        if (perk === 'scout' || perk === 'switch' && s.last === 'relic') s.seals++;
        if (perk === 'shield-scout' || perk === 'deep-seal') s.shield++;
      } else {
        hurt = room === 'vault' ? risk + 1 : Math.max(1, risk - 1);
        const wealth = room === 'vault' ? 3 : 2;
        hurt += s.floor >= 4 ? stage.baseRisk : 0;
        s.coins += wealth + (perk === 'riskpay' || perk === 'contract' && room === 'clash' ? gift : 0);
        if (perk === 'brave' && room === 'clash' || perk === 'deep-seal' && room === 'vault') s.seals += gift;
        if (perk === 'chain' && s.last === 'vault' && room === 'vault') { s.coins += gift; hurt++; }
      }
      if (hurt && s.shield > 0) { s.shield--; hurt = Math.max(0, hurt - 2); }
      s.health -= hurt;
      s.last = room;
      s.path.push(i);
      s.floor++;
      record(s, roomLabels[room] + (hurt ? ' · mất ' + hurt + ' sinh lực.' : ' · đã đi qua an toàn.'));
      if (s.health <= 0) lost(s, 'Hành trình dừng vì không còn sinh lực.');
      else s.score += 15;
      return s;
    },
    describe(s, game, stage) {
      const rooms = s.rooms[s.floor] || [];
      const goalName = { seals: 'Dấu đã gom', coins: 'Đồng còn giữ', vigor: 'Sức bền còn lại' }[game.rules.goal];
      const actions = rooms.map((room, i) => button('room-' + i, roomLabels[room], String(i + 1))).concat(rooms.length ? [] : [button('exit', 'Thử mở cửa', 'e')]);
      return { summary: 'Tầng ' + Math.min(stage.depth, s.floor + 1) + '/' + stage.depth + ' · ' + goalName + ': ' + rogueAmount(s, game) + '/' + s.goal + '. ' + s.message,
        actions, stats: [['Đồng', s.coins], ['Dấu', s.seals], ['Khiên', s.shield]], touchControls: false, needsFrame: false };
    },
    draw(ctx, s, opt, game, stage) {
      frame(ctx, s, opt, game, 'Lối rẽ đang mở · ' + Math.min(stage.depth, s.floor + 1) + '/' + stage.depth, 'Chọn một phòng ở hàng sáng.');
      const column = 640 / (stage.depth + 1);
      for (let i = 0; i < stage.depth; i++) {
        const x = 48 + i * column;
        for (let j = 0; j < 3; j++) {
          const y = 132 + j * 95;
          if (i < stage.depth - 1) {
            line(ctx, [[x, y], [x + column, y]], '#a9c8dd38', 3);
            if (j < 2) line(ctx, [[x, y], [x + column, y + 95]], '#77c5d535', 2);
            if (j > 0) line(ctx, [[x, y], [x + column, y - 95]], '#77c5d535', 2);
          }
          const room = s.rooms[i][j];
          const tint = { refuge: '#286c57', relic: '#95772b', market: '#386293', clash: '#ab535d', vault: '#7e4caf', scout: '#217789' }[room];
          circle(ctx, x, y, i === s.floor ? 27 : 21, i === s.floor || s.path[i] === j ? tint : '#1d3554', i === s.floor ? '#eefaff' : '#9abcf28a', i === s.floor ? 3 : 1.5);
          text(ctx, ({ refuge: '+', relic: '✦', market: '₫', clash: '!', vault: '◆', scout: '◉' })[room], x, y, 18);
        }
      }
      panel(ctx, 625, 185, 56, 94, '#354f75', '#bae3f5', 12);
      text(ctx, '↗', 653, 229, 27);
      bar(ctx, 38, 394, 440, s.health, s.maxHealth, '#87edaa');
    },
    replay(s, game, stage) {
      if (s.floor >= stage.depth) return command('exit');
      let beam = [{ state: { ...s, path: [...s.path] }, first: -1 }];
      while (beam.length && beam[0].state.floor < stage.depth) {
        const next = beam.flatMap(node => [0, 1, 2].map(i => {
          const state = { ...node.state, path: [...node.state.path] };
          roguelite.step(state, command('room-' + i), 0, game, stage);
          return { state, first: node.first < 0 ? i : node.first };
        })).filter(node => node.state.status !== 'lost');
        const value = node => Math.min(node.state.goal, rogueAmount(node.state, game)) * 7 + node.state.health * 1.2 + node.state.shield + node.state.coins * .2;
        next.sort((a, b) => value(b) - value(a));
        beam = next.slice(0, 24);
      }
      const best = beam.find(node => rogueAmount(node.state, game) >= node.state.goal) || beam[0];
      return command('room-' + (best?.first ?? 0));
    }
  };
  function rogueAmount(s, game) { return s[{ seals: 'seals', coins: 'coins', vigor: 'health' }[game.rules.goal]]; }

  const events = {
    calm: { label: 'Êm', wear: [1, 1, 0] },
    frost: { label: 'Lạnh', wear: [1, 3, 1] },
    storm: { label: 'Bão', wear: [2, 2, 1] },
    dry: { label: 'Khô', wear: [3, 0, 1] },
    hunger: { label: 'Thiếu hàng', wear: [1, 1, 3] },
    surge: { label: 'Dâng cao', wear: [2, 1, 2] }
  };
  const survival = {
    number: 6, label: 'Sinh tồn và phòng thủ căn cứ', model: 'strategy', theme: 'alpine', art: 'camp', duration: '4–9 phút',
    controls: 'Xem dự báo và lượng hao rồi chọn một công việc mỗi ngày. Giữ cả ba tài nguyên lớn hơn 0 cho đến ngày cuối.',
    games: entries([
      ['snow', 'Trạm Lều Băng Trôi', 'Giữ đủ nước, lửa và thực phẩm khi các lạnh đợt lần lượt đổ tới lều.', 'Đọc đợt lạnh, chặt củi hoặc tăng cách nhiệt.', 'Cách nhiệt đổi một nước để chống lạnh và chống mưa trong hai ngày.', 'frontier-colony', 'Có nghề riêng cứu cả ba chỉ số qua dự báo thay cho phân bổ số người vào chỗ làm.', { stock: ['Nước băng', 'Lửa', 'Lương khô'], special: 'Gia cố lớp cách nhiệt', tech: 'shelter', gather: [5, 6, 5], lean: [1, 2, 1] }],
      ['desert', 'Lán Tích Sương Cồn Vàng', 'Sống qua ngày khô bằng cách hứng sương và giữ đủ tấm lợp, hạt dự trữ.', 'Thu nước hoặc mở tấm hứng sương khi dự báo rất khô.', 'Tấm hứng có hiệu quả theo ngày, cho nhiều nước khi trời khô.', 'survivor-camp', 'Thiết bị thu sương phản hồi trực tiếp theo dự báo từng ngày.', { stock: ['Sương', 'Vách lều', 'Hạt'], special: 'Căng tấm hứng sương', tech: 'condense', gather: [6, 5, 5], lean: [2, 1, 1] }],
      ['reef', 'Tiền Trạm Vách Rạn', 'Giữ oxy, mái chắn và đồ ăn khi rạn chịu đợt sóng kéo dài.', 'Thay vách khi biển dâng và dùng đợt êm để gom đồ.', 'Mỗi lớp chắn dùng tiền đồ ăn, có lợi nhất khi sắp bão.', 'abyss-rescue', 'Quản một trạm chịu hao theo ngày, không điều khiển người lặn trong hang.', { stock: ['Oxy', 'Mái chắn', 'Lương khô'], special: 'Khóa đê rạn', tech: 'reinforce', gather: [5, 6, 5], lean: [1, 1, 2] }],
      ['vent', 'Căn Cứ Miệng Ống Khói', 'Giữ độ ẩm, cấu kiện và thức ăn nhờ thay các lõi cũ trong ngày mù.', 'Dự trữ vật liệu trước khi hạ lõi và chuyển sang năng lượng sạch.', 'Thu hồi lõi đổi vật liệu lấy hai tài nguyên khác cùng lúc.', 'thermal-transit', 'Quản dự trữ nhiều ngày có hành động đánh đổi, thay cho cân bằng nhiệt hai vật.', { stock: ['Độ ẩm', 'Cấu kiện', 'Khẩu phần'], special: 'Thu hồi lõi', tech: 'exchange', gather: [5, 6, 5], lean: [1, 2, 1] }],
      ['forest', 'Lều Canh Rừng Tím', 'Sống qua sườn đồi ẩm, giữ lửa cho đêm và dùng cây rừng khi hàng thiếu.', 'Đọc báo hôm sau rồi dùng luống dự trữ để gọi tiếp viện.', 'Luống cây tăng đồng thời nước và thực phẩm, ít hiệu quả trong bão.', 'garden-care', 'Nhiều nhu cầu hao theo dự báo, thu hái gắn với điều kiện sống qua ngày cuối.', { stock: ['Nước mưa', 'Lửa', 'Quả rừng'], special: 'Háo quả dưới tán', tech: 'orchard', gather: [5, 5, 6], lean: [1, 2, 1] }],
      ['nacre', 'Đảo Hứng Mưa Ngọc Trai', 'Quay vòng nước, lều và kho thức ăn để vượt năm hoặc nhiều ngày triều.', 'Dùng bạt lúc mưa lớn và nạp bền lều khi triều lên.', 'Tấm hứng đổi nhiều nước theo đợt bão và triều.', 'tide-merchants', 'Sinh tồn tại một địa điểm với hao dự báo thay cho giao dịch nhiều cảng.', { stock: ['Nước mưa', 'Bền lều', 'Kho thức ăn'], special: 'Mở bạt hứng mưa', tech: 'rain', gather: [6, 5, 5], lean: [1, 2, 2] }],
      ['wind', 'Cabin Giữa Gió Bạc', 'Dự trữ nhiệt và sửa bu-lông để giữ cabin giữa đỉnh gió nhiều ngày.', 'Hãm gió trước lúc bão và luân phiên tiếp vật liệu.', 'Khóa gió đáng giá khi mưa kéo dài song tốn nước.', 'bridgeworks', 'Chống sự cố qua thời gian và ngân kho phụ tùng, không thử tải kết cấu cầu.', { stock: ['Nước', 'Chốt neo', 'Nhiệt'], special: 'Khóa chốt gió', tech: 'barrier', gather: [5, 6, 6], lean: [2, 1, 1] }],
      ['rain', 'Kho Gạo Mưa Bấc', 'Giữ kho lương không cạn khi mưa lạnh làm hao nước sạch và nhiên liệu.', 'Quay vòng công việc để thích nghi với mốc lạnh, bão và thiếu hàng.', 'Có thể đổi lương khô để giữ hai kho khi cùng thấp.', 'bakery-shift', 'Mục tiêu sống qua dự báo thật về hao kho, không sản xuất theo đơn bánh.', { stock: ['Nước', 'Nhiên liệu', 'Gạo'], special: 'Mở kho trao đổi', tech: 'barter', gather: [6, 5, 6], lean: [1, 1, 2] }],
      ['night', 'Bãi Sáng Đêm Dài', 'Duy trì đèn hiệu, cấu kiện và khẩu phần ở trạm đêm.', 'Ưu tiên đèn trước lúc mất sáng, giữ cấu kiện theo nhịp dự báo.', 'Sạc cả ba hướng cho một lượt nhưng mỗi kho được ít.', 'power-grid', 'Chia tài nguyên theo từng ngày và mục tiêu sống qua trọn ca, không nối các đường điện.', { stock: ['Điện đèn', 'Khung trạm', 'Khẩu phần'], special: 'Chạy máy phụ', tech: 'generator', gather: [6, 5, 5], lean: [2, 1, 1] }],
      ['bolts', 'Gian Chờ Trận Bão Đồng', 'Vá mái và gom đinh, thay vì kéo dài ca khi thực phẩm xuống thấp.', 'Chọn bảo dưỡng gấp khi cả hai kho cùng hao trong dự báo.', 'Đóng cọc chịu hao hôm nay và hồi độ bền kho lớn nhất.', 'woodcut-planner', 'Bảo trì mái qua từng trạng thái thời tiết, không tìm thứ tự cắt cây.', { stock: ['Nước', 'Độ bền mái', 'Thức ăn'], special: 'Đóng thêm cọc', tech: 'reinforce', gather: [5, 7, 5], lean: [1, 2, 1] }],
      ['salt', 'Tháp Dự Trữ Muối Nhạt', 'Dùng lõi lọc để không cạn nước ngọt trong đợt khô xen bão.', 'Tích kho hoặc nạp lọc để các dự trữ thấp nhất được ưu tiên.', 'Nạp lọc tăng kho đang thấp nhất, không dành thêm vào kho đã gần đầy.', 'water-utility', 'Bộ lọc dựa vào kho đang thiếu trong ván sinh tồn nhiều ngày.', { stock: ['Nước ngọt', 'Chất lọc', 'Kho lúa'], special: 'Điều tiết lõi lọc', tech: 'triage', gather: [6, 5, 5], lean: [2, 1, 1] }],
      ['marsh', 'Bãi Sậy Giữ Mái', 'Giữ ba kho dự trữ trước khi bãi sậy thay đổi tốc độ nước và gió.', 'Mở xả để không hao vật liệu vào ngày triều dâng.', 'Xả bãi đổi hiệu quả khi không có triều, nên cân mức hao.', 'fluid-gates', 'Giới hạn ngày và tổng nhiều kho thay cho điền mực nước đúng ở một câu đố.', { stock: ['Nước sạch', 'Mái', 'Bắp khô'], special: 'Xả bãi', tech: 'drain', gather: [5, 6, 6], lean: [1, 2, 1] }],
      ['frost', 'Gác Chuông Hơi Ấm', 'Nhặt nhiên liệu từ gác cũ và duy trì quạt tránh căn phòng bị lạnh.', 'Cân nhắc làm ấm cả phòng với dự trữ của riêng bếp.', 'Lò hâm kéo dài bảo vệ khi sắp đến chuỗi lạnh.', 'frontier-colony', 'Bảo vệ qua chuỗi dự báo với lớp nhiệt giảm dần theo ngày.', { stock: ['Nước', 'Hơi ấm', 'Bánh khô'], special: 'Ủ lò', tech: 'long-shelter', gather: [5, 6, 6], lean: [1, 2, 2] }],
      ['smoke', 'Trạm Gió Tro Mỏng', 'Giữ bộ lọc qua các luồng khói, tính dự trữ lúc ván đạt mốc nguy hiểm.', 'Bảo dưỡng lọc hoặc dùng đường gom phụ trong ngày bất lợi.', 'Đổi một lượng nước để chạy cấp cứu hai kho còn lại.', 'wildfire-command', 'Kho dự trữ chịu thời tiết và công việc hằng ngày, không điều đội cứu hỏa trên ô.', { stock: ['Nước', 'Lõi lọc', 'Bánh'], special: 'Cấp cứu bằng bơm', tech: 'emergency', gather: [6, 6, 5], lean: [2, 1, 2] }],
      ['grain', 'Cối Gió Mùa Hạt', 'Lên lịch cối gió để giữ bột, trục quay và nước khỏi cạn qua các ca.', 'Gom từng kho khi yên, chạy cối ở ngày gió thuận.', 'Cối tận dụng bão và gió để bù dự trữ thức ăn nhiều hơn.', 'seasonal-farm', 'Dự báo ảnh hưởng đến hoạt động cối và nhiều kho sống còn, không gieo trồng theo mùa.', { stock: ['Nước', 'Trục cối', 'Bột'], special: 'Chạy cối theo gió', tech: 'mill', gather: [5, 5, 6], lean: [1, 2, 1] }],
      ['aurora', 'Đài Quang Cực Bắc', 'Điều chỉnh máy trạm để không mất nước, pin và lương giữa đợt giá buốt.', 'Tiết kiệm pin trong lạnh, đổi tuyến cứu hộ theo hôm đang thiếu.', 'Gọi xe cứu hộ được một lần, hiệu quả gấp nhiều lần khi kho thấp.', 'lunar-lander', 'Tiếp tế đứng yên có ngày dự báo và tài nguyên cộng dồn; không hạ cánh.', { stock: ['Nước', 'Pin lều', 'Đồ ăn'], special: 'Gọi xe cứu hộ', tech: 'resupply', gather: [6, 6, 5], lean: [2, 2, 1] }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('shelter-' + kind, title, description, loop, decision, 'Sống qua toàn bộ ngày với cả ba kho dự trữ còn dương.', 'Một kho dự trữ về 0 sau khi áp dụng hao hụt.', closest, difference, rules)),
    stages(game) {
      return makeStages(game.title, [
        ['Dự báo thử', 'Sống 5 ngày, có hai ngày êm để chuẩn bị.', { weather: ['calm', 'frost', 'calm', 'dry', 'storm'], supply: 10 }],
        ['Hàng tới trễ', 'Giữ kho trước ngày thiếu hàng xen kẽ ngày lạnh.', { weather: ['hunger', 'dry', 'calm', 'frost', 'hunger', 'storm'], supply: 11 }],
        ['Nước dâng', 'Qua các đợt dâng liên tiếp với hai ngày gió thuận.', { weather: ['surge', 'surge', 'calm', 'storm', 'dry', 'calm', 'hunger'], supply: 11 }],
        ['Đợt lạnh dài', 'Ưu tiên chống lạnh lúc ba ngày lạnh bám phía sau.', { weather: ['calm', 'frost', 'frost', 'storm', 'frost', 'hunger', 'dry', 'calm'], supply: 13 }],
        ['Cứu trạm', 'Giữ bền căn cứ qua chín ngày có đủ năm sự cố khác nhau.', { weather: ['dry', 'storm', 'hunger', 'surge', 'frost', 'calm', 'storm', 'surge', 'hunger'], supply: 14 }]
      ]);
    },
    create(game, stage, opt) {
      const delta = difficultyDelta(opt.difficulty);
      return { day: 0, stock: game.rules.lean.map((value, i) => stage.supply + value + (i === (entropy(game, stage, opt.seed) % 3) ? 1 : 0) - delta), shelter: 0, called: false, moves: 0, message: '',
        maxStock: 24, progress: 0, target: stage.weather.length };
    },
    step(s, a, dt, game, stage) {
      const i = indexedAction(a, 'supply-', 3), special = actionId(a) === 'special';
      if (i < 0 && !special || s.day >= stage.weather.length) return s;
      const weather = stage.weather[s.day], rule = game.rules;
      if (i >= 0) {
        s.stock[i] += rule.gather[i];
        record(s, 'Đã bổ sung ' + rule.stock[i].toLowerCase() + '.');
      } else if (survivalSpecial(s, weather, rule)) record(s, 'Đã dùng ' + rule.special.toLowerCase() + '.');
      else return s;
      const wear = events[weather].wear;
      s.stock = s.stock.map((amount, j) => clamp(amount - Math.max(0, wear[j] - (s.shelter ? 1 : 0)), 0, s.maxStock));
      if (s.shelter) s.shelter--;
      s.day++;
      s.progress = s.day;
      s.score += s.stock.reduce((sum, n) => sum + n, 0) * 2;
      if (s.stock.includes(0)) lost(s, rule.stock[s.stock.indexOf(0)] + ' đã cạn. Ca trực kết thúc.');
      else if (s.day === stage.weather.length) won(s, 'Đội của bạn đã giữ được mọi kho và vượt toàn bộ đợt thời tiết.');
      return s;
    },
    describe(s, game, stage) {
      const forecast = stage.weather.slice(s.day, s.day + 3).map(id => events[id].label);
      const wear = events[stage.weather[s.day]]?.wear || [];
      const preview = { ...s, stock: [...s.stock] };
      const actions = game.rules.stock.map((name, i) => button('supply-' + i, 'Bổ sung ' + name.toLowerCase() + ' +' + game.rules.gather[i], String(i + 1)));
      actions.push(button('special', game.rules.special, '4', !survivalSpecial(preview, stage.weather[s.day], game.rules)));
      return { summary: 'Dự báo ' + (forecast.join(' → ') || 'đã kết thúc') + (wear.length ? ' · Hao ' + wear.join('/') : '') + '. ' + s.message,
        actions, stats: game.rules.stock.map((name, i) => [name, s.stock[i]]).concat([['Ngày', s.day + '/' + stage.weather.length], ['Chắn', s.shelter]]), touchControls: false, needsFrame: false };
    },
    draw(ctx, s, opt, game, stage) {
      frame(ctx, s, opt, game, 'Đồn trú · Ngày ' + Math.min(s.day + 1, stage.weather.length) + '/' + stage.weather.length, 'Nguồn lực phải còn lại sau mức hao cuối mỗi ngày.');
      const accent = colorFor(game);
      poly(ctx, [[326, 181], [380, 136], [490, 161], [437, 211]], '#6c8ab9', '#c7dff3');
      poly(ctx, [[326, 181], [437, 211], [437, 291], [326, 261]], '#254664', '#aac8e3');
      poly(ctx, [[437, 211], [490, 161], [490, 245], [437, 291]], '#193753', '#a6bbdf');
      rect(ctx, 359, 211, 45, 53, '#102440', accent, 5);
      if (s.shelter) circle(ctx, 408, 216, 89, '#a5f5da24', '#a4f1df', 3);
      for (let i = 0; i < stage.weather.length; i++) {
        const x = 35 + i * (650 / stage.weather.length);
        rect(ctx, x, 57, 62, 39, i === s.day ? '#497da0' : i < s.day ? '#183754' : '#263f60', '#9fcaf389', 6);
        text(ctx, events[stage.weather[i]].label, x + 31, 77, 12, '#f5f9ff', 'center', 60);
      }
      game.rules.stock.forEach((name, i) => {
        const x = 36 + i * 218;
        panel(ctx, x, 323, 207, 94, '#2e5576');
        text(ctx, name, x + 103, 348, 16);
        bar(ctx, x + 19, 366, 167, s.stock[i], s.maxStock, colors[i]);
        text(ctx, s.stock[i] + '/' + s.maxStock, x + 103, 392, 21);
      });
    },
    replay(s, game, stage) {
      let queue = [{ state: { ...s, stock: [...s.stock] }, first: '' }];
      for (let depth = 0; depth < Math.min(6, stage.weather.length - s.day); depth++) {
        const next = queue.flatMap(node => ['supply-0', 'supply-1', 'supply-2', 'special'].map(id => {
          const state = { ...node.state, stock: [...node.state.stock] };
          survival.step(state, command(id), 0, game, stage);
          return { state, first: node.first || id };
        })).filter(node => node.state.day > s.day + depth && node.state.status !== 'lost');
        next.sort((a, b) => survivalValue(b.state) - survivalValue(a.state));
        queue = next.slice(0, 32);
        if (!queue.length) break;
      }
      return command(queue[0]?.first || 'supply-' + s.stock.indexOf(Math.min(...s.stock)));
    }
  };
  function survivalValue(s) { return Math.min(...s.stock) * 4 + s.stock.reduce((sum, n) => sum + n, 0) + s.shelter * 3; }
  function survivalSpecial(s, weather, { tech }) {
    const [a, b, c] = s.stock;
    const low = s.stock.indexOf(Math.min(...s.stock));
    switch (tech) {
      case 'shelter': if (a < 2) return false; s.stock[0]--; s.shelter = 2; break;
      case 'condense': s.stock[0] += weather === 'dry' ? 7 : 3; s.stock[2]++; break;
      case 'reinforce': if (c < 2) return false; s.stock[2]--; s.stock[1] += 4; s.shelter = Math.max(s.shelter, 2); break;
      case 'exchange': if (b < 3) return false; s.stock[1] -= 2; s.stock[0] += 3; s.stock[2] += 4; break;
      case 'orchard': s.stock[0] += weather === 'storm' ? 1 : 3; s.stock[2] += 3; break;
      case 'rain': s.stock[0] += ['storm', 'surge'].includes(weather) ? 7 : 2; s.stock[1]++; break;
      case 'barrier': if (a < 3) return false; s.stock[0] -= 2; s.stock[1] += 3; s.shelter = Math.max(s.shelter, 3); break;
      case 'barter': if (c < 4) return false; s.stock[2] -= 3; s.stock[0] += 4; s.stock[1] += 4; break;
      case 'generator': s.stock = s.stock.map(n => n + 2); break;
      case 'triage': s.stock[low] += 5; s.stock[(low + 1) % 3]++; break;
      case 'drain': if (weather === 'surge') { s.stock[1] += 5; s.shelter = 2; } else s.stock[0] += 2; break;
      case 'long-shelter': if (c < 2) return false; s.stock[2]--; s.stock[1] += 2; s.shelter = 3; break;
      case 'emergency': if (a < 4) return false; s.stock[0] -= 3; s.stock[1] += 5; s.stock[2] += 3; break;
      case 'mill': s.stock[2] += weather === 'storm' ? 8 : 4; s.stock[0]++; break;
      case 'resupply': if (s.called) return false; s.stock[low] += 8; s.stock = s.stock.map(n => n + 2); s.called = true; break;
      default: return false;
    }
    return true;
  }


  const rpgEncounters = {
    voices: { title: 'Lời đề nghị', remedy: 'talk', hazard: 2 },
    fracture: { title: 'Lối đi bị vỡ', remedy: 'craft', hazard: 3 },
    fog: { title: 'Đoạn đường không dấu', remedy: 'scout', hazard: 2 },
    ward: { title: 'Vùng chắn căn cứ', remedy: 'guard', hazard: 3 },
    crowd: { title: 'Đoàn người cần giải thích', remedy: 'talk', hazard: 4 },
    torrent: { title: 'Luồng chảy cắt lối', remedy: 'scout', hazard: 3 },
    relay: { title: 'Thiết bị không nhận tín hiệu', remedy: 'craft', hazard: 4 },
    omen: { title: 'Thử thách của người canh', remedy: 'guard', hazard: 4 }
  };
  const skillNames = { talk: 'Đàm phán', craft: 'Sửa tại chỗ', scout: 'Trinh sát', guard: 'Hộ vệ' };
  const questPaths = [
    ['voices', 'fog', 'fracture'], ['fracture', 'ward', 'crowd'],
    ['fog', 'torrent', 'relay'], ['crowd', 'omen', 'ward', 'fracture'],
    ['relay', 'torrent', 'voices', 'omen']
  ];
  const rpg = {
    number: 7, label: 'Nhập vai và chiến dịch', model: 'story', theme: 'forest', art: 'quest', duration: '7–14 phút',
    controls: 'Chọn đường cho đội, rồi dùng kỹ năng phù hợp để giải từng tình huống. Giữ sức bền, tín nhiệm và vật liệu cho chặng cuối.',
    games: entries([
      ['river', 'Hộ Tống Thư Ký Sông Cạn', 'Linh mang lời thỏa thuận vượt sông cạn để mở lại chợ hai bờ.', 'Chọn đi cùng người chèo hay đi nhanh, dùng lời nói để lấy lại sự tin cậy.', 'Đàm phán hiệu quả nhất với đội của Linh; đường ngắn giữ vật liệu nhưng mệt hơn.', 'treaty-dialogue', 'Đoàn có sức bền, vật liệu và thử thách kỹ năng sau lựa chọn lời nói.', { leader: 'Linh', place: 'chợ hạ lưu', ally: 'Người chèo sông', shortcut: 'Lối qua lòng sông cạn', task: 'Chở thư qua hai bờ để người dân gặp lại nhau.', resolve: 'Hai chợ cùng mở từ sáng sớm.', talent: 'talk', boon: 'trust', debt: 2, order: 0 }],
      ['paper', 'Bản Đồ Mực Cánh Bướm', 'Yến tìm triều gió để mang mảnh bản đồ về trước lúc mưa xóa mật dấu.', 'Chọn người dẫn phương hướng hoặc vòng dốc, khảo sát để qua khúc mù.', 'Trinh sát dùng ít sức hơn với đội Yến, nên ưu tiên thám sát khi bản đồ thiếu.', 'cartographer-expedition', 'Quyết định tuyến và tài nguyên đội kể chuyện, không tô sương bản đồ.', { leader: 'Yến', place: 'gác lưu bản', ally: 'Bà bán mực', shortcut: 'Dốc rơi lá', task: 'Giữ mực trên mảnh bản đồ và về gác đúng lúc.', resolve: 'Bản đồ được ép vào tấm kính cuối.', talent: 'scout', boon: 'health', debt: 1, order: 2 }],
      ['alder', 'Gác Chuông Lữ Khách', 'Nam sửa chiếc chuông cũ để tìm lại những người lạc giữa mưa.', 'Đi qua vùng không tiếng rồi chọn hướng sửa mạch hoặc nhờ dân làng.', 'Kỹ sư giúp tiết kiệm vật liệu khi thay lõi.', 'party-jrpg', 'Chọn cách giữ tin cậy và sửa hỏng theo vị trí, chuyến đi có đường hộ tống.', { leader: 'Nam', place: 'gác chuông', ally: 'Người giữ chìa', shortcut: 'Hành lang trên mái', task: 'Làm chuông ngân lại để người đi đường nghe thấy.', resolve: 'Dân làng trở về theo hồi chuông.', talent: 'craft', boon: 'gear', debt: 2, order: 1 }],
      ['firefly', 'Đêm Chuyển Tổ Đom Đóm', 'An giúp đàn đom đóm có tổ mới tránh mưa khi bụi tre cũ ngập sâu.', 'Cử người che đường, chọn lối tắt hoặc đi cùng người biết gió.', 'Hộ vệ nhận ít hao hơn khi chặn cửa canh.', 'creature-tamer', 'Hộ tống qua lựa chọn đường và kỹ năng nhóm, không thuần hóa hay đấu sinh vật.', { leader: 'An', place: 'bụi lau phía tây', ally: 'Người soi đường', shortcut: 'Đê thấp', task: 'Đưa được tổ sáng mới tới bụi lau.', resolve: 'Tổ mới phát lên những vệt sáng đầu tiên.', talent: 'guard', boon: 'health', debt: 2, order: 3 }],
      ['tea', 'Lời Nhắn Từ Bếp Trà', 'Sơn tìm người đã gửi cho mình bức thư để trả lại chiếc ấm xa tay.', 'Tích tin cậy, vượt máy chắn và dùng lời nói với người giữ lối.', 'Tuyến đông người tăng tin cậy, tuyến tắt cần kỹ năng khác.', 'clockloop-story', 'Đi tuyến qua các chương với đội và chỉ số thay cho tua nhiều mốc thời gian.', { leader: 'Sơn', place: 'bến châm trà', ally: 'Chủ quán lá', shortcut: 'Hẻm lát gạch', task: 'Trao chiếc ấm cho người từng gửi lời nhắn.', resolve: 'Ấm được đặt lại lên bếp và thư có hồi âm.', talent: 'talk', boon: 'trust', debt: 1, order: 3 }],
      ['pearl', 'Tờ Khế Ước Ngọc Trai', 'Minh cùng nhóm thợ ngọc phục hồi giao ước mang tới đài hội.', 'Sửa bộ ép dấu hoặc cất lời giải thích ở các giàn chặn.', 'Vật liệu tham gia việc sửa, chi phí giảm với tủ đồ của Minh.', 'treaty-dialogue', 'Đồng thời cân nút gặp người và lỗi vật lý, kết quả tuyến đường nắm theo cờ tiến trình.', { leader: 'Minh', place: 'đài hội', ally: 'Mẹo đóng dấu của thợ ngọc', shortcut: 'Cầu ngọc ngắn', task: 'Đưa khế ước đã hồi phục lên đài hội.', resolve: 'Hai phe cùng đóng dấu lên tờ khế ước mới.', talent: 'craft', boon: 'gear', debt: 1, order: 4 }],
      ['roof', 'Chim Sẻ Qua Mái Gác', 'Hà nuôi chim bị lạc và lần theo đàn để mang chim về nơi có tổ cũ.', 'Hộ vệ ở ngõ hẹp, khảo sát ở mái cao, chuẩn bị dụng cụ theo dấu.', 'Đội của Hà khỏe nhất khi khảo sát trước đoạn mái không có lối ra.', 'wildlife-tracker', 'Dùng kỹ năng đoàn, tài nguyên và kết thúc theo tuyến, không tìm dấu chân.', { leader: 'Hà', place: 'tháp ngói bỏ trống', ally: 'Thợ lợp mái', shortcut: 'Bờ mái khuyết', task: 'Đưa chim về đàn mà không làm gãy giàn tổ.', resolve: 'Chim sẻ hòa vào đàn bên tháp.', talent: 'scout', boon: 'health', debt: 2, order: 1 }],
      ['fabric', 'Người Vá Áo Lễ Hội', 'Vy cần mang cuộn chỉ đến quảng trường để sửa áo trước lúc đèn rước sáng.', 'Chọn người hỗ trợ hoặc đi vội, phân vai đi qua các giàn hỏng.', 'Kỹ năng sửa của Vy giữ lại vật liệu cho chặng cuối.', 'festival-draft', 'Các tình huống có phí sửa và hành trình cốt truyện, không chọn thẻ dự thảo lễ hội.', { leader: 'Vy', place: 'quảng trường vải', ally: 'Tiệm dệt gần ngõ', shortcut: 'Sân phơi vắng', task: 'Trao cuộn chỉ cho đội áo lễ trước hồi chuông.', resolve: 'Đèn rước sáng sau khi chiếc áo cuối được vá.', talent: 'craft', boon: 'gear', debt: 2, order: 0 }],
      ['harp', 'Người Mang Đàn Về Làng', 'Bình băng lối mưa để trao cây đàn cho nhạc công trở về từ bến.', 'Dùng hộ vệ khi đường trơn, xin hỗ trợ qua nhóm giữ cửa.', 'Hành động hộ vệ tốn ít sức nếu giữ đủ sức trước đợt lũ.', 'orchestra-cues', 'Có thử thách đường đi và quản lý đội, không đọc dấu điều khiển nhạc.', { leader: 'Bình', place: 'làng tiếng đàn', ally: 'Đội canh cầu', shortcut: 'Hẻm nước hẹp', task: 'Đưa cây đàn nguyên vẹn qua các lối gập.', resolve: 'Người đàn chơi một khúc mới cho đội hộ tống.', talent: 'guard', boon: 'trust', debt: 1, order: 4 }],
      ['house', 'Lối Về Vườn Đèn Lạnh', 'Chi tìm một góc làng cũ qua những câu chuyện người đi đêm trùng nhau.', 'Chọn lối qua người dẫn tin hoặc theo đèn sáng ngắn hơn.', 'Đàm phán quan trọng ở màn có nhóm người chờ giải thích.', 'station-detective', 'Đoàn chủ động vượt tình huống hội thoại qua nhiều màn, không khoanh nghi phạm.', { leader: 'Chi', place: 'vườn đèn', ally: 'Người gác hoa', shortcut: 'Bờ rào sau vườn', task: 'Tìm đúng vườn đèn trong lời kể của bà.', resolve: 'Đèn cuối vườn ghi ra tên góc làng cũ.', talent: 'talk', boon: 'trust', debt: 3, order: 2 }],
      ['tide', 'Hành Trình Tua Gió', 'Tâm đem chiếc phao báo gió qua cửa nước thay đổi giữa các buổi.', 'Chọn ghép đội với người giữ cọc hoặc lội lối thấp có nước xoáy.', 'Nhìn kỹ đoạn có dòng chảy giúp đoàn ít hao.', 'sail-regatta', 'Quản đội và nhiệm vụ sửa phao theo chương, không đua thuyền.', { leader: 'Tâm', place: 'cọc phao ngoài vịnh', ally: 'Thợ vá lưới', shortcut: 'Lối nước rút', task: 'Gắn lại phao cho tàu nhỏ biết khi nào nên cập.', resolve: 'Phao quay đúng hướng. Thuyền nhỏ về theo luồng.', talent: 'scout', boon: 'gear', debt: 2, order: 3 }],
      ['mirror', 'Mảnh Gương Mùa Nồm', 'Phương tìm bộ phận còn thiếu để ráp gương hồi tưởng cho người thợ già.', 'Dùng kỹ năng sửa khóa ở đoạn công trình và có thể xin chỗ ở qua đêm.', 'Chọn đường hợp tác để có đủ vật liệu khi qua buồng ẩm.', 'lens-bench', 'Cốt truyện thông qua kỹ năng nhóm và quản vật liệu, không đo vị trí tiêu điểm.', { leader: 'Phương', place: 'nhà gương', ally: 'Người học việc', shortcut: 'Đoạn máng mưa', task: 'Gắn đủ mảnh lên tường để ánh sáng đi qua.', resolve: 'Bức tường gương phản lại màu trời chiều.', talent: 'craft', boon: 'gear', debt: 3, order: 2 }],
      ['bell', 'Chuyến Đi Trả Chuông Gió', 'Quang giữ an toàn cho chiếc chuông gió của một người thợ xa làng.', 'Thử vào lối hợp tác khi nhiều người, dùng hộ vệ trong đoạn khóa.', 'Mỗi lối đem một ưu thế và trở ngại cho chương tiếp.', 'ability-gated-quest', 'Lựa chọn đồng hành tạo trạng thái lưu và đường có rủi ro, không mở kỹ năng để lùi map.', { leader: 'Quang', place: 'ban công mây', ally: 'Bác bảo vệ ngõ', shortcut: 'Sân sau gác chuông', task: 'Để chiếc chuông trở lại hiên nhà từng treo nó.', resolve: 'Chuông trở lại hiên và gió bật lên âm đầu.', talent: 'guard', boon: 'health', debt: 2, order: 1 }],
      ['weaver', 'Tấm Vải Qua Gió Lào', 'Nhi cần đưa mô-típ dệt về chợ, đổi người dẫn đường tùy đoạn gió.', 'Dò lối, xin lời chỉ dẫn và chia phần dự trữ tùy điểm gió.', 'Người giỏi trinh sát tránh hao sức ở đoạn không có dấu mốc.', 'word-tiles', 'Đội hợp tác và văn bản tình huống có hậu quả, không ghép vật bằng chữ.', { leader: 'Nhi', place: 'chợ vải phía núi', ally: 'Người nhuộm lá', shortcut: 'Sườn đất gió Lào', task: 'Mang mẫu dệt qua núi để giữ kiểu vải cổ.', resolve: 'Chợ ghi lại kiểu vải trên dải màu mới.', talent: 'scout', boon: 'health', debt: 3, order: 4 }],
      ['boat', 'Lời Dặn Ở Bến Gỗ', 'Dương đi tìm lá cờ bến để mở lễ thả đèn cho khách trở về.', 'Cân tin cậy, dùng lời nói giúp người gác cửa hiểu nhiệm vụ.', 'Hợp tác đổi một chi phí trước mắt lấy một đồng minh ở chặng sau.', 'treaty-dialogue', 'Gặp cả tình huống đường đi, đèn và phòng thủ; có thể chọn tuyến ngắn hoặc tuyến kết bạn.', { leader: 'Dương', place: 'bến thả đèn', ally: 'Người chờ chuyến cuối', shortcut: 'Cầu gỗ ít người', task: 'Treo lá cờ lên cột bến để báo khách tập hợp.', resolve: 'Đèn trôi ra bến sau tiếng người reo.', talent: 'talk', boon: 'trust', debt: 2, order: 1 }],
      ['key', 'Chìa Khóa Giàn Bí', 'Mai mang chìa cuối về thư viện ngoài trời để kịp mở cửa tối.', 'Hộ vệ trên lối ngược gió và chuẩn bị dụng cụ mở các van hỏng.', 'Giữ sức cho đoạn cuối khi người gác cần hộ vệ che bụi.', 'party-jrpg', 'Đổi độ an toàn và chi phí theo tuyến có dấu từ màn trước, mục tiêu mở thư viện riêng.', { leader: 'Mai', place: 'thư viện giàn bí', ally: 'Bà thủ thư', shortcut: 'Lối qua luống vắng', task: 'Mở cửa thư viện cho những người đọc đến muộn.', resolve: 'Cánh cửa mở, người đọc nối hàng dưới giàn bí.', talent: 'guard', boon: 'gear', debt: 1, order: 0 }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('party-' + kind, title, description, loop, decision, 'Giải hết tình huống trong chặng và đạt mục tiêu nhiệm vụ.', 'Đội hết sức bền hoặc hết số lượt chuẩn bị.', closest, difference, rules)),
    stages(game) {
      return makeStages(game.title, [
        ['Lời lên đường', game.rules.task + ' Tìm cách vượt ba trở ngại đầu tiên.', { events: questPaths[game.rules.order], stock: 7, limit: 8 }],
        ['Qua đường rẽ', 'Chọn người dẫn và đi qua chặng gặp hai dạng trở ngại mới.', { events: questPaths[(game.rules.order + 1) % 5], stock: 6, limit: 9 }],
        ['Dấu đêm trên ngõ', 'Đội cần giữ vật liệu và sức khi các lối rẽ khó dần.', { events: questPaths[(game.rules.order + 2) % 5], stock: 6, limit: 9 }],
        ['Trạm hội quân', 'Dùng ưu thế từ đồng minh hoặc tự đi khi cần giữ vật liệu.', { events: [...questPaths[(game.rules.order + 3) % 5], 'ward'], stock: 6, limit: 11 }],
        ['Lời hẹn cuối', 'Tới ' + game.rules.place + ' và thực hiện lời hứa.', { events: [...questPaths[(game.rules.order + 4) % 5], 'relay', 'omen'], stock: 8, limit: 12 }]
      ]);
    },
    create(game, stage, opt) {
      const delta = difficultyDelta(opt.difficulty);
      const former = opt.progress?.flags?.route;
      const firstName = game.rules.leader;
      return {
        route: '', health: 12 - delta, maxHealth: 12 - delta, trust: stage.stock + (former === 'ally' ? 2 : 0),
        gear: stage.stock + (former === 'short' ? 2 : 0), prepared: 0, scene: 0, moves: 0,
        encounters: stage.events.slice(), turnLimit: stage.limit, target: stage.events.length,
        progress: 0, message: firstName + ' nhìn thấy hai lối đang mở.'
      };
    },
    step(s, a, dt, game, stage) {
      const id = actionId(a), rule = game.rules;
      if (id === 'ally' || id === 'short') {
        if (s.route) return s;
        s.route = id;
        if (id === 'ally') {
          s.gear--;
          s[rule.boon] += 2;
          s.health = Math.min(s.health, s.maxHealth);
          s.message = rule.ally + ' đồng hành. Đội nhận lợi thế của tuyến kết bạn.';
        } else {
          s.health -= rule.debt;
          s.gear += rule.debt + 1;
          s.encounters[0] = s.encounters[0] === 'torrent' ? 'ward' : 'torrent';
          s.message = 'Đội qua ' + rule.shortcut.toLowerCase() + '. Mang thêm đồ, hao sức và gặp trở ngại khác ở đầu lối.';
        }
        s.moves++;
        return s;
      }
      if (!s.route || s.scene >= s.target) return s;
      const challenge = rpgEncounters[s.encounters[s.scene]];
      if (id === 'prepare') {
        s.health = Math.min(s.maxHealth, s.health + 2);
        s.trust++;
        s.gear++;
        s.prepared = Math.min(1, s.prepared + 1);
        record(s, 'Đội đã chuẩn bị thêm nguồn lực. Vẫn còn tình huống phía trước.');
      } else if (skillNames[id]) {
        const resource = (id === 'talk') ? 'trust' : id === 'craft' || id === 'scout' ? 'gear' : 'health';
        const cost = id === rule.talent ? 1 : id === 'craft' ? 3 : 2;
        if (s[resource] < cost) return s;
        s[resource] -= cost;
        const fit = challenge.remedy === id;
        if (!fit) s.health -= Math.max(1, challenge.hazard - s.prepared);
        else {
          s.score += 85;
          if (id === 'talk') s.gear++;
          if (id === 'scout') s.trust++;
        }
        s.prepared = 0;
        s.scene++;
        s.progress = s.scene;
        record(s, fit ? 'Kỹ năng phù hợp, đoàn vượt qua an toàn.' : 'Đã đi qua nhưng tốn thêm sức vì kỹ năng khác tình huống.');
        if (s.health > 0 && s.scene >= s.target) {
          s.campaignFlags = { route: s.route, trust: s.trust, routeName: s.route === 'ally' ? rule.ally : rule.shortcut };
          const close = s.route === 'ally' ? 'Đoàn cảm ơn người đồng hành ở điểm đến.' : 'Đoàn đến sớm và dành vật liệu còn lại cho trạm.';
          won(s, (stage.index === 4 ? rule.resolve : 'Đội chạm mốc tiếp theo của hành trình.') + ' ' + close);
        }
      } else return s;
      if (s.health <= 0 || s.status === 'playing' && s.moves >= s.turnLimit) lost(s, 'Đội hết sức bền hoặc chậm quá số lượt cho phép.');
      return s;
    },
    describe(s, game) {
      const rule = game.rules, challenge = rpgEncounters[s.encounters[s.scene]];
      const actions = s.route ? [
        ...Object.entries(skillNames).map(([id, name], i) => {
          const cost = id === rule.talent ? 1 : id === 'craft' ? 3 : 2;
          const resource = id === 'talk' ? 'trust' : id === 'guard' ? 'health' : 'gear';
          return button(id, name + ' · ' + cost, String(i + 1), s[resource] < cost);
        }), button('prepare', 'Chuẩn bị đội hình', '5')
      ] : [button('ally', 'Nhờ ' + rule.ally, '1'), button('short', rule.shortcut, '2')];
      const tip = challenge ? challenge.title + ' · Phù hợp: ' + skillNames[challenge.remedy].toLowerCase() + '.' : '';
      return { summary: (s.route && s.status === 'playing' ? tip + ' ' : '') + s.message, actions,
        story: { speaker: rule.leader, text: !s.route ? rule.task : s.status === 'won' ? s.message : 'Đoàn hướng tới ' + rule.place + '. ' + tip, summary: s.route === 'ally' ? 'Đồng hành: ' + rule.ally : s.route === 'short' ? 'Đường ngắn: ' + rule.shortcut : '' },
        stats: [['Sức bền', s.health + '/' + s.maxHealth], ['Tin cậy', s.trust], ['Vật liệu', s.gear],
          ['Tình huống', s.scene + '/' + s.target], ['Lượt', s.moves + '/' + s.turnLimit]], touchControls: false, needsFrame: false };
    },
    draw(ctx, s, opt, game) {
      frame(ctx, s, opt, game, game.rules.leader + ' · Đích ' + game.rules.place, 'Mỗi kỹ năng tiêu hao nguồn lực đang hiển thị.');
      poly(ctx, [[77, 351], [178, 278], [329, 259], [501, 228], [637, 137], [657, 168], [526, 260], [340, 294], [209, 318], [111, 383]], '#274565', '#779eb986');
      const step = Math.min(4, Math.floor(s.scene / Math.max(1, s.target) * 5));
      for (let j = 0; j < 5; j++) {
        const x = [147, 266, 389, 531, 632][j], y = [331, 282, 266, 233, 154][j];
        circle(ctx, x, y, j === step ? 22 : 12, j <= step ? colorFor(game) : '#364e6b', '#ddeefd', 2);
        if (j === step) unit(ctx, x, y - 9, colorFor(game), 'soldier', 1.28);
      }
      panel(ctx, 37, 65, 361, 80, '#1c3757');
      text(ctx, s.route ? (rpgEncounters[s.encounters[s.scene]]?.title || 'Chặng kết thúc') : 'Hai lối tới nơi hẹn', 57, 90, 21, '#ecf6ff', 'left', 325);
      text(ctx, 'Tin cậy ' + s.trust + ' · Vật liệu ' + s.gear, 57, 119, 17, '#e2ecff', 'left', 325);
      if (s.route === 'ally') unit(ctx, 91, 331, '#ffd5a8', 'flag', .85);
    },
    replay(s, game) {
      if (!s.route) return command('ally');
      const encounter = rpgEncounters[s.encounters[s.scene]];
      if (!encounter) return null;
      const id = encounter.remedy, need = id === game.rules.talent ? 1 : id === 'craft' ? 3 : 2;
      const resource = id === 'talk' ? 'trust' : id === 'guard' ? 'health' : 'gear';
      return command(s[resource] <= need ? 'prepare' : id);
    }
  };

  const suspects = ['An', 'Bình', 'Chi', 'Dương'];
  const caseRules = {
    time(v) {
      const desk = n => n % 2 ? 'bắc' : 'nam';
      return ['Phải đến vào đúng ' + (8 + v) + ' giờ.', 'Vé ở bàn phía ' + desk(v) + '.', 'Đồng hồ cửa không bị chỉnh.', n => (8 + n) + ':00 · Vé ' + desk(n), n => n === v];
    },
    sum(v) { return ['Phiếu cần đúng ' + (6 + v * 2) + ' đồng.', 'Có hai khoản độc lập, hãy cộng chúng.', 'Không có khoản phụ nào khác.', n => (3 + n) + ' + ' + (3 + n) + ' đồng', n => n === v]; },
    color(v) { const colors = ['xanh', 'vàng', 'hồng', 'tím']; return ['Mảnh vải màu ' + colors[v] + ' nằm ở móc trên.', 'Mỗi người mang một màu khác nhau.', 'Màu trên phiếu không liên quan màu trang phục.', n => 'Vải ' + colors[n], n => n === v]; },
    duration(v) { return ['Cửa mở không quá ' + (4 + v) + ' phút.', 'Ứng viên phải mất ít nhất đúng ' + (4 + v) + ' phút mới đến nơi.', 'Dùng thời lượng đường đi, không dùng giờ xuất phát.', n => 'Qua cửa sau ' + (4 + n) + ' phút', n => n === v]; },
    pair(v) { return ['Người mở có ' + v + ' con dấu tròn.', 'Người đó cũng có đúng hai dấu vuông.', 'Các hình được kiểm theo khay riêng.', n => n + ' tròn và 2 vuông', n => n === v]; },
    order(v) { const symbols = ['○', '◇', '□', '△']; return ['Móc giữa có dấu ' + symbols[(v + 1) % 4] + '.', 'Chọn dãy đi theo vòng ○ → ◇ → □ → △.', 'Mỗi lựa chọn liệt kê ba dấu theo thứ tự vào.', n => [symbols[n], symbols[(n + 1) % 4], symbols[(n + 2) % 4]].join(' → '), n => n === v]; },
    north(v) { return ['Bụi nằm cách cổng ' + (v + 1) + ' ô theo hướng bắc.', 'Không có bước nào theo hàng ngang.', 'Vị trí tính từ cổng phía dưới.', n => 'Bắc ' + (n + 1) + ' ô', n => n === v]; },
    delta(v) { return ['Cân ghi chênh lệch ' + v + ' gam.', 'Mốc thử luôn là 8 gam.', 'Lấy số lớn trừ số nhỏ.', n => (8 + n) + ' gam so với 8', n => n === v]; },
    rate(v) { return ['Ống thử lấy đúng ' + (v + 1) + ' phần sau một phút.', 'Bản ghi ứng viên tính trong hai phút.', 'Chia số phần cho hai để đối chiếu.', n => (2 * (n + 1)) + ' phần / 2 phút', n => n === v]; },
    shift(v) { return ['Miếng khóa đang chỉ nấc ' + ((v + 1) % 4 + 1) + ' sau khi xoay phải một nấc.', 'Bánh răng có 4 nấc; 4 quay về 1.', 'Chọn nấc trước khi thao tác.', n => 'Ban đầu ở nấc ' + (n + 1), n => n === v]; },
    split(v) { return ['Khay bên trái có ' + (v + 2) + ' phiếu.', 'Hai khay có tổng cộng 8 phiếu.', 'Chọn số phiếu của khay phải.', n => (6 - n) + ' phiếu bên phải', n => n === v]; },
    tag(v) { const tags = ['lá', 'sóng', 'đá', 'mây']; return ['Thẻ nhận việc có biểu tượng ' + tags[v] + '.', 'Chỉ nhìn biểu tượng trên góc thẻ.', 'Mỗi biểu tượng chỉ có một người mang.', n => 'Thẻ ' + tags[n], n => n === v]; },
    arch(v) { return ['Cửa trượt có thể nhấc tối đa ' + (v + 4) + ' cm.', 'Chọn thanh dài nhất vẫn vừa khe.', 'Các thanh khác nhau từng centimét.', n => 'Thanh ' + (n + 4) + ' cm', n => n === v]; },
    checkpoint(v) { return ['Đã có dấu ở cả hai chốt, chốt đầu ' + (v + 1) + '.', 'Chốt sau cách chốt đầu hai đơn vị.', 'Chọn phiếu có cả hai số đúng thứ tự.', n => 'Chốt ' + (n + 1) + ' rồi ' + (n + 3), n => n === v]; },
    margin(v) { return ['Dòng cuối phải dư ' + (v + 1) + ' bản in.', 'Tổng số cần giao là 12 bản.', 'Chọn mẻ in có đúng phần dư yêu cầu.', n => 'In ' + (13 + n) + ' bản', n => n === v]; },
    rhyme(v) { const words = ['ngang', 'hè', 'trăng', 'sông']; return ['Mẩu giấy thiếu chữ có vần với ' + ['làng', 'tre', 'vắng', 'đồng'][v] + '.', 'Xét tiếng Việt có dấu trên thẻ.', 'Chỉ cần cùng phần vần, thanh có thể khác.', n => 'Chữ ' + words[n], n => n === v]; }
  };
  const detective = {
    number: 8, label: 'Trinh thám và thoát phòng', model: 'puzzle', theme: 'city', art: 'detective', duration: '3–7 phút',
    controls: 'Mở ba dấu vết rồi chọn một phương án phù hợp. Mỗi đáp án sai tiêu một lượt đối chiếu. Có thể bấm 1–3 xem dấu, D để chọn lá đã đánh dấu.',
    games: entries([
      ['alibi', 'Hồ Sơ Đồng Hồ Ngược', 'Đọc dấu vé và so giờ gặp để dựng lại người tới cửa đúng mốc.', 'Mở biên bản giờ và đối chiếu các lời xác nhận.', 'Giờ cần khớp dấu thời gian chính thức.', 'station-detective', 'Ca nhỏ theo đồng hồ, chọn phương án từ bốn mốc và ba dấu vết. ', { kind: 'time', evidence: ['Nhật ký cửa', 'Mặt vé', 'Biên bản kiểm đồng hồ'] }],
      ['receipt', 'Phiếu Giấy Của Tiệm Cũ', 'Gộp hai khoản trên tờ giấy rách để tìm đúng phiếu đã thanh toán.', 'Mở ô bằng chứng về số tiền và cộng khoản trên từng phương án.', 'Cộng hai khoản trước khi đối chiếu với hóa đơn.', 'logic-grid', 'Đối chiếu hai khoản trên mỗi phiếu theo một tổng đã kiểm chứng.', { kind: 'sum', evidence: ['Tổng công nợ', 'Hai dòng phiếu', 'Ghi chú chủ quầy'] }],
      ['fabric', 'Mảnh Vải Dưới Bậc Sảnh', 'Nhận dạng dây vải bị kéo khỏi móc để tìm đúng cuộn tại sảnh.', 'Xem mảnh vải, vị trí móc và giấy phân đồ rồi chọn thẻ.', 'Gắn dấu với màu của vải, bỏ qua màu áo của người mang.', 'relic-room', 'Chọn từ dấu vật liệu khuất theo bảng màu và vị trí móc.', { kind: 'color', evidence: ['Mảnh thu được', 'Sổ vật tư', 'Sơ đồ móc'] }],
      ['runner', 'Vết Chân Trong Bốn Phút', 'Ghép hai giới hạn để tìm lộ trình vừa kịp qua cửa mở ngắn.', 'Xem thời lượng cổng và các lần chạy thử.', 'Giao hai giới hạn trên và dưới của thời lượng.', 'cartographer-expedition', 'Suy thời lượng đúng từ hai cận trong hồ sơ từng chặng.', { kind: 'duration', evidence: ['Khung thời gian', 'Lần chạy thử', 'Ghi chú bảng chỉ'] }],
      ['seals', 'Khay Dấu Hai Hình', 'Suy người lấy hộp qua số dấu tròn và dấu vuông trên phiếu nhận.', 'Lật hình dấu, đọc tiêu chí rồi đối chiếu hai loại cùng lúc.', 'Tách số hình tròn và hình vuông, tránh cộng cả hai.', 'attribute-triads', 'Chọn phiếu có cặp số lượng xác định thay cho tìm bộ ba thuộc tính.', { kind: 'pair', evidence: ['Dấu tròn', 'Dấu vuông', 'Hai khay'] }],
      ['symbols', 'Hộc Gỗ Bốn Ký Hiệu', 'Mở ngăn khóa bằng chuỗi ký hiệu theo vòng có mốc giữa.', 'Xem dấu ở giữa và trật tự vòng, chọn dãy để mở hộc.', 'Dùng vị trí giữa để suy ra đầu và cuối.', 'code-breaker', 'Cấu trúc vòng và chứng cứ mốc giữa tạo lời giải có lý, không đoán chuỗi rồi đọc điểm.', { kind: 'order', evidence: ['Chốt giữa', 'Mẫu vòng', 'Thứ tự nhập'] }],
      ['compass', 'Bụi Phấn Hướng Bắc', 'Theo dấu bụi phấn để xác định kệ có chiếc hộp trên trục bắc.', 'Đọc số ô và hướng, tránh lựa chọn ghi theo mốc nhầm.', 'Đếm bước từ đúng cổng, chỉ một trục.', 'radar-triangulation', 'Hồ sơ vị trí đơn trục chọn đáp án từ dấu thu được, không giao tia radar.', { kind: 'north', evidence: ['Vệt bụi', 'Phương dịch', 'Mốc gốc'] }],
      ['weight', 'Cân Bàn Khuyết Quả', 'Khôi phục vật bị lấy dựa trên chênh lệch cân ở mặt bàn.', 'Đọc số cân mốc và dấu lệch, so từng ứng viên.', 'Lấy chênh lệch so với vật mốc đang giữ.', 'counterweight-rig', 'Suy khối lượng qua giấy ghi và mức chênh, không đổi quả cân trên đòn bẩy.', { kind: 'delta', evidence: ['Mức chênh', 'Vật mốc', 'Cách chốt cân'] }],
      ['pump', 'Máy Đếm Khúc Ống', 'Dò chiếc bơm sai phiếu bằng thông lượng ghi ở hai khoảng thời gian.', 'Quy đổi mẫu hai phút sang tốc độ mỗi phút.', 'So tốc độ theo cùng đơn vị thời gian.', 'water-utility', 'Suy thiết bị qua quy đổi thông lượng và vật chứng, không điều phối cấp nước.', { kind: 'rate', evidence: ['Dòng chuẩn', 'Sổ thử', 'Hướng dẫn đồng hồ'] }],
      ['dial', 'Ổ Khóa Xoay Bốn Rãnh', 'Đưa ổ về trạng thái trước khi một nấc bị xoay lệch sang phải.', 'Mở dấu vết bánh răng rồi suy chiều hoàn tác.', 'Đảo lượt xoay theo vòng 4 nấc.', 'lock-timing', 'Lập luận trạng thái trước từ trạng thái sau, thay cho dừng kim đúng nhịp.', { kind: 'shift', evidence: ['Nấc hiện tại', 'Sơ đồ 4 rãnh', 'Lời người khóa'] }],
      ['split', 'Bốn Biên Lai Hai Mâm', 'Lần theo khay trái để tìm đủ số phiếu bị chuyển sang khay phải.', 'Đọc tổng và số còn thấy rồi tính phần còn lại.', 'Tránh gán cả tổng vào khay phải.', 'kakuro-sums', 'Khôi phục phần còn lại của hồ sơ theo vết, không điền nhiều tổng trên lưới.', { kind: 'split', evidence: ['Khay trái', 'Tổng phiếu', 'Nhiệm vụ đối chiếu'] }],
      ['badge', 'Thẻ Lá Qua Hành Lang', 'Tìm người đã nhận ca trực dựa trên biểu tượng được đóng ở thẻ.', 'Kiểm dấu biểu tượng và đọc sổ chia thẻ trước kết luận.', 'Đối chiếu đúng vị trí đánh dấu trên ca.', 'station-detective', 'Tổ chức dấu vết thẻ và phép loại trừ, không theo toàn bộ cốt truyện nhà ga cũ.', { kind: 'tag', evidence: ['Góc thẻ', 'Sổ nhận ca', 'Nhóm biểu tượng'] }],
      ['arch', 'Thanh Chêm Phía Sau Cửa', 'Đọc chiều cao cửa và chọn thanh chêm vừa sít để phòng mở.', 'Đo giới hạn, xếp các thanh và chọn lớn nhất còn vừa.', 'Tối đa hóa kích thước dưới giới hạn thực tế.', 'bridgeworks', 'Tối ưu chiều dài từ chứng cứ một khe cửa, không dựng giàn với tải trọng.', { kind: 'arch', evidence: ['Độ cao cửa', 'Yêu cầu vừa sít', 'Vạch đo'] }],
      ['check', 'Hồ Sơ Chốt Đôi', 'Ghép vết của hai chốt để tìm phiếu giao hàng xác nhận đúng trình tự.', 'Đọc mốc đầu và khoảng cách tới mốc sau rồi kiểm phiếu.', 'So cả hai chốt theo thứ tự.', 'logic-grid', 'Hai dấu xác nhận có quan hệ số học trong một ca ngắn.', { kind: 'checkpoint', evidence: ['Dấu đầu', 'Khoảng cách chốt', 'Chiều đi'] }],
      ['print', 'Tờ In Dư Ở Nhà In', 'Tìm mẻ in thực tế bằng yêu cầu giao và tờ bản lưu.',
        'Cộng phần dư vào số bản giao bắt buộc rồi dò từng phiếu.', 'Giữ riêng bản giao và bản còn ở xưởng.', 'print-register', 'Khôi phục số bản in qua chênh lệch và vật chứng, không căn nhiều mực màu.', { kind: 'margin', evidence: ['Bản lưu', 'Yêu cầu giao', 'Sổ mẻ in'] }],
      ['rhyme', 'Mẩu Giấy Câu Vần', 'Khôi phục tiếng bị rơi khỏi tờ câu đối bằng dấu vần còn lại.', 'Đọc mẩu giấy, xác định phần vần và gắn lại thẻ còn thiếu.', 'So vần chữ tiếng Việt, cho phép khác thanh.', 'vietnamese-crossword', 'Suy tiếng bị mất từ duy nhất vần và dấu ngữ âm, không giải ô chữ.', { kind: 'rhyme', evidence: ['Tiếng trước', 'Luật vần', 'Thẻ chữ'] }]
    ], ([kind, title, description, loop, decision, closest, difference, rules]) =>
      makeEntry('case-' + kind, title, description, loop, decision, 'Mở đủ ba dấu vết và kết luận phù hợp với hồ sơ.', 'Hết lượt sau khi chọn kết luận sai quá số lần cho phép.', closest, difference, rules)),
    stages(game) {
      return makeStages(game.title, [
        ['Hồ sơ mở', 'Đọc ba dấu vết, so ba phương án. Có ba lượt đối chiếu.', { size: 3, errors: 3, order: [0, 1, 2] }],
        ['Bốn lối nghi vấn', 'Thêm một lựa chọn và xem vật chứng theo thứ tự mới.', { size: 4, errors: 3, order: [1, 0, 2] }],
        ['Dấu thứ ba', 'Mở chứng cứ ở vị trí đảo và lọc bốn phương án.', { size: 4, errors: 2, order: [2, 0, 1] }],
        ['Ca trực muộn', 'Hồ sơ còn hai lần đối chiếu và dấu vết mở theo lượt.', { size: 4, errors: 2, order: [2, 1, 0], locked: true }],
        ['Biên bản cuối', 'Chỉ có một lần kết luận. Kiểm lại bằng cả ba dấu vết.', { size: 4, errors: 1, order: [1, 2, 0], locked: true }]
      ]);
    },
    create(game, stage, opt) {
      const s = { rng: entropy(game, stage, opt.seed), evidence: [false, false, false], wrong: [], selection: -1, moves: 0, message: '', progress: 0, target: 4 };
      s.v = roll(s, stage.size);
      s.options = shuffle(s, Array.from({ length: stage.size }, (_, index) => index));
      s.attempts = Math.max(1, stage.errors - difficultyDelta(opt.difficulty));
      return s;
    },
    step(s, a, dt, game, stage) {
      const read = indexedAction(a, 'read-', 3);
      if (a.type === 'command' && read >= 0) {
        if (s.evidence[read] || stage.locked && s.evidence.findIndex(item => !item) !== read) return s;
        s.evidence[read] = true;
        s.progress++;
        record(s, 'Đã kiểm chứng ' + game.rules.evidence[stage.order[read]].toLowerCase() + '.');
        return s;
      }
      const index = indexedAction(a, 'suspect-', s.options.length);
      if (index >= 0) {
        if (s.wrong.includes(index)) return s;
        s.selection = index;
        record(s, 'Đang đối chiếu phương án ' + suspects[index] + '.');
        return s;
      }
      if (actionId(a) === 'verdict' && s.selection >= 0 && s.evidence.every(Boolean)) {
        const check = caseRules[game.rules.kind](s.v);
        record(s);
        if (check[4](s.options[s.selection])) {
          s.score = Math.max(50, 200 + s.attempts * 75 - s.moves * 5);
          s.progress = s.target;
          won(s, suspects[s.selection] + ' phù hợp với hồ sơ. ' + check[0]);
        } else {
          s.wrong.push(s.selection);
          s.selection = -1;
          s.attempts--;
          s.message = 'Phương án vừa rồi không khớp chứng cứ. ' + check[0];
          if (s.attempts <= 0) lost(s, 'Hết lượt. Trọng tâm của hồ sơ: ' + check[0]);
        }
      }
      return s;
    },
    describe(s, game, stage) {
      const clue = caseRules[game.rules.kind](s.v);
      const seen = stage.order.map((index, i) => s.evidence[i] ? clue[index] : '').filter(Boolean);
      const actions = stage.order.map((index, i) => button('read-' + i, (s.evidence[i] ? 'Đã xem ' : 'Xem ') + game.rules.evidence[index].toLowerCase(), String(i + 1), s.evidence[i] || stage.locked && s.evidence.findIndex(item => !item) !== i))
        .concat(button('verdict', 'Chốt phương án', 'd', s.selection < 0 || s.evidence.some(item => !item)));
      return { summary: (seen.length ? seen.join(' ') + ' ' : 'Mở dấu vết để đọc hồ sơ. ') + s.message,
        columns: s.options.length, cells: s.options.map((n, i) => boardCell(i, suspects[i] + ', ' + clue[3](n), suspects[i] + ' · ' + clue[3](n), s.selection === i, s.wrong.includes(i))),
        actions, stats: [['Dấu vết', seen.length + '/3'], ['Lượt đối chiếu', s.attempts]], touchControls: false, needsFrame: false };
    },
    draw() {},
    replay(s) {
      const next = s.evidence.findIndex(item => !item);
      if (next >= 0) return command('read-' + next);
      const index = s.options.indexOf(s.v);
      return s.selection === index ? command('verdict') : { type: 'cell', index };
    }
  };

  const api = Atlas.pack('atlas-motion', [arcade, platform, adventure, arena, roguelite, survival, rpg, detective]);
  scope.HHAllGameAtlasMotion = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
