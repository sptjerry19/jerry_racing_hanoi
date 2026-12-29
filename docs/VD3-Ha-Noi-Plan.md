# Vành đai 3 Hà Nội | Kế hoạch dựng bản đồ 3D

**Bản 0.1 · 28/12/2026 · Blender và Three.js trên PC**

Mục tiêu đầu tiên là chạy được một đoạn đường quen thuộc và nhận ra Hà Nội từ ghế lái. Bản thử dài 500 m qua khu Keangnam, có đường trên cao, đường dưới thấp, mặt tiền và đường chân trời nhìn được từ xe. Đây là kế hoạch sản xuất. Chưa khảo sát hiện trường, trích xuất dữ liệu hay đo hiệu năng.

## 1. Phạm vi và thời điểm

- Chọn giao điểm của trục Phạm Hùng với trục Mễ Trì – Dương Đình Nghệ làm lý trình 0. Đo 250 m theo tim tuyến mỗi phía, hướng lý trình tăng từ Mai Dịch về Trung Hòa. Chiều dài đo dọc đường, không đo đường chim bay.
- Thu thập dữ liệu thêm 100 m ở mỗi đầu để nối đoạn và 250 m mỗi bên. Giữ lại toàn bộ các công trình cắt ranh. Bổ sung các tháp nhìn thấy ngoài phạm vi nếu ảnh kiểm chứng cho thấy chúng chi phối đường chân trời.
- Bản đầu tập trung lái hai chiều trên cầu cạn. Dựng cả đường mặt đất và phần giao cắt để kiểm tra phối cảnh. Cho xe chạy trên các tuyến mặt đất thẳng sau khi kiểm tra riêng va chạm. Chỉ mở các nhánh rẽ, đường dẫn và hầm khi có dữ liệu xác nhận.
- Chọn **một ngày khảo sát có ảnh hai chiều**. Hà Nội đã công bố dự án hầm Mễ Trì – Dương Đình Nghệ [1]. Ngày 19/10/2026 có ghi nhận chuẩn bị mặt bằng [2]. Xác minh lại tại thời điểm dựng. Tách hạng mục tạm, cây bị di dời, rào chắn và phân làn tạm khỏi kết cấu cố định. Nếu chỉ có tư liệu cũ, ghi đúng mốc cũ. Không tự đưa hầm hoàn thiện vào hiện trạng.
- Hoãn xe NPC, thời tiết, đêm và nội thất tòa nhà đến khi hình học và hiệu năng ban ngày đạt yêu cầu.

## 2. Dữ liệu phải có trước khi làm chi tiết

| Dữ liệu | Cách lấy và dùng | Thiếu dữ liệu thì làm gì |
|---|---|---|
| Mạng lưới đường | Tải bản OSM Việt Nam từ Geofabrik [3], cắt theo phạm vi bằng QGIS hoặc Osmium. Giữ ID, nút giao, chiều, cầu, đường dẫn, lớp đường, số làn và chiều rộng nếu có. | Đánh dấu từng thuộc tính thiếu. Kiểm tra đường song song bị gộp và đường cắt nhau khác cao độ. |
| Dáng cầu và độ dốc | Ưu tiên hồ sơ có quyền sử dụng, mốc đo tại hiện trường và mặt cắt được kiểm chứng. Lập bảng lý trình, cao độ mặt đường, cao độ mặt cầu, chiều dày dầm, vị trí trụ, độ nghiêng ngang. | Dựng tạm tham số riêng, ghi rõ sai số chưa biết. OSM layer chỉ thể hiện quan hệ trên dưới [4]. Copernicus GLO-30 là mô hình bề mặt gồm cả vật thể [5], chỉ dùng để gợi ý địa hình xa. |
| Làn, vạch, biển, đèn | Video tự quay hoặc được cấp quyền. Thu hình cả hai chiều trên cao, đường dưới và các góc phố. Tách ảnh theo lý trình và ghi ngày. | Dùng khối giữ chỗ. Không bịa nội dung biển, hướng rẽ hay khoảng cách. |
| Khối nhà, mặt tiền | Đường bao nhà OSM, chiều cao có nguồn, ảnh gốc và tài liệu được phép sử dụng. Dựng khối đế, tháp, nhịp kính, màu và biển hiệu nhận diện. | Ước tính từ số tầng nếu có, đánh dấu ước tính. Dùng mẫu nhà theo khu phố cho dãy xa. |
| Vật liệu và vật thể | Tự làm hoặc chọn nguồn ghi rõ quyền dùng trong game. Lưu giấy phép cùng tệp. | Dùng vật liệu trung tính tạm đến khi xác minh được quyền sử dụng. |

