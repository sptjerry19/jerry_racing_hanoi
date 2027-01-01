# VĐ3 Racing

Game lái xe trên Vành đai 3 Hà Nội, chạy trên trình duyệt PC (Three.js, TypeScript, Vite).
Hiện là **bản lái thử** từ đầu bắc cầu Thăng Long, qua Phạm Văn Đồng, Mai Dịch, Nguyễn Trãi, Linh Đàm, Pháp Vân tới cuối cầu Thanh Trì (29 km), dựng từ dữ liệu OpenStreetMap. Kế hoạch bản đồ: [docs/VD3-Ha-Noi-Plan.md](docs/VD3-Ha-Noi-Plan.md).

## Chạy

```bash
npm install
npm run dev        # http://localhost:5191
```

Mở game là vào màn hình chính: chọn xe, đường, điểm xuất phát, thời tiết, nhạc và các cài đặt, rồi bấm **Lái xe** hoặc **Đi ngắm cảnh**.

| Phím | Việc |
|---|---|
| W A S D / mũi tên | Ga, phanh (giữ khi đã dừng để lùi), đánh lái |
| Space | Phanh tay |
| Di chuột, lăn chuột | Nhìn quanh (không cần giữ nút), gần / xa |
| Esc hoặc G | Tạm dừng, mở bảng chọn |
| O, I | Đổi thời tiết, tua tới buổi kế tiếp (bình minh, ban ngày, hoàng hôn, ban đêm) |
| K, `,` `.` | Phát / dừng nhạc, bài trước / bài sau |
| P | Tự lái ngắm cảnh; W / S đổi tốc độ, C đổi góc quay, A / D / Space để cầm lái |
| N | Ẩn / hiện tên địa danh |
| T | Bật / tắt hỗ trợ giữ lái |
| C, B | Đổi góc nhìn, nhìn sau |
| Q | Đổi chất lượng hình: thấp, vừa, cao |
| V | Đổi xe Porsche / Lamborghini |
| R, L | Đặt lại xe, đổi tầng |
| M, H | Tắt tiếng, bảng phím |

Chuyển sang cửa sổ hay tab khác (Alt+Tab) thì game và nhạc vẫn chạy: xe đang chạy sẽ tự lái tiếp, tối đa 100 km/h, tránh xe khác, cho tới khi bạn quay lại và bấm một phím lái. Muốn dừng hẳn thì bấm Esc trước khi rời đi.

Tay cầm (chưa thử trên máy thật): RT ga, LT phanh, cần phải xoay camera, A phanh tay, Y góc nhìn, B đặt lại, X đổi xe, LB thời tiết, RB bài sau, Start mở bảng chọn.

## Nhạc

Bỏ file mp3 (hoặc m4a, aac, ogg, opus, wav, flac) vào `public/music`. Tên bài lấy từ tên file, số thứ tự ở đầu như "03 - " được bỏ đi. Khi chạy `npm run dev`, bài mới hiện ra ngay ở lần mở mục Nhạc, bấm bài sau hoặc hết bài kế tiếp, không cần khởi động lại. Với bản build thì phải `npm run build` lại.
Các bài hát không được đưa vào Git. Chỉ phát hành kèm game những bài có quyền sử dụng.

## Xe khác trên đường

Ô tô và xe máy chạy trên cả hai tầng, hai chiều: giữ khoảng cách, chuyển làn, tránh xe của bạn, bị húc thì văng rồi chạy tiếp. Chọn Không có / Vắng / Vừa / Đông ở mục "Xe trên đường" trong bảng chọn.

**Thêm mẫu xe:** bỏ file `.glb` vào `public/traffic` rồi tải lại trang. Game đọc danh sách trong thư mục này và chọn ngẫu nhiên (tối đa 10 mẫu mỗi lần mở), tự chỉnh cỡ, hướng, màu sơn và mức chi tiết. File `.blend` thì bỏ vào `assets/cars` rồi chạy `npm run cars`. Cách đặt tên file khi xe bị ngược hay cần giữ màu gốc: [public/traffic/DOC-TRUOC.txt](public/traffic/DOC-TRUOC.txt).

Có sẵn: Porsche, Lamborghini (bản nhẹ của xe người chơi), và sedan, SUV, xe 16 chỗ, xe máy một người, xe máy chở đôi do game tự dựng bằng Blender (`node tools/traffic-models.mjs`, hình dáng ở `tools/blender/city`). Ô tô và xe máy đỗ hai bên đường dùng chung mẫu này, nằm ở `public/models/street`.

## Đang có và chưa có

