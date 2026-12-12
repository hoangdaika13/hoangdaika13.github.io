(function (scope) {
  "use strict";

  const A = scope.HHAllGameAtlasCore || (typeof require === "function" ? require("./all-game-atlas-core.js") : null);
  const designs = {
    9: `
foothill-aid|Trạm cứu viện chân đèo|Chuyển thuốc qua những ô lũ quét trước khi đường tiếp vận bị cắt.|hex-vanguard
mangrove-rescue|Điểm hẹn rừng đước|Đưa đội cứu hộ qua đầm theo thứ tự các điểm tập kết.|wildfire-command
windbreak-convoy|Đoàn xe chắn gió|Lấy đủ hàng ở hai kho và hoàn thành tuyến vận tải sau mỗi lượt gió đổi.|rail-dispatch
nightwatch-route|Tuyến tuần đêm|Về chốt cuối với sức bền còn lại sau khi kiểm tra các vị trí tuần.|silent-infiltrator
harbor-sappers|Công binh bến cạn|Mở hành lang xuyên qua đống đổ nát và tới vị trí chiếu đèn.|hidden-ranks
granite-courier|Người đưa thư núi đá|Chọn đường mang thư trong khi mỗi ô dốc tiêu hao thêm một phần thể lực.|maze-path
dune-scanners|Máy quét cồn cát|Đặt thiết bị ở điểm đo theo đúng tuyến khi gió quét ngang bản đồ.|radar-triangulation
lost-lantern-unit|Đội tìm đèn lạc|Lấy lại đèn theo chuỗi và về nơi sơ tán với ít lần lộ dấu vết.|treasure-grid
winter-lookout|Trạm quan sát tuyết|Giữ nhiệt khi vượt những ô lạnh và ghé các điểm quan sát.|frontier-colony
glassway-vanguard|Tiên phong cầu kính|Chọn đường qua các ô nứt để đặt mốc trước khi hết lượt.|hex-vanguard
relay-on-slope|Chuyển pin sườn dốc|Đổi hướng giữa các trạm pin trên bản đồ có đường đi chéo.|polarity-workshop
saltfield-patrol|Tuần tra đồng muối|Ghé các mốc bị nước tràn xen kẽ và đưa kết quả về trạm.|wildfire-command
reedline-medic|Y sĩ đầm lau|Tận dụng mái che để giữ sức khi lập tuyến sơ tán.|wildfire-command
passage-at-dusk|Lối đi chạng vạng|Mở đường qua dải tường và đưa đội đến đúng các mốc.|drone-programmer
faultline-mappers|Lập bản đồ đứt gãy|Ghi vị trí địa chấn theo thứ tự và tránh nền yếu.|cartographer-expedition
ice-signal-carriers|Đội tín hiệu băng hà|Vượt những ô bị gió quét và thắp từng đèn báo trước khi về trạm.|hex-vanguard`,
    10: `
ridge-mesh-network|Mạng lưới đỉnh đồi|Chiếm các nút liên lạc theo thời gian thực trước khi đối thủ chia cắt đường tiếp tế.|nexus-conquest
floatyard-command|Điều quân bến nổi|Giữ các bến sản xuất đoàn thuyền nhỏ và điều chuyển để giữ tuyến qua sông.|frontier-command
monsoon-watch-grid|Mạng trạm đón gió mùa|Đưa hàng tới các nút nhận ưu tiên trước khi thủy triều đổi nhịp.|nexus-conquest
glass-hill-radio|Trạm vô tuyến đồi kính|Tích quân ở đài phụ rồi đồng thời bảo vệ nhiều trạm khuếch đại.|nexus-conquest
solar-ferry-chain|Chuỗi phà mặt trời|Nối ba bến bắt buộc với nguồn năng lượng từ cảng chính.|nexus-conquest
mistland-beacons|Đèn dẫn lối vùng sương|Giữ tuyến sáng bằng cách mở rộng nhanh và củng cố các nút vừa giành được.|frontier-command
foundry-lanes|Đường vận chuyển lò đúc|Giữ đủ nguồn cung khi đối thủ điều quân theo đường ngắn.|factory-flow
plateau-transmitters|Cao nguyên phát sóng|Chiếm nút xa rồi giữ tín hiệu qua một chu kỳ tăng viện.|nexus-conquest
valley-waterlines|Tuyến nước thung lũng|Mở đường qua trạm trung gian để giữ nhiều điểm lấy nước.|water-utility
aurora-link-patrol|Tuần tra mạng cực quang|Luân chuyển đội giữ trạm: mỗi chu kỳ đối thủ ưu tiên chiếm vị trí mỏng nhất.|frontier-command
garden-spore-front|Mặt trận bào tử vườn|Chiếm những cụm tạo quân nhanh và giữ nhịp tiếp viện cho rìa vườn.|nexus-conquest
transit-ridge-zone|Khu trung chuyển sườn núi|Duy trì một dải trạm nối nhau trong thời gian quy định.|nexus-conquest
polar-bridge-radio|Cầu phát thanh miền cực|Chiếm mốc phát sóng đích dù các bến trung gian đổi chủ liên tục.|island-dominion
deepfield-antenna|Anten đồng sâu|Mở rộng từ ít quân rồi tích nhà tiếp viện đủ để vượt chốt đích.|frontier-command
seafoam-marshal|Chỉ huy ven bọt biển|Dùng cảng chính hỗ trợ các đảo cận bờ đến khi đủ trạm giữ được.|nexus-conquest
tidal-wind-stations|Trạm gió thủy triều|Cân nhắc sớm giữa gom quân, đứng giữ và đổ bộ sang nút sản xuất.|nexus-conquest`,
    11: `
woven-rampart|Lũy đan ba nhánh|Giữ ba đường đến cổng bằng tháp bắn tập trung hay tháp lan.|fortress-weave
amber-canal-guard|Đê chắn kênh hổ phách|Đặt tháp làm chậm dọc đoạn gấp trước khi sinh vật qua cửa xả.|fortress-weave
moonroot-barrier|Hàng rào rễ trăng|Chọn đầu tư sớm hay dành tài nguyên sửa cổng giữa các đợt.|fortress-weave
sealed-granary|Kho thóc cửa kín|Bảo vệ kho khi đợt sau xuất hiện thêm vật thể cứng giáp.|fortress-weave
ridge-crystal-sentry|Gác tinh thể sườn núi|Xếp tháp lan tỏa để phủ nhiều làn ở đoạn hợp lưu.|sky-interceptor
foam-lock-defense|Cửa âu bọt biển|Canh trụ làm chậm trước nơi hồ chứa chuyển làn địch.|fortress-weave
mosslift-defenders|Thủ vệ thang rêu|Dùng vị trí giữa chặng để giữ nhiều đường khi vật thể đột biến tốc độ.|nexus-conquest
saltgate-protection|Trấn cửa muối|Dùng ngân sách có hạn tập trung vào những làn đang bị ép nhất.|fortress-weave
fruit-wagon-sentries|Trụ bảo vệ xe quả|Giữ tuyến xe qua hai góc gấp bằng tháp đánh lan và trụ ghìm chân.|fortress-weave
cloudpipe-patrol|Tuần tra ống mây|Điều phối tháp mạnh ở cuối tuyến và giữ trụ phân luồng ở đoạn đầu.|sky-interceptor
glowbridge-bastion|Pháo đài cầu sáng|Chọn nâng cấp vị trí đã đặt hay xây phủ nhánh thứ hai.|fortress-weave
tin-coast-ward|Gác bờ thiếc|Theo dõi đoàn nhanh và đoàn nặng, ưu tiên tháp đúng vai trò cho mỗi làn.|fortress-weave
pollen-boundary|Ranh giới phấn hoa|Giữ trạm thụ phấn qua các đợt có đàn chạy cụm.|swarm-conductor
tower-of-reeds|Tuyến tháp lau|Lấy đoạn đổi hướng làm điểm giao nhau để tháp đỡ nhiều đường.|fortress-weave
beacon-basin-guard|Canh đèn lòng chảo|Chọn tháp hỗ trợ trước khi địch dồn lên cổng chung.|fortress-weave
echo-seawall|Đê biển vọng âm|Giữ căn cứ với đợt dài, dùng tháp có vùng ảnh hưởng lớn ở đoạn chung.|fortress-weave`,
    12: `
fiber-workshop-shift|Ca xưởng sợi lá|Mua sợi, dệt và giao kiện đúng hạn trong khi giá nguyên liệu thay đổi.|factory-flow
harbor-ice-works|Xưởng đá cảng sớm|Giữ đủ đá lạnh để giao trước khi kho hao hụt.|bakery-shift
botanical-tea-coop|Hợp tác xã trà thảo mộc|Chọn chế phối và lấy lãi từ đơn đặt hàng theo mùa.|tide-merchants
print-shop-orders|Xưởng in hẹn giờ|Tận dụng giấy mua sớm và chia sản lượng cho đơn gấp.|print-register
coastlight-potters|Làng gốm đèn bờ biển|Cân đối đất sét, mẻ nung và món định mức theo ngày.|pottery-wheel
rainwell-laundry|Tiệm giặt giếng mưa|Tối ưu mỗi mẻ khi nguồn nước mua vào tràn qua hạn mới.|water-utility
crank-repair-shop|Ca sửa tay quay|Tập trung đơn lợi nhuận hay đơn nhanh khi có ít nguyên liệu chung.|forge-expedition
ferment-market-stall|Gian hàng men sớm|Chọn ngày nhập nguyên liệu, lên men và bán kịp chợ.|bakery-shift
lampwick-workshop|Nhà làm bấc đèn|Xoay vòng vật liệu và máy để cung ứng đủ lô theo lịch.|woodcut-planner
coastal-bookbinders|Thợ đóng sách ven sóng|Chọn lưu thành phẩm hay giao ngay dưới ngân sách giấy nghiêm ngặt.|print-register
lake-candle-orders|Đơn nến ven hồ|Làm đủ nến cho ba chợ phiên, tính phần sáp hao theo mỗi ca.|cafe-orders
alpine-seed-bank|Ngân hàng hạt núi cao|Tách giống, đóng gói và giữ tiền đủ để qua kỳ giá tăng.|seasonal-farm
courtyard-repair-coop|Hợp tác xã sửa vườn|Mua vật tư và chế bộ sửa khi mỗi mẻ đòi hai nguyên liệu.|vertical-mall
mirror-frame-works|Xưởng khung gương|Chuyển vốn thành khung theo nhịp thị trường và kiểm soát phí kho.|factory-flow
seaweed-drying-yard|Sân phơi rong biển|Giữ luồng rong tươi qua kho và giao đủ rong khô trước ngày ẩm.|seasonal-farm
windmill-tool-depot|Kho dụng cụ cối gió|Giữ ngân sách khi thị trường xoay giá theo ngày và số đơn tăng theo đợt.|tide-merchants`,
    13: `
courtyard-district|Kiến trúc sân chung|Xây khu phố để các mái che gặp vườn và công trình có đường liên kết.|castle-mosaic
wetland-boardwalks|Lối nổi đầm xanh|Bố trí đường ván cạnh bến, chừa ô nước cho hành lang sinh thái.|bridgeworks
hill-light-gardens|Vườn ánh sáng trên dốc|Đặt nguồn sáng để các cụm trồng nhận đủ điểm kề nhau.|garden-care
stone-quay-builder|Kiến tạo bến đá|Chọn vị trí bến, nước và đường nối để thông hết các điểm giao.|power-grid
pocket-park-design|Thiết kế công viên túi|Kết hợp thảm xanh và quảng trường nhỏ trong vùng bị giới hạn.|castle-mosaic
solar-veranda-plan|Sơ đồ hiên mặt trời|Phối nguồn sáng với lối đi để mở đủ các ô nhà mục tiêu.|power-grid
market-arcades|Dãy chợ mái vòm|Đặt sạp dọc đường và bãi xanh trong phạm vi ngân sách giao thông.|vertical-mall
harbor-mosaic-town|Thị trấn ghép bến|Giữ đủ nước và nối kho với các cửa ngõ trên bản đồ hẹp.|castle-mosaic
moss-roof-planner|Quy hoạch mái rêu|Xếp vườn bên nguồn nước để hoàn thành chỉ tiêu kết nối xanh.|living-world
maple-walk-network|Mạng đường phong đỏ|Xếp cụm nhà nhỏ và lối dạo quanh từng ô đồi cấm xây.|castle-mosaic
rain-screen-terraces|Bậc thềm hứng mưa|Đặt rãnh nước cạnh vườn rồi nối bậc qua các trạm lối đi.|water-utility
tram-stop-commons|Quảng trường trạm xe|Xây lối đi liên kết nhà, chừa chỗ cho các điểm dừng trung tâm.|rail-dispatch
terracotta-water-yard|Sân nước ngói đỏ|Kết hợp bồn nước, vùng xanh và đường nối ở những góc nhìn hẹp.|castle-mosaic
lakeside-lantern-plan|Mặt bằng đèn ven hồ|Đặt nguồn sáng kề lối đi trong khi giữ nền cảnh quan.|castle-mosaic
cafe-row-commons|Dãy hiên quán nhỏ|Chọn vị trí mái nhà và chỗ nghỉ để đáp ứng diện tích sử dụng.|hotel-manager
tidal-corridor-design|Hành lang thủy triều|Đặt lối đi qua khu đất ẩm và giữ đúng tỷ lệ cảnh quan với công trình.|living-world`,
    14: `
triad-valve-room|Buồng van ba nấc|Đưa các van về đúng áp suất bằng xung quay qua những đường nối kề nhau.|fluid-gates
polar-signal-grid|Mạng tín hiệu lưỡng cực|Phát xung để đổi trạng thái ở cảm biến và cảm biến đối diện.|lights-out
mirror-phase-plates|Phiến gương đảo pha|Xoay điểm điều khiển để đồng thời pha chỉnh hàng và cột.|lens-bench
cold-coil-balance|Cân cuộn dây lạnh|Bù ba pha qua các đường chéo trước khi hết số thao tác.|logic-circuit
pressure-triangle|Tam giác áp suất|Đẩy ba mức từ buồng phát xuống những thiết bị lệch nhánh.|fluid-gates
diagonal-current-puzzle|Mạch dòng chéo|Đổi pha các nút quanh đường chéo dưới giới hạn thao tác.|lights-out
shadow-register|Khóa bóng đổ|Đồng bộ tấm ghi với ô sau phản xạ ngang và hàng kề.|lights-out
pulse-heat-steps|Bậc nhiệt xung|Chỉnh dãy mô phỏng nhiệt qua các mức gia nhiệt có lan truyền.|thermal-transit
centerline-weights|Quả cân đường giữa|Đặt xung khối lượng để chỉnh từng cụm mức tải nối với cột giữa.|counterweight-rig
spokes-of-pressure|Nan áp suất|Đối chiếu trạng thái các van cùng nan khi điều khiển lan theo cột.|fluid-gates
offset-circuit-gate|Mạch lệch cửa|Đồng bộ các vòng có xung thuận và xung ngược trên cùng tuyến.|logic-circuit
rain-lens-panel|Mảng thấu kính mưa|Xoay kính theo nấc rồi bù pha ở những ô cách một khoảng.|lens-bench
triple-hinge-grid|Bàn bản lề ba trục|Cân các nấc xoay để đưa lưới vào mẫu mái cần thiết.|twist-cube
tidal-wavelength|Bước sóng thủy triều|Đưa pha sóng thành mẫu đích bằng các xung lan quanh mép.|thermal-transit
ceramic-switchwall|Vách công tắc men|Đổi pha qua một số cụm xoay đối xứng thay vì theo ô kề trực tiếp.|lights-out
quartz-rotor-bank|Dãy rôto thạch anh|Cân rôto bằng xung khác chiều giữa các hình chữ nhật lân cận.|gearworks`,
    16: `
shadow-creature-pairs|Bóng và dấu chân|Ghép mỗi con vật với dấu chân nó để lại trước khi hết lượt thử.|memory
sumlock-memory|Ô nhớ tổng mười|Ghép hai số tạo thành tổng bằng mười trong số lượt lật giới hạn.|memory
lantern-notes|Đèn và tên nốt|Ghép ký hiệu nốt với tên đọc tương ứng.|harmony-workshop
fraction-market-match|Ghép phân số chợ nhỏ|Nối một tỷ lệ viết phân số với cách viết thập phân của nó.|memory
map-direction-pairs|Đôi hướng trên bản đồ|Nhớ và ghép mũi tên với tên phương hướng.|pattern-recall
season-produce-memory|Nhớ mùa rau quả|Nhớ vị trí thực phẩm và tìm thẻ mùa tương ứng theo bộ gợi ý.|memory
spectrum-name-pairs|Màu và sắc độ|Tìm tên màu đi kèm từng biểu tượng sắc theo trí nhớ.|odd-one-out
planet-symbol-pairs|Ký hiệu hành tinh|Ghép tên hành tinh với biểu tượng thiên văn tương ứng.|memory
chemistry-label-match|Phòng thí nghiệm nhãn|Ghép ký hiệu nguyên tố với tên tiếng Việt của nó.|reaction-lab
pattern-transform-match|Ghép hình và bóng xoay|Nhớ hình rồi tìm thẻ mô tả phép biến đổi của hình đó.|pattern-recall
duet-rhyme-memory|Đôi vần trong túi|Lật hai từ chung vần có vai trò khác nhau trong cùng cặp.|word-tiles
machine-icon-match|Bản ghi biểu tượng máy|Tìm đúng công dụng của các biểu tượng máy được bày úp.|memory
clock-face-match|Giờ trên mặt đồng hồ|Ghép cách đọc giờ với ký hiệu số của cùng thời điểm.|pattern-recall
seed-to-leaf-match|Hạt giống và chiếc lá|Ghép tên hạt với hình nhận diện của cây.|garden-care
constellation-code-match|Tên và mã chòm sao|Nhớ và ghép tên chòm sao với mã viết tắt ba chữ.|constellation-trace
cafe-tool-pairs|Dụng cụ và công đoạn|Tìm đúng công dụng cạnh mỗi hình đồ vật trong quầy.|cafe-orders`,
    17: `
mint-corner-borders|Biên cương góc bạc hà|Đặt quân tạo vùng kiểm soát nhờ góc liền nhau trước khi phía máy giữ đủ vùng.|bridge-hex
shadow-diagonal-council|Hội đồng đường chéo|Giành điểm khi nối quân chéo qua các nút đậm.|connect-four
sandstone-doubles|Bàn phiến đá ghép đôi|Đặt cặp dấu và khép cụm quân theo khu vực.|domino-chain
open-hand-zones|Bàn quyền đất trống|Giữ các vùng xem trước bằng quân có giới hạn lượt.|lotus-go
island-posts-board|Đấu chốt đảo nhỏ|Bao các nút trung tâm để nhân điểm theo địa hình.|bridge-hex
road-weave-grid|Bàn đan đường|Tạo đường ngang dọc theo chốt giao cắt để ghi điểm.|bridge-hex
echo-ridge-tokens|Quân vọng sườn núi|Dùng quân sườn và vị trí chéo để đẩy tỷ lệ điểm vùng.|wall-race
corner-cross-battle|Trận góc giao nhau|Giành điểm ở góc chéo có dấu và tránh để đối phương chiếm lân cận.|connect-four
granary-patrol-board|Bàn chốt kho lúa|Đặt quân cạnh bộ biểu tượng thu hoạch trong số lần đi hữu hạn.|seed-duel
signal-line-boards|Tuyến cờ tín hiệu|Giữ các luồng kề trục giữa và chặn lượt nối bên đối thủ.|connect-four
dew-steps-board|Cờ bậc sương|Đặt quân để tạo tổ hợp xem được theo góc chéo và mốc ẩm.|reversi-mini
broken-quay-markers|Quân đánh dấu bến vỡ|Chia bờ chơi thành dải điểm để giành tỷ lệ thắng cao.|lotus-go
pearl-berth-turns|Bến ngọc theo lượt|Bố trí quân ở vùng bến đậm và tận dụng điểm kề nhau.|wall-race
tiled-ward-chess|Cờ gác lát nền|Tạo hàng quân qua các điểm cho điểm thưởng nằm xen kẽ.|connect-four
windbreak-council|Hội đồng đê gió|Chiếm góc an toàn rồi tạo kết nối qua trạm gió để giữ điểm.|bridge-hex
copper-crossroads|Ngã tư quân đồng|Cân giữa nối các chốt kề và chặn máy ở nút giá trị cao.|lotus-go`,
    18: `
harbor-card-customs|Thẻ hải quan cửa cảng|Giữ chắn trước đợt kiểm tra và gom đủ hàng qua ngày chốt.|runedeck-quest
cinder-restoration-deck|Bộ thẻ phục hồi tro|Xây bộ thẻ phục hồi và bảo vệ để hoàn thành công trình giữa các đợt gây hao.|runedeck-quest
river-treaty-deck|Bộ bài hiệp ước sông|Đổi điểm công lấy thủ rồi sử dụng giáp để đi qua trạm kiểm soát.|treaty-dialogue
moon-paper-cardwright|Thợ thẻ giấy trăng|Chọn thẻ sản xuất để tích mục tiêu mà vẫn còn năng lượng trụ qua lượt.|festival-draft
dune-bazaar-deck|Bộ bài chợ cát|Cân nhắc dự trữ năng lượng và giảm đòn để đưa lượng hàng đạt chỉ tiêu.|auction-guild
stormglass-collectors|Bài sưu tầm kính bão|Tạo chuỗi kích hoạt thẻ để tích tiến độ trước khi độ bền cạn.|runedeck-quest
night-shift-drafter|Chọn bài ca đêm|Mua một trong những thẻ nâng cấp rồi thích ứng tay bài luân phiên.|festival-draft
copper-courier-deck|Bộ bài chuyển thư đồng|Dùng thẻ tạo chắn và đòn đẩy mục tiêu để hoàn tất tuyến giao.|runedeck-quest
thermal-shield-cards|Thẻ khiên nhiệt|Đổi tiêu hao năng lượng lấy hồi phục trong chuỗi thời tiết nóng lạnh.|runedeck-quest
coil-run-cards|Chạy cuộn dây bằng thẻ|Kết hợp thẻ tạo pin và thẻ dùng pin cho một đợt tiến công nhanh.|runedeck-quest
reef-contract-deck|Hợp đồng rạn biển|Xây bộ bài lúc nghỉ và tích đủ sản lượng qua các đợt sóng.|festival-draft
sundial-patrol-deck|Thẻ tuần tra đồng hồ nắng|Dán nhịp dùng thẻ vào những lượt có tín hiệu khẩn, giữ sức bền ở lượt trống.|runedeck-quest
windmill-spares-deck|Thẻ phụ tùng cối gió|Chọn giữa đẩy tiến độ và bảo vệ máy qua nhiều lượt hao mòn.|runedeck-quest
glass-courtyard-deck|Bài sân kính|Phối thẻ đổi năng lượng với thẻ chặn trước khi mở đường ra sân.|festival-draft
station-emergency-deck|Bộ bài trực trạm khẩn|Giảm hao mòn và mua đúng thẻ để qua các lượt trực nâng dần.|runedeck-quest
voyager-supply-deck|Bài tiếp tế viễn du|Dùng tài nguyên, nghỉ và mua thẻ để đưa đoàn qua dải chốt.|runedeck-quest`
  };


  const cmd = (id, label, key, disabled = false) => ({ id, label, key, disabled });
  const tileThemes = {
    good: { color: "#e7fff2", background: "#245d50" },
    danger: { color: "#fff1f1", background: "#793750" },
    accent: { color: "#fff5d6", background: "#615030" }
  };
  const cell = (index, text, description, tone, pressed = false, disabled = false) =>
    ({ index, text, description, tone, pressed, disabled, ...tileThemes[tone] });
  const actionCell = index => ({ type: "cell", index });
  const actionCommand = id => ({ type: "command", id });
  const noop = () => {};
  const update = (state, message) => ({ ...state, message });
  const win = (state, message) => Object.assign(state, { status: "won", score: state.score + 1000, message });
  const lose = (state, message) => Object.assign(state, { status: "lost", message });
  const count = (items, test) => items.filter(test).length;
  const mod = (value, base) => ((value % base) + base) % base;
  const steps = (size, fn) => Array.from({ length: size }, (_, i) => fn(i));
  const keyOf = (x, y, width) => x + y * width;

  function rng(seed) {
    let value = (seed >>> 0) || 123456789;
    return limit => {
      value ^= value << 13;
      value ^= value >>> 17;
      value ^= value << 5;
      return (value >>> 0) % limit;
    };
  }

  function hash(value) {
    let code = 2166136261;
    for (const char of value) code = Math.imul(code ^ char.charCodeAt(0), 16777619);
    return code >>> 0;
  }

  function shuffle(list, next) {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = next(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function near(index, width, height, diagonal = false) {
    const x = index % width, y = Math.floor(index / width);
    const points = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    if (diagonal) points.push([-1, -1], [1, -1], [-1, 1], [1, 1]);
    return points.map(([dx, dy]) => [x + dx, y + dy])
      .filter(([px, py]) => px >= 0 && py >= 0 && px < width && py < height)
      .map(([px, py]) => keyOf(px, py, width));
  }

  function route(start, goal, links) {
    const queue = [start], cameFrom = new Map([[start, null]]);
    for (const from of queue) {
      if (from === goal) {
        const path = [];
        for (let point = from; point !== start; point = cameFrom.get(point)) path.unshift(point);
        return path;
      }
      for (const to of links(from)) if (!cameFrom.has(to)) {
        cameFrom.set(to, from);
        queue.push(to);
      }
    }
    return [];
  }

  function makeDesigns(number, variants, descriptions) {
    return designs[number].trim().split(/\r?\n/).map((line, index) => {
      const [id, title, description, closest] = line.split("|");
      const rules = variants[index];
      const [loop, decision, success, fail, difference] = descriptions(rules, index);
      return { id, title, description, closest, loop, decision, success, fail, difference, rules };
    });
  }

  const tacticalVariants = [
    [2, "water", false, false, 2, "Tiếp thuốc"],
    [3, "water", false, true, 2, "Tập kết"],
    [2, "wind", false, false, 3, "Nhận hàng"],
    [3, "light", false, true, 3, "Kiểm tra"],
    [2, "rubble", false, true, 1, "Chiếu đèn"],
    [2, "slope", false, false, 2, "Đưa thư"],
    [3, "wind", true, false, 3, "Đo cát"],
    [3, "light", true, true, 2, "Thu đèn"],
    [2, "ice", false, true, 3, "Quan sát"],
    [3, "crack", false, false, 3, "Cắm mốc"],
    [3, "slope", true, false, 2, "Chuyển pin"],
    [2, "water", true, true, 3, "Ghé mốc"],
    [3, "water", false, true, 1, "Sơ tán"],
    [3, "rubble", true, true, 2, "Mở lối"],
    [3, "crack", true, false, 3, "Đo địa chấn"],
    [3, "ice", true, true, 2, "Thắp đèn"]
  ].map(([stops, risk, diagonal, camp, cost, task]) => ({ stops, risk, diagonal, camp, cost, task }));

  const riskLabel = {
    water: "nước dâng", wind: "gió giật", light: "lộ dấu", rubble: "đá lở",
    slope: "đường dốc", ice: "lạnh", crack: "nền nứt"
  };

  function tacticalStages(game) {
    const r = game.rules;
    return [
      ["Tuyến dẫn đầu", 5, 4, 1, 1, 24],
      ["Canh nhịp", 5, 5, 3, 4, 28],
      ["Qua sườn đèo", 6, 4, 4, 5, 31],
      ["Cắt hành lang", 6, 5, 6, 7, 36],
      ["Chặng cuối", 6, 6, 8, 10, 42]
    ].map(([title, width, height, blocks, hazards, turns], index) => ({
      title,
      objective: r.task + " tại " + r.stops + " mốc theo thứ tự, tránh " + riskLabel[r.risk] + " rồi đến đích trong " + turns + " lượt.",
      hint: "Ô mốc đánh số. Bấm ô kề để di chuyển; mốc kế tiếp hiện trong phần chỉ số.",
      width, height, blocks, hazards, turns, index
    }));
  }

  function createTactical(game, stage, options) {
    const next = rng(hash(game.id) ^ Number(options.seed) ^ (stage.index << 8));
    const size = stage.width * stage.height, right = stage.width - 1;
    const mirrored = next(2) === 0;
    const spine = steps(stage.height, y => keyOf(mirrored ? right : 0, y, stage.width));
    const border = steps(stage.width, x => keyOf(mirrored ? right - x : x, stage.height - 1, stage.width));
    const corridor = spine.concat(border.slice(1));
    const pool = shuffle(steps(size, i => i).filter(i => !corridor.includes(i)), next);
    const blocks = pool.splice(0, stage.blocks);
    const hazards = pool.splice(0, stage.hazards).map((index, i) => ({ index, phase: i % 2 }));
    const milestones = steps(game.rules.stops, i => corridor[Math.floor((i + 1) * (corridor.length - 1) / (game.rules.stops + 1))]);
    return {
      position: corridor[0], exit: corridor.at(-1), milestones, blocks, hazards, checkpoint: 0,
      energy: options.difficulty === "hard" ? 8 : options.difficulty === "easy" ? 15 : 11,
      protected: false, campLeft: game.rules.camp, turn: 0, alert: 0, message: "Mốc đầu tiên đang sáng."
    };
  }

  function tacticalStep(s, action, dt, game, stage) {
    if (action.type === "command" && action.id === "camp") {
      if (!s.campLeft) return s;
      s.campLeft = false;
      s.energy += 5;
      s.protected = true;
      s.turn++;
      return update(s, "Đã nghỉ và tiếp sức. Lượt sau có thể chịu một lần địa hình xấu.");
    }
    if (action.type !== "cell" || s.blocks.includes(action.index) ||
        !near(s.position, stage.width, stage.height, game.rules.diagonal).includes(action.index)) return s;

    const hazard = s.hazards.find(h => h.index === action.index);
    const active = hazard && (["rubble", "slope", "crack"].includes(game.rules.risk) || hazard.phase === s.turn % 2);
    const risk = game.rules.risk, protectedMove = s.protected;
    if (active && !protectedMove) {
      s.energy -= risk === "light" ? 0 : game.rules.cost;
      if (risk === "light") s.alert++;
    }
    if (active) s.protected = false;
    if (s.hazards.some(h => h.index === s.position) && risk === "crack") s.blocks.push(s.position);
    s.position = action.index;
    s.turn += active && !protectedMove && risk === "rubble" ? 2 : 1;
    s.message = active ? "Đi qua ô " + riskLabel[risk] + "." : "Đã đổi vị trí.";
    if (s.alert >= 3) return lose(s, "Đội bị phát hiện đủ ba lần.");
    if (s.position === s.milestones[s.checkpoint]) {
      s.checkpoint++;
      s.score += 80;
      s.message = game.rules.task + " thành công ở mốc " + s.checkpoint + ".";
    }
    if (s.position === s.exit && s.checkpoint === s.milestones.length && s.energy > 0) return win(s, "Đã hoàn thành tuyến nhiệm vụ.");
    if (s.energy <= 0) return lose(s, "Đội cạn thể lực.");
    if (s.turn >= stage.turns) return lose(s, "Hết số lượt của tuyến.");
    return s;
  }

  function describeTactical(s, game, stage) {
    const allowed = near(s.position, stage.width, stage.height, game.rules.diagonal);
    return {
      summary: stage.objective + " " + s.message, touchControls: false, columns: stage.width,
      stats: [["Lượt", s.turn + " / " + stage.turns], ["Thể lực", s.energy], ["Mốc hoàn thành", s.checkpoint + " / " + s.milestones.length]]
        .concat(game.rules.risk === "light" ? [["Lộ dấu", s.alert + " / 3"]] : []),
      actions: game.rules.camp ? [cmd("camp", "Dựng trại", "c", !s.campLeft)] : [],
      cells: steps(stage.width * stage.height, index => {
        const stop = s.milestones.indexOf(index), hazard = s.hazards.find(row => row.index === index);
        const blocked = s.blocks.includes(index), current = index === s.position, goal = index === s.exit;
        const name = current ? "Đội của bạn" : goal ? "Đích" : stop >= 0 ? "Mốc " + (stop + 1) : blocked ? "Bị chắn" : hazard ? riskLabel[game.rules.risk] : "Đường đi";
        const text = current ? "◆" : goal ? "⚑" : stop >= 0 ? String(stop + 1) : blocked ? "■" : hazard ? "!" : "·";
        const tone = current || stop === s.checkpoint ? "good" : hazard ? "danger" : goal ? "accent" : "";
        return cell(index, text, "Ô " + (index + 1) + " · " + name, tone, current, blocked || !allowed.includes(index));
      })
    };
  }

  function replayTactical(s, game, stage) {
    const goal = s.milestones[s.checkpoint] ?? s.exit;
    const plan = route(s.position, goal, index => near(index, stage.width, stage.height, game.rules.diagonal)
      .filter(to => !s.blocks.includes(to) && !s.hazards.some(h => h.index === to)));
    return actionCell(plan[0]);
  }

  const networkVariants = [
    ["signal", 4, 2, 1, 0], ["harbor", 5, 2, 2, 1], ["cargo", 4, 3, 1, 2], ["signal", 5, 2, 3, 3],
    ["supply", 4, 2, 2, 4], ["signal", 4, 3, 2, 5], ["cargo", 5, 1, 3, 6], ["hold", 5, 2, 1, 7],
    ["supply", 5, 3, 2, 8], ["hold", 4, 2, 3, 9], ["cargo", 6, 2, 1, 10], ["hold", 5, 3, 3, 11],
    ["signal", 6, 1, 2, 12], ["supply", 6, 2, 3, 13], ["hold", 6, 3, 2, 14], ["cargo", 5, 3, 3, 15]
  ].map(([goal, target, production, resistance, offset]) => ({ goal, target, production, resistance, offset }));
  const networkName = {
    signal: "chiếm đủ trạm và mở nút chính",
    harbor: "giữ mạng các bến thông nhau",
    cargo: "tích đủ hàng từ các trạm",
    supply: "giữ tuyến từ hành dinh tới mốc",
    hold: "duy trì trạm trong hai nhịp"
  };

  function networkStages(game) {
    return [
      ["Mở tuyến", 3, 3, 1, 0],
      ["Tiếp viện", 4, 3, 2, 1],
      ["Tuyến vòng", 4, 4, 2, 2],
      ["Chốt chung", 5, 4, 3, 2],
      ["Giữ đầu mối", 5, 5, 3, 3]
    ].map(([title, width, height, targetBonus, pressure], index) => ({
      title, width, height, index, pressure,
      target: game.rules.target + targetBonus,
      objective: "Điều động đội qua trạm liền kề để " + networkName[game.rules.goal] + ". Mục tiêu " + (game.rules.target + targetBonus) + " điểm mạng.",
      hint: "Chọn trạm màu xanh rồi chọn trạm kề. Dự bị tăng viện quân tại trạm đã chọn."
    }));
  }

  function createNetwork(game, stage, options) {
    const size = stage.width * stage.height, r = game.rules, next = rng(hash(game.id) ^ Number(options.seed));
    const nodes = steps(size, place => ({
      faction: place === 0 ? 1 : place === size - 1 ? -1 : 0,
      guards: place === 0 ? 12 : 1 + mod(place + r.offset, 2 + r.resistance),
      yield: 1 + mod(place * 3 + r.offset + next(3), 3)
    }));
    return {
      nodes, source: 0, rounds: 0, clock: 0, supplies: 0, streak: 0,
      reserves: 8, difficultyBoost: options.difficulty === "hard" ? 2 : options.difficulty === "easy" ? 0 : 1,
      message: "Trạm số 1 là sở chỉ huy."
    };
  }

  function networkMarker(game, stage) {
    if (game.rules.goal === "harbor") return stage.width - 1;
    if (game.rules.goal === "supply") return stage.width * (stage.height - 1);
    return stage.width + 1;
  }

  function connectedNetwork(s, stage) {
    const pending = [0], connected = new Set(pending);
    for (const from of pending) for (const to of near(from, stage.width, stage.height)) {
      if (!connected.has(to) && s.nodes[to].faction === 1) {
        connected.add(to);
        pending.push(to);
      }
    }
    return connected;
  }

  function networkWins(s, game, stage) {
    const owned = count(s.nodes, n => n.faction === 1), objective = game.rules.goal;
    if (objective === "cargo") return owned >= stage.target - 2 && s.supplies >= stage.target * 2;
    if (objective === "hold") return owned >= stage.target && s.streak >= 2;
    const marker = networkMarker(game, stage);
    if (objective === "signal") return owned >= stage.target && s.nodes[marker].faction === 1;
    const connected = connectedNetwork(s, stage);
    return connected.has(marker) && connected.size >= stage.target;
  }

  function networkBeat(s, game, stage) {
    s.rounds++;
    s.reserves = Math.min(16, s.reserves + 2);
    const targetOwn = count(s.nodes, n => n.faction === 1);
    s.streak = targetOwn >= stage.target ? s.streak + 1 : 0;
    s.supplies += Math.max(0, targetOwn - 1);
    for (const node of s.nodes) if (node.faction) {
      node.guards = Math.min(21, node.guards + (node.faction === 1 ? game.rules.production + node.yield - 1 : s.difficultyBoost));
    }
    if (s.rounds % Math.max(2, 5 - stage.pressure) === 0) {
      for (let index = 0; index < s.nodes.length; index++) {
        const node = s.nodes[index];
        if (node.faction !== -1 || node.guards < 5) continue;
        const candidates = near(index, stage.width, stage.height).filter(i => s.nodes[i].faction !== -1);
        candidates.sort((a, b) => s.nodes[a].guards - s.nodes[b].guards);
        const target = s.nodes[candidates[0]];
        const sent = Math.floor(node.guards / 2);
        if (target && sent > target.guards) {
          target.guards = sent - target.guards;
          target.faction = -1;
          node.guards -= sent;
          s.message = "Đối thủ chiếm một nút có quân thưa.";
          break;
        }
      }
    }
    if (s.nodes[0].faction !== 1) return lose(s, "Hành dinh đã mất quyền kiểm soát.");
    if (networkWins(s, game, stage)) return win(s, "Mạng chiến thuật đã giữ đủ mốc.");
    if (s.rounds >= 45) return lose(s, "Hết thời gian giữ mạng.");
    return s;
  }

  function networkStep(s, action, dt, game, stage) {
    if (action.type === "tick") {
      s.clock += Math.max(0, Math.min(.25, dt));
      if (s.clock >= 2.2) {
        s.clock -= 2.2;
        return networkBeat(s, game, stage);
      }
      return s;
    }
    const source = s.nodes[s.source];
    if (!source || source.faction !== 1) {
      s.source = 0;
      return s;
    }
    if (action.type === "command" && action.id === "reserve" && s.reserves >= 2) {
      source.guards = Math.min(21, source.guards + 8);
      s.reserves -= 2;
      s.supplies++;
      if (networkWins(s, game, stage)) return win(s, "Đã gom đủ nguồn lực cho mạng.");
      return update(s, "Dự bị vừa đến trạm đã chọn.");
    }
    if (action.type === "command" && action.id === "hold") {
      s.clock = 0;
      return networkBeat(s, game, stage);
    }
    if (action.type !== "cell" || !s.nodes[action.index] || action.index === s.source) return s;
    const to = s.nodes[action.index];
    if (to.faction === 1) {
      s.source = action.index;
      return s;
    }
    if (!near(s.source, stage.width, stage.height).includes(action.index)) return s;
    const sent = Math.floor(source.guards * .65);
    if (sent < 2) return update(s, "Cần thêm đội trước khi gửi quân.");
    source.guards -= sent;
    if (sent <= to.guards) {
      to.guards = Math.max(1, to.guards - sent);
      return update(s, "Nút đích vẫn còn lực lượng phòng vệ.");
    }
    to.guards = sent - to.guards;
    to.faction = 1;
    s.supplies += to.yield;
    s.score += 120;
    s.message = "Đã chiếm trạm " + (action.index + 1) + ".";
    if (networkWins(s, game, stage)) return win(s, "Đã kiểm soát đủ mốc của mạng.");
    return s;
  }

  function describeNetwork(s, game, stage) {
    const adjacent = near(s.source, stage.width, stage.height);
    return {
      summary: stage.objective + " " + s.message, columns: stage.width, input: "board", touchControls: false,
      needsFrame: true,
      stats: [["Trạm của bạn", count(s.nodes, n => n.faction === 1)], ["Tiếp tế", s.supplies], ["Dự bị", s.reserves], ["Nhịp", s.rounds]],
      actions: [cmd("reserve", "Gọi dự bị", "r", s.reserves < 2), cmd("hold", "Chốt vòng sản xuất", "n")],
      cells: s.nodes.map((node, index) => {
        const own = node.faction === 1, enemy = node.faction === -1;
        const marked = !["hold", "cargo"].includes(game.rules.goal) && index === networkMarker(game, stage);
        const label = "Trạm " + (index + 1) + ", " + (own ? "của bạn" : enemy ? "đối thủ" : "trung lập") + ", " + node.guards + " quân" + (marked ? ", mốc mục tiêu" : "");
        return cell(index, (marked ? "★" : own ? "●" : enemy ? "▲" : "○") + node.guards, label, own ? "good" : enemy ? "danger" : marked ? "accent" : "", s.source === index, !own && !adjacent.includes(index));
      })
    };
  }

  function replayNetwork(s, game, stage) {
    const own = count(s.nodes, n => n.faction === 1);
    if (game.rules.goal === "hold" && own >= stage.target) return actionCommand("hold");
    if (game.rules.goal === "cargo" && own >= stage.target - 1) return actionCommand("hold");
    const preferred = networkMarker(game, stage);
    const frontier = [];
    s.nodes.forEach((node, from) => {
      if (node.faction !== 1) return;
      for (const to of near(from, stage.width, stage.height)) if (s.nodes[to].faction !== 1) {
        const distance = Math.abs(to % stage.width - preferred % stage.width) + Math.abs(Math.floor(to / stage.width) - Math.floor(preferred / stage.width));
        frontier.push({ from, to, distance, power: Math.floor(node.guards * .65) - s.nodes[to].guards });
      }
    });
    frontier.sort((a, b) => (s.nodes[preferred].faction !== 1 ? a.distance - b.distance : 0) || b.power - a.power);
    const selected = frontier[0];
    if (!selected) return actionCommand("hold");
    if (s.source !== selected.from) return actionCell(selected.from);
    if (selected.power > 0) return actionCell(selected.to);
    if (s.reserves >= 2) return actionCommand("reserve");
    return actionCommand("hold");
  }


  const towerVariants = [
    [3, "split", 0, 1, 14], [2, "fast", 1, 1, 13], [3, "mixed", 2, 2, 14], [3, "armor", 3, 0, 15],
    [4, "split", 4, 2, 15], [3, "fast", 5, 0, 14], [4, "fast", 6, 1, 15], [3, "armor", 7, 1, 13],
    [3, "split", 8, 1, 15], [4, "fast", 9, 2, 15], [2, "armor", 10, 3, 13], [3, "mixed", 11, 0, 14],
    [4, "mixed", 12, 1, 15], [2, "split", 13, 2, 13], [3, "armor", 14, 1, 13], [4, "armor", 15, 0, 17]
  ].map(([lanes, pressure, routeOffset, reserve, gate]) => ({ lanes, pressure, routeOffset, reserve, gate }));

  const towers = {
    dart: { cost: 4, name: "Tháp tia", text: "◆", hit: 4, range: 2.3 },
    frost: { cost: 4, name: "Tháp sương", text: "◇", hit: 2, range: 2.2 },
    pulse: { cost: 6, name: "Tháp lan", text: "◎", hit: 3, range: 2.4 }
  };

  function towerStages(game) {
    return [
      ["Cửa thứ nhất", 2, 7, 2, 13],
      ["Làn thứ hai", 2, 8, 3, 15],
      ["Đợt tăng viện", 3, 8, 3, 18],
      ["Ngã chuyển làn", 3, 9, 4, 20],
      ["Phòng tuyến cuối", 4, 9, 4, 23]
    ].map(([title, extra, length, waves, coins], index) => ({
      title, index, length, waves, coins: coins + game.rules.reserve,
      lanes: Math.min(game.rules.lanes, extra),
      objective: "Giữ cổng qua " + waves + " đợt trong " + Math.min(game.rules.lanes, extra) + " làn. Đợt ưu tiên " +
        ({split: "chuyển làn", fast: "đơn vị nhanh", armor: "giáp nặng", mixed: "nhanh và nặng"}[game.rules.pressure]) + ".",
      hint: "Mua tháp ở giữa tuyến. Tháp sương kéo chậm, tháp lan phủ được ô lân cận, tháp tia tập trung sát thương."
    }));
  }

  function createTowers(game, stage, options) {
    return {
      coins: stage.coins, guard: game.rules.gate + (options.difficulty === "easy" ? 4 : options.difficulty === "hard" ? -4 : 0),
      turrets: [], selection: "dart", wave: 0, rolling: false, enemies: [], clock: 0, beat: 0,
      message: "Chọn tháp rồi đặt từ cột 2 đến ngay trước cổng."
    };
  }

  function towerBeat(s, game, stage) {
    if (!s.rolling) return s;
    s.beat++;
    for (const enemy of s.enemies) {
      enemy.x += enemy.speed * (enemy.slow > 0 ? .48 : 1);
      enemy.slow = Math.max(0, enemy.slow - 1);
      if (!enemy.shifted && game.rules.pressure === "split" && enemy.x >= Math.ceil(stage.length / 2)) {
        enemy.shifted = true;
        enemy.y = mod(enemy.y + 1 + game.rules.routeOffset % 2, stage.lanes);
      }
    }
    for (const turret of s.turrets) {
      const profile = towers[turret.type];
      const targets = s.enemies.filter(enemy => enemy.hp > 0 && enemy.x >= 0 &&
        Math.hypot(enemy.x - turret.x, (enemy.y - turret.y) * 1.75) <= profile.range);
      targets.sort((a, b) => b.x - a.x);
      if (turret.type !== "pulse") targets.splice(1);
      for (const target of targets) {
        target.hp -= profile.hit + turret.level;
        if (turret.type === "frost") target.slow = 2;
      }
    }
    const down = count(s.enemies, enemy => enemy.hp <= 0);
    const past = count(s.enemies, enemy => enemy.hp > 0 && enemy.x >= stage.length - 1);
    s.score += down * 16;
    s.guard -= past;
    s.enemies = s.enemies.filter(enemy => enemy.hp > 0 && enemy.x < stage.length - 1);
    if (s.guard <= 0) return lose(s, "Cổng không còn sức bền.");
    if (s.enemies.length) return s;
    s.rolling = false;
    s.coins += 6 + s.wave;
    s.message = "Qua đợt " + s.wave + ". Có thêm ngân sách.";
    if (s.wave >= stage.waves) return win(s, "Cổng vẫn đứng sau tất cả các đợt.");
    return s;
  }

  function towerStep(s, action, dt, game, stage) {
    if (action.type === "tick" && s.rolling) {
      s.clock += Math.max(0, Math.min(.2, dt));
      if (s.clock >= .48) {
        s.clock -= .48;
        return towerBeat(s, game, stage);
      }
      return s;
    }
    if (action.type === "command" && Object.hasOwn(towers, action.id) && !s.rolling) {
      s.selection = action.id;
      return s;
    }
    if (action.type === "command" && action.id === "beat" && s.rolling) return towerBeat(s, game, stage);
    if (action.type === "command" && action.id === "wave" && !s.rolling) {
      s.wave++;
      s.rolling = true;
      s.clock = 0;
      const r = game.rules, quantity = stage.lanes + s.wave + stage.index + 1;
      s.enemies = steps(quantity, index => ({
        x: -.9 - index * .63, y: mod(index * (r.routeOffset % 3 + 1) + r.routeOffset + s.wave, stage.lanes),
        hp: 4 + s.wave + stage.index + (r.pressure === "armor" || r.pressure === "mixed" && index % 2 === 1 ? 4 : 0),
        speed: r.pressure === "fast" || r.pressure === "mixed" && index % 2 === 0 ? .75 : .49,
        shifted: false, slow: 0
      }));
      s.message = "Đang giữ đợt " + s.wave + ".";
      return s;
    }
    if (action.type !== "cell" || s.rolling || !Number.isInteger(action.index) ||
        action.index < 0 || action.index >= stage.length * stage.lanes) return s;
    const x = action.index % stage.length, y = Math.floor(action.index / stage.length);
    const existing = s.turrets.find(t => t.x === x && t.y === y);
    if (existing && s.coins >= 3 && existing.level < 2) {
      s.coins -= 3;
      existing.level++;
      return update(s, "Đã tăng hỏa lực tháp tại chỗ.");
    }
    const profile = towers[s.selection];
    if (!existing && x >= 1 && x < stage.length - 1 && s.coins >= profile.cost) {
      s.coins -= profile.cost;
      s.turrets.push({ x, y, type: s.selection, level: 0 });
      return update(s, "Đã đặt " + profile.name.toLowerCase() + ".");
    }
    return s;
  }

  function describeTowers(s, game, stage) {
    return {
      summary: stage.objective + " " + s.message, columns: stage.length, touchControls: false, needsFrame: s.rolling,
      stats: [["Cổng", s.guard], ["Ngân sách", s.coins], ["Đợt", s.wave + " / " + stage.waves], ["Còn trên tuyến", s.enemies.length]],
      actions: Object.entries(towers).map(([id, profile]) => ({
        ...cmd(id, profile.name + " · " + profile.cost, "", s.rolling),
        pressed: s.selection === id
      })).concat(s.rolling ? [cmd("beat", "Xem bước tiếp", "n")] : [cmd("wave", "Mở đợt", "n")]),
      cells: steps(stage.length * stage.lanes, index => {
        const x = index % stage.length, y = Math.floor(index / stage.length);
        const tower = s.turrets.find(t => t.x === x && t.y === y);
        const enemy = s.enemies.find(e => e.y === y && Math.floor(e.x) === x);
        const edge = x === 0 || x === stage.length - 1;
        const glyph = enemy ? "▲" : tower ? towers[tower.type].text + (tower.level ? tower.level : "") : x === 0 ? "↪" : edge ? "▣" : "·";
        const name = enemy ? "Đối thủ " + enemy.hp + " sức bền" : tower ? towers[tower.type].name : x === 0 ? "Đầu làn" : edge ? "Cửa bảo vệ" : "Vị trí đặt tháp";
        return cell(index, glyph, "Làn " + (y + 1) + ", cột " + (x + 1) + ", " + name, enemy ? "danger" : tower ? "good" : edge ? "accent" : "", false, edge || s.rolling);
      })
    };
  }

  function replayTowers(s, game, stage) {
    if (s.rolling) return actionCommand("beat");
    const x = Math.floor(stage.length / 2);
    const emptyLane = steps(stage.lanes, i => i).find(y => !s.turrets.some(t => t.y === y && t.x === x));
    if (emptyLane !== undefined && s.coins >= towers.dart.cost) {
      return s.selection === "dart" ? actionCell(keyOf(x, emptyLane, stage.length)) : actionCommand("dart");
    }
    if (s.turrets.length && s.wave > 0 && s.coins >= 5) {
      const target = s.turrets.find(t => t.level < 2);
      if (target) return actionCell(keyOf(target.x, target.y, stage.length));
    }
    return actionCommand("wave");
  }

  const workshopVariants = [
    ["sợi", "kiện vải", 1, 2, 2, 7, 0], ["nước", "khối đá", 1, 2, 3, 8, 1],
    ["lá", "hộp trà", 2, 4, 2, 8, 0], ["giấy", "tờ in", 1, 2, 2, 6, 2],
    ["đất sét", "lọ", 2, 3, 3, 9, 0], ["nước", "mẻ giặt", 2, 4, 2, 7, 1],
    ["phụ tùng", "tay quay", 2, 3, 2, 9, 2], ["men", "hũ men", 2, 3, 3, 8, 1],
    ["sợi bấc", "bộ bấc", 1, 3, 2, 7, 0], ["giấy", "cuốn sách", 2, 4, 3, 9, 2],
    ["sáp", "nến", 1, 2, 2, 8, 1], ["hạt thô", "gói giống", 1, 3, 2, 7, 2],
    ["vật tư", "bộ sửa", 2, 3, 2, 10, 0], ["gỗ", "khung gương", 2, 4, 3, 10, 2],
    ["rong tươi", "gói rong khô", 2, 3, 3, 9, 1], ["thép", "bộ dụng cụ", 2, 4, 2, 10, 1]
  ].map(([raw, product, need, batch, basePrice, sale, loss]) => ({ raw, product, need, batch, basePrice, sale, loss }));

  function workshopStages(game) {
    return [
      ["Đơn tiêu chuẩn", "bulk", 9, 11, 28, 0],
      ["Ca gấp", "rush", 8, 9, 29, 2],
      ["Đấu giá công suất", "margin", 8, 13, 34, 0]
    ].map(([title, kind, target, days, capital, urgency], index) => ({
      title, kind, target, days, capital, urgency, index,
      objective: kind === "margin" ? "Giao ít nhất " + target + " " + game.rules.product + " và còn 35 vốn sau giao hàng." :
        "Giao " + target + " " + game.rules.product + " trong " + days + " ca" + (kind === "rush" ? ", cần giao sớm để nhận thưởng." : "."),
      hint: "Gom nguyên liệu lúc giá thấp, chạy mẻ khi đủ vật tư rồi giao đúng đơn trước khi đóng ca."
    }));
  }

  function createWorkshop(game, stage, options) {
    return {
      cash: stage.capital + (options.difficulty === "easy" ? 6 : options.difficulty === "hard" ? -4 : 0),
      day: 1, raw: game.rules.need + 1, ready: 0, delivered: 0, idle: false, time: 0, actions: 0,
      message: "Kiểm tra giá và đơn hàng đầu tiên."
    };
  }

  function workBatch(s, r) {
    s.raw -= r.need;
    s.ready += r.batch;
    s.actions++;
    s.score += r.batch * 10;
    return update(s, "Xưởng hoàn tất mẻ " + r.batch + " " + r.product + ".");
  }

  function workshopStep(s, action, dt, game, stage) {
    const r = game.rules;
    if (action.type === "tick" && s.idle && s.raw >= r.need && s.actions < 2) {
      s.time += Math.max(0, Math.min(.15, dt));
      if (s.time < 5 - r.loss) return s;
      s.time = 0;
      return workBatch(s, r);
    }
    if (action.type !== "command") return s;
    if (action.id === "install" && !s.idle && s.cash >= 9) {
      s.cash -= 9;
      s.idle = true;
      s.time = 0;
      return update(s, "Máy tự chạy mẻ đủ nguyên liệu ngay trong ca.");
    }
    if (action.id === "buy") {
      const price = r.basePrice + mod(s.day * 2 + r.loss, 3);
      if (s.cash < price * 3 || s.raw > 12) return s;
      s.cash -= price * 3;
      s.raw += 3;
      return update(s, "Đã nhập 3 " + r.raw + ".");
    }
    if (action.id === "make" && s.raw >= r.need && s.actions < 2) return workBatch(s, r);
    if (action.id === "deliver" && s.ready > 0) {
      const quota = stage.kind === "rush" ? 3 : 4 + r.loss;
      const sent = Math.min(quota, s.ready);
      s.ready -= sent;
      s.cash += sent * (r.sale + (stage.urgency && s.day <= 3 ? stage.urgency : 0));
      s.delivered += sent;
      s.score += sent * 25;
      if (s.delivered >= stage.target && (stage.kind !== "margin" || s.cash >= 35)) return win(s, "Xưởng đã giao đủ đơn và đạt chỉ tiêu vốn.");
      return update(s, "Đã giao thêm " + sent + " sản phẩm.");
    }
    if (action.id !== "next") return s;
    s.day++;
    s.actions = 0;
    s.time = 0;
    if (r.loss === 1 && s.ready) s.ready--;
    if (r.loss === 2 && s.cash > 0) s.cash--;
    if (s.day > stage.days) return lose(s, "Hết ca trước khi giao đủ đơn.");
    return update(s, "Sang ca mới. Giá nguyên liệu đã cập nhật.");
  }

  function describeWorkshop(s, game, stage) {
    const r = game.rules, price = r.basePrice + mod(s.day * 2 + r.loss, 3);
    return {
      summary: stage.objective + " " + s.message, touchControls: false, needsFrame: s.idle && s.raw >= r.need && s.actions < 2, columns: 3,
      stats: [["Vốn", s.cash], ["Ca", s.day + " / " + stage.days], ["Mẻ khả dụng", 2 - s.actions], ["Đã giao", s.delivered + " / " + stage.target]],
      actions: [cmd("buy", "Nhập 3 " + r.raw + " · " + (price * 3), "b", s.cash < price * 3 || s.raw > 12),
        cmd("make", "Chạy mẻ · " + r.need + " " + r.raw, "m", s.raw < r.need || s.actions >= 2),
        cmd("deliver", "Giao " + r.product, "g", !s.ready),
        cmd("install", s.idle ? "Đã hẹn giờ" : "Lắp hẹn giờ · 9", "h", s.idle || s.cash < 9), cmd("next", "Đóng ca", "n")],
      cells: [
        cell(0, "◫ " + s.raw, r.raw + " trong kho", "", false, true),
        cell(1, "◆ " + s.ready, r.product + " sẵn sàng", "accent", false, true),
        cell(2, "✓ " + s.delivered, "Tổng hàng đã giao", "good", false, true)
      ]
    };
  }

  function replayWorkshop(s, game, stage) {
    if (s.ready) return actionCommand("deliver");
    if (s.actions >= 2) return actionCommand("next");
    if (s.raw >= game.rules.need) return actionCommand("make");
    if (s.cash >= (game.rules.basePrice + mod(s.day * 2 + game.rules.loss, 3)) * 3) return actionCommand("buy");
    return actionCommand("next");
  }


  const buildingVariants = [
    ["garden", "roof", 0, 2], ["water", "garden", 2, 3], ["light", "garden", 3, 2], ["water", "roof", 4, 3],
    ["garden", "roof", 5, 3], ["light", "roof", 6, 2], ["roof", "garden", 7, 3], ["water", "light", 8, 2],
    ["garden", "water", 9, 2], ["roof", "light", 10, 3], ["water", "garden", 11, 2], ["light", "roof", 12, 3],
    ["water", "garden", 13, 2], ["light", "water", 14, 3], ["roof", "garden", 15, 2], ["garden", "water", 16, 3]
  ].map(([main, secondary, offset, minimum]) => ({ main, secondary, offset, minimum }));

  const buildings = {
    road: { title: "Lối đi", text: "═", cost: 1 },
    garden: { title: "Vườn", text: "♧", cost: 2 },
    water: { title: "Bồn nước", text: "≈", cost: 2 },
    light: { title: "Đèn", text: "☀", cost: 3 },
    roof: { title: "Mái", text: "⌂", cost: 2 }
  };

  function buildingStages(game) {
    return [
      ["Bản vẽ nhỏ", 5, 0, 0],
      ["Thi công nối dài", 6, 0, 1],
      ["Bổ sung công năng", 6, 1, 2],
      ["Nối khu có nền cấm", 7, 1, 3],
      ["Bàn giao hai dãy", 7, 2, 4]
    ].map(([title, width, extra, blocks], index) => ({
      title, width, height: 5, index, blocks, sites: game.rules.minimum + extra,
      objective: "Nối hai cổng và phục vụ " + (game.rules.minimum + extra) + " điểm. Đặt " + buildings[game.rules.main].title.toLowerCase() +
        " hoặc " + buildings[game.rules.secondary].title.toLowerCase() + " cạnh điểm đúng ký hiệu và cạnh lối đi.",
      hint: "Giữ một hành lang liên tục từ cổng trái đến cổng phải; nối công năng tới hành lang."
    }));
  }

  function createBuilding(game, stage, options) {
    const size = stage.width * stage.height, next = rng(hash(game.id) ^ Number(options.seed));
    const road = steps(stage.width, x => keyOf(x, 2, stage.width));
    const optionsX = steps(stage.width, i => i).filter(i => i > 0 && i < stage.width - 1);
    const anchorColumns = shuffle(optionsX, next);
    const footprints = [];
    for (let rank = 0; rank < optionsX.length; rank++) {
      for (let offset = 0; offset < 2; offset++) {
        const top = mod(offset + rank + game.rules.offset, 2) === 0;
        const x = anchorColumns[rank];
        footprints.push({ at: keyOf(x, top ? 0 : 4, stage.width), support: keyOf(x, top ? 1 : 3, stage.width) });
      }
    }
    const checks = footprints.slice(0, stage.sites).map((row, index) => ({
      ...row, need: (index + game.rules.offset) % 3 === 0 ? game.rules.secondary : game.rules.main
    }));
    const safe = new Set([...road, ...checks.flatMap(c => [c.at, c.support])]);
    const obstacles = shuffle(steps(size, i => i).filter(i => !safe.has(i)), next).slice(0, stage.blocks);
    const cells = Array(size).fill("");
    cells[road[0]] = cells[road.at(-1)] = "road";
    return {
      cells, checks, obstacles, entry: road[0], exit: road.at(-1), tool: "road",
      budget: stage.width + stage.sites * 3 + (options.difficulty === "easy" ? 9 : options.difficulty === "hard" ? 1 : 5),
      attempts: 0, message: "Từ cổng A, nối tới cổng B và tới các ký hiệu công năng."
    };
  }

  function buildingAudit(s, stage) {
    const walk = [s.entry], seen = new Set(walk);
    for (const index of walk) for (const to of near(index, stage.width, stage.height)) {
      if (s.cells[to] === "road" && !seen.has(to)) {
        seen.add(to);
        walk.push(to);
      }
    }
    const served = s.checks.filter(point => near(point.at, stage.width, stage.height).some(index =>
      s.cells[index] === point.need && near(index, stage.width, stage.height).some(to => seen.has(to))));
    return { linked: seen.has(s.exit), served: served.length };
  }

  function buildingStep(s, action, dt, game, stage) {
    if (action.type === "command") {
      if (action.id === "inspect") {
        const audit = buildingAudit(s, stage);
        s.attempts++;
        if (audit.linked && audit.served === s.checks.length) {
          s.score = stage.sites * 150 + s.budget * 10;
          return win(s, "Hai cổng và toàn bộ công năng đã kết nối.");
        }
        s.message = (audit.linked ? "Đã nối cổng." : "Cổng B chưa thông.") + " Đã phục vụ " + audit.served + " / " + s.checks.length + " điểm.";
        return s;
      }
      if (Object.hasOwn(buildings, action.id) || action.id === "erase") s.tool = action.id;
      return s;
    }
    if (action.type !== "cell" || !Number.isInteger(action.index)) return s;
    const i = action.index;
    if (i < 0 || i >= s.cells.length || s.obstacles.includes(i) || s.checks.some(c => c.at === i) || i === s.entry || i === s.exit) return s;
    if (s.tool === "erase") {
      if (s.cells[i]) s.budget += buildings[s.cells[i]].cost;
      s.cells[i] = "";
      return s;
    }
    const refund = s.cells[i] ? buildings[s.cells[i]].cost : 0, cost = buildings[s.tool].cost;
    if (s.budget + refund < cost) return update(s, "Vượt ngân sách. Xóa công trình cũ để thu hồi.");
    s.budget += refund - cost;
    s.cells[i] = s.tool;
    s.message = "Đã bố trí " + buildings[s.tool].title.toLowerCase() + ".";
    return s;
  }

  function describeBuilding(s, game, stage) {
    const audit = buildingAudit(s, stage);
    return {
      summary: stage.objective + " " + s.message, touchControls: false, columns: stage.width,
      actions: ["road", ...new Set([game.rules.main, game.rules.secondary])].map(id =>
        ({ ...cmd(id, buildings[id].title + " · " + buildings[id].cost, ""), pressed: s.tool === id }))
        .concat({ ...cmd("erase", "Dỡ công trình", "x"), pressed: s.tool === "erase" }, cmd("inspect", "Nghiệm thu", "n")),
      stats: [["Ngân sách", s.budget], ["Phục vụ", audit.served + " / " + s.checks.length], ["Đường", audit.linked ? "Đã nối" : "Chưa nối"]],
      cells: s.cells.map((kind, index) => {
        const check = s.checks.find(item => item.at === index);
        const obstacle = s.obstacles.includes(index), entry = s.entry === index, exit = s.exit === index;
        const text = entry ? "A" : exit ? "B" : check ? "→" + buildings[check.need].text : obstacle ? "▪" : kind ? buildings[kind].text : "·";
        const label = entry || exit ? "Cổng " + text : check ? "Điểm cần " + buildings[check.need].title :
          obstacle ? "Nền cấm xây" : kind ? buildings[kind].title : "Nền trống";
        return cell(index, text, "Ô " + (index + 1) + " · " + label, check ? "accent" : kind === "road" ? "good" : "", false, obstacle || entry || exit || !!check);
      })
    };
  }

  function replayBuilding(s, game, stage) {
    const first = steps(stage.width, x => keyOf(x, 2, stage.width)).find(index => s.cells[index] !== "road");
    if (first !== undefined) return s.tool === "road" ? actionCell(first) : actionCommand("road");
    const next = s.checks.find(check => s.cells[check.support] !== check.need);
    if (next) return s.tool === next.need ? actionCell(next.support) : actionCommand(next.need);
    return actionCommand("inspect");
  }

  const logicVariants = [
    [3, "cross", 1], [2, "opposite", 1], [2, "beam", 1], [3, "diagonal", 2],
    [3, "triangle", 1], [2, "diagonal", 1], [3, "mirror", 2], [3, "ladder", 1],
    [2, "column", 1], [3, "column", 2], [3, "beam", 2], [3, "jump", 1],
    [3, "opposite", 2], [3, "ring", 1], [2, "ring", 1], [3, "triangle", 2]
  ].map(([base, pattern, weight]) => ({ base, pattern, weight }));
  const patternLabel = {
    cross: "bốn ô kề thẳng", opposite: "ô đối diện qua tâm", beam: "hàng hoặc cột",
    diagonal: "các ô kề chéo", triangle: "hai ô trên nhánh dưới", mirror: "ô phản chiếu ngang và ô lệch",
    ladder: "ô trên, ô dưới và ô lệch ngang", column: "các ô cùng cột", jump: "các ô cách hai khoảng",
    ring: "vòng tám ô quanh bộ phát"
  };

  function logicOps(index, stage, rule) {
    const { width, height } = stage;
    const x = index % width, y = Math.floor(index / width);
    const offsets = {
      cross: [[1, 0], [-1, 0], [0, -1], [0, 1]],
      opposite: [[width - 1 - x * 2, height - 1 - y * 2]],
      beam: steps((index % 2 ? height : width), i => index % 2 ? [0, i - y] : [i - x, 0]),
      diagonal: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
      triangle: [[-1, 1], [1, 1]],
      mirror: [[width - 1 - x * 2, 0], [1, 1]],
      ladder: [[0, -1], [0, 1], [x % 2 ? 1 : -1, 0]],
      column: steps(height, i => [0, i - y]),
      jump: [[0, 2], [0, -2], [2, 0], [-2, 0]],
      ring: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    };
    const affected = offsets[rule.pattern].map(([dx, dy]) => [x + dx, y + dy])
      .filter(([cx, cy]) => cx >= 0 && cy >= 0 && cx < width && cy < height)
      .map(([cx, cy]) => keyOf(cx, cy, width)).filter(i => i !== index);
    return [[index, 1], ...[...new Set(affected)].map(to => [to, rule.weight])];
  }

  function logicStages(game) {
    return [
      ["Mốc hiệu chỉnh", 3, 3, "zero", 2],
      ["Hàng tín hiệu", 4, 3, "row", 4],
      ["Mạng xen kẽ", 4, 4, "checker", 6],
      ["Biên áp", 5, 4, "edge", 8],
      ["Bàn đồng bộ", 5, 5, "cross", 10]
    ].map(([title, width, height, target, scrambles], index) => ({
      title, width, height, target, index, scrambles,
      objective: "Đưa mọi ô về mức đích. Một lần bấm tác động ô đó và " + patternLabel[game.rules.pattern] + ".",
      hint: "Mỗi ô hiện mức hiện tại và mức đích. Quy luật lan xung ở phần cách chơi."
    }));
  }

  function createLogic(game, stage, options) {
    const r = game.rules, size = stage.width * stage.height, next = rng(hash(game.id) ^ Number(options.seed));
    const wanted = steps(size, index => {
      const x = index % stage.width, y = Math.floor(index / stage.width);
      if (stage.target === "row") return y % r.base;
      if (stage.target === "checker") return mod(x + y, r.base);
      if (stage.target === "edge") return x === 0 || y === 0 || x === stage.width - 1 || y === stage.height - 1 ? 1 : 0;
      if (stage.target === "cross") return x === Math.floor(stage.width / 2) || y === Math.floor(stage.height / 2) ? r.base - 1 : 0;
      return 0;
    });
    const tiles = wanted.slice();
    for (let i = 0; i < stage.scrambles; i++) {
      for (const [index, amount] of logicOps(next(size), stage, r)) tiles[index] = mod(tiles[index] + amount, r.base);
    }
    if (tiles.every((value, i) => value === wanted[i])) {
      for (const [index, amount] of logicOps(next(size), stage, r)) tiles[index] = mod(tiles[index] + amount, r.base);
    }
    return {
      tiles, wanted, remaining: size * (r.base - 1) + (options.difficulty === "hard" ? 2 : 8),
      message: "Bấm một ô để xem vùng truyền xung.", selected: -1
    };
  }

  function logicStep(s, action, dt, game, stage) {
    if (action.type !== "cell" || !Number.isInteger(action.index) || action.index < 0 || action.index >= s.tiles.length) return s;
    const r = game.rules;
    for (const [index, amount] of logicOps(action.index, stage, r)) s.tiles[index] = mod(s.tiles[index] + amount, r.base);
    s.selected = action.index;
    s.remaining--;
    const wrong = count(s.tiles, (value, i) => value !== s.wanted[i]);
    s.score = (s.tiles.length - wrong) * 30;
    if (!wrong) return win(s, "Mức hiện tại ở tất cả các ô khớp mục tiêu.");
    if (!s.remaining) return lose(s, "Hết xung để đồng bộ lưới.");
    return update(s, "Còn " + wrong + " ô cần chỉnh.");
  }

  function describeLogic(s, game, stage) {
    const r = game.rules;
    const affected = s.selected < 0 ? [] : logicOps(s.selected, stage, r).map(([i]) => i);
    return {
      summary: stage.objective + " " + s.message, touchControls: false, columns: stage.width,
      stats: [["Xung còn lại", s.remaining], ["Mức điều khiển", r.base], ["Khớp", count(s.tiles, (value, i) => value === s.wanted[i]) + " / " + s.tiles.length]],
      cells: s.tiles.map((value, index) => cell(index,
        value + "→" + s.wanted[index],
        "Ô " + (index + 1) + ", hiện tại " + value + ", đích " + s.wanted[index],
        value === s.wanted[index] ? "good" : affected.includes(index) ? "accent" : "", s.selected === index))
    };
  }

  function replayLogic(s, game, stage) {
    const r = game.rules, n = s.tiles.length;
    const matrix = steps(n, i => [...Array(n).fill(0), mod(s.wanted[i] - s.tiles[i], r.base)]);
    for (let j = 0; j < n; j++) for (const [i, value] of logicOps(j, stage, r)) matrix[i][j] = value;
    const pivots = [];
    for (let column = 0, row = 0; column < n && row < n; column++) {
      const position = matrix.findIndex((values, index) => index >= row && values[column] !== 0);
      if (position < 0) continue;
      [matrix[row], matrix[position]] = [matrix[position], matrix[row]];
      const inverse = matrix[row][column] === 1 ? 1 : 2;
      matrix[row] = matrix[row].map(value => mod(value * inverse, r.base));
      for (let k = 0; k < n; k++) if (k !== row && matrix[k][column]) {
        const factor = matrix[k][column];
        matrix[k] = matrix[k].map((value, index) => mod(value - factor * matrix[row][index], r.base));
      }
      pivots.push(column);
      row++;
    }
    const solved = matrix.slice(0, pivots.length).findIndex(values => values[n] !== 0);
    return actionCell(pivots[solved]);
  }


  const memoryPairs = [
    ["Chó/🐾 chó", "Mèo/🐾 mèo", "Vịt/Chân màng", "Gà/Ba ngón", "Ngựa/Vết móng", "Thỏ/Hai vệt dài", "Hươu/Móng chẻ"],
    ["1/9", "2/8", "3/7", "4/6", "5/năm", "0/10", "−1/11"],
    ["C/Đô", "D/Rê", "E/Mi", "F/Pha", "G/Son", "A/La", "B/Si"],
    ["1⁄2/0,5", "1⁄4/0,25", "3⁄4/0,75", "1⁄5/0,2", "3⁄5/0,6", "4⁄5/0,8", "1⁄8/0,125"],
    ["↑/Bắc", "↓/Nam", "←/Tây", "→/Đông", "↗/Đông Bắc", "↖/Tây Bắc", "↘/Đông Nam"],
    ["Đào/Tết xuân", "Mận/Sớm hè", "Vải/Nắng hè", "Cốm/Rằm thu", "Quýt/Cuối thu", "Cải/Rét đông", "Dâu/Cuối đông"],
    ["🟥/Đỏ", "🟧/Cam", "🟨/Vàng", "🟩/Lục", "🟦/Lam", "🟪/Tím", "⬜/Trắng"],
    ["☿/Thủy", "♀/Kim", "⊕/Địa", "♂/Hỏa", "♃/Mộc", "♄/Thổ", "♆/Hải"],
    ["H/Hiđrô", "O/Oxi", "C/Cacbon", "Fe/Sắt", "Ag/Bạc", "Au/Vàng", "Na/Natri"],
    ["↑/↓ quay 180°", "←/↑ quay 90°", "↘/↖ quay 180°", "⌜/⌟ quay 180°", "◤/◥ lật gương", "◢/◣ lật gương", "↗/↖ lật gương"],
    ["Mây/Cây", "Trăng/Băng", "Sóng/Bóng", "Sông/Đông", "Hoa/Qua", "Mưa/Xưa", "Đèn/Sen"],
    ["⏻/Nguồn", "⏏/Lấy đĩa", "▶/Phát", "⏸/Tạm dừng", "■/Dừng", "↻/Làm mới", "⚙/Cài đặt"],
    ["🕐/01:00", "🕑/02:00", "🕞/03:30", "🕓/04:00", "🕠/05:30", "🕕/06:00", "🕢/07:30"],
    ["Hạt bàng/Lá bản rộng", "Hạt dừa/Lá kép lông chim", "Hạt sen/Lá tròn nổi", "Hạt lúa/Lá dạng dải", "Hạt đậu/Lá chét ba", "Hạt thông/Lá hình kim", "Hạt ngô/Lá dài có bẹ"],
    ["Thiên Cầm/Lyr", "Thiên Nga/Cyg", "Thiên Ưng/Aql", "Thiên Yết/Sco", "Kim Ngưu/Tau", "Sư Tử/Leo", "Thiên Bình/Lib"],
    ["Cối/Nghiền", "Rây/Lọc bột", "Phới/Đánh", "Khay/Xếp bánh", "Cân/Đong khối lượng", "Dao/Cắt", "Kẹp/Gắp"]
  ];
  const memoryTopics = [
    "tên con vật và dạng dấu chân", "hai số có tổng bằng 10", "ký hiệu và tên nốt", "phân số và số thập phân tương đương",
    "mũi tên và hướng", "sản vật và mốc mùa trong bộ thẻ", "màu và tên", "ký hiệu và hành tinh",
    "ký hiệu và tên nguyên tố", "hướng và mô tả phép biến đổi", "hai từ hiệp vần", "biểu tượng với chức năng",
    "mặt đồng hồ và giờ số", "hạt giống và dạng lá", "tên và mã chòm sao", "dụng cụ và công việc"
  ];
  const memoryVariants = memoryPairs.map((pairs, index) => ({ topic: memoryTopics[index], pairs, mistakes: 3 + index % 3 }));

  function memoryStages(game) {
    return [
      ["Mở hộp thẻ", 3, 3, 1],
      ["Dãy thứ hai", 4, 4, 1],
      ["Nhớ không xem", 5, 5, 0],
      ["Tủ nhiều ngăn", 6, 4, 0],
      ["Thử thách hồi tưởng", 7, 5, 0]
    ].map(([title, goal, width, previews], index) => ({
      title, goal, width, previews, index,
      objective: "Nhớ vị trí và tìm " + goal + " cặp " + game.rules.topic + ".",
      hint: "Cặp phù hợp dùng chung quy tắc đã nêu. Khi sai, chú ý vị trí trước khi che bài."
    }));
  }

  function createMemory(game, stage, options) {
    const next = rng(hash(game.id) ^ Number(options.seed) ^ stage.goal);
    const deck = shuffle(game.rules.pairs, next).slice(0, stage.goal).flatMap((pair, pairId) =>
      pair.split("/").map((text, side) => ({ text, pairId, side, locked: false })));
    return {
      deck: shuffle(deck, next), opened: [], matched: 0, slips: 0, previews: stage.previews, peek: false,
      maxSlips: game.rules.mistakes + (options.difficulty === "easy" ? 4 : options.difficulty === "hard" ? 0 : 2),
      message: "Lật hai thẻ để kiểm tra."
    };
  }

  function memoryStep(s, action, dt, game, stage) {
    if (action.type === "command" && action.id === "peek" && s.previews && !s.peek && !s.opened.length) {
      s.previews--;
      s.peek = true;
      return update(s, "Quan sát vị trí rồi chọn Úp bài.");
    }
    if (action.type === "command" && action.id === "hide") {
      s.peek = false;
      s.opened = [];
      return s;
    }
    if (action.type !== "cell" || s.peek || !s.deck[action.index] || s.deck[action.index].locked ||
        s.opened.length >= 2 || s.opened.includes(action.index)) return s;
    s.opened.push(action.index);
    if (s.opened.length === 1) return update(s, "Lật thẻ thứ hai để đối chiếu.");
    const [one, two] = s.opened.map(i => s.deck[i]);
    if (one.pairId === two.pairId) {
      one.locked = two.locked = true;
      s.opened = [];
      s.matched++;
      s.score += 110;
      if (s.matched === stage.goal) return win(s, "Tất cả cặp đã được ghép.");
      return update(s, "Đúng một cặp. Tiếp tục tìm cặp khác.");
    }
    s.slips++;
    if (s.slips >= s.maxSlips) return lose(s, "Đã hết lượt ghép sai.");
    return update(s, "Hai thẻ khác cặp. Quan sát rồi úp lại.");
  }

  function describeMemory(s, game, stage) {
    return {
      summary: stage.objective + " " + s.message, touchControls: false, columns: stage.width,
      stats: [["Cặp đúng", s.matched + " / " + stage.goal], ["Sai còn được phép", s.maxSlips - s.slips]],
      actions: s.peek || s.opened.length >= 2 ? [cmd("hide", "Úp bài", "h")] : [cmd("peek", "Nhìn trước", "v", !s.previews || s.opened.length > 0)],
      cells: s.deck.map((tile, i) => {
        const visible = tile.locked || s.opened.includes(i) || s.peek;
        return cell(i, visible ? tile.text : "◆",
          "Thẻ " + (i + 1) + (visible ? ", " + tile.text : ", đang úp"),
          tile.locked ? "good" : visible ? "accent" : "", s.opened.includes(i), tile.locked || s.peek || s.opened.length === 2);
      })
    };
  }

  function replayMemory(s) {
    if (s.peek || s.opened.length === 2) return actionCommand("hide");
    if (s.opened.length === 0) return actionCell(s.deck.findIndex(tile => !tile.locked));
    const first = s.opened[0];
    return actionCell(s.deck.findIndex((tile, i) => i !== first && !tile.locked && tile.pairId === s.deck[first].pairId));
  }

  const boardVariants = [
    ["orthogonal", 2, 2, 0], ["diagonal", 3, 1, 1], ["pair", 2, 3, 2], ["territory", 3, 1, 3],
    ["territory", 2, 3, 4], ["line", 3, 2, 5], ["diagonal", 2, 3, 6], ["corner", 3, 2, 7],
    ["pair", 3, 3, 8], ["line", 2, 1, 9], ["diagonal", 3, 3, 10], ["territory", 4, 1, 11],
    ["pair", 2, 2, 12], ["line", 4, 2, 13], ["corner", 2, 3, 14], ["orthogonal", 3, 2, 15]
  ].map(([shape, required, prize, offset]) => ({ shape, required, prize, offset }));

  const boardShapes = {
    orthogonal: "quân kề theo trục ngang dọc", diagonal: "quân kề theo đường chéo",
    pair: "quân kề ô có dấu", territory: "quân tiếp giáp nhiều hàng", line: "nối liền một hàng", corner: "quân kề vùng biên"
  };

  function boardStages(game) {
    return [
      ["Đấu cục nhỏ", 4, 4, 4],
      ["Thêm ô điểm", 5, 4, 6],
      ["Đấu hành lang", 5, 5, 7],
      ["Giữ thế giữa bàn", 6, 5, 8],
      ["Trận quyết định", 6, 6, 9]
    ].map(([title, width, height, turns], index) => ({
      title, width, height, turns, index,
      direct: steps(width * height, i => near(i, width, height)),
      diagonal: steps(width * height, i => near(i, width, height, true).filter(j => !near(i, width, height).includes(j))),
      objective: "Ghi nhiều điểm hơn máy sau " + turns + " lượt. Thưởng cho " + boardShapes[game.rules.shape] + ".",
      hint: "Mỗi quân có điểm của ô. Quan sát ô thưởng và cụm của hai phía trước khi đặt."
    }));
  }

  // Keep authored layouts repeatable across tries and device saves.
  const boardLayouts = [
    [109, 432, 103, 214, 957],
    [956, 1115, 42, 721, 352],
    [83, 186, 845, 428, 379],
    [214, 1065, 1436, 1019, 434],
    [277, 1180, 307, 142, 1021],
    [1440, 1143, 1090, 1301, 364],
    [247, 1090, 449, 672, 687],
    [822, 473, 308, 499, 786],
    [1173, 1064, 107, 1166, 1093],
    [632, 543, 1214, 281, 532],
    [1055, 498, 625, 316, 1027],
    [934, 333, 960, 275, 1186],
    [1361, 44, 667, 1378, 353],
    [788, 1095, 1362, 645, 1184],
    [1407, 490, 485, 796, 239],
    [1282, 1281, 820, 655, 1138]
  ];

  function createBoard(game, stage) {
    const layout = boardLayouts[game.rules.offset][stage.index];
    const next = rng(hash(game.id) ^ layout), size = stage.width * stage.height;
    const tiles = steps(size, index => 1 + mod(next(5) + game.rules.offset + index * 3, 5));
    const banned = shuffle(steps(size, index => index).filter(index => index > 0 && index < size - 1), next).slice(0, stage.index);
    const pieces = Array(size).fill(0);
    pieces[0] = 1;
    pieces[size - 1] = -1;
    return { tiles, banned, pieces, round: 0, last: -1, opponent: -1, message: "Bạn cầm quân ●; máy cầm quân ▲." };
  }

  function boardBonus(s, side, game, stage) {
    const r = game.rules;
    let points = 0;
    for (let i = 0; i < s.pieces.length; i++) {
      if (s.pieces[i] !== side) continue;
      points += s.tiles[i];
      const x = i % stage.width, y = Math.floor(i / stage.width);
      const neighbors = r.shape === "diagonal" ? stage.diagonal[i] : stage.direct[i];
      const allies = count(neighbors, index => s.pieces[index] === side);
      if (r.shape === "pair" && s.tiles[i] >= r.required && allies) points += r.prize;
      else if (r.shape === "territory" && new Set(neighbors.filter(index => s.pieces[index] === side).map(index => Math.floor(index / stage.width))).size >= 2) points += r.prize + 1;
      else if (r.shape === "corner" && (x === 0 || y === 0 || x === stage.width - 1 || y === stage.height - 1) && allies) points += r.prize + 1;
      else if (r.shape === "line") {
        let horizontal = 1, vertical = 1;
        while (x + horizontal < stage.width && s.pieces[i + horizontal] === side) horizontal++;
        while (y + vertical < stage.height && s.pieces[i + vertical * stage.width] === side) vertical++;
        if (horizontal >= r.required || vertical >= r.required) points += r.prize + 2;
      } else if (["orthogonal", "diagonal"].includes(r.shape) && allies >= r.required - 1) points += r.prize + 1;
    }
    return points;
  }

  const freeBoard = s => steps(s.pieces.length, i => i).filter(i => !s.pieces[i] && !s.banned.includes(i));

  function guessBoard(s, side, game, stage, options = freeBoard(s)) {
    return options.map(index => {
      const trial = { ...s, pieces: s.pieces.slice() };
      trial.pieces[index] = side;
      const adjacency = count(stage.direct[index], i => s.pieces[i] === side);
      return { index, value: boardBonus(trial, side, game, stage) + adjacency * .22 };
    }).sort((a, b) => b.value - a.value || a.index - b.index);
  }

  function boardStep(s, action, dt, game, stage) {
    if (action.type !== "cell" || !freeBoard(s).includes(action.index)) return s;
    s.pieces[action.index] = 1;
    s.last = action.index;
    s.round++;
    const legal = freeBoard(s);
    if (legal.length) {
      const sorted = guessBoard(s, -1, game, stage, legal);
      const slot = s.difficulty === "hard" ? 0 : mod(game.rules.offset + s.round, Math.min(s.difficulty === "easy" ? 4 : 3, sorted.length));
      s.opponent = sorted[slot].index;
      s.pieces[s.opponent] = -1;
    }
    const player = boardBonus(s, 1, game, stage), machine = boardBonus(s, -1, game, stage);
    s.score = player * 22;
    if (s.round >= stage.turns || freeBoard(s).length === 0) {
      if (player > machine) return win(s, "Bạn có nhiều điểm hơn máy.");
      if (player < machine) return lose(s, "Máy giành được nhiều điểm hơn.");
      s.result = "draw";
      return win(s, "Hai bên hòa điểm.");
    }
    return update(s, "Đã đặt quân ở ô " + (s.last + 1) + "; máy chọn ô " + (s.opponent + 1) + ".");
  }

  function describeBoard(s, game, stage) {
    return {
      summary: stage.objective + " " + s.message, touchControls: false, columns: stage.width,
      stats: [["Điểm bạn", boardBonus(s, 1, game, stage)], ["Điểm máy", boardBonus(s, -1, game, stage)], ["Lượt", s.round + " / " + stage.turns]],
      cells: s.tiles.map((point, index) => {
        const side = s.pieces[index], blocked = s.banned.includes(index);
        const name = side === 1 ? "quân bạn" : side === -1 ? "quân máy" : blocked ? "ô cấm đặt" : "trống";
        return cell(index, side === 1 ? "●" : side === -1 ? "▲" : blocked ? "▪" : String(point),
          "Ô " + (index + 1) + ", " + name + ", " + point + " điểm",
          side === 1 ? "good" : side === -1 ? "danger" : point >= 4 ? "accent" : "", s.last === index, !!side || blocked);
      })
    };
  }

  const boardPlans = new Map();
  function boardKey(s) {
    return s.id + "/" + s.level + "/" + s.difficulty + "/" + s.tiles.join("") + "/" + s.banned.join(",") + "/" + s.pieces.join(",");
  }

  function replayBoard(s, game, stage) {
    const key = boardKey(s), cached = boardPlans.get(key);
    if (cached !== undefined) return actionCell(cached);

    let beam = [{ state: s, path: [], rank: 0 }];
    while (beam.some(candidate => candidate.state.status === "playing")) {
      const branches = [];
      for (const candidate of beam) {
        const current = candidate.state;
        if (current.status !== "playing") {
          branches.push(candidate);
          continue;
        }
        for (const move of guessBoard(current, 1, game, stage).slice(0, 12)) {
          const next = { ...current, pieces: current.pieces.slice() };
          boardStep(next, actionCell(move.index), 0, game, stage);
          const won = next.status === "won" && next.result !== "draw", lost = next.status === "lost";
          const difference = boardBonus(next, 1, game, stage) - boardBonus(next, -1, game, stage);
          branches.push({
            state: next, path: [...candidate.path, [boardKey(current), move.index]],
            rank: difference * 7 + move.value + (won ? 10000 : lost ? -10000 : 0)
          });
        }
      }
      beam = branches.sort((a, b) => b.rank - a.rank).slice(0, 18);
      if (!beam.length) return null;
    }
    for (const [position, move] of beam[0].path) {
      boardPlans.set(position, move);
      if (boardPlans.size > 512) boardPlans.delete(boardPlans.keys().next().value);
    }
    return actionCell(beam[0].path[0]?.[1]);
  }


  const deckVariants = [
    ["cargo", 3, 2, 2, 0], ["build", 3, 2, 3, 1], ["guard", 2, 3, 2, 2], ["build", 3, 1, 2, 3],
    ["cargo", 4, 2, 3, 4], ["combo", 3, 2, 3, 5], ["draft", 3, 2, 2, 6], ["guard", 3, 1, 3, 7],
    ["guard", 2, 4, 3, 8], ["combo", 2, 2, 3, 9], ["draft", 3, 2, 3, 10], ["guard", 4, 2, 3, 11],
    ["build", 4, 2, 2, 12], ["combo", 3, 3, 2, 13], ["draft", 4, 3, 3, 14], ["cargo", 4, 3, 3, 15]
  ].map(([objective, drive, guard, harm, offset]) => ({ objective, drive, guard, harm, offset }));

  const cardNames = {
    drive: [{ title: "Tiến việc", energy: 2 }, "▲"],
    guard: [{ title: "Dựng chắn", energy: 1 }, "◇"],
    gather: [{ title: "Gom vật tư", energy: 1 }, "▦"],
    rest: [{ title: "Nghỉ nhanh", energy: 1 }, "+"],
    spark: [{ title: "Nạp nhịp", energy: 0 }, "✦"],
    echo: [{ title: "Đổi nhịp", energy: 1 }, "↺"],
    master: [{ title: "Bản kế hoạch lớn", energy: 2 }, "✧"]
  };
  const deckGoal = {
    cargo: "và gom đủ vật tư",
    build: "và giữ trụ nguyên vẹn",
    guard: "và chặn đủ lượt hao tổn",
    combo: "và dùng đủ chuỗi tăng lực",
    draft: "và mua ít nhất một thẻ"
  };

  function deckStages(game) {
    return [
      ["Chốt đầu", 11, 2, 1, 8],
      ["Đổi nhịp", 14, 3, 1, 8],
      ["Mua thẻ giữa phiên", 17, 4, 2, 9],
      ["Chống hao mòn", 20, 4, 2, 10],
      ["Hợp đồng cuối", 23, 5, 3, 11]
    ].map(([title, target, stock, secondary, maxRounds], index) => ({
      title, target, stock, secondary, maxRounds, index,
      objective: "Đạt " + target + " tiến độ " + deckGoal[game.rules.objective] + " trước vòng " + maxRounds + ".",
      hint: "Thẻ cần năng lượng. Đọc mức hao dự báo trước khi kết vòng để chọn chắn hoặc hồi."
    }));
  }

  function createDeck(game, stage, options) {
    const next = rng(hash(game.id) ^ Number(options.seed) ^ stage.index);
    const tail = shuffle(["drive", "rest", "gather", "guard", "spark", "drive", "guard", "echo", "drive"], next);
    return {
      hand: ["drive", "guard", "gather", "spark", "drive"],
      pile: tail, discard: [], turn: 1, energy: 5, hp: options.difficulty === "hard" ? 10 : 14,
      shield: 0, progress: 0, stock: 1, bonuses: 0, guards: 0, drafts: 0,
      chain: false, message: "Chọn lá bài để thực hiện ngay. Điều kiện phụ được ghi trong mục tiêu."
    };
  }

  function threat(s, game, stage) {
    return Math.max(1, game.rules.harm + mod(s.turn + game.rules.offset, 3) + Math.floor(stage.index / 2) - 1);
  }

  function cardCondition(s, game, stage) {
    if (s.progress < stage.target) return false;
    switch (game.rules.objective) {
      case "cargo": return s.stock >= stage.stock;
      case "build": return s.hp >= 5;
      case "guard": return s.guards >= stage.secondary;
      case "combo": return s.bonuses >= stage.secondary;
      case "draft": return s.drafts > 0;
      default: return false;
    }
  }

  function deckStep(s, action, dt, game, stage) {
    if (action.type === "cell") {
      const id = s.hand[action.index];
      if (!id || s.energy < cardNames[id][0].energy) return s;
      s.energy -= cardNames[id][0].energy;
      s.hand.splice(action.index, 1);
      s.discard.push(id);
      if (id === "drive" || id === "master") {
        const gained = game.rules.drive + (id === "master" ? 2 : 0) + (s.chain ? 1 : 0);
        s.progress += gained;
        s.score += gained * 24;
        if (s.chain) s.bonuses++;
        s.chain = false;
      } else if (id === "gather") s.stock += 2 + game.rules.offset % 2;
      else if (id === "guard") s.shield += game.rules.guard + 1;
      else if (id === "rest") s.hp = Math.min(15, s.hp + 4);
      else if (id === "spark") {
        s.energy = Math.min(6, s.energy + 2);
        s.chain = true;
      } else if (id === "echo") {
        s.chain = true;
        s.stock++;
      }
      s.message = "Đã dùng " + cardNames[id][0].title.toLowerCase() + ".";
    } else if (action.type === "command" && action.id === "buy" && s.stock >= 2 && s.drafts < 2) {
      s.stock -= 2;
      s.drafts++;
      s.hand.push("master");
      s.message = "Đã thêm một lá tiến độ mạnh vào bộ bài.";
    } else if (action.type === "command" && action.id === "close") {
      const hit = threat(s, game, stage), absorbed = Math.min(hit, s.shield);
      if (absorbed >= 2) s.guards++;
      s.hp -= hit - absorbed;
      if (s.hp <= 0) return lose(s, "Cạn sức bền trước khi hoàn thành.");
      s.turn++;
      if (s.turn > stage.maxRounds) return lose(s, "Hết vòng để hoàn tất hợp đồng.");
      s.shield = 0;
      s.chain = false;
      s.energy = 5;
      s.discard.push(...s.hand);
      const hand = [];
      for (let i = 0; i < 5; i++) {
        if (!s.pile.length) s.pile = s.discard.splice(0);
        if (s.pile.length) hand.push(s.pile.shift());
      }
      s.hand = hand;
      if (!s.hand.includes("drive") && !s.hand.includes("master")) {
        const reserve = s.pile.indexOf("drive"), spent = s.discard.indexOf("drive");
        if (reserve >= 0) s.hand.push(s.pile.splice(reserve, 1)[0]);
        else if (spent >= 0) s.hand.push(s.discard.splice(spent, 1)[0]);
      }
      s.message = "Vòng mới. Chặn được " + absorbed + " điểm hao ở vòng trước.";
    }
    return cardCondition(s, game, stage) ? win(s, "Tiến độ và mục tiêu phụ đều đã đạt.") : s;
  }

  function describeDeck(s, game, stage) {
    return {
      summary: stage.objective + " " + s.message, touchControls: false, columns: 3, needsFrame: false,
      stats: [["Tiến độ", s.progress + " / " + stage.target], ["Năng lượng", s.energy], ["Sức bền", s.hp], ["Chắn", s.shield],
        ["Hao dự báo", threat(s, game, stage)], ["Vật tư", s.stock], ["Chuỗi", s.bonuses], ["Vòng", s.turn]],
      actions: [cmd("buy", "Mua kế hoạch · 2 vật tư", "b", s.stock < 2 || s.drafts >= 2), cmd("close", "Kết vòng", "n")],
      cells: s.hand.map((id, i) => {
        const [data, glyph] = cardNames[id];
        return cell(i, glyph + " " + data.title, data.title + ", " + data.energy + " năng lượng",
          data.energy > s.energy ? "" : "accent", false, data.energy > s.energy);
      })
    };
  }

  function replayDeck(s, game, stage) {
    const can = id => s.hand.findIndex((card, i) => card === id && s.energy >= cardNames[card][0].energy);
    const play = id => actionCell(can(id));
    const required = game.rules.objective;
    if (can("spark") >= 0 && s.energy < 6) return play("spark");
    if (required === "draft" && !s.drafts && s.stock >= 2) return actionCommand("buy");
    if (s.shield < Math.min(2, threat(s, game, stage)) && can("guard") >= 0) return play("guard");
    const danger = s.hp - Math.max(0, threat(s, game, stage) - s.shield);
    if (can("rest") >= 0 && danger <= 8) return play("rest");
    if (can("guard") >= 0 && danger <= 6 && threat(s, game, stage) > s.shield) return play("guard");
    if (required === "cargo" && s.stock < stage.stock && can("gather") >= 0) return play("gather");
    if (required === "draft" && !s.drafts && can("gather") >= 0) return play("gather");
    if (required === "combo" && s.bonuses < stage.secondary && !s.chain && can("echo") >= 0) return play("echo");
    if (can("master") >= 0) return play("master");
    if (can("drive") >= 0) return play("drive");
    return actionCommand("close");
  }

  const groups = [
    {
      number: 9, label: "Chiến thuật theo lượt", model: "strategy", theme: "alpine", art: "tactical-grid", duration: "3–8 phút",
      controls: "Chọn ô kề hợp lệ. Đi qua mốc theo số rồi đến cờ. Đọc đá chắn và ô nguy hiểm trên lưới.",
      stages: tacticalStages, create: createTactical, step: tacticalStep, describe: describeTactical, draw: noop, replay: replayTactical,
      games: makeDesigns(9, tacticalVariants, r => [
        "Đi theo ô " + (r.diagonal ? "kề và chéo" : "kề ngang dọc") + ", " + r.task.toLowerCase() + " theo thứ tự.",
        "Chọn đường vòng hoặc chịu " + r.cost + " hao sức ở ô " + riskLabel[r.risk] + (r.camp ? "; giữ lần dựng trại cho lúc cần." : "."),
        "Đạt đủ " + r.stops + " mốc, tới cờ và còn thể lực.",
        r.risk === "light" ? "Bị phát hiện ba lần hoặc hết lượt." : "Cạn thể lực hoặc vượt ngân sách lượt.",
        "Tuyến " + r.task.toLowerCase() + " có " + r.stops + " mốc tuần tự, chi phí địa hình " + r.cost + " và " + (r.diagonal ? "đường chéo." : "lối ngang dọc.")
      ])
    },
    {
      number: 10, label: "Chiến thuật thời gian thực", model: "strategy", theme: "city", art: "network", realtime: true, duration: "3–8 phút",
      controls: "Chọn trạm mình rồi trạm kề. Dự bị tăng quân nhanh. Cả hai bên sản xuất và máy mở rộng theo nhịp thời gian.",
      stages: networkStages, create: createNetwork, step: networkStep, describe: describeNetwork, draw: noop, replay: replayNetwork,
      games: makeDesigns(10, networkVariants, r => [
        "Chọn trạm, gửi một phần quân, chờ sản xuất và giữ tuyến.",
        "Gọi dự bị sớm hay tiết kiệm cho vị trí buộc phải giữ; sản xuất nền " + r.production + ".",
        "Hoàn thành yêu cầu " + networkName[r.goal] + ".",
        "Mất trạm hành dinh hoặc hết 45 nhịp sản xuất.",
        "Nút có sản lượng và điểm mục tiêu khác nhau; luật " + networkName[r.goal] + " áp dụng cùng trận phản công."
      ])
    },
    {
      number: 11, label: "Thủ thành", model: "strategy", theme: "river", art: "defense-grid", realtime: true, duration: "4–9 phút",
      controls: "Chọn loại tháp rồi bấm một chỗ trong làn. Bấm tháp để nâng cấp. Chọn Mở đợt, theo dõi vật thể tới cổng.",
      stages: towerStages, create: createTowers, step: towerStep, describe: describeTowers, draw: noop, replay: replayTowers,
      games: makeDesigns(11, towerVariants, r => [
        "Bố trí tia, sương hoặc lan trước đợt; xem đường địch rồi đầu tư tiếp.",
        "Chia ngân sách cho " + r.lanes + " làn theo áp lực từng đợt và sức bền cổng.",
        "Giữ cổng qua mọi đợt thực của mô phỏng.",
        "Số vật thể tràn qua làm cổng hết sức bền.",
        "Đợt " + ({ split: "đổi làn giữa tuyến", fast: "tăng tốc", armor: "địch cứng giáp", mixed: "trộn nhanh và nặng" }[r.pressure]) +
          " tạo lát cắt phòng thủ riêng; cần cân nhắc " + r.reserve + " ngân sách dự trữ."
      ])
    },
    {
      number: 12, label: "Quản lý, kinh doanh và idle", model: "creative", theme: "cafe", art: "workshop-ledger", modeCount: 3, realtime: true, input: "pointer", boardNavigation: false, duration: "3–7 phút",
      controls: "Xem giá, nhập nguyên liệu, chạy tối đa hai mẻ trong ca rồi giao trước khi đóng ca. Lắp hẹn giờ để máy tự chạy mẻ khi đủ nguyên liệu.",
      stages: workshopStages, create: createWorkshop, step: workshopStep, describe: describeWorkshop, draw: noop, replay: replayWorkshop,
      games: makeDesigns(12, workshopVariants, r => [
        "Mua " + r.raw + ", chạy mẻ " + r.batch + " " + r.product + " và giao hàng.",
        "Cân giá trong ngày với " + (r.loss === 1 ? "hao kho khi qua ca." : r.loss === 2 ? "chi phí vốn theo ca." : "giới hạn mẻ và hạn đơn."),
        "Đạt lượng giao và chỉ tiêu vốn của chế độ đang chơi.",
        "Đến ngày kết thúc khi còn thiếu hàng hoặc vốn mục tiêu.",
        "Công suất mẻ, giá bán và " + (r.loss === 1 ? "hao hụt hàng lưu." : r.loss === 2 ? "phí vốn thực." : "hạn giao theo ca.")
      ])
    },
    {
      number: 13, label: "Xây dựng và sandbox", model: "creative", theme: "garden", art: "district-plan", duration: "4–10 phút",
      controls: "Chọn Lối đi hoặc công trình rồi chọn ô. Dỡ để thu lại ngân sách. Bấm Nghiệm thu để mô phỏng kết nối.",
      stages: buildingStages, create: createBuilding, step: buildingStep, describe: describeBuilding, draw: noop, replay: replayBuilding,
      games: makeDesigns(13, buildingVariants, r => [
        "Đặt nhà, công năng và lối đi theo bản đồ rồi kiểm tra kết nối.",
        "Chọn lộ trình ít ô và chừa chỗ cạnh cổng cho " + buildings[r.main].title.toLowerCase() + ".",
        "Thông hai cổng và mọi điểm công năng có đường đến.",
        "Chưa đạt nghiệm thu nếu thiếu đường hoặc công năng; có thể dỡ để chỉnh.",
        "Hạ tầng kết nối liên tục kèm " + buildings[r.main].title.toLowerCase() + " / " + buildings[r.secondary].title.toLowerCase() +
          ", có điểm kết nối, ngân sách và nền cấm xây."
      ])
    },
    {
      number: 14, label: "Giải đố logic và vật lý", model: "puzzle", theme: "workshop", art: "pulse-circuit", duration: "4–10 phút",
      controls: "Bấm ô để phát xung. Số bên trái là hiện tại, bên phải là mức đích. Chuỗi xung có tác động nối tiếp theo thiết bị.",
      stages: logicStages, create: createLogic, step: logicStep, describe: describeLogic, draw: noop, replay: replayLogic,
      games: makeDesigns(14, logicVariants, r => [
        "Bấm lượt xung để đổi mức ở ô đã chọn cùng " + patternLabel[r.pattern] + ".",
        "Chọn bộ phát ghép " + r.base + " mức; mỗi ô kề đổi " + r.weight + " nấc.",
        "Toàn bộ " + r.base + " mức trên lưới khớp mẫu đích.",
        "Hết số xung mà ô vẫn khác mức đích.",
        "Đích có nhiều mẫu. Mạch tác động " + patternLabel[r.pattern] + " với trọng số " + r.weight + " trong " + r.base + " mức."
      ])
    },
    {
      number: 16, label: "Ghép hình, trí nhớ và quan sát", model: "puzzle", theme: "temple", art: "memory-cards", duration: "2–6 phút",
      controls: "Lật hai thẻ liên quan theo luật ghi ở mục tiêu. Nếu sai, đọc hai vị trí rồi úp lại. Một số màn có nút nhìn trước.",
      stages: memoryStages, create: createMemory, step: memoryStep, describe: describeMemory, draw: noop, replay: replayMemory,
      games: makeDesigns(16, memoryVariants, r => [
        "Ghi vị trí thẻ rồi ghép " + r.topic + ".",
        "Nhớ đồng thời hai dạng thông tin và dành lượt sai cho cặp khó.",
        "Ghép hết cặp liên quan trong ngân sách lượt sai.",
        "Đủ số lượt ghép sai quy định.",
        "Tổ hợp không dùng hai mặt giống hệt; luật ghép theo " + r.topic + "."
      ])
    },
    {
      number: 17, label: "Cờ và trò chơi bàn", model: "board", theme: "stadium", art: "territory-board", duration: "3–8 phút",
      controls: "Bạn đặt quân ● ở ô trống có điểm. Máy trả lời bằng ▲. Mỗi bàn giữ nguyên thế xuất phát để bạn thử lại chiến thuật khác.",
      stages: boardStages, create: createBoard, step: boardStep, describe: describeBoard, draw: noop, replay: replayBoard,
      games: makeDesigns(17, boardVariants, r => [
        "Đặt quân lần lượt với máy để lấy điểm ô và thưởng " + boardShapes[r.shape] + ".",
        "Chọn ô điểm cao ngay hoặc tạo cụm có thêm " + r.prize + " điểm thưởng.",
        "Ghi nhiều điểm hơn máy khi chốt đủ lượt hoặc đầy bàn.",
        "Máy nhiều điểm hơn. Bằng điểm kết thúc hòa.",
        "Đấu điểm theo " + boardShapes[r.shape] + " và giá trị từng ô, thay đổi số điều kiện để nhận thưởng."
      ])
    },
    {
      number: 18, label: "Thẻ bài và xây bộ bài", model: "strategy", theme: "solar", art: "deck-cards", duration: "3–8 phút",
      controls: "Chọn lá hợp lệ để dùng và để dành năng lượng. Có thể mua thẻ kế hoạch bằng vật tư. Chọn Kết vòng khi đã đủ chắn.",
      stages: deckStages, create: createDeck, step: deckStep, describe: describeDeck, draw: noop, replay: replayDeck,
      games: makeDesigns(18, deckVariants, r => [
        "Chơi thẻ theo năng lượng, thêm thẻ kế hoạch và kết vòng để đổi tay bài.",
        "Bỏ một lượt tiến độ nếu cần chắn hao sắp tới hoặc gom vật tư mua thẻ.",
        "Đạt tiến độ " + deckGoal[r.objective] + ".",
        "Hết sức bền hoặc quá số vòng quy định.",
        "Hao dự báo biến đổi theo vòng; bộ bài cần đạt tiến độ " + deckGoal[r.objective] + "."
      ])
    }
  ];

  const api = A.pack("atlas-strategy", groups);
  scope.HHAllGameAtlasStrategy = api;
  if (typeof module === "object" && module.exports) module.exports = api;

})(typeof globalThis !== "undefined" ? globalThis : this);
