(function (scope) {
  'use strict';

  const A = scope.HHAllGameAtlasCore || (typeof require === 'function' ? require('./all-game-atlas-core.js') : null);
  const groups = [];
  const palette = ['#4de6ca', '#7fb9ff', '#ffc979', '#f891bb', '#b99dff', '#8bf2a1'];
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const mod = (n, base) => ((n % base) + base) % base;
  const cmd = (id, label, key, disabled = false) => ({ id, label, key, disabled });
  const click = id => ({ type: 'command', id });
  const pick = index => ({ type: 'cell', index });
  const roster = (prefix, row, rules) => {
    const [id, title, description, loop, decision, success, fail, closest, difference] = row;
    return { id: 'atlas-' + prefix + '-' + id, title, description, loop, decision, success, fail, closest, difference, rules };
  };
  function shuffle(values, seed) {
    let word = Number(seed) >>> 0;
    const copy = [...values];
    for (let i = copy.length - 1; i > 0; i--) {
      word = (Math.imul(1664525, word) + 1013904223) >>> 0;
      const j = word % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function won(state, message) {
    state.status = 'won';
    state.score = Math.max(1, Math.round(state.score));
    state.message = message;
  }
  function lost(state, message) {
    state.status = 'lost';
    state.message = message;
  }
  function roundBox(ctx, x, y, w, h, fill, outline = '#d9ecff30', r = 10) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function text(ctx, value, x, y, size = 20, color = '#edf7ff', align = 'center') {
    ctx.fillStyle = color;
    ctx.font = '700 ' + size + 'px system-ui,sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value), x, y, align === 'left' ? 650 : 655);
  }
  function circle(ctx, x, y, r, fill, edge) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function line(ctx, points, color, width = 3) {
    if (!points.length) return;
    ctx.beginPath(); ctx.moveTo(...points[0]); points.slice(1).forEach(p => ctx.lineTo(...p));
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function backdrop(ctx, game, options, accent = palette[0]) {
    if (options?.paintScene) options.paintScene(ctx, game.id);
    else {
      const sky = ctx.createLinearGradient(0, 0, 720, 480);
      sky.addColorStop(0, '#111d3c'); sky.addColorStop(1, '#182743');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 720, 480);
    }
    const panel = ctx.createLinearGradient(15, 14, 700, 460);
    panel.addColorStop(0, '#102039ea');
    panel.addColorStop(.56, '#13253bd1');
    panel.addColorStop(1, '#131834e8');
    roundBox(ctx, 22, 20, 676, 440, panel, accent + '79', 18);
  }
  const boardColors = ['#16463f', '#233c68', '#65462d', '#603952', '#4c386a', '#2a4a38'];

  const languageContent = [
    { data: ['bien-chu', 'Biên Tập Bản Tin', 'Sửa câu sai dấu và từ dễ nhầm để kịp chốt bản tin.', 'Đọc ngữ cảnh, chọn bản viết rồi so với lời giải.', 'Chọn từ đúng theo chức năng trong câu.', 'Duyệt đúng hai câu mỗi màn.', 'Hết ba lượt sửa.', 'sentence-weaver', 'Biên tập lựa chọn dựa trên ngữ cảnh và chính tả.'], tasks: [
      ['Dòng nào dùng đúng từ chỉ việc tham gia?', 'Mời bạn tham gia cuộc thi.', 'Mời bạn tham da cuộc thi.', 'Mời bạn thăm gia cuộc thi.', '“Tham gia” là có mặt và góp phần.'],
      ['Điền vào câu “Đèn đã … trong cả phòng”.', 'sáng', 'xáng', 'sán', '“Sáng” chỉ trạng thái có ánh sáng.'],
      ['Chọn câu viết đúng về chuyến đi.', 'Bến xe đông người.', 'Bến se đông người.', 'Bến xe đông ngừi.', 'Danh từ chỉ phương tiện là “xe”.'],
      ['Điền từ chỉ việc gìn giữ kỷ vật.', 'lưu giữ', 'lưu dử', 'liu giữ', '“Lưu giữ” nghĩa là giữ lại để dùng hoặc nhớ về sau.'],
      ['Chọn câu dùng đúng dấu hỏi cho tiếng “cẩn”.', 'Hãy đọc thật cẩn thận.', 'Hãy đọc thật cẫn thận.', 'Hãy đọc thật cận thận.', '“Cẩn thận” có dấu hỏi ở tiếng đầu.']
    ] },
    { data: ['qui-trinh', 'Xưởng Kể Việc Đúng Thứ Tự', 'Xếp các chỉ dẫn thành công đoạn thực hiện mạch lạc.', 'Đọc mục tiêu rồi đặt từng bước vào chuỗi.', 'Xác định bước nào phải xảy ra trước khi sang bước khác.', 'Xếp đủ thứ tự công đoạn.', 'Hết ba lượt thử.', 'sentence-weaver', 'Thứ tự dựa trên điều kiện trước và sau giữa các công việc thực tế.'], style: 'order', tasks: [
      ['Gieo một hạt vào chậu.', 'Cho đất vào chậu|Đặt hạt vào hốc|Phủ lớp đất mỏng|Tưới vừa đủ', 'Chuẩn bị đất rồi mới gieo và tưới.'],
      ['Chuẩn bị một bức thư giấy.', 'Viết thư|Gấp thư|Cho vào phong bì|Dán tem', 'Phong bì chứa thư đã viết rồi mới đem gửi.'],
      ['Đi mượn sách ở thư viện.', 'Tìm mã sách|Lấy sách trên kệ|Đưa thẻ mượn|Kiểm tra ngày trả', 'Phải tìm và lấy đúng sách trước khi làm thủ tục.'],
      ['Ghi lại một quan sát.', 'Đặt câu hỏi|Quan sát cẩn thận|Ghi kết quả|Đọc lại bản ghi', 'Đọc lại để phát hiện điểm ghi thiếu.'],
      ['Chuẩn bị giấy gấp thuyền.', 'Chọn tờ giấy|Gấp thành hình thuyền|Ép các nếp|Thử thả vào chậu', 'Chỉ thử thả sau khi đã hoàn thành các nếp.']
    ] },
    { data: ['dia-danh', 'La Bàn Địa Danh', 'Ghép địa danh Việt Nam với dấu hiệu nhận biết.', 'Đọc mô tả rồi chọn địa danh khớp.', 'Đối chiếu địa hình và tên gọi quen thuộc.', 'Nhận ra hai địa danh mỗi màn.', 'Hết số lượt đoán.', 'cartographer-expedition', 'Đọc dấu hiệu địa lý và đối chiếu đáp án theo ngữ cảnh.'], tasks: [
      ['Vịnh ở Quảng Ninh, nổi tiếng với nhiều đảo đá vôi.', 'Vịnh Hạ Long', 'Vịnh Nha Trang', 'Vịnh Xuân Đài', 'Vịnh Hạ Long nằm ở Quảng Ninh.'],
      ['Hồ nằm giữa trung tâm Hà Nội có Tháp Rùa.', 'Hồ Hoàn Kiếm', 'Hồ Xuân Hương', 'Hồ Tuyền Lâm', 'Tháp Rùa ở trên một gò nhỏ giữa hồ Hoàn Kiếm.'],
      ['Ngọn núi cao nhất Việt Nam thuộc dãy Hoàng Liên Sơn.', 'Fansipan', 'Bà Đen', 'Yên Tử', 'Fansipan là đỉnh cao nhất Việt Nam.'],
      ['Địa danh ở Huế gắn với một dòng sông thơ mộng.', 'Sông Hương', 'Sông Sài Gòn', 'Sông Lam', 'Sông Hương chảy qua thành phố Huế.'],
      ['Khu phố cổ ven sông Thu Bồn.', 'Hội An', 'Đồng Văn', 'Sơn Tây', 'Phố cổ Hội An nằm gần hạ lưu sông Thu Bồn.']
    ] },
    { data: ['dau-phay', 'Điều Phối Dấu Câu', 'Chọn dấu câu theo mục đích giao tiếp của nhân vật.', 'Đọc lời thoại, xác định câu hỏi, lời gọi hoặc lời kể.', 'Phân biệt mục đích với cảm xúc của câu.', 'Điền đúng dấu cho hai lời thoại.', 'Hết số lần sửa.', 'sentence-weaver', 'Dấu câu là quyết định chính và lời giải mô tả ý định phát ngôn.'], tasks: [
      ['“Chuyến tàu cuối rời ga lúc mấy giờ…”', '?', '.', '…', 'Đây là câu hỏi trực tiếp.'],
      ['“Ôi, bầu trời đẹp quá…”', '!', ';', ',', 'Dấu chấm than thể hiện sự ngạc nhiên.'],
      ['“Tôi đã gửi bản đồ cho bạn…”', '.', '?', ';', 'Câu kể thông báo sự việc đã xảy ra.'],
      ['“Lan… Mai và Tuấn cùng đi.”', ',', '!', '?', 'Dấu phẩy tách các thành phần liệt kê.'],
      ['“Hộp đồ gồm… bút, vở và thước.”', ':', '?', '!', 'Dấu hai chấm báo phần liệt kê theo sau.']
    ] },
    { data: ['nguon-tin', 'Bàn Chọn Nguồn Chứng Cứ', 'Bốc đúng bằng chứng cho nhận định đang cần kiểm tra.', 'So sánh các phiếu nguồn trước khi chọn.', 'Ưu tiên dữ liệu có thể đối chiếu trực tiếp với kết luận.', 'Chọn đúng bằng chứng cho hai nhận định.', 'Hết số lần chọn nhầm.', 'station-detective', 'Đánh giá chất lượng nguồn và độ phù hợp với câu hỏi.'], tasks: [
      ['Nguồn nào kiểm tra trực tiếp lượng mưa hôm qua?', 'Số đo của trạm khí tượng tại chỗ', 'Một câu hát về mưa', 'Ảnh trời hôm kia', 'Cần số đo đúng thời điểm và địa điểm.'],
      ['Nguồn nào xác nhận lịch mở cửa hôm nay?', 'Thông báo ngày hôm nay của nơi đó', 'Tờ rơi in năm trước', 'Một bình luận không ghi ngày', 'Thông báo đúng ngày có khả năng phản ánh thay đổi.'],
      ['Để biết sách có bao nhiêu trang, xem ở đâu?', 'Bản sách đang quan tâm', 'Tên tác giả', 'Màu bìa sách', 'Các ấn bản khác nhau có thể có số trang khác.'],
      ['Cần kiểm tra bình còn bao nhiêu nước.', 'Vạch thể tích trên bình', 'Chất liệu nắp bình', 'Địa chỉ cửa hàng', 'Vạch đo trực tiếp phản ánh lượng nước.'],
      ['Cần biết số phiếu của mỗi phương án đã đếm.', 'Bảng kiểm phiếu', 'Khẩu hiệu vận động', 'Giấy mời buổi họp', 'Bảng kiểm phiếu tổng hợp dữ liệu đếm.']
    ] },
    { data: ['trai-nghia', 'Cầu Nối Trái Nghĩa', 'Ghép hai cặp đối nghĩa còn lẫn trong cùng một bàn.', 'Chọn phiếu bên trái rồi tìm phiếu đối nghĩa.', 'So sánh từ cùng trục nghĩa và dùng loại trừ.', 'Ghép hết cặp trên bàn.', 'Hết lượt ghép nhầm.', 'word-tiles', 'Ghép song phương dựa trên quan hệ đối nghĩa.'], style: 'pair', tasks: [
      ['Trạng thái của vật.', 'nóng·lạnh|nặng·nhẹ|khô·ướt', 'Mỗi cặp đối lập trên một tính chất.'],
      ['Không gian quanh bạn.', 'gần·xa|rộng·hẹp|cao·thấp', 'Đối chiếu theo khoảng cách, bề ngang hoặc chiều cao.'],
      ['Hoạt động trong ngày.', 'đến·đi|mở·đóng|bắt đầu·kết thúc', 'Mỗi hành động có một hướng hoặc một mốc đối lập.'],
      ['Âm thanh và ánh sáng.', 'sáng·tối|ồn·yên|mạnh·yếu', 'Các từ đối nghĩa phải cùng nói về một thuộc tính.'],
      ['Biến đổi theo thời gian.', 'tăng·giảm|sớm·muộn|cũ·mới', 'Nhận diện xu hướng, mốc giờ và độ mới.']
    ] },
    { data: ['an-du', 'Giải Mã Lời Bóng', 'Giải thích hình ảnh ẩn dụ trong các lời nói ngắn.', 'Đọc hình ảnh và chọn ý nghĩa phù hợp.', 'Phân biệt chi tiết mang nghĩa đen với hàm ý.', 'Giải đúng hai hình ảnh trong một màn.', 'Hết lượt giải thích sai.', 'vietnamese-crossword', 'Suy ra hàm ý của cả một cụm từ có ngữ cảnh.'], tasks: [
      ['“Cậu ấy là chỗ dựa của đội.”', 'Cậu ấy hỗ trợ và làm đội yên tâm.', 'Cậu ấy luôn đứng tựa tường.', 'Cậu ấy bán ghế.', '“Chỗ dựa” gợi sự hỗ trợ đáng tin.'],
      ['“Cô mang ngọn lửa tới lớp.”', 'Cô truyền cảm hứng.', 'Cô bật bếp trong lớp.', 'Cô mua một que diêm.', 'Ngọn lửa tượng trưng cho nhiệt huyết.'],
      ['“Câu nói mở đường cho cuộc thảo luận.”', 'Câu nói giúp mọi người bắt đầu trao đổi.', 'Câu nói dọn một lối đi thật.', 'Câu nói dừng cuộc họp.', 'Mở đường ở đây nghĩa là tạo điều kiện.'],
      ['“Anh ấy dựng cầu giữa hai nhóm.”', 'Anh ấy giúp hai nhóm hiểu nhau.', 'Anh ấy xây cầu bằng bê tông.', 'Anh ấy chia nhóm xa hơn.', 'Cây cầu tượng trưng cho sự kết nối.'],
      ['“Một tia hy vọng xuất hiện.”', 'Có một dấu hiệu tích cực nhỏ.', 'Đèn pin vừa bật.', 'Mọi việc đã được giải quyết.', 'Tia sáng nhỏ gợi khả năng cải thiện.']
    ] },
    { data: ['chu-de', 'Phân Loại Kho Văn Bản', 'Ghép đoạn mở đầu với nơi sử dụng hoặc thể loại thích hợp.', 'Quan sát từ khóa rồi liên kết với một nhãn.', 'Nhận ra cấu trúc và mục đích chính của văn bản.', 'Xếp đúng toàn bộ phiếu.', 'Hết lượt gán nhầm.', 'trust-lab', 'Phân loại văn bản dựa trên tín hiệu về mục đích giao tiếp.'], style: 'pair', tasks: [
      ['Chọn nơi dùng lời mở đầu.', 'Khai mạc vào 9 giờ·Thông báo|Bước 1 rửa tay·Hướng dẫn|Ngày xửa ngày xưa·Truyện', 'Mỗi câu cho biết chức năng qua từ mở đầu.'],
      ['Ghép mẫu với mục đích.', 'Kính gửi ban tổ chức·Thư|Do trời mưa đường trơn·Giải thích|Xin mời quý khách·Mời', 'Nhận diện đối tượng và tình huống sử dụng.'],
      ['Ghép cụm từ với dạng thông tin.', 'A nặng 5 kg·Số đo|Tàu tới lúc 7 giờ·Mốc giờ|Nhà nằm cạnh hồ·Vị trí', 'Phân biệt khối lượng, thời gian và vị trí.'],
      ['Ghép từ mở với kiểu phát biểu.', 'Theo tôi·Ý kiến|Trong báo cáo ghi·Dẫn nguồn|Trước tiên·Trình tự', 'Từ mở đầu báo hiệu vai trò của câu.'],
      ['Ghép câu với vai trò trong nhóm.', 'Mình sẽ ghi lại·Thư ký|Mời bạn phát biểu·Điều phối|Để mình tính·Kỹ thuật', 'Công việc được nhận thể hiện vai trò.']
    ] },
    { data: ['phat-minh', 'Niên Biểu Phòng Trưng Bày', 'Xếp các phiếu mốc khoa học và lịch sử vào đúng trật tự.', 'So năm hoặc chu kỳ rồi chọn phiếu tiếp theo.', 'Xác định mốc xảy ra trước qua số liệu trên phiếu.', 'Xếp đủ bốn phiếu theo trật tự.', 'Hết lượt đặt sai.', 'clockloop-story', 'Xếp niên biểu nhiều lĩnh vực theo quan hệ thời gian.'], style: 'order', tasks: [
      ['Xếp các mốc của thời kỳ thám hiểm vũ trụ.', 'Sputnik 1 – 1957|Gagarin – 1961|Apollo 11 – 1969|Voyager 1 – 1977', 'Mốc được sắp theo năm phóng hoặc thực hiện.'],
      ['Xếp đồ vật theo thời điểm đến bảo tàng.', 'Hộp thư – 1910|Máy ảnh – 1925|Đồng hồ – 1938|Radio – 1950', 'So sánh từng năm ghi trên phiếu bảo tàng.'],
      ['Xếp các lượt quan sát Mặt Trăng từ sớm đến muộn.', '18:05|18:45|19:20|20:10', 'Khi giờ bằng nhau, so phút trước.'],
      ['Xếp các cột mốc từ cổ đến gần đây.', 'Di tích – 1250|Bản đồ – 1670|Báo – 1901|Phim – 1999', 'Đọc số năm theo thứ tự tăng dần.'],
      ['Xếp thời đoạn của một ngày nghiên cứu.', 'Bình minh|Buổi trưa|Hoàng hôn|Nửa đêm', 'Bình minh, trưa, hoàng hôn rồi nửa đêm.']
    ] },
    { data: ['dien-dat', 'Chọn Lời Trong Tình Huống', 'Chọn lời nhờ, từ chối và cảm ơn phù hợp với người nghe.', 'Đọc quan hệ giữa các nhân vật rồi chọn câu.', 'Giữ rõ mục đích và mức lịch sự.', 'Chọn đúng hai lời nói.', 'Hết lần chọn lại.', 'treaty-dialogue', 'Lựa lời theo chuẩn tình huống đời thường và xem giải thích ngay.'], tasks: [
      ['Bạn muốn mượn bút của người mới gặp.', 'Bạn cho mình mượn bút một lát được không?', 'Đưa bút đây.', 'Tôi lấy bút rồi nhé.', 'Một lời nhờ nên nêu nhu cầu và cho người nghe quyền chọn.'],
      ['Bạn đến lớp muộn vì mưa.', 'Em xin lỗi vì đã đến muộn ạ.', 'Mưa nên khỏi xin phép.', 'Cả lớp đợi em đi.', 'Câu xin lỗi phù hợp với tình huống.'],
      ['Bạn không thể tham gia buổi hẹn.', 'Cảm ơn bạn đã rủ. Hôm nay mình có lịch rồi.', 'Đừng rủ nữa.', 'Có thể mình đến dù biết mình bận.', 'Từ chối rõ và lịch sự giúp người nghe sắp xếp.'],
      ['Bạn nhận được lời góp ý hữu ích.', 'Cảm ơn, mình sẽ xem lại phần đó.', 'Chắc bạn nhầm.', 'Đừng nói nữa.', 'Phản hồi ghi nhận thông tin và cho biết bước tiếp theo.'],
      ['Bạn muốn xin đường đến thư viện.', 'Bạn chỉ giúp mình đường đến thư viện được không?', 'Thư viện đâu, chỉ ngay.', 'Bạn phải dẫn mình.', 'Yêu cầu cụ thể và có tính nhờ giúp.']
    ] },
    { data: ['cham-ngon', 'Nối Nửa Tục Ngữ', 'Ghép nửa câu tục ngữ để đọc trọn kinh nghiệm dân gian.', 'Chọn vế đầu rồi xác định vế sau có nghĩa và vần khớp.', 'Liên hệ mạch ý của từng câu.', 'Ghép đúng mọi vế trong màn.', 'Hết lượt ghép nhầm.', 'word-tiles', 'Phục hồi cặp vế qua ngữ pháp, hàm ý và nhịp của cả câu.'], style: 'pair', tasks: [
      ['Tục ngữ về lao động.', 'Có công mài sắt·có ngày nên kim|Tay làm hàm nhai·tay quai miệng trễ|Một cây làm chẳng nên non·ba cây chụm lại nên hòn núi cao', 'Đọc liền hai vế để hiểu lời nhắc về nỗ lực.'],
      ['Tục ngữ về ứng xử.', 'Ăn quả·nhớ kẻ trồng cây|Uống nước·nhớ nguồn|Lá lành·đùm lá rách', 'Các vế đều nói về biết ơn hoặc tương trợ.'],
      ['Những lời nhắc khi học.', 'Đi một ngày đàng·học một sàng khôn|Học thầy·không tày học bạn|Có chí·thì nên', 'Mỗi câu kết bằng một lời khuyên khác nhau.'],
      ['Tục ngữ về quan sát.', 'Gần mực thì đen·gần đèn thì sáng|Tốt gỗ·hơn tốt nước sơn|Nhìn mặt·mà bắt hình dong', 'Đọc trọn câu để hiểu cách người xưa nói về bề ngoài và môi trường.'],
      ['Tục ngữ gắn với đời sống.', 'Tấc đất·tấc vàng|Kiến tha lâu·đầy tổ|Chậm mà chắc·còn hơn nhanh mà hỏng', 'Từ khóa cuối mỗi vế giúp nhận ra câu đầy đủ.']
    ] },
    { data: ['ngat-nhip', 'Xưởng Đọc Nhịp Có Vần', 'Chọn câu tiếp theo đúng số tiếng và tiếng gieo vần.', 'Đếm tiếng và đọc to thầm hai câu nối nhau.', 'Ưu tiên tiếng gieo vần ở đúng vị trí.', 'Chọn đúng hai câu có vần.', 'Hết lượt thử.', 'typing-constellation', 'Phân tích số tiếng và âm vần trước khi chọn một câu thơ.'], tasks: [
      ['Sau “Trời xanh soi bóng dòng sông”, chọn câu 8 tiếng có tiếng thứ sáu vần với “sông”.', 'Con thuyền nhỏ lướt qua đồng mùa hoa', 'Con thuyền ghé bến đón người qua đê', 'Ta nghe xa xa tiếng chim bay về', 'Tiếng thứ sáu “đồng” có vần gần với “sông”.'],
      ['Câu nào có đúng 6 tiếng?', 'Trời chiều mây trắng lặng trôi', 'Chiều nay trời bỗng nổi gió mạnh', 'Trời có mây cao', 'Đếm từng tiếng tách bởi khoảng trắng.'],
      ['Câu nào có đúng 8 tiếng?', 'Trong vườn ai trồng cây bưởi ra hoa', 'Hôm nay vườn bưởi ra hoa', 'Mùi hương bưởi bay vào khắp mọi góc vườn', 'Câu chọn có tám tiếng.'],
      ['Tiếng nào cùng vần với “trăng”?', 'băng', 'xanh', 'sóng', '“Trăng” và “băng” cùng vần ăng.'],
      ['Tiếng nào cùng vần với “đồi”?', 'trôi', 'trời', 'đường', '“Đồi” và “trôi” cùng vần ôi.']
    ] },
    { data: ['phan-canh', 'Phòng Dựng Bốn Phân Cảnh', 'Dựng lại mẩu chuyện bị xáo trộn bằng dấu hiệu nhân quả.', 'Đọc bốn phiếu, chọn lời mở rồi đến hệ quả.', 'Tìm hành động tạo điều kiện cho phân cảnh tiếp theo.', 'Dựng đúng bốn phân cảnh.', 'Hết số lần ghép sai.', 'clockloop-story', 'Dựng truyện từ quan hệ nhân quả trong chuỗi, theo nhiều bối cảnh.'], style: 'order', tasks: [
      ['Dựng đoạn giúp mèo về nhà.', 'Nghe mèo kêu|Nhìn thấy mèo ướt|Che khăn cho mèo|Đưa mèo về mái hiên', 'Nghe rồi mới có thể xác định và đưa mèo đi.'],
      ['Dựng đoạn cứu vườn khỏi khô.', 'Quan sát lá héo|Kiểm tra đất khô|Lấy nước tưới|Đánh dấu chậu đã tưới', 'Đất khô là dữ kiện để quyết định tưới nước.'],
      ['Dựng đoạn tìm đường.', 'Nhận bản đồ|Xác định vị trí|Chọn lối đi|Tới đúng bến', 'Phải hiểu mình đang ở đâu trước khi chọn lối.'],
      ['Dựng đoạn dọn nơi sinh hoạt.', 'Lập danh sách việc|Phân công từng người|Thu dọn khu vực|Cùng kiểm tra', 'Bước cuối xác nhận các việc đã được thực hiện.'],
      ['Dựng đoạn cứu buổi trình diễn.', 'Phát hiện đèn hỏng|Tìm đèn dự phòng|Thay đèn và thử|Mở màn trình diễn', 'Kiểm tra đèn trước khi bắt đầu biểu diễn.']
    ] },
    { data: ['so-khai', 'Chọn Đơn Vị Trong Đời Sống', 'Chọn đơn vị đúng với số liệu trong các thông báo.', 'Đọc mẩu tin, xác định đại lượng và chọn đơn vị.', 'Tách điều đang đo khỏi những con số cùng xuất hiện.', 'Đổi đúng ngữ cảnh ở hai phiếu.', 'Hết lượt kiểm tra nhầm.', 'math-sprint', 'Chọn đại lượng từ văn cảnh định tính, dùng giải thích sau mỗi đáp án.'], tasks: [
      ['Thể tích trong chai nước nhỏ thường ghi bằng gì?', 'mL', 'kg', 'km', 'mL là đơn vị thể tích.'],
      ['Độ dài đường liên tỉnh thường ghi bằng gì?', 'km', 'giây', 'lít', 'km phù hợp cho quãng đường dài.'],
      ['Nhiệt độ thời tiết ở Việt Nam thường dùng thang nào?', '°C', 'm', 'kg', 'Độ C là cách ghi thông dụng.'],
      ['Tốc độ chạy xe thường biểu diễn bằng gì?', 'km/h', 'cm²', 'kg', 'Tốc độ là quãng đường chia thời gian.'],
      ['Diện tích một phòng thường biểu diễn bằng gì?', 'm²', 'm³', 'km/h', 'Diện tích là kích thước hai chiều.']
    ] },
    { data: ['thanh-phan', 'Phân Vai Trong Câu', 'Tìm cụm từ giữ từng chức năng trong một câu kể.', 'Chọn phiếu từ rồi đặt vào vai chủ thể, hành động hoặc nơi chốn.', 'Đọc cả câu để nhận diện đúng chức năng thay vì đoán từ riêng lẻ.', 'Phân vai đúng toàn bộ phiếu.', 'Hết lượt phân vai nhầm.', 'sentence-weaver', 'Xác định chức năng ngữ pháp qua cặp phiếu trong câu hoàn chỉnh.'], style: 'pair', tasks: [
      ['“Mèo con ngủ ở bậc cửa.”', 'Mèo con·Chủ thể|ngủ·Hành động|ở bậc cửa·Nơi chốn', 'Hỏi ai, làm gì, ở đâu.'],
      ['“Buổi sáng, em đọc sách.”', 'Buổi sáng·Thời gian|em·Chủ thể|đọc sách·Hành động', 'Cụm đầu xác định thời điểm.'],
      ['“Bạn An mang vở tới lớp.”', 'Bạn An·Chủ thể|mang·Hành động|vở·Vật được mang', 'Vở chịu tác động của hành động mang.'],
      ['“Trên sân, Tuấn chạy nhanh.”', 'Trên sân·Nơi chốn|Tuấn·Chủ thể|nhanh·Cách thực hiện', '“Nhanh” bổ sung cách chạy.'],
      ['“Tối qua, bà nấu chè.”', 'Tối qua·Thời gian|bà·Chủ thể|chè·Món được nấu', 'Mỗi phiếu trả lời một câu hỏi khác.']
    ] },
    { data: ['thu-soan', 'Soạn Thư Theo Bố Cục', 'Xếp các mẩu câu thành thư và lời nhắn hoàn chỉnh.', 'Chọn lần lượt lời chào, bối cảnh, đề nghị và kết thư.', 'Biết thông tin nào phải được người nhận biết trước.', 'Xếp trọn một thư ở mỗi màn.', 'Hết lượt đặt sai.', 'sentence-weaver', 'Bố cục của cả thư và sự nhất quán giữa mục đích với câu kết.'], style: 'order', tasks: [
      ['Thư mời tới buổi đọc sách.', 'Chào bạn Mai|Nhóm sẽ đọc sách vào thứ Sáu|Mời bạn đến tham dự|Mong gặp bạn', 'Nêu bối cảnh rồi mới gửi lời mời.'],
      ['Tin nhắn nhờ trả vở.', 'Chào An|Mình để quên vở ở bàn bạn|Bạn mang giúp mình ngày mai nhé|Cảm ơn bạn', 'Người nhận cần biết quyển vở nào trước yêu cầu.'],
      ['Thư gửi thầy cô.', 'Em chào cô|Em đang làm bài tập phần hình|Cô cho em hỏi về câu ba được không ạ|Em cảm ơn cô', 'Lời chào và bối cảnh giúp câu hỏi dễ hiểu.'],
      ['Tin nhắn dời lịch.', 'Chào các bạn|Chiều nay phòng họp đang bận|Mình đề nghị dời sang sáng mai|Các bạn xác nhận giúp nhé', 'Giải thích lý do trước khi đề nghị lịch thay thế.'],
      ['Thư cảm ơn người hướng dẫn.', 'Kính gửi cô Lan|Buổi hướng dẫn hôm qua giúp em hiểu bài|Em xin cảm ơn cô đã dành thời gian|Chúc cô một ngày vui', 'Bối cảnh cụ thể giúp lời cảm ơn rõ hơn.']
    ] }
  ];

  function languageRound(state, game, stage) {
    const task = game.rules.tasks[(stage.index + state.round) % game.rules.tasks.length];
    state.prompt = task[0];
    state.selected = -1;
    state.solved = [];
    if (game.rules.kind === 'order') {
      const parts = task[1].split('|');
      state.options = shuffle(parts, state.seed + state.round + 98).map(label => ({ label, part: parts.indexOf(label) }));
      state.explanation = task[2];
    } else if (game.rules.kind === 'pair') {
      const pairs = task[1].split('|').map(p => p.split('·'));
      state.options = [...pairs.map((p, i) => ({ label: p[0], part: i, side: 'left' })), ...shuffle(pairs.map((p, i) => ({ label: p[1], part: i, side: 'right' })), state.seed + 7)];
      state.explanation = task[2];
    } else {
      state.options = shuffle(task.slice(1, 4), state.seed + state.round + 4).map(label => ({ label }));
      state.answer = task[1];
      state.explanation = task[4];
    }
  }

  groups.push({
    number: 15, label: 'Từ vựng và đố vui', model: 'learning', theme: 'cafe', art: 'letters',
    controls: 'Đọc đề trong sân chơi. Chạm vào phiếu, hoặc dùng Tab và Enter. Với bài ghép, chọn một phiếu bên trái rồi chọn phiếu bên phải.',
    games: languageContent.map(row => roster('word', row.data, { kind: row.style || 'quiz', tasks: row.tasks })),
    stages(game) {
      return game.rules.tasks.map((task, index) => ({
        index, title: ['Làm quen', 'Đọc mạch ý', 'Phân loại', 'So sánh', 'Phiếu cuối'][index],
        objective: task[0], rounds: game.rules.kind === 'quiz' ? 2 : 1
      }));
    },
    create(game, stage, { seed, difficulty }) {
      const state = { seed: (Number(seed) || 1) >>> 0, round: 0, lives: difficulty === 'hard' ? 2 : 3, attempts: 0, last: '' };
      languageRound(state, game, stage);
      return state;
    },
    step(state, action, dt, game, stage) {
      if (action.type !== 'cell' || !state.options[action.index] || state.solved.includes(action.index)) return;
      const item = state.options[action.index], kind = game.rules.kind;
      let correct;
      if (kind === 'pair') {
        if (item.side === 'left') { state.selected = action.index; return; }
        if (state.selected < 0) return;
        correct = item.part === state.options[state.selected].part;
      } else {
        correct = kind === 'order' ? item.part === state.solved.length : item.label === state.answer;
      }
      state.attempts++;
      if (!correct) {
        state.lives--;
        state.last = kind === 'order' ? 'Bước này chưa thể thực hiện ở vị trí đang chọn.' : 'Chưa phù hợp. Đọc lại dấu hiệu trong đề.';
        if (!state.lives) lost(state, state.explanation);
        return;
      }
      if (kind === 'pair') state.solved.push(state.selected);
      state.solved.push(action.index);
      state.selected = -1;
      state.score += 40;
      const done = kind === 'quiz' || state.solved.length === state.options.length;
      if (!done) { state.last = 'Đúng. Tiếp tục với phiếu còn lại.'; return; }
      state.last = state.explanation;
      state.round++;
      if (state.round >= stage.rounds) won(state, state.explanation);
      else languageRound(state, game, stage);
    },
    describe(state, game, stage) {
      const type = game.rules.kind;
      const indices = type === 'pair' ? state.options.slice(0, 3).flatMap((_, i) => [i, i + 3]) : state.options.map((_, i) => i);
      return {
        summary: state.message || state.prompt + (state.last ? ' · ' + state.last : ''),
        visualCue: { text: state.prompt, label: 'Đề bài ' + state.prompt },
        columns: type === 'pair' ? 2 : 1,
        cells: indices.map(index => {
          const item = state.options[index], done = state.solved.includes(index);
          return { index, text: item.label, label: item.label, disabled: done || item.side === 'right' && state.selected < 0,
            pressed: done || index === state.selected, background: done ? '#145449' : boardColors[(index + 1) % boardColors.length], color: '#ffffff' };
        }),
        stats: type === 'order' ? [['Thứ tự đã chọn', state.solved.map(i => state.options[i].label).join(' · ') || 'Chưa chọn']] : [['Phiếu đúng', state.round + '/' + stage.rounds]],
        touchControls: false, needsFrame: false
      };
    },
    draw() {},
    replay(state, game) {
      if (game.rules.kind === 'order') return pick(state.options.findIndex(option => option.part === state.solved.length));
      if (game.rules.kind === 'quiz') return pick(state.options.findIndex(option => option.label === state.answer));
      if (state.selected < 0) return pick(state.options.findIndex((option, i) => option.side === 'left' && !state.solved.includes(i)));
      return pick(state.options.findIndex(option => option.side === 'right' && option.part === state.options[state.selected].part));
    }
  });


  const raceDesigns = [
    ['lantern-circuit', 'Vòng Đua Đèn Ga', 'xe đua điện', 'đèn đổi làn sau mỗi đoạn', 'road-rush', 'Chọn làn theo đèn, tích điện khi thả ga và điều tốc qua cua.', { curve: 2, grip: 3, drag: 1, fuel: 17, regen: 1, rail: 1 }],
    ['dune-truck', 'Cua Gió Cồn Cát', 'xe cát', 'làn khuất gió có độ bám tốt hơn', 'apex-drift', 'Gió ngang tăng trượt và làn khuất gió cho lực bám khác.', { curve: 1, grip: 1, drag: 2, fuel: 22, wind: 2 }],
    ['underground-kart', 'Kart Hầm Vòm', 'kart nhỏ', 'cổng thấp thu hẹp theo làn', 'apex-drift', 'Khoảng trống ở cổng chi phối va chạm khi vào tốc độ cao.', { curve: 2, grip: 4, drag: 1, fuel: 19, clearance: 2 }],
    ['ice-sprint', 'Đường Đua Mặt Băng', 'xe trượt', 'hãm sớm để giữ lực bám trên băng', 'trial-rider', 'Quán tính cao, phanh trên làn trơn có hiệu quả thấp.', { curve: 3, grip: 1, drag: 1, fuel: 20, ice: 1 }],
    ['orchard-drag', 'Chặng Tăng Tốc Vườn Mận', 'xe kéo nhẹ', 'tăng tốc trên đường hẹp và giữ mốc giờ', 'road-rush', 'Trọng tâm là gia tốc và giữ đà qua cổng hẹp.', { curve: 0, grip: 4, drag: 1, fuel: 18, clearance: 1, rush: 1 }],
    ['tidal-sprint', 'Ca Nô Qua Triều', 'ca nô', 'dòng chảy có thể đẩy nhanh hoặc kéo chậm', 'sail-regatta', 'Mỗi đoạn có dòng riêng theo từng luồng. Tốc độ tác động cả thời gian và mức hao.', { curve: 1, grip: 3, drag: 1, fuel: 20, water: 1 }],
    ['spring-sled', 'Máng Trượt Lò Xo', 'xe máng', 'lực lò xo từ các dốc làm xe đổi vận tốc', 'ball-balance', 'Thế năng dốc can thiệp tốc độ trước khi tính trượt cua.', { curve: 2, grip: 3, drag: 1, fuel: 20, slope: 2 }],
    ['ridge-rescue', 'Đua Tiếp Bình Trên Đèo', 'xe địa hình', 'giữ nhiên liệu qua các điểm tiếp bình có điều kiện', 'pit-strategy', 'Tiếp bình theo tuyến khi đi chậm, kết hợp dốc và cửa hẹp.', { curve: 2, grip: 2, drag: 2, fuel: 13, station: 3, slope: 1 }],
    ['mag-track', 'Đường Ray Nam Châm', 'tàu đệm từ', 'đường ray tích điện có mức kéo khác nhau', 'rail-dispatch', 'Điều khiển đầu tàu qua các làn có lực kéo khác nhau và chọn dùng trớn để sạc.', { curve: 0, grip: 4, drag: 1, fuel: 13, regen: 2, rail: 3 }],
    ['harbor-drift', 'Vệt Sóng Bến Sớm', 'xuồng phản lực', 'sóng ngang thay đổi lúc vào cua', 'sail-regatta', 'Góc cua và sóng ngang cùng đẩy xuồng ra khỏi làn khi tốc độ cao.', { curve: 3, grip: 2, drag: 1, fuel: 21, wind: 1, water: 2 }],
    ['sandbag-relay', 'Tiếp Sức Chở Cát', 'xe chở hàng', 'giữ hàng nguyên đến điểm bàn giao', 'cargo-duo', 'Độ dốc và tăng tốc làm xô hàng, bù bằng phanh hoặc chọn làn êm.', { curve: 1, grip: 3, drag: 2, fuel: 21, cargo: 2, slope: 1 }],
    ['drizzle-rally', 'Rally Mưa Qua Cổng', 'xe mưa', 'có luồng ngập và vùng phanh trơn', 'apex-drift', 'Luồng ngập tăng tiêu thụ và động lực phanh thay đổi theo bề mặt.', { curve: 3, grip: 2, drag: 2, fuel: 21, ice: 1, water: 2 }],
    ['tram-pursuit', 'Đua Cửa Ga Đêm', 'xe điện nhẹ', 'phải đi qua cửa xác nhận đúng vị trí', 'rail-dispatch', 'Đường đua một xe, chọn độ mở tại từng cửa xác nhận thay vì phân phối tàu.', { curve: 1, grip: 4, drag: 1, fuel: 19, rail: 2, clearance: 2 }],
    ['puff-jet', 'Đua Phản Lực Mây Mỏng', 'tàu phản lực', 'gió và độ cao chỉnh vận tốc trước cổng', 'sky-interceptor', 'Chọn luồng khí và dùng lực quán tính để vào cổng đúng nhịp.', { curve: 0, grip: 2, drag: 2, fuel: 20, wind: 3, slope: 1 }],
    ['tour-solar', 'Vòng Đua Mái Pin', 'xe năng lượng mặt trời', 'đi theo đoạn sáng để có pin đủ cho đích', 'pit-strategy', 'Chọn vùng nắng để hồi năng lượng, tốc độ vào cua làm thay đổi hao hụt.', { curve: 1, grip: 3, drag: 2, fuel: 12, regen: 2, station: 2 }],
    ['gravel-climb', 'Lên Dốc Đường Sỏi', 'xe leo dốc', 'độ dốc và mặt sỏi tạo giới hạn lực kéo', 'trial-rider', 'Chọn mô-men qua chặng và cân nhắc lực hãm khi xuống phía sau đỉnh.', { curve: 3, grip: 2, drag: 2, fuel: 24, slope: 3 }]
  ];
  const racePedals = [
    { id: 'brake', name: 'Phanh', key: 'q', force: -2 },
    { id: 'coast', name: 'Thả ga', key: 'e', force: 1 },
    { id: 'throttle', name: 'Tăng ga', key: 'r', force: 3 }
  ];

  function raceTrack(game, index) {
    const rule = game.rules, identity = raceDesigns.findIndex(row => game.id.endsWith('-' + row[0]));
    const count = index === 5 ? 8 : index >= 6 ? 9 : 4 + (index >= 2 ? 2 : 0) + Number(index === 4);
    return Array.from({ length: count }, (_, leg) => {
      const good = mod(identity + leg * (index % 2 ? 2 : 1) + index, 3);
      const grade = mod(leg + index * 2 + identity, 5) - 2;
      return {
        good, curve: Math.min(4, rule.curve + mod(leg + index, 3) - 1), grade,
        distance: [12, 15, 19, 13, 16, 21, 14][mod(leg + index, 7)],
        wet: index === 5 ? leg % 3 !== 0 : (leg + index + identity) % 4 === 2,
        station: index === 6 ? leg % 2 === 0 : leg % 3 === 1 || index === 3 && leg === 0
      };
    });
  }

  function raceEstimate(state, game, track, lane, pedal) {
    const r = game.rules, section = track[state.leg];
    const onLine = lane === section.good;
    const plate = r.rail && onLine ? r.rail : 0;
    const current = r.water ? (onLine ? r.water : -r.water) : 0;
    const slope = r.slope ? Math.sign(section.grade) * r.slope * 0.6 : 0;
    const skidPenalty = r.ice && section.wet && pedal.force < 0 ? 1 : 0;
    const speed = clamp(state.speed + pedal.force - r.drag * .4 + current * .75 - slope + plate * .4 + skidPenalty, 4, 14);
    const grip = r.grip + (onLine ? 3 : 0) - Number(section.wet && !!r.ice) * 2;
    const risk = Math.max(0, speed - 6) * Math.max(0, section.curve) * .19 + (!onLine ? (r.wind || 0) * .65 : 0)
      + (!onLine && speed > 7 ? r.clearance || 0 : 0) + (r.cargo && pedal.force > 1 ? r.cargo * .45 * Math.abs(section.grade) : 0);
    const damage = Math.max(0, Math.ceil(risk - grip));
    const refill = section.station && speed <= 9 && onLine ? (r.station || 1) : 0;
    const regen = pedal.id === 'coast' && onLine ? r.regen || 0 : 0;
    const fuel = Math.max(0, Math.min(r.fuel, state.fuel - (pedal.id === 'throttle' ? 3 : 1) - Number(section.wet && !onLine && !!r.water) + refill + regen));
    return { speed, damage, fuel, time: section.distance / speed + (!onLine ? .18 : 0), lane };
  }

  const raceSkies = [
    ["#121d4a", "#845bba", "#ffbd91", "#1b2d54"],
    ["#11234c", "#416ab3", "#9bdbff", "#183950"],
    ["#252044", "#ad5784", "#ffd895", "#3d2b53"],
    ["#0b2846", "#31878e", "#c9f9d4", "#17354d"]
  ];

  function roadQuad(ctx, points, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  }

  function drawRace(ctx, state, game, stage) {
    const rig = game.rules;
    const remaining = stage.track.slice(Math.min(state.leg, stage.track.length - 1));
    const upcoming = remaining.slice(0, 5);
    const [sky, dusk, sun, terrain] = raceSkies[(raceDesigns.findIndex(row => game.id.endsWith("-" + row[0])) + stage.index) % raceSkies.length];
    const water = rig.water && !rig.ice, horizon = 143;
    const glow = ctx.createLinearGradient(0, 18, 0, 430);
    glow.addColorStop(0, sky);
    glow.addColorStop(.34, dusk);
    glow.addColorStop(.52, terrain);
    glow.addColorStop(1, "#071425");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(20, 20, 680, 440, 18);
    ctx.clip();
    ctx.fillStyle = glow;
    ctx.fillRect(20, 20, 680, 440);
    const halo = ctx.createRadialGradient(506, 114, 12, 506, 114, 100);
    halo.addColorStop(0, sun + "a0");
    halo.addColorStop(1, sun + "00");
    circle(ctx, 506, 114, 100, halo);
    circle(ctx, 506, 114, 30, sun + "e8");
    roadQuad(ctx, [[20, 173], [104, 113], [164, 145], [212, 101], [331, 179], [453, 139], [500, 166], [615, 103], [700, 162], [700, 240], [20, 240]], sky + "bd");
    roadQuad(ctx, [[20, 192], [106, 162], [179, 178], [268, 150], [388, 196], [512, 169], [608, 181], [700, 151], [700, 460], [20, 460]], terrain);
    for (let i = 0; i < 12; i++) {
      const level = 155 + i * i * 1.7;
      line(ctx, [[20, level], [700, level]], sun + (i % 2 ? "17" : "0d"), 1);
    }

    const offsets = [0], slopes = [0];
    for (const [index, part] of upcoming.entries()) {
      const direction = Math.sign(part.good - 1);
      offsets.push(offsets[index] + direction * part.curve * 13);
      slopes.push(slopes[index] + part.grade * 5);
    }
    function point(depth, offset) {
      const row = Math.floor(depth), fraction = depth - row;
      const blend = values => values[row] + ((values[row + 1] ?? values[row]) - values[row]) * fraction;
      const distance = 1 / (1 + depth * .65);
      return [360 + (offset * 199 + blend(offsets)) * distance, horizon + (276 - blend(slopes)) * distance];
    }
    function laneSlice(left, right, near, far, fill, stroke) {
      roadQuad(ctx, [point(near, left), point(near, right), point(far, right), point(far, left)], fill, stroke);
    }

    for (let i = upcoming.length - 1; i >= 0; i--) {
      const part = upcoming[i], far = i + 1;
      laneSlice(-1.6, 1.6, i, far, water ? "#246782" : "#645680");
      laneSlice(-1.49, 1.49, i, far, water ? "#194761" : part.wet ? "#2d405d" : "#222b43", sun + "79");
      laneSlice(part.good - 1.47, part.good - .53, i, far, part.wet ? "#25666e" : "#28685f");
      for (const edge of [-.5, .5]) {
        laneSlice(edge - .012, edge + .012, i, i + .36, "#edf6ffcb");
        laneSlice(edge - .012, edge + .012, i + .64, far, "#edf6ffb0");
      }
      const marks = ["#ffffff48", "#ffffff30", "#ffffff20"];
      if (part.wet || water) {
        for (const [stripe, color] of marks.entries()) {
          const start = -.9 + stripe * .72;
          const depth = i + .36 + stripe * .16;
          line(ctx, [point(depth, start), point(depth, start + .38)], color, 1.6);
        }
      }
      if (part.station) {
        const [x, y] = point(i + .34, part.good - 1);
        const scale = 1 / (1 + i * .65);
        const size = Math.max(15, 37 * scale);
        roundBox(ctx, x - size / 2, y - size - 7, size, size, "#412d48", "#ffdf8f", 6);
        text(ctx, "+", x, y - size / 2 - 8, Math.max(13, 22 * scale), "#ffeab3");
      }
    }

    const [x, y] = point(.18, state.lane - 1);
    const paint = water ? "#5edfff" : rig.rail ? "#aab1ff" : rig.slope ? "#ffbb80" : "#80f5b4";
    const chrome = ctx.createLinearGradient(x, y - 62, x, y + 12);
    chrome.addColorStop(0, "#effbff");
    chrome.addColorStop(.28, paint);
    chrome.addColorStop(1, "#293657");
    ctx.beginPath(); ctx.ellipse(x, y + 8, 67, 15, 0, 0, Math.PI * 2); ctx.fillStyle = "#0b1224c8"; ctx.fill();
    if (water) {
      line(ctx, [[x - 18, y - 4], [x - 56, y + 18]], "#abf8fc9c", 3);
      line(ctx, [[x + 18, y - 4], [x + 56, y + 18]], "#abf8fc9c", 3);
    } else {
      roundBox(ctx, x - 58, y - 27, 19, 36, "#0b101b", "#617695", 6);
      roundBox(ctx, x + 39, y - 27, 19, 36, "#0b101b", "#617695", 6);
    }
    roadQuad(ctx, [[x - 53, y - 29], [x - 31, y - 57], [x + 31, y - 57], [x + 53, y - 29], [x + 46, y + 2], [x - 46, y + 2]], chrome, "#d8ecffb8");
    roadQuad(ctx, [[x - 28, y - 48], [x + 28, y - 48], [x + 36, y - 29], [x - 36, y - 29]], "#1b2948", "#abc9fd77");
    roundBox(ctx, x - 46, y - 22, 92, 17, "#293553", "#ffffff24", 5);
    roundBox(ctx, x - 43, y - 20, 22, 5, "#ff99a5", null, 2);
    roundBox(ctx, x + 21, y - 20, 22, 5, "#ff99a5", null, 2);

    roundBox(ctx, 36, 34, 325, 60, "#101a34e5", "#d3defc50", 12);
    text(ctx, rig.rig.toUpperCase(), 53, 54, 18, "#fff8e9", "left");
    text(ctx, "Đoạn " + Math.min(state.leg + 1, state.target) + "/" + state.target + " · " + (upcoming[0].wet ? "Mặt đường ướt" : "Mặt đường khô"), 53, 76, 14, "#c7dbfc", "left");
    roundBox(ctx, 128, 410, 464, 35, "#101a34ed", "#d3defc50", 9);
    const gap = 403 / state.target;
    for (let i = 0; i < state.target; i++) {
      const bar = i < state.leg ? "#87edd6" : i === state.leg ? "#ffd685" : "#5e779d";
      roundBox(ctx, 157 + i * gap, 425, gap - 8, 6, bar, null, 2);
    }
    ctx.restore();
    roundBox(ctx, 20, 20, 680, 440, null, "#b5ccff7a", 18);
  }

  groups.push({
    number: 19, label: 'Đua xe và vượt địa hình', model: 'season', theme: 'stadium', art: 'race',
    duration: '2–5 phút', input: 'pointer', boardNavigation: false, renderer: '2.5D', modeCount: 5,
    controls: 'Chọn làn rồi chọn Phanh, Thả ga hoặc Tăng ga. Mỗi thao tác chạy một đoạn. Đọc độ bám, tốc độ, giờ đến và nhiên liệu trước khi vào cua.',
    games: raceDesigns.map(([id, title, rig, obstacle, closest, difference, rules]) => roster('race',
      [id, title, 'Điều khiển ' + rig + ' và cán đích qua tuyến có ' + obstacle + '.',
        'Chọn làn rồi điều tốc ở từng đoạn của đường đua.',
        'Đổi thời gian để giữ độ bám và nhiên liệu trước ' + obstacle + '.',
        'Qua đủ các đoạn còn giờ, sức bền và nhiên liệu.', 'Hết giờ hoặc hết sức bền trước đích.', closest, difference],
      { ...rules, rig, obstacle })),
    stages(game) {
      const modes = [
        { title: 'Tính giờ', index: 0, seconds: 16, durability: 7 },
        { title: 'Giữ nhiên liệu', index: 3, seconds: 24, durability: 7, supply: 10 },
        { title: 'Vòng thử thách', index: 4, seconds: 23, durability: 4 },
        { title: 'Đường mưa', index: 5, seconds: 34, durability: 5, clue: 'Phần lớn mặt đường ướt. Theo làn bám tốt để qua các khúc cua.' },
        { title: 'Tiếp sức qua đèo', index: 6, seconds: 41, durability: 6, supply: 10, clue: 'Qua các trạm tiếp nhiên liệu sớm và cân sức đến đích.' }
      ];
      return modes.map(mode => {
        const track = raceTrack(game, mode.index);
        const budget = mode.seconds - (game.rules.rush || 0);
        return { ...mode, track, budget, startFuel: Math.min(game.rules.fuel, mode.supply ?? game.rules.fuel),
          objective: 'Qua ' + track.length + ' đoạn trong ' + budget + ' giây chạy mô phỏng. ' + (mode.clue || game.rules.obstacle + '.') };
      });
    },
    create(game, stage, { difficulty }) {
      return { lane: 1, leg: 0, speed: 6, fuel: stage.startFuel, timeLeft: stage.budget,
        health: stage.durability, target: stage.track.length, progress: 0,
        penalty: difficulty === 'hard' ? 1.2 : 1, trace: [], message: '' };
    },
    step(state, action, dt, game, stage) {
      if (action.type !== 'command') return;
      if (/^lane-[0-2]$/.test(action.id)) {
        state.lane = Number(action.id.slice(-1));
        return;
      }
      const pedal = racePedals.find(control => control.id === action.id);
      if (!pedal) return;
      if (state.fuel <= 0) return lost(state, 'Cạn nhiên liệu trước khi qua đoạn.');
      const next = raceEstimate(state, game, stage.track, state.lane, pedal);
      state.leg++;
      state.progress = state.leg;
      state.speed = next.speed;
      state.fuel = next.fuel;
      state.timeLeft -= next.time * state.penalty;
      state.health -= next.damage;
      state.trace.push(next.lane);
      state.score += Math.max(3, Math.round(160 - 20 * next.time - next.damage * 12 + next.speed));
      if (state.health <= 0) lost(state, 'Xe hết sức bền ở cua cuối đã chạy.');
      else if (state.timeLeft < 0) lost(state, 'Hết giờ trước khi cán đích.');
      else if (state.leg === stage.track.length) won(state, 'Cán đích còn ' + state.timeLeft.toFixed(1) + ' giây và ' + state.fuel + ' nhiên liệu.');
      else if (!state.fuel) lost(state, 'Cạn nhiên liệu giữa đường. Dùng thả ga và chọn qua điểm tiếp tế.');
      else state.message = next.damage ? 'Xe trượt ở đoạn vừa qua và mất ' + next.damage + ' sức bền.' : 'Đã qua đoạn ' + state.leg + ' trong ' + next.time.toFixed(1) + ' giây.';
    },
    describe(state, game, stage) {
      const part = stage.track[Math.min(state.leg, stage.track.length - 1)];
      return { summary: state.message || stage.objective,
        view: { kind: 'race', track: stage.track, vehicle: game.rules.rig, water: Boolean(game.rules.water && !game.rules.ice), rail: Boolean(game.rules.rail) },
        stats: [['Vận tốc', state.speed.toFixed(1) + ' m/s'], ['Nhiên liệu', state.fuel],
        ['Khúc cua', Math.max(0, part.curve)], ['Làn bám tốt', part.good + 1], ['Mặt đường', part.wet ? 'Ướt' : 'Khô'], ['Độ dốc', part.grade]],
      actions: [
        ...[0, 1, 2].map(i => ({ ...cmd('lane-' + i, 'Làn ' + (i + 1), String(i + 1)), pressed: state.lane === i })),
        ...racePedals.map(p => cmd(p.id, p.name, p.key))
      ], touchControls: false, needsFrame: false };
    },
    draw(ctx, state, options, game, stage) {
      drawRace(ctx, state, game, stage);
    },
    replay(state, game, stage) {
      let positions = new Map([['start', { ...state, duration: 0 }]]);
      for (let leg = state.leg; leg < stage.track.length; leg++) {
        const nextPositions = new Map();
        for (const previous of positions.values()) {
          for (let lane = 0; lane < 3; lane++) for (const pedal of racePedals) {
            const next = raceEstimate({ ...previous, leg }, game, stage.track, lane, pedal);
            const health = previous.health - next.damage, duration = previous.duration + next.time * state.penalty;
            if (health <= 0 || duration > state.timeLeft || next.fuel <= 0 && leg < stage.track.length - 1) continue;
            const key = next.speed.toFixed(2) + ':' + next.fuel + ':' + health;
            if (nextPositions.has(key) && nextPositions.get(key).duration <= duration) continue;
            nextPositions.set(key, { ...next, health, duration, first: previous.first || { lane, pedal } });
          }
        }
        positions = nextPositions;
      }
      const best = [...positions.values()].sort((a, b) => a.duration - b.duration)[0]?.first;
      if (!best) return null;
      return click(best.lane !== state.lane ? 'lane-' + best.lane : best.pedal.id);
    }
  });

  const sportsDesigns = [
    ['wind-disc', 'Đĩa Bay Qua Gió', 'đĩa', 'chỉnh độ xoáy để bù gió ngang', 'mini-golf', 'Đĩa chịu lực gió và độ xoáy trong pha bay, chấm điểm theo vùng rơi.', { air: 2, wind: 2, lift: 1, aim: 1, form: 'disc' }],
    ['soft-badminton', 'Cầu Lông Điểm Rơi', 'quả cầu', 'đổi mặt vợt để tạo độ bổng qua lưới', 'court-tennis', 'Lực cản và độ bổng ảnh hưởng điểm rơi ở bên kia lưới.', { air: 3, wind: 1, lift: 2, aim: 1, form: 'net' }],
    ['quiet-archery', 'Cung Trường Bốn Vòng', 'mũi tên', 'giữ thăng bằng giữa lực kéo và gió ở bia xa', 'target-range', 'Lực kéo, gió và điểm rơi thay đổi theo từng cự ly bia.', { air: 1, wind: 2, lift: 0, aim: 2, form: 'ring' }],
    ['snow-shuffle', 'Trượt Bia Trên Tuyết', 'đá trượt', 'tính ma sát và tốc độ còn lại tại vùng đích', 'curling-end', 'Thử đưa đá tới vùng trượt qua những mặt tuyết có hệ số ma sát khác.', { air: 0, wind: 0, lift: 0, aim: 1, friction: 2, form: 'disc' }],
    ['reef-rings', 'Ném Vòng Bãi Triều', 'vòng ném', 'chọn lực hất và chỉnh hướng trước khi vòng chạm cọc', 'basket-shot', 'Đo điểm vòng chạm đất và độ nghiêng tại cọc, kết hợp gió nhẹ.', { air: 1, wind: 2, lift: 1, aim: 1, lean: 1, form: 'ring' }],
    ['ridge-javelin', 'Lao Thể Thao Đồi Cao', 'lao thi đấu', 'giữ đường bay trong ranh và bù độ dốc đích', 'target-range', 'Dùng góc trụ và lực ném để giữ độ lệch khi ném xa.', { air: 1, wind: 1, lift: 2, aim: 1, slope: 1, form: 'trail' }],
    ['table-bounce', 'Bóng Bàn Nảy Góc', 'bóng bàn', 'đánh nảy vào ô đích sau khi chạm bàn đúng phía', 'paddle-duel', 'Chấm tọa độ nảy đầu tiên, độ xoáy làm nảy khác mặt.', { air: 2, wind: 0, lift: 1, aim: 2, bounce: 1, form: 'net' }],
    ['underhand-boules', 'Bi Sắt Sân Sỏi', 'bi sắt', 'giữ ma sát bề mặt để bi lăn vừa tới vòng', 'carrom-pocket', 'Sức ném tay dưới và sỏi chi phối quãng lăn sau tiếp đất.', { air: 0, wind: 0, lift: 1, aim: 1, friction: 3, form: 'disc' }],
    ['handball-corner', 'Bóng Ném Góc Lưới', 'bóng ném', 'chỉnh đường bóng để tránh vùng thủ môn che', 'penalty-kick', 'Cửa đích thay đổi theo hướng che. Độ cong có ảnh hưởng tới vị trí vào lưới.', { air: 1, wind: 0, lift: 0, aim: 2, bend: 2, form: 'net' }],
    ['kitesurf-buoys', 'Lướt Diều Chạm Phao', 'mũi ván', 'điều góc diều và lực đẩy trước phao', 'sail-regatta', 'Góc đón gió cộng quãng trượt ngang để khớp phao kỹ thuật.', { air: 0, wind: 3, lift: 0, aim: 1, slope: 1, form: 'trail' }],
    ['beanbag-porch', 'Túi Hạt Góc Hiên', 'túi hạt', 'ném thấp để giảm nảy trên mặt nghiêng', 'basket-shot', 'Túi cần dừng trong ô sau khi trượt theo độ nghiêng.', { air: 0, wind: 1, lift: 1, aim: 1, friction: 2, bounce: 2, form: 'ring' }],
    ['skate-gap', 'Bước Ván Qua Khe', 'ván', 'canh lực bật để hạ ván vào vùng cân bằng', 'skate-line', 'Khe và độ dốc đích tác động tọa độ tiếp đất trong bài tập kỹ thuật.', { air: 1, wind: 0, lift: 3, aim: 1, slope: 2, form: 'trail' }],
    ['croquet-hoop', 'Vồ Cỏ Vào Cổng', 'bi gỗ', 'lăn bi qua cổng nhưng tránh đi quá vùng an toàn', 'mini-golf', 'Tính lăn qua khe cổng có ma sát, độ lệch ngang chấm riêng.', { air: 0, wind: 0, lift: 0, aim: 2, friction: 2, lean: 1, form: 'ring' }],
    ['puck-bank', 'Puck Đập Mép Vào Ô', 'puck', 'đẩy puck phản xạ mép vào vùng đích', 'eight-ball', 'Phản xạ biên trên mặt băng có hướng tùy vị trí đẩy.', { air: 0, wind: 0, lift: 0, aim: 2, friction: 1, bend: 3, form: 'disc' }],
    ['shuttle-service', 'Giao Cầu Bốn Góc', 'quả cầu giao', 'chạm vùng giao cầu hẹp và giữ độ bổng', 'court-tennis', 'Khung giao cầu thu hẹp, bước xoáy thay đổi hướng rơi khi dùng lực lớn.', { air: 2, wind: 1, lift: 3, aim: 1, bend: 1, form: 'net' }],
    ['alpine-marker', 'Dốc Trượt Cắm Mốc', 'ván dốc', 'đổi độ ép mép để đáp đúng ô cắm mốc', 'trial-rider', 'Độ dốc và giảm tốc sau tiếp đất quyết định vị trí ván.', { air: 1, wind: 0, lift: 2, aim: 1, slope: 3, friction: 1, form: 'trail' }]
  ];
  function sportPosition(r, shot, controls) {
    const { aim, force, style } = controls, wind = shot.wind * (r.wind || 0);
    const bend = (r.bend || 0) * style * (force - 1) * .16;
    const x = (aim - 2) * (r.aim || 1) * 8 + wind * force * 1.35 + bend * 5 + style * (r.lean || 1) * 4;
    const distance = force * (13 + (r.air || 0)) - (r.friction || 0) * force * 1.8 +
      (r.lift || 0) * (style + 1) * 7 - (r.slope || 0) * shot.slope * 4 + (r.bounce || 0) * (4 - force) * 3;
    return { x, distance };
  }
  function sportsShot(game, stage, number) {
    const wind = (stage.index * 3 + number * 2) % 5 - 2;
    const slope = (stage.index + number) % 3 - 1;
    const anchor = { aim: (stage.index + number * 2 + 1) % 5, force: (stage.index * 2 + number + 1) % 5 + 1, style: (number + stage.index) % 3 - 1 };
    const target = sportPosition(game.rules, { wind, slope }, anchor);
    return { wind, slope, target, radius: stage.index < 2 ? 10 : 7, anchor };
  }
  const sportKeys = [
    ['aim-down', 'Hướng trái', 'q', 'aim', -1, 0, 4], ['aim-up', 'Hướng phải', 'e', 'aim', 1, 0, 4],
    ['force-down', 'Lực −', 'f', 'force', -1, 1, 5], ['force-up', 'Lực +', 'r', 'force', 1, 1, 5],
    ['style-down', 'Góc −', 'z', 'style', -1, -1, 1], ['style-up', 'Góc +', 'x', 'style', 1, -1, 1]
  ];

  groups.push({
    number: 20, label: 'Thể thao và kỹ năng', model: 'season', theme: 'stadium', art: 'sports',
    duration: '2–6 phút', input: 'pointer', boardNavigation: false,
    controls: 'Dùng các nút dưới sân để chỉnh Hướng, Lực và Góc. Mục tiêu là vùng có vòng vàng. Tọa độ dự đoán trong HUD tính từ lực, góc và điều kiện hiện tại.',
    games: sportsDesigns.map(([id, title, object, move, closest, difference, rules]) => roster('sport',
      [id, title, 'Điều chỉnh ' + object + ' và ' + move + '.',
        'Chỉnh hướng, lực, góc rồi thực hiện lần đánh.',
        'Cân nhắc điều kiện sân và lượt còn lại trước khi thử.',
        'Đạt đủ lần chạm vùng mục tiêu trong giới hạn lượt.', 'Hết lượt thi trước số điểm rơi đạt yêu cầu.', closest, difference],
      { ...rules, object, move })),
    stages(game) {
      return ['Làm nóng', 'Đổi hướng', 'Thay mặt sân', 'Áp lực điểm', 'Vòng kỹ thuật'].map((title, index) => ({
        title, index, target: 2 + (index >= 2 ? 1 : 0), shots: 5 + (index >= 3 ? 1 : 0),
        objective: 'Đạt ' + (2 + (index >= 2 ? 1 : 0)) + ' lần chạm mục tiêu · ' + game.rules.move + '.'
      }));
    },
    create(game, stage) {
      return { aim: 2, force: 3, style: 0, progress: 0, target: stage.target, moves: 0, last: null, note: sportsShot(game, stage, 0) };
    },
    step(state, action, dt, game, stage) {
      if (action.type !== 'command') return;
      const control = sportKeys.find(row => row[0] === action.id);
      if (control) {
        const [, , , key, delta, min, max] = control;
        state[key] = clamp(state[key] + delta, min, max);
        return;
      }
      if (action.id !== 'attempt') return;
      const hit = sportPosition(game.rules, state.note, state);
      const error = Math.hypot(hit.x - state.note.target.x, hit.distance - state.note.target.distance);
      state.last = { ...hit, error, reached: error <= state.note.radius };
      state.moves++;
      if (state.last.reached) {
        state.progress++; state.score += 120 + Math.round((state.note.radius - error) * 5);
        state.message = 'Trong vùng đích. Sai lệch ' + error.toFixed(1) + '.';
      } else state.message = 'Ngoài vùng đích. Sai lệch ' + error.toFixed(1) + ', cần ≤ ' + state.note.radius + '.';
      if (state.progress >= state.target) won(state, 'Đạt ' + state.progress + '/' + state.target + ' lần vào vùng qua ' + state.moves + ' lượt.');
      else if (state.moves >= stage.shots) lost(state, 'Hết lượt thử. Xem điểm dự đoán trước lượt kế tiếp.');
      else state.note = sportsShot(game, stage, state.moves);
    },
    describe(state, game, stage) {
      const estimate = sportPosition(game.rules, state.note, state);
      const coordinates = p => Math.round(p.x) + ' / ' + Math.round(p.distance);
      return { summary: state.message || stage.objective,
        stats: [['Đích · ngang/xa', coordinates(state.note.target)], ['Dự đoán · ngang/xa', coordinates(estimate)],
          ['Gió', state.note.wind], ['Độ dốc', state.note.slope], ['Hướng / Lực / Góc', (state.aim - 2) + ' / ' + state.force + ' / ' + state.style], ['Lượt thi', state.moves + '/' + stage.shots]],
        actions: [...sportKeys.map(([id, label, key, field, delta, lo, hi]) => cmd(id, label, key, state[field] + delta < lo || state[field] + delta > hi)), cmd('attempt', 'Thực hiện', 'g')],
        touchControls: false, needsFrame: false };
    },
    draw(ctx, state, options, game) {
      backdrop(ctx, game, options, '#f9b78a');
      text(ctx, game.rules.object.toUpperCase(), 360, 54, 21);
      const project = point => [360 + clamp(point.x, -60, 60) * 3.3, 394 - clamp(point.distance, 0, 122) * 2.55];
      const target = project(state.note.target), forecast = project(sportPosition(game.rules, state.note, state));
      for (let y = 98; y < 386; y += 37) line(ctx, [[68, y], [651, y]], '#638aaf40', 1);
      roundBox(ctx, 69, 93, 582, 299, null, '#95afd466');
      if (game.rules.form === 'net') line(ctx, [[83, 273], [638, 273]], '#eaf7ff8a', 6);
      if (game.rules.form === 'trail') line(ctx, [[124, 350], [264, 298], [421, 304], [588, 230]], '#528ab17a', 9);
      circle(ctx, ...target, state.note.radius * 2.55, '#e5ac4c38', '#ffe095');
      circle(ctx, ...target, 5, '#ffe095');
      line(ctx, [[360, 397], [360 + (forecast[0] - 360) * .56, (397 + forecast[1]) / 2 - (state.style + 2) * 18], forecast], '#7ae0d4', 3);
      circle(ctx, ...forecast, game.rules.form === 'disc' ? 12 : 8, '#91f4ec');
      if (state.last) circle(ctx, ...project(state.last), 12, null, state.last.reached ? '#a8ffe4' : '#ff9f94');
      text(ctx, 'Vàng: đích  ·  Ngọc: dự đoán', 360, 429, 18, '#c1d8f1');
    },
    replay(state) {
      for (const [field, down, up] of [['aim', 'aim-down', 'aim-up'], ['force', 'force-down', 'force-up'], ['style', 'style-down', 'style-up']]) {
        const goal = state.note.anchor[field];
        if (state[field] !== goal) return click(state[field] > goal ? down : up);
      }
      return click('attempt');
    }
  });


  const musicDesigns = [
    ['tram-meters', 'Nhịp Ga Đầu Ngày', 'pulse', [1, 0, 2, 0, 1, 0, 3, 0], [93, 147, 220], 'rhythm-tap', 'Chơi cả nhịp nghỉ và phối hợp ba âm nổi theo một bản đếm nhịp.'],
    ['rain-on-glass', 'Mưa Gõ Cửa Kính', 'echo', [1, 2, 1, 0, 3, 2, 0, 1], [185, 277, 349], 'simon-sequence', 'Giai điệu mưa có nhịp nghỉ, xem và nghe lại rồi phản hồi theo phách.'],
    ['tiny-interval', 'Cầu Quãng Âm Nhỏ', 'interval', [1, 2, 3, 2, 1, 0, 2, 1], [262, 330, 392], 'harmony-workshop', 'Chuyển mỗi phách lên âm kế hoặc xuống âm trước theo luật quãng.'],
    ['reed-duet', 'Song Tấu Ống Lau', 'answer', [3, 1, 0, 1, 2, 0, 1, 2], [220, 294, 440], 'loop-band', 'Luân phiên lời gọi và câu đáp để ráp một chuỗi thay vì đặt nốt trên nhiều lớp đồng thời.'],
    ['market-claps', 'Vỗ Nhịp Chợ Chiều', 'pulse', [3, 0, 1, 1, 0, 2, 1, 0], [110, 165, 247], 'orchestra-cues', 'Xác nhận nhịp phách bằng trống/vỗ và khoảng lặng, mỗi phách đúng tăng điểm.'],
    ['lantern-echo', 'Tiếng Vọng Đèn Lồng', 'echo', [2, 1, 0, 3, 2, 2, 1, 0], [196, 294, 392], 'simon-sequence', 'Đáp lại một giai điệu có khoảng im và các nốt lặp với thứ tự khác nhau.'],
    ['seashell-steps', 'Hòa Vỏ Ốc Đổi Quãng', 'interval', [3, 1, 2, 0, 1, 3, 1, 2], [247, 370, 494], 'pitch-glider', 'Học chuyển quãng rời rạc giữa ba cao độ của đàn vỏ ốc.'],
    ['kite-countercall', 'Khúc Đối Đáp Diều Giấy', 'answer', [1, 3, 2, 0, 2, 3, 1, 0], [233, 311, 415], 'loop-band', 'Hai nửa câu được đan theo chỉ dẫn để đối đáp trên cùng nhịp.'],
    ['low-drum', 'Nhịp Trống Qua Hầm', 'pulse', [1, 2, 0, 3, 0, 1, 1, 3], [83, 124, 185], 'rhythm-tap', 'Lõi nhịp khác vị trí phách mạnh, điền cả nhịp nghỉ.'],
    ['steel-reflection', 'Âm Vọng Xưởng Thép', 'echo', [3, 0, 2, 3, 1, 2, 3, 0], [156, 233, 466], 'simon-sequence', 'Nhận dạng nốt cao lặp và khoảng nghỉ trước khi chơi lại cả câu.'],
    ['saffron-chimes', 'Chuông Nghệ Chuyển Âm', 'interval', [2, 2, 0, 1, 3, 3, 2, 1], [294, 392, 523], 'harmony-workshop', 'Chuyển mô-típ theo vùng âm giới hạn, giữ vị trí các phách im.'],
    ['windmill-meter', 'Nhịp Quạt Gọi Gió', 'answer', [0, 2, 3, 3, 1, 0, 1, 2], [175, 262, 349], 'orchestra-cues', 'Ráp lời gọi và đối âm qua hai hàng bằng chỉ dẫn xen kẽ.'],
    ['night-bus', 'Nhịp Chuyến Xe Muộn', 'pulse', [2, 0, 3, 1, 0, 0, 2, 3], [98, 147, 294], 'rhythm-tap', 'Các phách im nối nhau và nhấn cao thay đổi ở từng chương.'],
    ['lake-echo', 'Mật Âm Hồ Phẳng', 'echo', [3, 1, 2, 2, 0, 1, 3, 2], [208, 312, 416], 'simon-sequence', 'Nghe hoặc đọc nhịp mẫu đầy đủ rồi nhắc lại trên bộ nốt có khoảng nghỉ.'],
    ['star-interval', 'Quãng Sáng Đài Sao', 'interval', [1, 3, 0, 2, 3, 2, 0, 1], [277, 415, 554], 'harmony-workshop', 'Giải luật dịch quãng vòng ba phím thay vì chọn hợp âm.'],
    ['river-answer', 'Khúc Bè Qua Sông', 'answer', [2, 0, 1, 3, 0, 2, 1, 3], [247, 330, 494], 'loop-band', 'Gộp hai bè theo phách lẻ/chẵn và kiểm tra lượt chơi thay vì chỉ tạo bản lặp.']
  ];
  const toneNames = ['Nghỉ', 'Âm thấp', 'Âm giữa', 'Âm cao'];
  const toneMarks = ['·', '▴', '◆', '✦'];
  function musicalTarget(game, state) {
    const source = state.phrase;
    if (game.rules.kind === 'interval') return source.map(note => note ? 1 + mod(note - 1 + state.shift, 3) : 0);
    if (game.rules.kind === 'answer') {
      const half = source.length / 2;
      return Array.from({ length: source.length }, (_, i) => source[(i % 2) * half + Math.floor(i / 2)]);
    }
    return source;
  }

  groups.push({
    number: 21, label: 'Âm nhạc và nhịp điệu', model: 'music', theme: 'city', art: 'music',
    duration: '2–4 phút', input: 'pointer', boardNavigation: false, realtime: true,
    controls: 'Đọc thẻ mẫu trên sân. Chọn Âm thấp, Âm giữa, Âm cao hoặc Nghỉ cho từng phách. Chạm Nghe mẫu để phát bản hướng dẫn khi đã bật âm thanh.',
    games: musicDesigns.map(([id, title, kind, motif, frequencies, closest, difference]) => roster('music',
      [id, title, 'Đọc và chơi mô-típ ' + ({ pulse: 'theo từng phách', echo: 'từ câu nhạc mẫu', interval: 'sau khi chuyển quãng', answer: 'bằng hai bè đối đáp' })[kind] + '.',
        'Quan sát hoặc nghe mẫu, chọn một nốt hoặc một khoảng im cho từng phách.',
        'Theo dõi phách nghỉ và cách ' + ({ pulse: 'đặt phách mạnh', echo: 'nhắc lại cụm cảnh báo', interval: 'dịch cao độ', answer: 'luân phiên hai nửa câu' })[kind] + '.',
        'Điền đủ câu đúng trước khi hết lượt sửa.', 'Bốn nốt lệch trong cùng màn.', closest, difference],
      { kind, motif, frequencies })),
    stages(game) {
      const phrases = ['Câu mở', 'Câu nhịp lẻ', 'Đảo lời', 'Câu nối', 'Trình diễn'];
      return phrases.map((title, index) => {
        const notes = game.rules.motif, offset = index * 3 % notes.length;
        let phrase = [...notes.slice(offset), ...notes.slice(0, offset)];
        if (index === 2 || index === 4) phrase.reverse();
        const shift = index % 2 ? 2 : 1;
        const rule = {
          pulse: 'đọc theo vạch phách', echo: 'nhắc đúng câu mẫu, kể cả phách nghỉ',
          interval: 'tăng ' + shift + ' bậc theo vòng thấp → giữa → cao → thấp, giữ phách nghỉ',
          answer: 'đọc xen hàng A và B, bắt đầu bằng A'
        }[game.rules.kind];
        if (index < 2) phrase = phrase.slice(0, 6);
        return { index, title, phrase, shift, beat: .62 - index * .045, objective: 'Hoàn thành ' + phrase.length + ' phách và ' + rule + '.' };
      });
    },
    create(game, stage) {
      return { phrase: [...stage.phrase], shift: stage.shift, beat: stage.beat,
        confirmed: [], progress: 0, target: stage.phrase.length, errors: 0, lives: 4, clock: 0, preview: false, revision: 0, hiddenUntilPause: false };
    },
    step(state, action, dt, game, stage) {
      if (action.type === 'tick' && state.preview) {
        state.clock += Math.max(0, Math.min(.1, dt));
        if (state.clock > (state.phrase.length + 1) * state.beat) {
          state.preview = false;
          if (game.rules.kind === 'echo') state.hiddenUntilPause = true;
        }
        return;
      }
      if (action.type !== 'command') return;
      if (action.id === 'listen') {
        state.preview = !state.preview; state.clock = 0; state.revision++; state.hiddenUntilPause = false;
        return;
      }
      if (action.id === 'read' && game.rules.kind === 'echo') { state.hiddenUntilPause = !state.hiddenUntilPause; return; }
      if (!/^tone-[0-3]$/.test(action.id)) return;
      const chosen = Number(action.id.slice(-1)), target = musicalTarget(game, state)[state.progress];
      if (chosen !== target) {
        state.errors++; state.lives--;
        state.message = 'Nốt ' + toneNames[chosen].toLowerCase() + ' chưa khớp phách ' + (state.progress + 1) + '.';
        if (!state.lives) lost(state, 'Hết lượt sửa. Bạn có thể nghe hoặc đọc lại bản mẫu rồi chơi lại.');
        return;
      }
      state.confirmed.push(chosen); state.progress++;
      state.score += target ? 90 : 60;
      state.message = 'Phách ' + state.progress + ' khớp với mục tiêu.';
      if (state.progress === state.target) { state.preview = false; won(state, 'Hoàn thành cả câu nhạc, ' + state.errors + ' lần sửa.'); }
    },
    describe(state, game, stage) {
      const format = sequence => sequence.map(n => toneMarks[n]).join(' ');
      const sample = game.rules.kind === 'answer'
        ? 'A ' + format(state.phrase.slice(0, state.phrase.length / 2)) + ' · B ' + format(state.phrase.slice(state.phrase.length / 2))
        : format(state.phrase);
      return { summary: state.message || stage.objective, stats: [
        ['Mẫu', state.hiddenUntilPause ? 'Đã ẩn sau khi nghe' : sample],
        ['Đã chơi', format(state.confirmed) || 'Chưa điền'], ['Lỗi', state.errors], ['Phách', state.progress + '/' + state.target]
      ], actions: [cmd('listen', state.preview ? 'Dừng nghe mẫu' : 'Nghe mẫu', 'v'),
        ...(game.rules.kind === 'echo' ? [cmd('read', state.hiddenUntilPause ? 'Hiện mẫu' : 'Ẩn mẫu', 'h')] : []),
        ...toneNames.map((name, i) => cmd('tone-' + i, toneMarks[i] + ' ' + name, String(i + 1)))],
      audio: {
        running: state.preview, clock: state.clock, revision: state.revision,
        voices: state.preview ? state.phrase.flatMap((note, beat) => note ? [{
          key: 'beat-' + beat, time: (beat + 1) * state.beat, freq: game.rules.frequencies[note - 1], duration: state.beat * .55,
          gain: .075, kind: game.rules.kind === 'pulse' ? 'triangle' : 'sine'
        }] : []) : []
      }, touchControls: false, needsFrame: state.preview };
    },
    draw(ctx, state, options, game, stage) {
      backdrop(ctx, game, options, '#b9aaff');
      text(ctx, stage.title.toUpperCase(), 360, 55, 28);
      const radius = state.phrase.length < 8 ? 32 : 27;
      const row = (notes, y, width, origin, isInput) => {
        notes.forEach((note, i) => {
          const x = origin + (i + .5) * width, active = !isInput && state.preview && Math.floor(state.clock / state.beat) - 1 === i;
          circle(ctx, x, y, radius, active ? '#4e4a80' : '#233556', active ? '#ffd796' : '#acc6de6c');
          text(ctx, note === undefined ? '○' : toneMarks[note], x, y, 27, note === 0 ? '#a9bad6' : palette[Number(note) || 0]);
        });
      };
      if (game.rules.kind === 'answer') {
        const n = state.phrase.length / 2;
        text(ctx, 'Bè A', 58, 132, 18, '#b7ccee', 'left');
        text(ctx, 'Bè B', 58, 221, 18, '#b7ccee', 'left');
        row(state.phrase.slice(0, n), 132, 520 / n, 126, false);
        row(state.phrase.slice(n), 221, 520 / n, 126, false);
      } else {
        text(ctx, state.hiddenUntilPause ? 'Bản mẫu đang ẩn' : 'Bản mẫu', 360, 111, 18, '#b7ccee');
        row(state.hiddenUntilPause ? state.phrase.map(() => undefined) : state.phrase, 172, 590 / state.target, 65, false);
      }
      text(ctx, 'Câu của bạn', 360, 300, 18, '#b7ccee');
      row(Array.from({ length: state.target }, (_, i) => state.confirmed[i]), 360, 590 / state.target, 65, true);
      text(ctx, '· Nghỉ   ▴ Thấp   ◆ Giữa   ✦ Cao', 360, 429, 19, '#d9e7ff');
    },
    replay(state, game, stage) { return click('tone-' + musicalTarget(game, state)[state.progress]); }
  });

  const vehicleJobs = [
    ['mail-alley', 'Bưu Tá Đường Sân Trong', 'xe đạp bưu tá', 'giỏ nhỏ và lối tắt qua sân', 'cafe-orders', 'Nhận hàng tại điểm gom, tự định tuyến và ký giao tại bưu cục.', { capacity: 6, tank: 11, budget: 26, low: 1, foot: 1 }],
    ['dawn-clinic', 'Chuyến Xe Phòng Khám Sớm', 'xe hỗ trợ', 'đơn có mức ưu tiên và điểm giao xa', 'pet-care-clinic', 'Điều phối chuyến giữa các điểm trên bản đồ và theo dõi tuổi hàng chờ.', { capacity: 7, tank: 12, budget: 24, cold: 1, priority: 1 }],
    ['hill-library', 'Thư Viện Trên Dốc', 'xe sách', 'dốc tiêu thụ nhiều năng lượng khi chở đầy', 'trailer-docking', 'Chọn chuyến giao linh hoạt giữa các bến và tính hao tải theo độ dốc.', { capacity: 8, tank: 11, budget: 26, cargo: 2, hill: 1 }],
    ['island-ferry', 'Phà Bạn Hàng', 'phà nhỏ', 'luồng có dòng chảy thuận chiều', 'sail-regatta', 'Nhận kiện rồi điều phà qua các bến, tính giờ chờ và hao nhiên liệu.', { capacity: 8, tank: 12, budget: 28, tide: 2 }],
    ['glass-freight', 'Đội Giao Hàng Mảnh', 'xe kính', 'hàng dễ vỡ cần tránh đoạn đường gồ', 'cargo-duo', 'Mạng bến ẩn độ gồ và tải tăng rủi ro nếu đi đường tắt.', { capacity: 8, tank: 12, budget: 28, fragile: 1, cargo: 1 }],
    ['tram-repair', 'Ca Trực Đường Ray', 'toa bảo trì', 'liên hệ đúng trạm và để dành điện phục vụ chặng về', 'rail-dispatch', 'Đi một toa với mục tiêu giao kiện và hạn pin cho từng tuyến.', { capacity: 7, tank: 10, budget: 27, rail: 1 }],
    ['ice-supply', 'Trạm Giao Hàng Lạnh', 'xe thùng lạnh', 'giữ chuỗi lạnh và chọn điểm nạp', 'thermal-transit', 'Đơn có tuổi tối đa trong khoang và phải định tuyến qua các bến.', { capacity: 7, tank: 11, budget: 25, cold: 2 }],
    ['clinic-scooter', 'Bến Giao Ban Đêm', 'xe điện', 'đoạn phố ngắn có cổng giới hạn tải', 'trailer-docking', 'Quản lý đơn giao theo tải và giới hạn đường hẹp.', { capacity: 7, tank: 10, budget: 26, clearance: 2, foot: 1 }],
    ['harbor-service', 'Ca Trực Cầu Tàu', 'tàu dịch vụ', 'phục vụ nhiều bến và tránh quay đầu ngược triều', 'sky-hoist', 'Nhận và bàn giao hàng theo thời gian điểm đỗ chứ không nâng tải trực tiếp.', { capacity: 8, tank: 13, budget: 29, tide: 1, cargo: 2 }],
    ['drone-parcels', 'Quầy Giao Drone', 'drone', 'điểm nạp pin và cổng chịu gió', 'drone-programmer', 'Điều phối đơn hàng và pin trên bản đồ thay vì soạn chương trình lệnh.', { capacity: 6, tank: 10, budget: 26, wind: 2 }],
    ['park-shuttle', 'Xe Chở Đạo Cụ Công Viên', 'xe điện đường ngắn', 'tải nặng cần chọn đường ít dốc', 'airport-terminal', 'Tính tuyến xe cùng thời điểm bàn giao thay vì tăng cấp nhà ga.', { capacity: 8, tank: 12, budget: 27, hill: 2, cargo: 1 }],
    ['storm-bundles', 'Trực Bưu Kiện Sau Bão', 'xe bão', 'nhánh đường gồ và thêm chuẩn bị trước giờ giao', 'wildfire-command', 'Mất thêm sức chứa khi đi đường cản, quản lý ba đơn nối tiếp.', { capacity: 8, tank: 13, budget: 28, fragile: 2, wind: 1 }],
    ['brew-sample', 'Giao Mẫu Vườn Ươm', 'xe mẫu', 'mẫu cần giao trong khoảng thời gian ngắn', 'bakery-shift', 'Chọn đường ngắn cho mẫu còn thời gian chờ thay vì chế biến theo công thức.', { capacity: 7, tank: 12, budget: 26, low: 2, cold: 1 }],
    ['museum-crates', 'Kho Mô Hình Bảo Tàng', 'xe mô hình', 'kiện cồng kềnh làm thay đổi các lối điều phối', 'cargo-duo', 'Đọc cổng giới hạn và chọn tuyến giữ hàng nguyên.', { capacity: 8, tank: 12, budget: 28, clearance: 2, fragile: 1 }],
    ['mountain-relay', 'Tuyến Hàng Đỉnh Dốc', 'xe leo dốc', 'tải làm thay đổi hao hụt ở đường lên cao', 'trial-rider', 'Dùng xe giao hàng, tối ưu nguồn nạp theo thứ tự điểm lấy và giao.', { capacity: 8, tank: 13, budget: 29, hill: 3 }],
    ['sun-depot', 'Xe Thu Hàng Nắng Mới', 'xe thu gom', 'đoạn thuận chiều cho phép lấy đà tiết kiệm', 'factory-flow', 'Quản lý phương tiện, nhận thùng theo đơn và nạp năng lượng có chi phí thời gian.', { capacity: 8, tank: 11, budget: 27, rail: 1, low: 1 }]
  ];
  const stations = ['Kho trung tâm', 'Bến Bắc', 'Sân Hội', 'Bến Đông', 'Ga Cũ'];
  const dispatchXY = [[348, 260], [351, 108], [557, 185], [476, 365], [166, 308]];
  function jobDirections(game, stage) {
    const n = stations.length, links = [];
    for (let u = 0; u < n; u++) {
      for (let v = 0; v < n; v++) {
        const d = mod(v - u, n);
        if (!d || d === 2 && (u + stage.index) % 2 !== 0 || d === 3 && (v + stage.index) % 2 !== 0) continue;
        const back = Math.min(d, n - d), ground = mod(u + v + stage.index, 3);
        links.push({ u, v, time: 1 + back + Number(ground === 2), energy: back + Number(ground === 2),
          ridge: ground === 2, fragile: ground === 1 && back === 2, narrow: back === 2, tail: v > u });
      }
    }
    return links;
  }
  function tripCost(game, edge, load) {
    const r = game.rules;
    const blocked = load && edge.narrow && load.mass > r.capacity - (r.clearance || 0);
    const risk = load && (r.fragile || 0) * Number(edge.fragile);
    return { blocked, risk,
      time: Math.max(1, edge.time + (edge.ridge ? (r.wind || 0) : 0) + (load && edge.ridge && r.cargo ? 1 : 0)
        - (edge.tail ? r.tide || 0 : 0) - (edge.narrow ? r.foot || 0 : 0)),
      energy: Math.max(1, edge.energy + (edge.ridge && load ? (r.hill || 0) : 0) - (edge.tail ? r.rail || 0 : 0))
    };
  }
  function dispatchOptions(state, game, stage) {
    if (state.delivered === state.orders.length) return [];
    const order = state.orders[state.delivered];
    const options = stage.links.filter(edge => edge.u === state.location).map(edge => {
      const cost = tripCost(game, edge, state.carrying ? order : null);
      return cmd('go-' + edge.v, stations[edge.v] + ' · ' + cost.time + ' giờ / ' + cost.energy + ' pin', String(edge.v + 1), !!cost.blocked || cost.energy > state.energy);
    });
    return [...options, cmd('pickup', 'Nhận kiện', 'q', state.location !== order.from || state.carrying),
      cmd('deliver', 'Giao kiện', 'e', state.location !== order.to || !state.carrying),
      cmd('refill', 'Nạp tại kho', 'r', state.location !== 0 || state.energy >= game.rules.tank)];
  }

  function advanceDispatch(state, id, game, stage) {
    const order = state.orders[state.delivered];
    if (id === 'pickup' && !state.carrying && state.location === order.from) {
      state.carrying = true; state.age = 0; state.damage = 0; state.timeLeft--;
      state.last = 'Đã nhận kiện ' + order.mass + ' đơn vị.';
    } else if (id === 'deliver' && state.carrying && state.location === order.to) {
      const window = game.rules.cold ? 8 - game.rules.cold : game.rules.priority ? 8 : Infinity;
      if (state.age > window) return lost(state, 'Quá hạn chuyển kiện.');
      state.carrying = false; state.score += 150 + state.energy * 3; state.delivered++; state.progress = state.delivered; state.timeLeft--;
      state.last = 'Giao xong tại ' + stations[state.location] + '.';
    } else if (id === 'refill' && state.location === 0 && state.energy < game.rules.tank) {
      const fillTime = game.rules.low ? 2 : 3;
      state.timeLeft -= fillTime; state.age += fillTime;
      state.energy = game.rules.tank; state.last = 'Đã nạp năng lượng ở kho.';
    } else if (/^go-[0-4]$/.test(id)) {
      const to = Number(id.slice(-1));
      const edge = stage.links.find(e => e.u === state.location && e.v === to);
      if (!edge) return;
      const cost = tripCost(game, edge, state.carrying ? order : null);
      if (cost.blocked || cost.energy > state.energy) return;
      state.location = to; state.timeLeft -= cost.time; state.energy -= cost.energy;
      state.age += cost.time; state.damage += cost.risk;
      state.last = 'Đến ' + stations[to] + ' sau ' + cost.time + ' đơn vị thời gian.';
    } else return;
    if (state.timeLeft < 0) lost(state, 'Hết giờ giao trong ca.');
    else if (state.damage >= (game.rules.fragile === 2 ? 3 : 2)) lost(state, 'Kiện dễ vỡ đã hỏng trên đường gồ. Thử tuyến có bến trung chuyển.');
    else if (state.delivered === state.orders.length) won(state, 'Hoàn thành toàn bộ lượt giao còn ' + state.timeLeft + ' đơn vị thời gian.');
    else if (dispatchOptions(state, game, stage).every(option => option.disabled)) lost(state, 'Không đủ năng lượng để rời bến. Lên kế hoạch qua điểm nạp.');
  }

  function dispatchRoute(state, game, stage) {
    const byTime = Array.from({ length: state.timeLeft + 1 }, () => []);
    byTime[0].push({ state, first: null });
    const seen = new Set();
    const perishable = game.rules.cold || game.rules.priority;
    for (const bucket of byTime) for (const position of bucket) {
      const current = position.state;
      const key = [current.location, current.delivered, current.carrying, current.energy,
        current.carrying ? current.damage : 0, current.carrying && perishable ? current.age : 0].join(':');
      if (seen.has(key)) continue;
      seen.add(key);
      for (const control of dispatchOptions(current, game, stage)) {
        if (control.disabled) continue;
        const next = { ...current };
        advanceDispatch(next, control.id, game, stage);
        const first = position.first || control.id;
        if (next.status === 'won') return first;
        if (next.status === 'playing') byTime[state.timeLeft - next.timeLeft].push({ state: next, first });
      }
    }
    return null;
  }

  groups.push({
    number: 22, label: 'Mô phỏng nghề nghiệp và phương tiện', model: 'strategy', theme: 'city', art: 'vehicle',
    duration: '3–7 phút', input: 'pointer', boardNavigation: false,
    controls: 'Đi đến bến lấy hàng, nhận kiện rồi lái đến bến giao. Chọn đường theo giờ, tải và mức năng lượng. Quay về Kho trung tâm nếu cần nạp.',
    games: vehicleJobs.map(([id, title, vehicle, conditions, closest, difference, rules]) => roster('work',
      [id, title, 'Lái ' + vehicle + ' để nhận và chuyển các kiện công việc. Lưu ý ' + conditions + '.',
        'Đến đúng bến, nhận kiện, định tuyến sang nơi giao rồi xử lý đơn tiếp theo.',
        'Cân nhắc tiêu thụ năng lượng, thời gian và hồ sơ hàng hóa trên từng tuyến.',
        'Giao xong toàn bộ đơn trong thời gian quy định.', 'Hết giờ hoặc làm hỏng hàng dễ vỡ.', closest, difference],
      { ...rules, vehicle, conditions })),
    stages(game) {
      return ['Bắt đầu ca', 'Đổi tuyến nhận', 'Đơn hàng gấp', 'Đường vòng', 'Ca cuối trong tuần'].map((title, index) => {
        const orderCount = index < 2 ? 2 : 3;
        const stage = { title, index, budget: game.rules.budget + [0, 2, 8, 7, 13][index], orderCount };
        stage.links = jobDirections(game, stage);
        stage.objective = 'Xử lý ' + orderCount + ' kiện bằng ' + game.rules.vehicle + ' · ' + game.rules.conditions + '.';
        return stage;
      });
    },
    create(game, stage) {
      const identity = vehicleJobs.findIndex(row => game.id.endsWith('-' + row[0]));
      const offset = mod(identity + stage.index, 4);
      const orders = Array.from({ length: stage.orderCount }, (_, i) => {
        const from = 1 + mod(i * 3 + offset, 4);
        const to = i === stage.orderCount - 1 && stage.index % 2 === 1 ? 0 : 1 + mod(from + i + stage.index % 2, 4);
        return { from, to: to === from ? mod(to, 4) + 1 : to, mass: 2 + mod(i + stage.index + identity, 4) };
      });
      return { location: 0, orders, delivered: 0, carrying: false, energy: game.rules.tank, damage: 0,
        timeLeft: stage.budget, age: 0, target: orders.length, progress: 0, last: '' };
    },
    step(state, action, dt, game, stage) {
      if (action.type === 'command') advanceDispatch(state, action.id, game, stage);
    },
    describe(state, game, stage) {
      const order = state.orders[Math.min(state.delivered, state.orders.length - 1)], target = state.carrying ? order.to : order.from;
      return { summary: state.message || state.last || stage.objective,
        stats: [['Vị trí', stations[state.location]], [state.carrying ? 'Đến nơi giao' : 'Đến nơi lấy', stations[target]],
          ['Hàng', order.mass + '/' + game.rules.capacity], ['Pin', state.energy], ['Tuổi kiện', state.carrying ? state.age : '—']],
        actions: dispatchOptions(state, game, stage), touchControls: false, needsFrame: false };
    },
    draw(ctx, state, options, game, stage) {
      backdrop(ctx, game, options, '#8bc5fb');
      text(ctx, game.rules.vehicle.toUpperCase(), 360, 58, 23);
      const order = state.orders[Math.min(state.delivered, state.orders.length - 1)];
      stage.links.filter(e => e.u < e.v || !stage.links.some(back => e.v === back.u && e.u === back.v)).forEach(edge => {
        line(ctx, [dispatchXY[edge.u], dispatchXY[edge.v]], edge.fragile ? '#d7917b90' : '#709dba80', edge.narrow ? 4 : 7);
      });
      dispatchXY.forEach(([x, y], i) => {
        const marked = i === (state.carrying ? order.to : order.from);
        circle(ctx, x, y, 32, i === state.location ? '#438776' : '#223d62', marked ? '#ffdc89' : '#90b6c6');
        text(ctx, i + 1, x, y, 23);
        text(ctx, stations[i], x, y + 51, 16, '#cae1f3');
      });
      text(ctx, 'Viền vàng: ' + (state.carrying ? 'vị trí giao' : 'vị trí lấy') + ' · Ô sáng: xe của bạn', 360, 445, 17, '#b6cce4');
    },
    replay(state, game, stage) {
      const first = dispatchRoute(state, game, stage);
      return first ? click(first) : null;
    }
  });


  const stemDesigns = [
    ['ramp-ratio', 'Phòng Thử Dốc Xe', 'Độ cao', 'Chiều dài', 'Độ dốc (%)', 'Công nâng (đv)', 'bridgeworks', 'Mô hình độ dốc và công nâng từ đo chiều dài, không giải lực thanh chịu tải.', (a, b) => [Math.round(100 * a / (b + 7)), a * (b + 1)]],
    ['fan-flow', 'Ống Gió Đổi Tiết Diện', 'Tốc quạt', 'Tiết diện', 'Lưu lượng (đv)', 'Áp suất (đv)', 'fluid-gates', 'Tốc quạt và tiết diện tạo lưu lượng và áp lực của ống, đo hai đại lượng đồng thời.', (a, b) => [a * (b + 1), Math.round(6 * a * a / (b + 1))]],
    ['resonance', 'Bàn Sóng Cộng Hưởng', 'Tần số', 'Chiều dài', 'Số nửa bước', 'Lệch cộng hưởng', 'pitch-glider', 'Quan sát số nửa bước sóng và độ lệch cộng hưởng trên dây thay vì giữ nốt theo thời gian.', (a, b) => [Math.floor(a * b / 4), a * b % 4]],
    ['quiet-shield', 'Tấm Chắn Âm', 'Cách nguồn', 'Lớp chắn', 'Âm còn lại', 'Khối lượng', 'thermal-transit', 'Suy hao do khoảng cách và các lớp chắn, theo dõi cả lượng vật liệu.', (a, b) => [Math.round(1500 / (a * a * (b + 1))), b * (b + 2)]],
    ['spring-rig', 'Khung Lò Xo Trưng Bày', 'Độ cứng', 'Độ nén', 'Lực đàn hồi', 'Thế năng ×2', 'counterweight-rig', 'Khớp đồng thời lực Hooke và thế năng tích trong một lò xo.', (a, b) => [a * b, a * b * b]],
    ['capillary', 'Mạch Nước Thấm Chậm', 'Độ xốp', 'Độ dày', 'Lượng thấm', 'Giữ nước', 'water-utility', 'Tối ưu thấm và giữ nước theo vật liệu trên một mẫu, không vận hành mạng lưới.', (a, b) => [Math.floor(60 * a / (b + 2)), (8 - a) * b]],
    ['ribbon-lift', 'Khung Cánh Diều', 'Gió', 'Diện tích', 'Lực nâng (đv)', 'Lực cản (đv)', 'sail-regatta', 'Chỉnh kích cỡ cánh để tạo lực nâng và lực cản, không đua phương tiện.', (a, b) => [a * a * b, Math.round(a * b * b / 2)]],
    ['shade-study', 'Mô Hình Bóng Đổ Trong Sân', 'Chiều cao', 'Góc chiếu', 'Dài bóng (cm)', 'Ánh trực tiếp', 'lens-bench', 'Đo bóng từ chiều cao và góc tia sáng thay vì hội tụ qua thấu kính.', (a, b) => [Math.round(10 * a / Math.tan((18 + 8 * b) * Math.PI / 180)), Math.round(100 * Math.sin((18 + 8 * b) * Math.PI / 180))]],
    ['salt-sample', 'Pha Loãng Mẫu Muối', 'Muối', 'Nước', 'Nồng độ (‰)', 'Lượng mẫu', 'reaction-lab', 'Khớp nồng độ và tổng lượng trên mô hình pha loãng, không mô phỏng phản ứng.', (a, b) => [Math.round(1000 * a / (a + 6 * b)), a + 6 * b]],
    ['low-orbit', 'Đèn Báo Vệ Tinh', 'Bán kính', 'Chu kỳ giả lập', 'Tốc độ góc', 'Tốc tuyến tính', 'orbital-transfer', 'Đo tốc độ tuyến tính và góc trên quỹ đạo tròn, không chuyển quỹ đạo bằng xung.', (a, b) => [Math.round(360 / (b + 2)), Math.round(2 * Math.PI * a * 10 / (b + 2))]],
    ['population-seeds', 'Đếm Hạt Nảy Mầm', 'Số mẫu', 'Tỷ lệ', 'Hạt nảy dự kiến', 'Độ phân tán ×10', 'genetics-garden', 'Tính kỳ vọng và phân tán của kiểm tra độc lập, không tổ hợp kiểu gene.', (a, b) => {
      const p = b / 7, n = 10 * a; return [Math.round(n * p), Math.round(10 * Math.sqrt(n * p * (1 - p)))];
    }],
    ['thermo-cup', 'Ba Lớp Cốc Giữ Nước', 'Số lớp', 'Thời gian', 'Nhiệt còn (°C)', 'Nhiệt đã mất', 'thermal-transit', 'Giảm nhiệt đều theo thời gian với hệ số từ số lớp, không có giai đoạn chuyển pha.', (a, b) => {
      const remaining = Math.round(25 + 55 * Math.exp(-b / (a + 2))); return [remaining, 80 - remaining + a];
    }],
    ['soil-layers', 'Mẫu Đất Tầng Sỏi', 'Độ sâu', 'Mật độ', 'Áp lực nền', 'Khối lượng mẫu', 'geology-strata', 'Dùng độ sâu, mật độ và diện tích giả lập để ước tính áp lực và tải mẫu.', (a, b) => [Math.round(9.8 * a * b), a * (2 + b)]],
    ['dc-branch', 'Bảng Dòng Điện Hai Chốt', 'Điện áp', 'Điện trở', 'Dòng (mA)', 'Công suất (mW)', 'power-grid', 'Thử một mạch điện trở một chiều với dòng và công suất theo định luật Ohm.', (a, b) => [Math.round(100 * a / (2 + b)), Math.round(100 * a * a / (2 + b))]],
    ['wave-depth', 'Sóng Lan Qua Bể', 'Độ sâu', 'Chu kỳ', 'Tốc độ ×10', 'Dài bước ×10', 'fluid-gates', 'Quan sát tốc độ và bước sóng trong xấp xỉ nước nông thay vì điều khiển van.', (a, b) => {
      const speed = Math.sqrt(9.8 * a / 10); return [Math.round(10 * speed), Math.round(10 * speed * b)];
    }],
    ['leaf-energy', 'Vườn Pin Quang Giả Lập', 'Diện tích tấm', 'Độ sáng', 'Điện tạo ra', 'Điểm chịu nhiệt', 'living-world', 'Xem ảnh hưởng của độ sáng và diện tích lên hiệu suất, các đại lượng dùng đơn vị mô hình.', (a, b) => [Math.round(a * b * (10 - b / 2)), a + b * b]]
  ];
  const stemTitles = ['Đọc một phép đo', 'Đổi điều kiện', 'Tìm cả hai đại lượng', 'Hiệu chỉnh', 'Lô thử cuối'];
  function stemEvaluate(game, a, b) {
    const design = stemDesigns.find(row => game.id.endsWith('-' + row[0]));
    return design[8](a, b);
  }
  function sameValues(a, b) { return a.length === b.length && a.every((value, i) => value === b[i]); }
  function labTarget(game, stage, shift) {
    const a = 1 + mod(stage.index * 3 + shift * 2 + game.rules.offset, 6);
    const b = 1 + mod(stage.index * 2 + shift * 3 + game.rules.offset * 2, 6);
    return stemEvaluate(game, a, b);
  }

  groups.push({
    number: 23, label: 'Giáo dục và STEM', model: 'learning', theme: 'workshop', art: 'science',
    duration: '2–5 phút', input: 'pointer', boardNavigation: false,
    controls: 'Điều chỉnh hai núm từ 1 đến 6. Đọc hai giá trị mô phỏng sau khi đổi thiết lập. Nhấn Kiểm tra khi số đo đáp ứng yêu cầu trên sân.',
    games: stemDesigns.map(([id, title, knobA, knobB, metricA, metricB, closest, difference], offset) => roster('stem',
      [id, title, 'Thử tác động của ' + knobA.toLowerCase() + ' và ' + knobB.toLowerCase() + ' để khớp ' + metricA.toLowerCase() + ' và ' + metricB.toLowerCase() + '.',
        'Thay từng thiết lập, xem phản hồi rồi thử nghiệm kết quả.',
        'So sánh hai đại lượng sau mỗi thay đổi để tìm điểm giao.',
        'Khớp mục tiêu đo của từng mẫu trong thời hạn lượt nộp.', 'Nộp sai quá số lần cho phép.', closest, difference],
      { knobA, knobB, metricA, metricB, offset })),
    stages(game) {
      return stemTitles.map((title, index) => ({
        index, title, rounds: index === 4 ? 3 : 2, checkBoth: index > 0,
        objective: index === 0 ? 'Khớp phép đo ' + game.rules.metricA.toLowerCase() + ' trên hai mẫu.' :
          'Điều chỉnh ' + game.rules.knobA.toLowerCase() + ', ' + game.rules.knobB.toLowerCase() + ' để khớp cả hai số đo.',
        hint: game.difference
      }));
    },
    create(game, stage) {
      return { a: 2, b: 3, round: 0, progress: 0, target: stage.rounds, lives: 4, goal: labTarget(game, stage, 0) };
    },
    step(state, action, dt, game, stage) {
      const id = action.id;
      if (action.type !== 'command') return;
      if (/^[ab]-[1-6]$/.test(id)) { state[id[0]] = Number(id[2]); return; }
      if (id !== 'check') return;
      const values = stemEvaluate(game, state.a, state.b);
      if (values[0] !== state.goal[0] || stage.checkBoth && !sameValues(values, state.goal)) {
        state.lives--;
        state.message = 'Giá trị ' + values.join(' / ') + ' vừa đo còn lệch yêu cầu.';
        if (!state.lives) lost(state, 'Đã hết lượt nộp mẫu. Hãy điều chỉnh và xem chỉ số trước khi nộp lại.');
        return;
      }
      state.score += 140;
      state.round++; state.progress = state.round;
      if (state.round >= state.target) won(state, 'Xong ' + state.round + ' phép hiệu chỉnh của phòng thử.');
      else {
        state.message = 'Khớp mẫu. Yêu cầu tiếp theo đã cập nhật.';
        state.goal = labTarget(game, stage, state.round);
      }
    },
    describe(state, game, stage) {
      const [a, b] = stemEvaluate(game, state.a, state.b);
      const keys = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'g', 'h', 'j'];
      const actions = ['a', 'b'].flatMap((field, i) => Array.from({ length: 6 }, (_, n) => ({
        ...cmd(field + '-' + (n + 1), game.rules[i ? 'knobB' : 'knobA'] + ' ' + (n + 1), keys[i * 6 + n]), pressed: state[field] === n + 1
      })));
      return { summary: state.message || stage.objective,
        stats: [[game.rules.metricA, a + ' / ' + state.goal[0]], [game.rules.metricB, b + (stage.checkBoth ? ' / ' + state.goal[1] : '')], ['Mẫu', state.round + '/' + state.target]],
        actions: [...actions, cmd('check', 'Kiểm tra phép đo', 'k')], touchControls: false, needsFrame: false };
    },
    draw(ctx, state, options, game, stage) {
      backdrop(ctx, game, options, '#a1c9ff');
      text(ctx, 'THÔNG SỐ VÀ KẾT QUẢ THỬ', 360, 63, 24);
      const values = stemEvaluate(game, state.a, state.b);
      [state.a, state.b].forEach((value, i) => {
        const x = 195 + i * 330, color = palette[(game.rules.offset + i) % palette.length];
        roundBox(ctx, x - 135, 101, 270, 133, '#1f3659', '#91b4cd66');
        text(ctx, game.rules[i ? 'knobB' : 'knobA'], x, 133, 20, '#c1d9f5');
        for (let n = 0; n < 6; n++) roundBox(ctx, x - 107 + n * 36, 165, 26, 16 + n * 5, n < value ? color : '#334767');
        text(ctx, value, x, 215, 19, color);
        roundBox(ctx, x - 135, 259, 270, 125, '#18304b', '#91b4cd66');
        text(ctx, game.rules[i ? 'metricB' : 'metricA'], x, 286, 19);
        text(ctx, values[i] + (i === 0 || stage.checkBoth ? ' / ' + state.goal[i] : ''), x, 346, 36, color);
      });
      text(ctx, 'Kết quả mô hình trên sân  ·  đọc lại sau mỗi lần đổi núm', 360, 425, 17, '#c6d9f0');
    },
    replay(state, game, stage) {
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
        const match = stemEvaluate(game, a, b);
        if (match[0] === state.goal[0] && (!stage.checkBoth || match[1] === state.goal[1])) {
          if (a !== state.a) return click('a-' + a);
          if (b !== state.b) return click('b-' + b);
          return click('check');
        }
      }
      return null;
    }
  });

  const partyDesigns = [
    ['bridge-pair', 'Hai Tay Khóa Cầu', 'nâng mố', 'giữ trụ', 'ghép số nâng và lực giữ để khớp tải', 'twin-keepers', 'Hai vai điều chỉnh độc lập trước khi chốt lực trên cầu.', { left: 2, right: 3, bridge: 1 }],
    ['window-light', 'Hai Bè Lấy Ánh Sáng', 'mở rèm', 'chĩa gương', 'ghép mức sáng với góc gương', 'lens-bench', 'Một người quản lý khe sáng, một người xếp hướng. Cả hai góc quyết định đường chiếu.', { left: 3, right: 1, arc: 1 }],
    ['mosaic-duet', 'Hai Bạn Lát Sàn Lễ', 'chọn viên', 'xoay viên', 'phối kích thước và góc để khớp miếng ghép', 'castle-mosaic', 'Một người phân phối viên, một người tạo hướng, hai bước xác nhận trước khi khi ráp.', { left: 1, right: 2, bridge: 3 }],
    ['tide-handoff', 'Đối Trực Đóng Lạch', 'mở cửa trên', 'đặt cửa dưới', 'giữ lưu lượng đúng theo quy tắc chênh cửa', 'fluid-gates', 'Chỉ người điều cửa tương ứng có thể sửa thông số vai mình trước khi nộp.', { left: 3, right: -2, arc: 2 }],
    ['market-duet', 'Hai Quầy Nối Kho', 'chọn lượng nhập', 'chọn lượng bán', 'khớp số món và mức chênh giữa hai quầy', 'kitchen-coop', 'Người nhập và người bán quyết định số lượng độc lập trong lượt bàn giao.', { left: 4, right: 1, square: 1 }],
    ['festival-rope', 'Hai Đầu Dây Lễ Hội', 'kéo đầu trái', 'kéo đầu phải', 'chia lực đến đúng vị trí móc', 'kinetic-arena', 'Mỗi người quyết định mức dây, lực tác động phải được cả hai ký xác nhận.', { left: -1, right: 4, bridge: 2 }],
    ['signal-duet', 'Hai Bạn Đổi Cờ Hiệu', 'phát cờ', 'đọc cờ', 'khớp tín hiệu từ chuỗi mã của hai phía', 'crew-coop', 'Một vai quyết định mã gửi, vai kia lựa mã nhận tương ứng để mở tín hiệu.', { left: 2, right: 2, phase: 1 }],
    ['ridge-train', 'Hai Người Hãm Toa Dốc', 'hãm toa đầu', 'hãm toa sau', 'cân độ hãm và chênh lực giữa hai toa', 'rail-dispatch', 'Điều khiển hai phần lực hãm riêng của cùng đoàn trước mỗi chặng.', { left: 3, right: 2, square: 2 }],
    ['gallery-tilt', 'Hai Tay Nghiêng Khung', 'đổi cao trái', 'đổi cao phải', 'cân khung và độ mở so với nền', 'stained-glass', 'Hai cạnh khung do hai người chỉnh, yêu cầu góc thực của khung tại hai chốt.', { left: -2, right: 3, arc: 3 }],
    ['sunshade-team', 'Hai Người Giữ Bạt Nắng', 'canh bạt trái', 'canh bạt phải', 'tạo đúng bề phủ bằng hai phần chồng nhau', 'living-world', 'Độ phủ phụ thuộc vào tích hai phía bạt và sự lệch giữa hai điểm neo.', { left: 2, right: 4, bridge: 2 }],
    ['pier-line', 'Hai Bạn Kéo Bến Nổi', 'thu dây bờ', 'thả dây bè', 'đặt hai mức dây để đưa bè đến dấu', 'cargo-duo', 'Hai đầu dây độc lập tạo lực tổng và độ lệch riêng khi cập dấu bến.', { left: 4, right: -1, square: 2 }],
    ['water-clock', 'Hai Bạn Khớp Đồng Hồ Nước', 'đổi dòng vào', 'đổi lượng xả', 'canh lưu lượng vào và ra trước khi kim tới mốc', 'clockloop-story', 'Hai người đặt riêng dòng vào và xả rồi kiểm tra tốc độ mô phỏng của kim.', { left: 3, right: 2, phase: 3 }],
    ['tower-banner', 'Hai Tay Treo Cờ Tháp', 'kéo dây nâng', 'chỉnh cờ', 'phối chiều cao và độ nghiêng của lá cờ', 'lock-timing', 'Hai người tạo chiều cao và độ nghiêng, mỗi thay đổi ảnh hưởng cả hai vạch đọc.', { left: 4, right: 2, arc: 1 }],
    ['river-reed', 'Hai Người Chuyển Ống Lau', 'chọn ống', 'chỉnh hướng đặt', 'tạo tiếng đủ cao và lưu lượng mong muốn', 'orchestra-cues', 'Hai người đặt vật liệu và hướng ống như hai thông số tác động chung.', { left: 1, right: 3, phase: 2 }],
    ['basket-balcony', 'Hai Giỏ Chuyền Ban Công', 'gửi hàng', 'giữ đối trọng', 'giữ tải nặng đúng độ cân của giỏ', 'counterweight-rig', 'Một người chọn khối lượng gửi và người kia chỉnh giỏ cân đối đúng.', { left: 3, right: -1, bridge: 1 }],
    ['clockwork-duo', 'Hai Thợ Khớp Răng', 'quay bánh dẫn', 'khoá bánh theo', 'khớp góc đầu ra và hướng khóa trong bộ truyền', 'gearworks', 'Một người chọn bánh dẫn, một người khóa góc bánh độc lập trước khi kiểm thử.', { left: 2, right: 3, square: 1 }]
  ];
  function teamValues(rule, a, b) {
    const coupled = rule.bridge ? rule.bridge * a * b : rule.arc ? rule.arc * (a - b) ** 2 :
      rule.square ? rule.square * (a * a + b * b) : rule.phase * mod(a + 2 * b, 5);
    return [20 + rule.left * a + rule.right * b + coupled, Math.abs(rule.right * a - rule.left * b) + (rule.phase ? mod(b - a, 4) : 0)];
  }
  const teamOpenings = [[2, 2], [1, 3], [4, 1], [3, 5], [5, 4]];
  function teamTarget(game, stage, round) {
    const a = 1 + mod(stage.index * 2 + round + game.rules.offset, 5);
    const b = 1 + mod(stage.index + round * 2 + game.rules.offset * 2, 5);
    return teamValues(game.rules, a, b);
  }
  function handleTeamSubmit(state, game, stage) {
    const values = teamValues(game.rules, state.a, state.b);
    if (!sameValues(values, state.goal)) {
      state.lives--;
      state.locked = [false, false];
      state.note = 'Hai chỉ số vừa đo là ' + values.join(' / ') + '. Trao đổi rồi thử lại.';
      if (!state.lives) lost(state, 'Hết lần thử của hai người. Cần khớp đủ hai chỉ số.');
      return;
    }
    state.progress++; state.score += 200;
    if (state.progress >= state.target) won(state, 'Hai vai đã hoàn thành ' + state.target + ' hợp đồng.');
    else { state.goal = teamTarget(game, stage, state.progress); state.locked = [false, false]; state.note = 'Xong mốc. Cả hai có thể chỉnh lượt mới.'; }
  }
  const teamControls = [
    ['a-fewer', 'a', -1, 'q'], ['a-more', 'a', 1, 'e'], ['a-confirm', 'a', 0, 'r'],
    ['b-fewer', 'b', -1, 'j'], ['b-more', 'b', 1, 'l'], ['b-confirm', 'b', 0, 'k']
  ];

  groups.push({
    number: 24, label: 'Party và hợp tác', model: 'coop', theme: 'river', art: 'coop', players: '2 local',
    duration: '2–6 phút', input: 'pointer', boardNavigation: false,
    controls: 'Hai người dùng chung máy. Người A dùng Q/E để đổi mức và R để xác nhận. Người B dùng J/L để đổi mức và K để xác nhận. Mỗi nhóm cũng có nút cảm ứng riêng.',
    games: partyDesigns.map(([id, title, roleA, roleB, condition, closest, difference, rules], offset) => roster('party',
      [id, title, 'Hai người phối hợp ' + condition + '.',
       'Mỗi người điều chỉnh riêng thông số của mình rồi cùng xác nhận.',
       'Trao đổi giữa vai ' + roleA + ' và vai ' + roleB + ' để khớp hai chỉ số.',
       'Hai người xác nhận đủ từng mốc phù hợp.', 'Hết lượt đo khi hai giá trị vẫn lệch.', closest, difference],
      { ...rules, roleA, roleB, offset })),
    stages(game) {
      return ['Phối hợp đầu', 'Chia lại nhịp', 'Giao ca', 'Đổi thông số', 'Chốt mốc cuối'].map((title, index) => ({
        index, title, target: index < 2 ? 2 : 3, first: index === 1 || index === 4 ? 'a' : index === 2 ? 'b' : '',
        objective: 'Cùng hoàn thành ' + (index < 2 ? 2 : 3) + ' mốc bằng vai ' + game.rules.roleA + ' và ' + game.rules.roleB + '.'
      }));
    },
    create(game, stage, { difficulty }) {
      const [a, b] = teamOpenings[stage.index];
      return { a, b, first: stage.first, target: stage.target, progress: 0, lives: difficulty === 'hard' ? 3 : 4,
        locked: [false, false], goal: teamTarget(game, stage, 0), note: '' };
    },
    step(state, action, dt, game, stage) {
      if (action.type !== 'command') return;
      const control = teamControls.find(row => row[0] === action.id);
      if (!control) return;
      const [, side, delta] = control, i = side === 'a' ? 0 : 1;
      if (!delta) {
        if (!state.locked[i] && state.first && side !== state.first && !state.locked[1 - i]) return;
        state.locked[i] = !state.locked[i];
        if (!state.locked[i] && side === state.first) state.locked[1 - i] = false;
      } else if (!state.locked[i]) state[side] = clamp(state[side] + delta, 1, 5);
      if (state.locked.every(Boolean)) handleTeamSubmit(state, game, stage);
    },
    describe(state, game, stage) {
      return { summary: state.message || state.note || stage.objective,
        stats: [['A · ' + game.rules.roleA, state.a + (state.locked[0] ? ' ✓' : '')], ['B · ' + game.rules.roleB, state.b + (state.locked[1] ? ' ✓' : '')],
          ['Đang đo', teamValues(game.rules, state.a, state.b).join(' / ')], ['Mốc yêu cầu', state.goal.join(' / ')],
          ['Thứ tự xác nhận', state.first ? state.first.toUpperCase() + ' trước' : 'Tùy chọn']],
        actions: teamControls.map(([id, field, delta, key]) => {
          const i = field === 'a' ? 0 : 1;
          return { ...cmd(id, field.toUpperCase() + ' · ' + (delta ? delta < 0 ? 'Giảm' : 'Tăng' : state.locked[i] ? 'Mở lại' : 'Xác nhận'), key,
            delta ? state.locked[i] || state[field] + delta < 1 || state[field] + delta > 5
              : !!state.first && field !== state.first && !state.locked[1 - i]), pressed: delta === 0 && state.locked[i] };
        }), touchControls: false, needsFrame: false };
    },
    draw(ctx, state, options, game, stage) {
      backdrop(ctx, game, options, '#8fe2d4');
      text(ctx, stage.title.toUpperCase(), 360, 58, 23, '#dceefe');
      [state.a, state.b].forEach((value, i) => {
        const x = 195 + i * 330, accent = i ? '#ffd591' : '#8aeddc';
        roundBox(ctx, x - 137, 105, 274, 184, '#1b3a59', state.locked[i] ? accent : '#56748b');
        text(ctx, (i ? 'B' : 'A') + ' · ' + game.rules[i ? 'roleB' : 'roleA'], x, 133, 22);
        roundBox(ctx, x - 55, 164, 110, 89, state.locked[i] ? '#2a684e' : '#223450', accent);
        text(ctx, value + (state.locked[i] ? ' ✓' : ''), x, 205, 39, accent);
        text(ctx, i ? 'J  /  L  /  K' : 'Q  /  E  /  R', x, 267, 18, '#b7d1e2');
      });
      const values = teamValues(game.rules, state.a, state.b);
      roundBox(ctx, 55, 320, 610, 82, '#243358', '#a5b7e171');
      text(ctx, 'Đo ' + values.join(' / ') + '   ·   Cần ' + state.goal.join(' / '), 360, 362, 28, '#ffe2aa');
      text(ctx, 'Hai vai điều khiển trên cùng máy', 360, 432, 16, '#b5cfe7');
    },
    replay(state, game) {
      for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) {
        if (!sameValues(teamValues(game.rules, a, b), state.goal)) continue;
        if (state.a !== a) return click(state.locked[0] ? 'a-confirm' : state.a > a ? 'a-fewer' : 'a-more');
        if (state.b !== b) return click(state.locked[1] ? 'b-confirm' : state.b > b ? 'b-fewer' : 'b-more');
        if (state.locked[0]) return click('b-confirm');
        if (state.locked[1]) return click('a-confirm');
        return click((state.first || 'a') + '-confirm');
      }
      return null;
    }
  });


  const craftDesigns = [
    ['fern-terrace', 'Sắp Vườn Dương Xỉ', ['Đất', 'Lá', 'Sỏi'], 'duong-xi', 'garden-care', 'Đặt lá vào vùng đất có đường sỏi và giữ độ liền mạch.', ['00100', '01120', '03110', '00100'], 'link'],
    ['sand-windows', 'Khung Cát Ô Cửa', ['Cát', 'Vỏ', 'Kính'], 'khung-cat', 'stained-glass', 'Tạo khung nhiều vật liệu theo viền rỗng và đối xứng bố cục.', ['12221', '20002', '20002', '13331'], 'mirror'],
    ['clay-markers', 'Thẻ Đất Ngày Mưa', ['Đất sáng', 'Men', 'In nổi'], 'the-dat', 'pottery-wheel', 'Tạo dấu bằng bố cục ô và tỷ lệ lớp, không nặn biên dạng bình.', ['00000', '01210', '01310', '00000'], 'palette'],
    ['soft-lounge', 'Sắp Phòng Đọc Mưa', ['Ghế', 'Đèn', 'Bàn'], 'phong-doc', 'castle-mosaic', 'Sắp lối đi rỗng quanh vùng ngồi, đo lớp tiếp giáp giữa ba vật dụng.', ['11023', '01020', '33020', '00011'], 'mix'],
    ['sea-tile', 'Ghép Vỏ Sò Hàng Hiên', ['Sò vàng', 'Sò nâu', 'Đá biển'], 'vo-so', 'stained-glass', 'Xếp vật liệu tự do trong đường viền ngoằn ngoèo với tính kết nối.', ['12000', '21300', '01120', '00121'], 'link'],
    ['bamboo-rack', 'Tấm Đan Hai Bên', ['Nan dài', 'Nan ngắn', 'Đai'], 'nan-tre', 'print-register', 'Kiểm tra gương đối xứng và tỷ lệ màu bằng lưới nan tre.', ['12021', '31213', '21012', '00300'], 'mirror'],
    ['moss-patches', 'Quấn Rêu Đá Bậc', ['Rêu', 'Phiến', 'Đá hạt'], 'reu-da', 'bonsai-topiary', 'Tạo tấm rêu với ba lớp màu để khớp mẫu số lượng, dễ thay vật liệu khi thử.', ['10000', '12003', '22113', '02210'], 'palette'],
    ['lantern-alcove', 'Góc Bày Đèn Giấy', ['Giấy', 'Son', 'Đèn'], 'den-giay', 'pixel-painter', 'Tính số tiếp giáp giữa vật liệu, kèm giới hạn của vùng bày đèn.', ['01210', '12221', '13331', '00100'], 'mix'],
    ['harbor-mural', 'Tranh Tường Bến Mưa', ['Gạch lam', 'Gạch cát', 'Gạch nhạt'], 'tuong-ben', 'pixel-painter', 'Đo hình liên thông của sắp đặt như mảng gạch tường.', ['00100', '02120', '31113', '01010'], 'link'],
    ['porch-quilt', 'Góc Chăn Ghép Đôi', ['Vải nhạt', 'Vải xanh', 'Viền chỉ'], 'chan-ghep', 'stained-glass', 'Hai nửa hoa văn liên hệ qua đối xứng và viền vải còn trống ở tâm.', ['10101', '01210', '31313', '02020'], 'mirror'],
    ['bead-stripes', 'Xâu Hạt Màu Nhạt', ['Hạt sáng', 'Hạt gỗ', 'Hạt biển'], 'chuoi-hat', 'pixel-painter', 'Cân đúng lượng hạt từng loại trong khung nẹp đã cho.', ['00100', '01110', '12221', '01310'], 'palette'],
    ['paper-cafe', 'Bố Trí Khay Tiệm Giấy', ['Giấy', 'Bút', 'Hộp'], 'khay-giay', 'cafe-orders', 'Tổ chức không gian trưng bày để gom nhóm và tạo quan hệ tiếp giáp.', ['11230', '00330', '02112', '01223'], 'mix'],
    ['pond-edge', 'Dải Cỏ Ven Hồ', ['Cỏ', 'Sỏi', 'Hoa'], 'co-ho', 'garden-care', 'Dựng dải ven hồ thành một vùng thông suốt có hoa và sỏi.', ['11000', '01210', '00320', '00111'], 'link'],
    ['soft-kite', 'Vẽ Cánh Diều Vải', ['Giấy lụa', 'Đuôi', 'Nẹp'], 'dieu-vai', 'print-register', 'Tạo vùng cánh đối xứng theo khung riêng và căn các mảnh qua tâm.', ['00200', '01210', '31213', '00100'], 'mirror'],
    ['book-nook', 'Kệ Sách Cầu Vồng', ['Sách nhỏ', 'Sách khổ', 'Hộp'], 'ke-sach', 'vertical-mall', 'Xếp theo tỷ lệ hộp và sách trên kệ, giữ hình chỉ dẫn.', ['11100', '02321', '33110', '00001'], 'palette'],
    ['moon-jars', 'Bình Màu Kệ Trăng', ['Bình sáng', 'Bình men', 'Đĩa'], 'binh-trang', 'pottery-wheel', 'Sắp các bình có liên hệ màu cạnh nhau theo lưới trưng bày.', ['01012', '12121', '03330', '00210'], 'mix']
  ];
  function craftBlueprint(rows, index) {
    const width = 5, height = 4;
    const table = rows.map(row => [...row].map(Number));
    switch (index) {
      case 1: table.forEach(row => row.reverse()); break;
      case 2: table.reverse(); break;
      case 3: table.forEach(row => row.reverse()); table.reverse(); break;
      case 4:
        return table.flat().map((v, i) => v ? 1 + mod(v, 3) : i === 0 || i === width - 1 || i === width * height - 1 ? 3 : 0);
      default: break;
    }
    return table.flat();
  }
  function craftRubric(pattern, kind, cols) {
    const total = pattern.filter(Boolean).length;
    const counts = [1, 2, 3].map(n => pattern.filter(v => v === n).length);
    const pairs = pattern.flatMap((value, i) => value ? [i + 1, i + cols].filter(j => j < pattern.length && (j !== i + 1 || j % cols !== 0) && pattern[j]).map(j => [i, j]) : []);
    let detail, threshold;
    if (kind === 'mix') {
      threshold = pairs.filter(([a, b]) => pattern[a] !== pattern[b]).length;
      detail = 'Có ít nhất ' + threshold + ' cạnh tiếp giáp khác vật liệu.';
    } else if (kind === 'mirror') {
      const mirror = i => Math.floor(i / cols) * cols + cols - 1 - i % cols;
      threshold = pattern.reduce((n, value, i) => n + Number(value !== 0 && value === pattern[mirror(i)]), 0);
      detail = 'Có ít nhất ' + threshold + ' ô khớp vật liệu khi nhìn qua trục dọc.';
    } else if (kind === 'link') {
      threshold = pairs.filter(([a, b]) => pattern[a] === pattern[b]).length;
      detail = 'Giữ ít nhất ' + threshold + ' cạnh cùng vật liệu để nối từng cụm.';
    } else {
      threshold = 0;
      detail = 'Giữ đúng số ô của ba vật liệu theo thứ tự ' + counts.join(' / ') + '.';
    }
    return { total, counts, pairs, detail, threshold };
  }
  function craftFit(state, game) {
    const placed = state.cells, rubric = state.rubric;
    const occupied = placed.filter(Boolean).length;
    const badFootprint = placed.reduce((n, value, i) => n + Number(Boolean(value) !== Boolean(state.pattern[i])), 0);
    const kind = game.rules.kind;
    let value = 0;
    if (kind === 'mirror') {
      value = placed.reduce((n, v, i) => n + Number(v !== 0 && v === placed[Math.floor(i / 5) * 5 + 4 - i % 5]), 0);
    } else if (kind === 'mix' || kind === 'link') {
      value = rubric.pairs.filter(([a, b]) => placed[a] !== 0 && placed[b] !== 0 && (kind === 'mix' ? placed[a] !== placed[b] : placed[a] === placed[b])).length;
    }
    const counts = [1, 2, 3].map(n => placed.filter(v => v === n).length);
    const metals = counts.filter(Boolean).length;
    const meetsDetail = kind === 'palette' ? sameValues(counts, rubric.counts) : value >= rubric.threshold && metals >= 2;
    return { occupied, badFootprint, value, counts, success: !badFootprint && meetsDetail };
  }

  groups.push({
    number: 25, label: 'Sáng tạo và thư giãn', model: 'creative', theme: 'garden', art: 'creative',
    duration: '2–6 phút', input: 'board',
    controls: 'Chọn vật liệu bên dưới rồi chạm các ô có dấu chấm. Đọc yêu cầu về bố cục và vật liệu. Xem mẫu là một cách xếp hợp lệ, bạn có thể chỉnh theo ý mình trong phạm vi yêu cầu.',
    games: craftDesigns.map(([id, title, materials, context, closest, difference, rows, kind]) => roster('craft',
      [id, title, 'Sắp ba vật liệu để hoàn thành ' + ({ link: 'mảng ghép liền mạch', mirror: 'bố cục phản chiếu', palette: 'bảng phối đúng tỷ lệ', mix: 'cụm sắp đặt nhiều tiếp giáp' })[kind] + '.',
        'Chọn vật liệu, đổi các ô trên lưới rồi đo lại tác phẩm.',
        'Giữ vùng đặt hình và cân nhắc bố cục vật liệu theo đơn.',
        'Hoàn thành diện tích và điều kiện vật liệu khi nộp.', 'Hết lượt nộp khi bố cục tiếp tục lệch đơn.', closest, difference],
      { materials, context, rows, kind })),
    stages(game) {
      const titles = ['Bố cục đầu', 'Góc nhìn phản chiếu', 'Đổi chiều tấm', 'Bố trí góc đối diện', 'Phối vật liệu mới'];
      const footprints = new Set();
      return titles.map((title, index) => {
        const pattern = craftBlueprint(game.rules.rows, index);
        const footprint = values => values.map(Boolean).join(',');
        while (footprints.has(footprint(pattern))) {
          const next = pattern.findIndex((value, i) => !value && [i - 1, i + 1, i - 5, i + 5].some(j => pattern[j]));
          if (next === -1) break;
          pattern[next] = 1 + index % 3;
        }
        footprints.add(footprint(pattern));
        const rubric = craftRubric(pattern, game.rules.kind, 5);
        return { title, index, pattern, rubric, objective: 'Xếp ' + rubric.total + ' ô trong vùng có dấu. ' + rubric.detail };
      });
    },
    create(game, stage) {
      return { material: 1, cells: Array(20).fill(0), pattern: [...stage.pattern], rubric: stage.rubric,
        lives: 4, moves: 0, example: false, note: '' };
    },
    step(state, action, dt, game, stage) {
      if (action.type === 'cell' && Number.isInteger(action.index) && action.index >= 0 && action.index < state.cells.length) {
        state.cells[action.index] = state.cells[action.index] === state.material ? 0 : state.material;
        state.moves++;
        return;
      }
      if (action.type !== 'command') return;
      if (/^material-[0-3]$/.test(action.id)) state.material = Number(action.id.slice(-1));
      else if (action.id === 'example') state.example = !state.example;
      else if (action.id === 'submit') {
        const fit = craftFit(state, game);
        if (fit.success) {
          state.score = fit.occupied * 90 + Math.max(0, fit.occupied * 5 - state.moves);
          won(state, 'Tác phẩm được duyệt với ' + fit.occupied + ' ô theo đúng yêu cầu của đơn.');
        } else {
          state.lives--;
          state.note = fit.badFootprint ? 'Còn ' + fit.badFootprint + ' ô đặt sai vùng hoặc chưa đặt.' : 'Đúng vùng. Điều chỉnh vật liệu theo yêu cầu của đơn.';
          if (!state.lives) lost(state, 'Hết lượt nộp. ' + state.note);
        }
      }
    },
    describe(state, game, stage) {
      const colors = ['#25304d', '#2f6e58', '#574671', '#81573b'];
      const fit = craftFit(state, game);
      return { summary: state.message || state.note || stage.objective, columns: 5,
        cells: state.cells.map((value, i) => ({
          index: i, text: (value ? game.rules.materials[value - 1] : state.pattern[i] ? '•' : '·') + (state.example && state.pattern[i] ? ' [' + state.pattern[i] + ']' : ''),
          label: 'Ô hàng ' + (Math.floor(i / 5) + 1) + ', cột ' + (i % 5 + 1) + (state.pattern[i] ? ', trong mẫu' : ', ngoài mẫu') +
            (value ? ', ' + game.rules.materials[value - 1] : ', còn trống') + (state.example && state.pattern[i] ? ', gợi ý vật liệu ' + state.pattern[i] : ''),
          pressed: value !== 0, background: colors[value], color: state.pattern[i] || value ? '#ffffff' : '#9db3d1'
        })),
        stats: [['Số ô', fit.occupied + '/' + state.rubric.total], ['Ô cần chỉnh', fit.badFootprint], ['Ba vật liệu', fit.counts.join(' / ')],
          ...(game.rules.kind === 'palette' ? [['Tỷ lệ yêu cầu', state.rubric.counts.join(' / ')]] : [['Chỉ số bố cục', fit.value + ' / ' + state.rubric.threshold]])],
        actions: [...['Xóa ô', ...game.rules.materials].map((label, i) => ({
          ...cmd('material-' + i, (i ? i + ' · ' : '') + label, String(i + 1)), pressed: i === state.material
        })),
        { ...cmd('example', state.example ? 'Ẩn mẫu' : 'Xem mẫu', 'h'), pressed: state.example }, cmd('submit', 'Nộp tác phẩm', 'g')],
        touchControls: false, needsFrame: false };
    },
    draw() {},
    replay(state, game, stage) {
      const i = state.cells.findIndex((value, k) => value !== state.pattern[k]);
      if (i < 0) return click('submit');
      if (state.material !== state.pattern[i]) return click('material-' + state.pattern[i]);
      return pick(i);
    }
  });

  const api = A.pack('atlas-play', groups);
  scope.HHAllGameAtlasPlay = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