- Tuyến, đường ngang, dốc dẫn, hình khối và tên nhà lấy từ OpenStreetMap, tải ngày 28 và 29/12/2026. Đoạn Đông Anh – Gia Lâm chưa có: OpenStreetMap ghi đang thi công.
- Các địa danh lớn (Keangnam, bến xe Mỹ Đình, Bảo tàng Hà Nội, Trung tâm Hội nghị Quốc gia, metro 2A, cầu Thăng Long, cầu Thanh Trì...) dựng riêng bằng code, theo số liệu công bố và ảnh tham khảo. Không dùng ảnh của Google. Độ chắc chắn của từng số liệu: [docs/verification.md](docs/verification.md).
- **Ước lượng của game:** màu nhà, kiểu mặt tiền, chiều cao của khoảng hai phần ba số nhà, độ cao cầu cạn, bề rộng đường, và biển hàng quán chung ("PHỞ BÒ", "CẮT TÓC"...).
- Khoảng 100 nhà sát đường được dời nhẹ ra ngoài vì đường trong game rộng hơn bản đồ.
- Thời tiết (nắng, nhiều mây, mưa, giông bão, sương mù) và ngày đêm tự đổi, hoặc giữ nguyên kiểu đã chọn. Đường ướt chỉ thay đổi hình ảnh, chưa làm xe trơn hơn.
- Thông số xe chỉnh theo cảm giác, không phải số của hãng.
- Xe khác trên đường chưa dừng đèn đỏ và chưa lên xuống dốc dẫn; xe chỉ có trong khoảng 1,3 km quanh bạn, ra khỏi đó thì được thay bằng xe khác.
- Nút Mai Dịch, Pháp Vân, Lĩnh Nam: đường chính chạy được, phần lớn đường nhánh của nút chỉ để nhìn. Cầu Thăng Long trong game có dải phân cách giữa, cầu thật chỉ có vạch vàng đôi.
- Chưa có: đua, chơi mạng, điện thoại.

## Chỉnh số

| File | Nội dung |
|---|---|
| `src/config/track.json` | Cao độ, bề rộng, dốc dẫn, trụ |
| `src/config/route.json` | Tim đường, vị trí dốc, tên phố. Do `build_map.py` sinh ra, không sửa tay |
| `src/config/junctions.json` | Đèn tín hiệu, vạch dừng, hầm chui, tốc độ trên biển |
| `src/config/view.json` | Khoảng cách tải ô bản đồ, mức chi tiết, chất lượng hình |
| `src/config/cars.json` | Khối lượng, công suất, độ bám, hộp số từng xe |
| `src/config/sky.json` | Độ dài ngày đêm, thời gian giữ mỗi kiểu thời tiết, màu trời, đèn, mưa |
| `src/config/traffic.json` | Làn, tốc độ, mật độ xe trên đường, cách lái, màu xe, số mẫu mỗi lần mở |
| `src/config/autopilot.json` | Tự lái ngắm cảnh: khoảng hở khi đổi làn, thời gian chờ. `away`: tự lái khi người chơi sang cửa sổ khác |
| `src/config/handling.json` | Độ nhạy lái, phanh, cân bằng điện tử, va chạm. Rẽ khi chạy nhanh: `fastGrip` (độ bám ngang gấp mấy lần, 1 là như thật) tăng dần từ `fastFrom` tới `fastTo` (m/s); `crossing` là tốc độ sang ngang tối đa khi giữ phím (m/s) |

Hình và va chạm cùng sinh từ `track.json` và `route.json`, nên sửa một chỗ là khớp cả hai.

## Bản đồ

```bash
python tools/map/build_map.py    # data/osm -> src/config/route.json và public/map/city.json (cần numpy, scipy)
python tools/map/tiles.py        # cắt thành ô trong public/map/tiles; chạy lại sau mỗi lần đổi city.json, route.json, track.json
python tools/map/verify.py       # soát bản đồ với OpenStreetMap: SAI là lỗi, XEM là chỗ cần người nhìn
python tools/map/register.py     # gộp nguồn trong data/register thành data/source-register.csv
```

Dữ liệu © OpenStreetMap contributors, giấy phép ODbL 1.0. Phải giữ dòng ghi nguồn trong mục Phím của bảng chọn. Nguồn khác và việc phải làm khi phát hành: [docs/data-sources.md](docs/data-sources.md), [docs/LICENSES.md](docs/LICENSES.md).

## Kiểm tra

```bash
npm test                          # tuyến, tầng, va chạm, cảm giác lái bằng phím, xe chạy trọn vòng ở 30-200 km/h
node tools/perf.mjs               # đo khung hình ở 1920x1080 (cần build trước); --full là 3 lượt 60 giây mỗi cảnh
npm run menu                      # màn hình chính, chuột, thời tiết, nhạc trong Chrome (cần build trước)
npm run away                      # Alt+Tab: xe chạy tiếp khi trang bị ẩn hoặc mất focus (cần build trước)
npm run traffic                   # xe trên đường: thả mẫu mới vào thư mục, va chạm, ngắm cảnh (cần build trước)
npm run build && npm run drive    # mở Chrome, chụp ảnh và đo khung hình vào production/evidence
```

Trên máy này Vitest không khởi động từ Git Bash; dùng PowerShell hoặc `bash tools/test.sh`.

## Xe

File gốc nằm trong `assets/cars` (Git LFS) và không bị sửa. `npm run cars` tạo bản nhẹ trong `public/models` (để lái) và `public/traffic` (chạy trên đường): Blender đọc bề mặt nhìn thấy được, rồi `tools/lighten-car.mjs` giảm số tam giác. Lần đầu mất vài phút vì phải dò phần khuất; kết quả dò được giữ ở `.work/cars`.
Hai mẫu xe do chủ dự án tự dựng. Tên, logo và kiểu dáng của hãng xe cần làm rõ trước khi phát hành.