**Google Maps.** Loại dữ liệu hình ảnh Google khỏi quy trình tạo tài sản game khi chưa có quyền riêng phù hợp. Không tải hàng loạt Street View, bóc mô hình, vẽ đè tuyến hoặc đường bao nhà từ ảnh vệ tinh của dịch vụ. Xem [6] và [7]. Nếu thuê bên quay, thỏa thuận cả quyền dựng mô hình và phát hành. Loại bỏ khuôn mặt, biển số và thông tin riêng tư khỏi texture.

**OpenStreetMap.** Ghi “© OpenStreetMap contributors” kèm liên kết [8] trong phần ghi công của game [9]. Duy trì riêng bản dữ liệu gốc, phần chỉnh sửa dữ liệu địa lý và mô hình sáng tạo. Trước phát hành, đánh giá nghĩa vụ ODbL đối với cơ sở dữ liệu phái sinh, bao gồm khi công khai sản phẩm tạo từ cơ sở đó [10].

### Danh sách cảnh cần thu

1. Trên cao, mỗi chiều chọn 5 vị trí cách nhau khoảng 100 m ở lý trình −200, −100, 0, +100, +200 m. Ghi làn, chiều cao camera, góc nhìn, định hướng và tiêu cự nếu có. Dùng camera cố định hoặc người đi cùng, tránh thao tác khi đang lái.
2. Dưới thấp, mỗi chiều ít nhất 3 góc ở −150, 0 và +150 m. Bổ sung góc ngang nhìn trụ, đáy dầm và mép cầu tại vị trí quan sát phù hợp.
3. Chụp riêng kết cấu chân trụ, lan can, chân biển, khe co giãn, trụ đèn, bó vỉa, gốc cây, mặt tiền và lối vào. Ghi kích thước đối chiếu nếu có phép đo tin cậy.
4. Lưu 20–30% ảnh ở vị trí xen kẽ để kiểm tra độc lập. Không dùng ảnh giữ lại để chỉnh phối cảnh lúc dựng.

Mỗi mục trong sổ dữ liệu có các trường `id, source, capture_date, rights, level, direction, station_m, feature, value, unit, confidence, note`. Phân loại từng giá trị thành đo được, quan sát thấy, suy đoán hoặc chưa rõ. Không gán cùng mức tin cậy cho cả tòa nhà khi chỉ xác minh được vị trí.

## 3. Quy trình kỹ thuật

### GIS → dữ liệu theo mét

- Giữ bản gốc WGS84, chuyển bản làm việc sang EPSG:32648 [11]. Lưu gốc E0, N0 tại lý trình 0 và mốc Z0 riêng. Khi thiếu cao độ tuyệt đối, chọn Z0 cục bộ và ghi rõ. Blender dùng X hướng Đông, Y hướng Bắc, Z hướng lên, 1 đơn vị = 1 m.
- GeoJSON trao đổi dùng kinh độ, vĩ độ. Hình học đã chiếu lưu bằng GeoPackage hoặc JSON có khai báo đơn vị và hệ trục. Không ghi số mét vào các trường kinh độ, vĩ độ.
- Với mỗi chiều và tầng, tạo tim đường riêng. Chỉ nối các đoạn có quan hệ giao thông được xác minh. Ưu tiên kiểm tra hướng lưu thông, vị trí chia làn và lối nhập trước khi làm mượt đường cong.

### Blender → hình học có thể tái tạo

