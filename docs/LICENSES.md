# Giấy phép của bản đồ, thư viện và mẫu xe

Tổng hợp ngày 29/12/2026 để chuẩn bị phát hành. Đây không phải tư vấn pháp lý; mục nào ghi "chưa rõ" thì cần người có chuyên môn hoặc chủ sở hữu trả lời.

## Phải làm trước khi công khai game

1. Quyết định về tên, logo và kiểu dáng Porsche, Lamborghini (mục "Hai mẫu xe"). Mẫu xe do chủ dự án tự dựng.
2. Đưa `city.json` và `route.json` cho người chơi tải, ghi rõ ODbL (chi tiết ở dưới).
3. Kèm giấy phép MIT của three.js và meshoptimizer. Bản build hiện tại không còn dòng nào về giấy phép này.
4. Giữ dòng "© OpenStreetMap contributors" có liên kết ở nơi người chơi dễ thấy.

## OpenStreetMap (ODbL 1.0)

| Thứ trong game | Xếp loại | Phải làm gì |
|---|---|---|
| Hình trên màn hình, video, ảnh chụp game | Sản phẩm tạo từ dữ liệu (produced work) | Ghi nguồn OpenStreetMap và cho biết dữ liệu theo ODbL |
| `city.json`, `route.json`, tệp chia ô, `road-sections.csv`, `survey.gpkg` | Cơ sở dữ liệu phái sinh | Phát hành theo ODbL, kèm ghi chú giấy phép, và cho tải bản máy đọc được |
| `data/osm/*.json` | Trích nguyên bản | Giữ ghi chú giấy phép có sẵn trong tệp |
| Mã nguồn, mẫu xe, âm thanh, mẫu nhà tự dựng | Phần riêng của game | Không phải theo ODbL, miễn là tách khỏi tệp dữ liệu. Xem câu hỏi còn mở số 1 |

**Dòng ghi công** đã có trong bảng trợ giúp: "© OpenStreetMap contributors", liên kết tới `openstreetmap.org/copyright`. Hướng dẫn của OSMF cho game chấp nhận màn hình mở đầu, menu hoặc trang ghi công. Video và ảnh quảng bá cũng cần dòng này.

**Cho tải dữ liệu** (ODbL mục 4.6). Chọn một trong hai: bản đầy đủ của dữ liệu phái sinh, hoặc phần sửa đổi hay cách tạo ra nó. Cách đơn giản nhất là đặt liên kết tới `city.json` và `route.json` trong bảng trợ giúp. `route.json` bị gộp vào tệp JavaScript khi build nên phải để thêm một bản riêng.

**Điều cần tránh**

- Không trộn dữ liệu cấm chia sẻ lại vào `city.json`: số nào vào tệp này cũng sẽ được phát hành theo ODbL.
- Không khóa hay mã hóa tệp dữ liệu, trừ khi có kèm một bản mở (mục 4.7).
- Không lấy tọa độ, đường bao hay hình ảnh từ Google Maps để sửa dữ liệu.

## Thư viện npm

Chỉ **three** và **meshoptimizer** đi vào bản phát hành. Các gói còn lại chỉ dùng lúc phát triển.

| Gói | Bản | Giấy phép | Có trong game |
|---|---|---|---|
| three (gồm GLTFLoader, BufferGeometryUtils) | 0.188.0 | MIT | Có |
| meshoptimizer | 1.1.1 | MIT | Có |
| @types/three | 0.188.0 | MIT | Không |
| playwright-core | 1.66.1 | Apache-2.0 | Không |
| typescript | 7.1.2 | Apache-2.0 | Không |
| vite | 8.4.6 | MIT | Chỉ vài dòng mã nạp trang |
| vitest | 5.1.2 | MIT | Không |

MIT yêu cầu kèm dòng bản quyền và nội dung giấy phép. Trong `vite.config.ts` thêm vào mục `build`: `license: { fileName: 'licenses.md' }`. Đã thử: tệp sinh ra có giấy phép của three; chưa thử lại với meshoptimizer. Sau đó đặt liên kết tới tệp này trong bảng trợ giúp.

## Hai mẫu xe

| Tệp | Nguồn | Giấy phép |
|---|---|---|
| `assets/cars/Porsche-911-Carrera-GTS.blend`, `public/models/porsche.glb`, `public/traffic/porsche.glb` | Chủ dự án tự dựng (xác nhận ngày 30/12/2026) | Thuộc chủ dự án; chưa chọn giấy phép cho người khác dùng lại |
| `assets/cars/Lamborghini-Nero.blend`, `public/models/lamborghini.glb`, `public/traffic/lamborghini.glb` | Chủ dự án tự dựng (xác nhận ngày 30/12/2026) | Thuộc chủ dự án; chưa chọn giấy phép cho người khác dùng lại |

Các mẫu `xe-*.glb` trong `public/traffic` và mẫu xe đỗ trong `public/models/street` do game tự dựng bằng code (`tools/blender/city`), không mang tên, logo của hãng nào. Khi dựng xe máy có xem ba ảnh Honda Vision trên Wikimedia Commons để lấy tỷ lệ chung; không ảnh nào nằm trong game: `Honda Vision 110-002.JPG` (CC0), `Honda Vision scooter.jpg` (CC BY 2.0), `Honda Vision 110 (Italian Maket).jpg` (CC BY 4.0). Mẫu nào thêm vào thư mục này sau đó cần ghi nguồn và giấy phép vào bảng trên.

Trong tệp `.blend` không có ghi chú tác giả; nguồn gốc ghi theo lời chủ dự án.

Tự dựng mẫu vẫn chưa đủ để phát hành. Tên "Porsche", "911", "Lamborghini", logo và kiểu dáng xe thuộc về hãng. Nếu chưa có thỏa thuận, cách ít rủi ro hơn là đổi tên xe và bỏ logo; kiểu dáng giống xe thật vẫn là câu hỏi mở.

## Tên tòa nhà và biển hiệu

- Tên tòa nhà và cửa hàng lấy từ OpenStreetMap, chỉ viết tên, không vẽ logo.
- Đừng để người chơi hiểu rằng các thương hiệu này tài trợ hay xác nhận game. Nên có một câu nói rõ điều đó trong bảng trợ giúp.

## Số liệu từ trang khác

Chiều cao, số tầng và hiện trạng là dữ kiện lấy từ CVU, Wikipedia và báo, có ghi địa chỉ trong `data/facts`. Không chép câu chữ hay ảnh. Tọa độ Wikidata theo CC0 và chỉ dùng để đối chiếu.

## Câu hỏi còn mở

1. Mẫu nhà dựng tay theo đường bao của OpenStreetMap là phần riêng của game hay là dữ liệu phái sinh?
2. Lấy nhiều con số từ danh sách của CVU có đụng quyền cơ sở dữ liệu của họ không? Hiện game chỉ dùng vài con số.
3. Hình dáng tòa nhà hiện đại xuất hiện trong game thương mại có cần xin phép ở Việt Nam không?
4. Hai mẫu xe: tên, logo và kiểu dáng của hãng.

## Nguồn

- [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), các mục 4.2 đến 4.7
- [OSMF: hướng dẫn ghi công](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
- [OSMF: sản phẩm tạo từ dữ liệu](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline)
