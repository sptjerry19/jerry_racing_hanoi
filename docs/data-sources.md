# Nguồn dữ liệu bản đồ

## Tệp nào chứa gì

| Tệp | Nội dung | Ai ghi |
|---|---|---|
| `data/osm/*.json` | Bản OpenStreetMap gốc, lấy ngày 28/12/2026 (giờ UTC trong tệp: 17:38 đến 17:41). Không sửa tay | tải về |
| `data/register/*.csv` | Sổ nguồn của từng nhóm, một dòng cho mỗi giá trị | người làm |
| `data/source-register.csv` | Gộp các sổ trên, xếp theo vị trí trên đường | `register.py` |
| `data/facts/heights.csv` | Chiều cao, số tầng đã công bố của 50 nhà, kèm số trong OSM | người làm |
| `data/facts/status.csv` | Nhà đổi tên, bỏ dở, đang xây | người làm |
| `data/facts/works.csv` | Công trình đang thi công trên đường | người làm |
| `data/facts/coordinates.csv` | 18 tọa độ từ Wikidata để đối chiếu | người làm |
| `data/origin.json` | Gốc tọa độ, lý trình 0, cách đổi sang EPSG:32648 | `register.py` |
| `data/road-sections.csv` | Mặt cắt mỗi 20 m: số làn, tim từng chiều theo OSM, kích thước game đang dùng | `register.py` |
| `data/survey.gpkg` | Các lớp trên ở EPSG:32648, mở bằng QGIS | `register.py` |

Bốn mức tin cậy: `measured` là số đã công bố, `observed` là thấy trong ảnh hoặc đọc từ OSM, `estimated` là suy đoán, `unknown` là chưa rõ. `measured` không có nghĩa là chúng ta đã tự đo.

## Tọa độ

- Trong game: x hướng đông, z hướng nam, đơn vị mét, gốc ở 21,0169 độ bắc, 105,7838 độ đông.
- Lý trình 0 của kế hoạch là **s = 1615,0** trong game, điểm giữa hai chiều đường Mễ Trì - Dương Đình Nghệ. Con số 1613 trong tài liệu chung lệch 2 m.
- E0 = 581.288,84; N0 = 2.324.299,16 (EPSG:32648).
- Mét trong game không trùng lưới UTM: tỷ lệ 0,99971 và lệch hướng bắc 0,286 độ. Bỏ qua thì đầu xa nhất lệch 23 m, vì vậy phải dùng phép đổi trong `origin.json` khi đưa dữ liệu vào QGIS hoặc Blender.
- Z0 là mặt đường mặt đất của game, chưa nối với cao độ quốc gia.

## Đã dùng nguồn nào

| Nguồn | Dùng cho | Quyền |
|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Đường, nhà, tên | ODbL 1.0, xem [LICENSES.md](LICENSES.md) |
| [Wikidata](https://www.wikidata.org) | Tọa độ đối chiếu | CC0 |
| [CVU](https://www.skyscrapercenter.com/city/hanoi) | Chiều cao tháp | Chỉ lấy con số |
| [Wikipedia tiếng Việt](https://vi.wikipedia.org/wiki/Danh_sách_tòa_nhà_cao_nhất_Hà_Nội) | Chiều cao tháp khi không có nguồn khác. Trang tự ghi là thiếu nguồn, nên xếp `estimated` | Chỉ lấy con số |
| Báo và trang thành phố | Số tầng, hiện trạng, công trình | Chỉ lấy dữ kiện, không dùng ảnh hay câu chữ |

Không dùng Google Maps, Street View, Google Earth hay ảnh chụp từ các dịch vụ này.

## Chỗ các nguồn không khớp nhau

- **Keangnam:** CVU ghi 328,6 m, OSM và Wikipedia ghi 336 m, Wikidata 346 m. Dùng 328,6.
- **Dreamland Bonanza:** CVU ghi 120,1 m, game đang dựng 102 m.
- **IDMC Duy Tân:** nguồn ghi "30 tầng, bao gồm ba tầng hầm", tức 27 tầng nổi; game dựng 30.
- **Golden Land:** báo ghi 27 tầng, OSM ghi 24 và 25. Chưa rõ bên nào đúng.
- **Sunshine Center:** 36 tầng (hai trang cho thuê), 39 (Wikipedia), 32 (OSM).

## Chưa tìm được

Cao độ mặt cầu, độ dốc dọc và ngang, chiều dày dầm, vị trí từng trụ, bề rộng làn đo được, nội dung từng biển chỉ đường, và ảnh khảo sát hai chiều cùng ngày. Số mét chỉ tìm được cho 24 nhà, trong đó 6 nhà có nguồn tốt; 45 trong 83 nhãn của game chưa có cả số tầng lẫn số mét từ nguồn ngoài OSM.