- Python đọc tuyến, tham số mặt cắt, vị trí mốc. Geometry Nodes phân bố vật thể lặp dọc tuyến. Lưu phần chỉnh tay theo ID để lần sinh tiếp theo không xóa phần kiến trúc đã làm.
- Sinh từng mặt cắt vuông góc hướng chạy, nối thành làn đường, lề, rãnh, dải giữa và dầm. Bắt đầu lấy mẫu mỗi 2–5 m trên đoạn thẳng, tăng mật độ ở đoạn cong và đổi dốc. Căn UV theo khoảng cách dọc tuyến.
- Sinh vạch và biển từ bảng riêng. Đánh dấu khoảng bỏ qua trụ, cây và đèn ở chỗ giao, lối mở, nhánh rẽ. Kiểm tra từng trụ với mặt đường dưới cầu.
- Dựng 5 đoạn 100 m. Điểm cuối và đầu liền kề dùng chung mặt cắt, tiếp tuyến, độ nghiêng và pha vạch. Tạo lưới va chạm trơn riêng cho mỗi tầng, lan can, tường và trụ. Không cho vạch sơn hay chi tiết trang trí gây va chạm.
- Dựng Keangnam từ khối tổng thể tới mặt đứng. So góc che khuất giữa các tháp ở cả hai chiều trước khi thêm ô kính. Gần 0–50 m ưu tiên mặt đường, biển, cây và mặt tiền. Từ 50–250 m dùng mô-đun mặt đứng. Ngoài 250 m ưu tiên dáng khối và màu. Nâng độ chi tiết riêng cho mốc nhận diện ở xa.

### GLB → Three.js

- Xuất riêng cảnh nhìn thấy, va chạm, tuyến điều hướng và danh sách điểm đặt. Kiểm tra trục bằng một đoạn 10 m cùng mũi tên Bắc. Nếu dùng quy đổi mặc định glTF từ Blender thì điểm logic trong Three.js là (X, Z, −Y). Không xoay mô hình lần thứ hai.
- Chia sẻ một bộ vật liệu. Dùng InstancedMesh [12] cho cây, trụ đèn và đoạn lan can lặp. Dựng ba mức chi tiết cho nhà, thêm ngưỡng trễ khi chuyển mức. Tách các tháp lớn khỏi đoạn đường để chúng vẫn hiện từ xa.
- Thử tải trước 300 m và giữ 100–200 m phía sau. Chỉnh bằng tốc độ xe và độ trễ đo được. Nạp va chạm trước khi cho xe đi vào. Đo đường chạy lặp qua nhiều đoạn để tránh kết luận từ 500 m đã nằm trọn trong bộ nhớ.
- Đo riêng cảnh trống, cảnh có một xe đơn giản và cảnh có bản tối ưu của từng xe Porsche, Lamborghini. Giữ hai file Blender gốc. Giảm chi tiết không thấy ở góc chơi, dùng vật liệu chung và đo lại trước khi quy lỗi cho bản đồ.

## 4. Thứ tự công việc

Ước lượng cho một người đã quen Blender và Three.js, với tư liệu có sẵn. Không tính thời gian xin phép, đi khảo sát, làm mô hình xe hay viết hệ thống vật lý xe từ đầu.

| Mã | Công việc | Phụ thuộc | Đầu ra và điều kiện qua bước | Giờ |
|---|---|---|---|---:|
| 01 | Chốt mốc thời gian, nguồn và ranh | — | Có ngày chụp, phạm vi, sổ nguồn và danh sách khoảng trống | 4–8 |
| 02 | Xử lý GIS, chia chiều và tầng | 01 | Kiểm tra 3 mốc tọa độ và từng chỗ giao khác mức | 6–10 |
| 03 | Dựng đường, cầu, trụ, cao độ sơ bộ | 02 | Có đủ 500 m, mặt cắt và bảng tham số có nguồn | 12–22 |
| 04 | Tạo va chạm, chạy thử và ghi camera | 03 | Qua 4 ranh đoạn ở cả hai chiều, không rơi tầng | 6–10 |
| 05 | Khối nhà và cụm Keangnam | 02, 04 | Kiểm tra tầm nhìn, thứ tự xuất hiện, dáng tháp | 12–24 |
| 06 | Vạch, biển, cây, trụ đèn, mặt tiền, vật liệu | 04, 05 | Đối chiếu ảnh cùng chiều và cùng thời điểm | 14–26 |
| 07 | Xuất GLB, tối ưu và kiểm tra hai xe | 06 | Báo cáo khung hình, bộ nhớ, số lệnh vẽ, lỗi tải đoạn | 8–14 |
| 08 | So ảnh độc lập và sửa sai | 07 | Bảng sai khác, danh sách phần ước tính và bản dựng có thể lặp lại | 6–12 |

**Tổng dự kiến 68–126 giờ.** Mốc chạy thử đầu tiên sau việc 04 khoảng 28–50 giờ. Đo lại công sức ở mốc này rồi mới dự toán phần còn lại. Chi phí nút giao phức tạp phải tính riêng.

## 5. Điều kiện mở rộng

| Phép thử | Tiêu chí đề xuất |
|---|---|
| Địa lý | Đối chiếu các mốc có tọa độ độc lập. Mục tiêu lệch ngang không quá 1 m ở mốc có nguồn đủ chính xác. Chưa có mốc thì báo chưa kiểm chứng. |
| Hình ảnh | Khớp vị trí và tiêu cự camera. So mép cầu, trụ, chân và đỉnh tháp trên ít nhất 10 ảnh hai chiều. Mục tiêu sai lệch trung vị các điểm thấy rõ dưới 3% chiều rộng khung hình, báo cả trường hợp xấu nhất. |
| Mạng đường | Mọi làn, hướng rẽ và nhánh mở chơi có bằng chứng. Không có liên kết xuyên tầng. Không có trụ cắt làn chạy. |
| Vật lý | Thử từng chiều với từng xe ở 30, 60 và 100 km/h trong mô phỏng. Không giật tại bốn mối nối, xuyên hộ lan hay đổi nhầm mặt cầu khi đặt lại xe. |
| Hiệu năng | Chrome trên RTX 5060, 1920×1080, tỷ lệ điểm ảnh 1. Đo 3 lượt 60 giây sau làm nóng, ghi riêng tải lạnh. Mục tiêu 95% khung hình không quá 16,7 ms. Đo thêm ở độ phân giải màn hình thực tế. |
| Độ nhận diện | Cho 5 người quen đoạn đường xem video từ ghế lái không có tiêu đề. Mục tiêu ít nhất 4 người nhận ra đúng khu vực. Ghi lý do nếu họ đoán sai. |

**Quyết định.** Nếu sai hình học, sửa dữ liệu gốc hoặc mặt cắt rồi sinh lại. Nếu sai cảm giác địa điểm, sửa dấu mốc và vật liệu theo góc lái. Nếu chậm, đo riêng GPU, CPU, tải và bộ nhớ. Chỉ sau khi đạt các kiểm tra chính mới mở hai hướng về Mai Dịch và Trung Hòa, tiếp đến Khuất Duy Tiến – Nguyễn Xiển – Thanh Trì hoặc Phạm Văn Đồng – cầu Thăng Long. Các nút khác mức cần một đợt khảo sát riêng.

## 6. Sản phẩm của bản thử dự kiến

- `source-register.csv`, `survey.gpkg`, `origin.json`, `road-sections.csv` và danh sách thông số còn thiếu.
- `VD3-PhamHung.blend`, thư viện tài sản dùng lại và mã sinh tuyến.
- `manifest.json`, tệp GLB từng đoạn, dữ liệu va chạm, tuyến chạy và điểm đặt xe cho từng tầng.
- Cảnh thử Three.js, ảnh đối chiếu hai chiều, báo cáo đo hiệu năng và hồ sơ giấy phép.

## Nguồn đối chiếu

1. [UBND Hà Nội · dự án hầm chui Mễ Trì – Dương Đình Nghệ](https://hanoi.gov.vn/chi-dao-cua-ubnd-thanh-pho-ha-noi/xay-dung-ham-chui-tai-nut-giao-duong-me-tri-duong-dinh-nghe-vanh-dai-3-4260106182348138.htm)
2. [Tuổi Trẻ · ghi nhận ngày 19/10/2026](https://tuoitre.vn/ha-cay-xanh-de-xay-ham-chui-me-tri-duong-dinh-nghe-xuyen-qua-vanh-dai-3-100261019181430831.htm)
3. [Geofabrik · dữ liệu OpenStreetMap Việt Nam](https://download.geofabrik.de/asia/vietnam/)
4. [OpenStreetMap Wiki · layer](https://wiki.openstreetmap.org/wiki/Key%3Alayer)
5. [Copernicus · Digital Elevation Model](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)
6. [Google Maps Platform · điều khoản mục 3.2.3](https://cloud.google.com/maps-platform/terms)
7. [Google · hướng dẫn sử dụng nội dung địa lý](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
8. [OpenStreetMap · giấy phép](https://www.openstreetmap.org/copyright)
9. [OSMF · hướng dẫn ghi công](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
10. [OSMF · sản phẩm tạo từ dữ liệu](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline)
11. [EPSG:32648 · WGS84 / UTM zone 48N](https://epsg.io/32648)
12. [Three.js · InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html)
