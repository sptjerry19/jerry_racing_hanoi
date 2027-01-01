# Bảng kiểm chứng bản đồ

Mốc: ngày 30/12/2026, sau khi kéo dài đường tới cầu Thăng Long và cầu Thanh Trì. Chạy lại sau mỗi lần đổi bản đồ:

```bash
python tools/map/register.py    # sổ nguồn, gốc tọa độ, bảng mặt cắt, survey.gpkg, danh sách ước lượng ở cuối trang này
python tools/map/verify.py      # soát bản đồ với OpenStreetMap; SAI là lỗi, XEM là chỗ cần người nhìn; -v để in hết
```

## Sáu phép thử của kế hoạch (mục 5)

| Phép thử | Cách kiểm | Kết quả hiện tại | Trạng thái |
|---|---|---|---|
| **Địa lý**: lệch ngang không quá 1 m ở mốc đủ chính xác | `verify.py` so 18 mốc của Wikidata với hình trong bản đồ | Trung vị 8 m, lớn nhất 78 m. Không mốc nào ghi cách đo hay sai số, nên không mốc nào xét được mục tiêu 1 m | **Chưa kiểm chứng** |
| Địa lý: tim đường khớp OpenStreetMap | `verify.py`, 1117 mặt cắt | Lệch trung vị 0,17 m, lớn nhất 1,26 m. Chỉ chứng minh game chép đúng OSM, không chứng minh OSM đúng thực địa | Đạt |
| Địa lý: gốc tọa độ và đổi sang EPSG:32648 | `verify.py` tính lại bằng công thức khác với `register.py` | Hai cách lệch nhau dưới 1 cm ở gốc; phép đổi lệch nhiều nhất 0,18 m trên đoạn Mai Dịch – Nguyễn Trãi, 4,34 m ở hai đầu tuyến 29 km (mặt phẳng của game không cong theo lưới) | Đạt |
| **Mạng đường**: dốc dẫn đúng phía, đúng chiều, nối đúng đường | `verify.py` | 24 dốc và nhánh, 0 lỗi; 9 chỗ cần người xem lại (đoạn mới) | Đạt; 9 chỗ cần xem |
| Mạng đường: không có liên kết xuyên tầng | `verify.py` | Không có đường mặt đất nào nối vào cầu cạn. Cầu vượt Hoàng Minh Giám - Nguyễn Chánh đã dựng trên trụ; 3 cầu ngắn ngoài hành lang vẫn vẽ phẳng | Đạt; 3 chỗ cần xem |
| Mạng đường: đủ chỗ cắt ngang và phố nối | `verify.py` | Không thiếu chỗ cắt ngang, phố nối hay chỗ quay đầu nào có trong OpenStreetMap | Đạt |
| Mạng đường: không trụ nào cắt làn chạy | `verify.py`, `tests/track.test.ts` | 0 trụ cầu cạn đứng trong đường ngang. Trụ metro 2A giữa nút Nguyễn Trãi có thật nhưng không dựng, để đường chạy trống | Đạt |
| Mạng đường: mọi làn mở chơi có bằng chứng | `data/road-sections.csv` | Số làn trên cầu và dưới đất có trong OSM. Bề rộng làn, vạch và hướng rẽ chưa có nguồn đo | Một phần |
| Nhà và tên địa danh | `verify.py` | Không nhà nào vào hành lang đường, đứng trên phố hay chồng lên nhau; không nhãn nào thiếu nhà | Đạt |
| **Hình ảnh**: trung vị sai lệch dưới 3% bề rộng khung, ít nhất 10 ảnh hai chiều | `node tools/shot.mjs shots.json thư-mục` rồi so tay với ảnh được phép dùng. Cần ảnh biết vị trí và tiêu cự | Chưa có ảnh khảo sát | **Chờ kết quả** |
| **Vật lý**: hai xe, hai chiều, 30, 60, 100 km/h; không giật, không xuyên hộ lan, không nhầm tầng | `bash tools/test.sh` | 266/266 kiểm thử đạt. Tự lái ngắm cảnh giữa xe đông: 0 lần chạm tường, 2 lần chạm xe trong 75 lượt mô phỏng | Đạt trong mô phỏng |
| **Hiệu năng**: 95% khung hình không quá 16,7 ms ở 1920x1080, 3 lượt 60 giây | `npm run build && node tools/traffic-drive.mjs` (8 nơi, ngày và đêm, mỗi nơi 8 giây), `node tools/perf.mjs` | RTX 5060, chất lượng cao: 95% khung hình dưới 11,2 ms ở cả 16 lượt; khung chậm nhất 33 ms; cao nhất 509 lượt vẽ; vào lái được sau 2,6 đến 3,1 giây. Khi TikTok LIVE Studio cùng chạy, Mai Dịch ban ngày lên 22 ms. Chưa chạy lại bản đo 3 lượt 60 giây trên đường 29 km | Một phần; chưa đo máy yếu hơn |
| **Độ nhận diện**: ít nhất 4 trong 5 người quen đường nhận ra | Cho xem video ghế lái không có tiêu đề. Chỉ người thật làm được | Chưa làm | **Chờ kết quả** |

## Muốn đạt mục tiêu 1 m thì cần gì

Ít nhất 3 mốc đo bằng máy định vị hai tần số (RTK) hoặc mốc trắc địa có hồ sơ, rải ở đầu, giữa và cuối tuyến. Thêm mỗi mốc một dòng vào `data/facts/coordinates.csv`, để `accuracy_documented` là `yes`; `verify.py` sẽ tự xét. Tọa độ lấy từ bản đồ của Google không dùng được cho việc này.

## Hiện trạng cuối năm 2026

Chi tiết và nguồn nằm trong `data/facts/works.csv` và `data/facts/status.csv`.

- **Hầm Mễ Trì - Dương Đình Nghệ (s khoảng 1615): chưa có hầm.** Đã xén vỉa hè, chuyển cây, phá khoảng 250 m dải phân cách phía Dương Đình Nghệ; dự kiến xong cuối 2027. Không tìm thấy nguồn nào xác nhận rào chắn hay phân làn tạm trên Phạm Hùng, nên không vẽ.
- **Khuất Duy Tiến dưới gầm cầu: đang mở rộng.** Khoảng 1.460 m mỗi bên giữa nút Đại lộ Thăng Long và nút Nguyễn Trãi, mỗi bên thêm 4,3 đến 7 m; dự kiến xong 28/1/2027. Dải phân cách ở đoạn này đang bị thu hẹp.
- **Tháp dang dở vẫn đứng đó:** Vicem Tower, Apex Tower và The Summit phải có trong cảnh, mặt ngoài chưa hoàn thiện.

## Còn ước lượng

<!-- uoc-luong: bat dau, do register.py ghi -->

Sổ nguồn có 571 dòng: 112 đo được, 189 quan sát thấy, 248 suy đoán, 22 chưa rõ.

**data.csv**: 65 trong 121 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| 0 | tọa độ Novotel Suites Hanoi | 21.030577 105.785484 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: TravelWeekly |
| 114 | tọa độ Liên hiệp các Hội KH&KT Việt Nam | 21.0298099 105.7820531 độ | suy đoán | bước số 0.0 m, cách đo không ghi; lấy từ: không ghi |
| 146 | số tầng Sunshine Center | 36 tầng | suy đoán |  |
| 146 | chiều cao Sunshine Center | 150 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn; số tầng: maisonoffice.vn và thuviennhadat.vn ghi 36, vi.wikipedia 39, OSM 32 |
| 1291 | số tầng S1 | 37 tầng | suy đoán |  |
| 1291 | chiều cao S1 | 134 m | suy đoán | Vinhomes Skylake; chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 1363 | số tầng S2 | 42 tầng | suy đoán |  |
| 1363 | chiều cao S2 | 151 m | suy đoán | Vinhomes Skylake; chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 1444 | số tầng S3 | 42 tầng | suy đoán |  |
| 1444 | chiều cao S3 | 151 m | suy đoán | Vinhomes Skylake; chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 1600 | Hầm chui Mễ Trì - Dương Đình Nghệ | rào chắn, phạm vi rào, phân làn tạm trên Phạm Hùng, ngày khởi công phần hầm: không tìm thấy nguồn xác nhận | chưa rõ | không vẽ rào chắn, không đổi làn Phạm Hùng |
| 1615 | cao độ quốc gia của mốc Z0 | m | chưa rõ | Z0 là mốc cục bộ của game |
| 1666 | số tầng Toà nhà Handico | 33 tầng | suy đoán |  |
| 1666 | chiều cao Toà nhà Handico | 139.5 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn; 33 tầng có thêm maisonoffice.vn (hoàn thành quý IV/2015) |
| 1725 | tọa độ Hải quan Việt Nam | 21.021295 105.789108 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: vi.wikipedia |
| 1727 | tọa độ Calidas Landmark72 Royal Residence | 21.017134 105.783295 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: Skyscanner |
| 1758 | tọa độ AON Hanoi Landmark Tower | 21.0173222 105.7840528 độ | suy đoán | bước số 0.3 m, cách đo không ghi; lấy từ: de.wikipedia |
| 1799 | tọa độ InterContinental Hanoi Landmark 72 | 21.01697 105.78422 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: Skyscanner |
| 1914 | hiện trạng Apex Tower | xong phần thô 27 tầng, chưa có mặt ngoài | suy đoán | phải có khối bê tông trần; game đang thiếu. Mức độ hoàn thiện cuối 2026 chỉ có trang này nói |
| 1983 | số tầng Vicem Tower | 31 tầng | suy đoán |  |
| 1983 | chiều cao Vicem Tower | 135 m | suy đoán | 135 m: chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn. 31 tầng nổi, cất nóc 8/2015: vnexpress.net 4857293. Game bỏ mất vì OSM ghi building=construction |
| 2348 | số tầng West 1 & 2 | 38 tầng | suy đoán |  |
| 2348 | chiều cao West 1 & 2 | 135 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn; vietnamnet.vn (khánh thành) ghi 38 tầng, thuviennhadat.vn 39, CVU ước tính 140 m theo 41 tầng |
| 2432 | tọa độ JW Marriott Hotel Hanoi | 21.00818 105.782 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: Skyscanner |
| 2437 | tọa độ Bảo tàng Hà Nội | 21.011 105.786 độ | suy đoán | bước số 11.1 m, cách đo không ghi; lấy từ: en.wikivoyage |
| 2937 | tọa độ Trung tâm Hội nghị Quốc gia | 21.0063889 105.7875 độ | suy đoán | bước số 31.1 m, cách đo không ghi; lấy từ: en.wikipedia |
| 3061 | số tầng Tòa nhà CT4 Vimeco | 39 tầng | suy đoán |  |
| 3061 | chiều cao Tòa nhà CT4 Vimeco | 149.9 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn; 39 tầng có thêm vietnamnet.vn/ha-noi-doc-dao-chung-cu-cao-cap-ct4-vimeco-295604.html |
| 3300 | số tầng The Summit | 35 tầng | suy đoán |  |
| 3300 | chiều cao The Summit | 123 m | suy đoán | 123 m: chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn. 35 tầng nổi: danviet.vn d1445873. Game bỏ mất vì OSM ghi building=construction |
| 3333 | tọa độ Hầm chui Trung Hòa | 21.005185 105.79209 độ | suy đoán | bước số 0.1 m, cách đo không ghi; lấy từ: không ghi |
| 3353 | tọa độ Nút giao thông Trung Hòa | 21.0051389 105.7923333 độ | suy đoán | bước số 3.1 m, cách đo không ghi; lấy từ: không ghi |
| 3364 | tọa độ Grand Plaza Hanoi Hotel | 21.00836 105.79704 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: Skyscanner |
| 3400 | Mở rộng đường Khuất Duy Tiến dưới gầm cầu cạn | số làn sau khi mở rộng, rào chắn, bề rộng dải phân cách trước và sau | chưa rõ | không ghi con số nào như số đo |
| 3400 | Mở rộng đường Khuất Duy Tiến dưới gầm cầu cạn | từ trụ T180 tới T219 là 39 nhịp; nếu chúng ứng với 1.460 m thì nhịp trung bình khoảng 37 m | suy đoán | suy ra, không phải số công bố; nhịp 40 m của game cùng cỡ |
| 3429 | số tầng C6 (D'Capitale) | 42 tầng | suy đoán |  |
| 3429 | chiều cao C6 (D'Capitale) | 158 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 3433 | số tầng C7 (D'Capitale) | 42 tầng | suy đoán |  |
| 3433 | chiều cao C7 (D'Capitale) | 158 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 3439 | số tầng C5 (D'Capitale) | 45 tầng | suy đoán |  |
| 3439 | chiều cao C5 (D'Capitale) | 165 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn; OSM 44 tầng |
| 3482 | số tầng C3 (D'Capitale) | 41 tầng | suy đoán |  |
| 3482 | chiều cao C3 (D'Capitale) | 148 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 3529 | số tầng C2 (D'Capitale) | 45 tầng | suy đoán |  |
| 3529 | chiều cao C2 (D'Capitale) | 158 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 3568 | tọa độ Trường THPT chuyên Hà Nội - Amsterdam | 21.0068 105.7981 độ | suy đoán | bước số 0.3 m, cách đo không ghi; lấy từ: en.wikipedia |
| 3580 | số tầng C1 (D'Capitale) | 39 tầng | suy đoán |  |
| 3580 | chiều cao C1 (D'Capitale) | 142 m | suy đoán | chỉ có vi.wikipedia, trang tự gắn nhãn thiếu nguồn |
| 3659 | số tầng Vinata Tower | 31 tầng | suy đoán |  |
| 3659 | chiều cao Vinata Tower | 106 m | suy đoán | CVU ước tính từ số tầng; 31 tầng có thêm vnexpress.net 3605497 |
| 3692 | tọa độ Roygent Parks Hanoi | 21.00255 105.79411 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: Skyscanner |
| 3960 | tọa độ Bệnh viện Y học cổ truyền - Bộ Công an | 20.9961975 105.7894698 độ | suy đoán | bước số 11.1 m, cách đo không ghi; lấy từ: không ghi |
| 4177 | số tầng HUD Tower | 32 tầng | suy đoán |  |
| 4177 | chiều cao HUD Tower | 125 m | suy đoán | 125 m chỉ thấy trong một tin rao, trang gốc từ chối đọc tự động; hai tháp 27 và 32 tầng: baodautu.vn d219487 |
| 4895 | tọa độ Trường Đại học Hà Nội | 20.9897 105.7952 độ | suy đoán | bước số 0.1 m, cách đo không ghi; lấy từ: không ghi |
| 5019 | số tầng GoldSeason Autumn | 35 tầng | suy đoán |  |
| 5019 | chiều cao GoldSeason Autumn | 116 m | suy đoán | CVU ước tính theo 34 tầng; thuviennhadat.vn ghi dự án 27-35 tầng |
| 5216 | tọa độ Cục Sở hữu trí tuệ | 20.993409 105.80566 độ | suy đoán | bước số 1.1 m, cách đo không ghi; lấy từ: vi.wikipedia |
| 5249 | tọa độ Ga Vành đai 3 (tuyến 2A) | 20.9922222 105.8044444 độ | suy đoán | bước số 31.1 m, cách đo không ghi; lấy từ: không ghi |
| 5350 | số tầng Golden Land B | 27 tầng | suy đoán | như trên; OSM ghi 25 |
| 5390 | số tầng Golden Land A | 27 tầng | suy đoán | báo ghi chung "3 tòa tháp cao 27 tầng"; OSM ghi 25 |
| 5430 | số tầng Golden Land C | 27 tầng | suy đoán | như trên; OSM ghi 24 |
|  | độ nghiêng ngang mặt cầu và mặt đường | % | chưa rõ | OSM không ghi, chưa tìm được hồ sơ |
|  | sai số ngang của OSM so với thực địa | m | chưa rõ | không có mốc đo để biết |
|  | hiện trạng Grandeur Palace Phạm Hùng; A12 Nguyễn Xiển CT1, CT2 | mới là đề xuất trong danh sách | suy đoán | không dựng |

**middle.csv**: 43 trong 69 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| 2530 | VPI Tower: height | 78 m | suy đoán | No photograph found. |
| 2530 | VPI Tower: floors | 19 floors | suy đoán | No photograph found. |
| 2585 | Planning exhibition palace: hall under wide flat roof and disc; height 17 m | 17 m | suy đoán | No photograph found. Shape noted by the first round from an air view (2010). |
| 2900 | National Convention Center: walls 215 x 113.5 m, top 53.25 m | 53.25 m | suy đoán | Published figures according to the first round, but no URL was kept. |
| 2900 | NCC park: open lawn with few young trees at s 2800-3000 and 2440-2650 |  | suy đoán | Opened so the buildings show from the road. 2014 photographs show young trees and lawns; present density unknown. |
| 2913 | Vimeco Phạm Hùng: height | 88 m | suy đoán | No photograph found. |
| 2913 | Vimeco Phạm Hùng: floors | 25 floors | suy đoán | No photograph found. |
| 3050 | Vimeco CT3: height | 83.8 m | suy đoán | No photograph found; cream colour assumed. |
| 3050 | Vimeco CT3: floors | 25 floors | suy đoán | No photograph found; cream colour assumed. |
| 3065 | Vimeco CT4: height | 149.9 m | suy đoán | Floors also in https://vietnamnet.vn/ha-noi-doc-dao-chung-cu-cao-cap-ct4-vimeco-295604.html |
| 3065 | Vimeco CT4: floors | 39 floors | suy đoán | Floors also in https://vietnamnet.vn/ha-noi-doc-dao-chung-cu-cao-cap-ct4-vimeco-295604.html |
| 3115 | Vimeco CT2: height | 90.5 m | suy đoán | No photograph found; cream colour assumed. |
| 3115 | Vimeco CT2: floors | 27 floors | suy đoán | No photograph found; cream colour assumed. |
| 3180 | Vimeco CT1: height | 83.8 m | suy đoán | No photograph found; cream colour assumed. |
| 3180 | Vimeco CT1: floors | 25 floors | suy đoán | No photograph found; cream colour assumed. |
| 3300 | The Summit: height | 123 m | suy đoán |  |
| 3420 | Vincom Center: golden shards on teal glass, 24 m | 24 m | suy đoán | Colours observed in a press photograph; height estimated. |
| 3420 | D'Capitale C6: height | 158 m | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3420 | D'Capitale C6: floors | 42 floors | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3420 | Charmvit Tower: height | 100 m | suy đoán | No published figure recorded. |
| 3420 | Charmvit Tower: floors | 27 floors | suy đoán | No published figure recorded. |
| 3420 | Grand Plaza: height | 104 m | suy đoán | No photograph of the facade used; shape from OSM outline. |
| 3425 | D'Capitale C7: height | 158 m | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3425 | D'Capitale C7: floors | 42 floors | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3440 | D'Capitale C5: height | 165 m | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3440 | D'Capitale C5: floors | 45 floors | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3456 | Viglacera: height | 66 m | suy đoán |  |
| 3480 | D'Capitale C3: height | 148 m | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3480 | D'Capitale C3: floors | 41 floors | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3530 | D'Capitale C2: height | 158 m | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3530 | D'Capitale C2: floors | 45 floors | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3580 | D'Capitale C1: height | 142 m | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3580 | D'Capitale C1: floors | 39 floors | suy đoán | Only source is a list that flags itself as unreferenced. |
| 3660 | Vinata Tower: height | 106 m | suy đoán | CTBUH estimate from floor count; model reaches 106 m. |
| 3670 | Taisei Square: height | 87.9 m | suy đoán | No published figure recorded. |
| 3670 | Taisei Square: floors | 20 floors | suy đoán | No published figure recorded. |
| 3698 | Roygent Parks: height | 91.5 m | suy đoán | Floors also in OSM way/891177225; height estimated. |
| 3698 | Roygent Parks: floors | 24 floors | suy đoán | Floors also in OSM way/891177225; height estimated. |
| 3700 | Trung Hòa - Nhân Chính 29T1/29T2: floors | 29 floors | suy đoán | No photograph found; height is floors x 3.35 m, cream colour assumed. |
| 3700 | Trung Hòa - Nhân Chính 17T: floors | 17 floors | suy đoán | No photograph found; height is floors x 3.35 m, cream colour assumed. |
| 3710 | Trung Hòa - Nhân Chính 25T1/25T2: floors | 25 floors | suy đoán | No photograph found; height is floors x 3.35 m, cream colour assumed. |
| 3720 | Trung Hòa - Nhân Chính 24T1/24T2: floors | 24 floors | suy đoán | No photograph found; height is floors x 3.35 m, cream colour assumed. |
| 3745 | Trung Hòa - Nhân Chính 34T: floors | 34 floors | suy đoán | No photograph found; height is floors x 3.35 m, cream colour assumed. |

**north.csv**: 35 trong 66 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| 1 | Dreamland Bonanza: mặt tiền dựng theo đoán | 1 | chưa rõ |  |
| 6 | BIG Tower: chiều cao trong game | 74 m | suy đoán | theo số tầng hoặc ước lượng |
| 9 | IDMC Duy Tân: chiều cao trong game | 99 m | suy đoán | theo số tầng hoặc ước lượng |
| 69 | Epic Tower: chiều cao trong game | 109 m | suy đoán | theo số tầng hoặc ước lượng |
| 70 | Vietnam Post: chiều cao trong game | 40 m | suy đoán | theo số tầng hoặc ước lượng |
| 70 | Vietnam Post: mặt tiền dựng theo đoán | 1 | chưa rõ |  |
| 87 | Capital Elite: chiều cao trong game | 119-128 m | suy đoán | theo số tầng hoặc ước lượng |
| 143 | Sunshine Center: chiều cao trong game | 150 m | suy đoán | chỉ vi.wikipedia |
| 211 | Mỹ Đình Plaza, An Bình Plaza, The Garden Hill: chiều cao trong game | 86-111 m | suy đoán | theo số tầng hoặc ước lượng |
| 221 | IDMC Mỹ Đình: chiều cao trong game | 75 m | suy đoán | theo số tầng hoặc ước lượng |
| 335 | Bến xe Mỹ Đình: chiều cao mái | 14.4 m | suy đoán |  |
| 373 | Bộ Nội vụ: chiều cao trong game | 51-58 m | suy đoán | theo số tầng hoặc ước lượng |
| 381 | Bộ Nông nghiệp và Môi trường: chiều cao trong game | 99 m | suy đoán | theo số tầng hoặc ước lượng |
| 381 | Bộ Nông nghiệp và Môi trường: mặt tiền dựng theo đoán | 1 | chưa rõ |  |
| 452 | FLC Complex: chiều cao trong game | 149-154 m | suy đoán | OSM 147 m, 39 tầng; không thấy nguồn khác cho số mét |
| 1334 | VNPT Net: chiều cao trong game | 67 m | suy đoán |  |
| 1335 | Vinhomes Skylake: chiều cao trong game | 134-151 m | suy đoán | chỉ vi.wikipedia |
| 1546 | Sudico: chiều cao trong game | 76 m | suy đoán | theo số tầng hoặc ước lượng |
| 1552 | Cục Viễn thông: chiều cao trong game | 131 m | suy đoán | theo số tầng hoặc ước lượng |
| 1552 | Cục Viễn thông: mặt tiền dựng theo đoán | 1 | chưa rõ |  |
| 1555 | Sông Đà: chiều cao trong game | 104-108 m | suy đoán | 27 tầng theo nguồn; số mét ước lượng |
| 1666 | Handico: chiều cao trong game | 139.5 m | suy đoán | chỉ vi.wikipedia, tự gắn nhãn thiếu nguồn |
| 1666 | The Sun Mễ Trì: chiều cao trong game | 119-124 m | suy đoán | theo số tầng hoặc ước lượng |
| 1700 | chiều cao khối đế | 26-33 m | suy đoán |  |
| 1812 | Landmark 72: hai dải màu đồng nâu | 222; 272 m | suy đoán |  |
| 1812 | Landmark 72: bậc thụt của hai mặt dài | 225 m | suy đoán | đo trên ảnh theo tỉ lệ với mái; bậc sâu 3,2 m cũng là ước lượng |
| 1812 | Landmark 72: đỉnh cột ăng-ten | 349 m | suy đoán | ước theo ảnh, so với chiều cao mái |
| 1830 | Tháp CEO: chiều cao trong game | 108-112 m | suy đoán |  |
| 1983 | Vicem Tower: khoảng cách cột và bề dày sàn | 8.6; 0.45 m | suy đoán |  |
| 1983 | Vicem Tower: chiều cao | 135 m | suy đoán | 31 tầng nổi, cất nóc 8/2015 |
| 2147 | Kiểm toán Nhà nước: chiều cao trong game | 80 m | suy đoán | theo số tầng hoặc ước lượng |
| 2147 | Kiểm toán Nhà nước: mặt tiền dựng theo đoán | 1 | chưa rõ |  |
| 2194 | Cục Quản lý xuất nhập cảnh: chiều cao trong game | 84 m | suy đoán | theo số tầng hoặc ước lượng |
| 2194 | Cục Quản lý xuất nhập cảnh: mặt tiền dựng theo đoán | 1 | chưa rõ |  |
| 2348 | Vinhomes West Point: chiều cao trong game | 120.5-136 m | suy đoán | vi.wikipedia 135 m; 35-38 tầng |

**north-long.csv**: 30 trong 57 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| -8336 | đường sắt và làn xe máy trên cầu dẫn | không dựng | chưa rõ | tầng dưới dừng ở hai đầu giàn |
| -8336 | Cầu Thăng Long: giàn từ s -8336 đến -6656 | -8336..-6656 s | suy đoán | đặt theo chỗ cắt way OSM |
| -7496 | giàn: khoảng cách tim mạ trong game | 12 m | suy đoán | công bố 14,1 m; rút ngắn vì mặt cầu game cao 20 m |
| -7496 | giàn: số khoang mỗi nhịp | 8 khoang | suy đoán | kiểu Warren có thanh đứng: observed |
| -7496 | trụ chính bê tông đặc đầu tròn, rộng x dày | 19.2 x 5 m | suy đoán | hình dạng observed, kích thước ước |
| -7496 | giàn: hai mặt giàn cách tim đường; mép làn xe máy | 7; 10.6 m | suy đoán | công bố lòng 10 m, rộng 17 m; nới theo mặt cầu game rộng 23 m |
| -7000 | biển phướn trên cột đèn, không chữ | mỗi cột thứ hai | suy đoán |  |
| -7000 | đèn cần đơn đầu xanh hai mép cầu, cách nhau | 35 m | suy đoán | dạng đèn observed; khoảng cách ước |
| -7000 | lan can kim loại trắng trên mép cầu | 1.45 m | suy đoán |  |
| -7000 | vạch vàng hai bên dải giữa (thật: vạch đôi, không dải phân cách) | ±1.25 m | suy đoán | dải phân cách bê tông của game vẫn còn |
| -6656 | tháp: cao trên mặt cầu, cạnh, cột ăng ten | 21; 4.5; 8.5 m | suy đoán | màu vàng đất, ăng ten, hoa văn vàng: observed |
| -6500 | trụ cầu dẫn: 2 cột chữ nhật và xà mũ | 3.2 m | suy đoán | dạng trụ cầu dẫn chưa thấy ảnh rõ |
| -6000 | biểu tượng Hữu nghị Việt-Xô | không dựng | chưa rõ | chưa rõ ở đầu nào và còn không |
| -4911 | Chùa Giàn | không dựng | chưa rõ | đường bao OSM lấn vào mặt đường 34 m của game |
| -4070 | tượng đài chim bồ câu trắng ở góc công viên: cao, sải cánh | 29; 35 m | suy đoán | hình dạng observed; vị trí ước theo ảnh |
| -4057 | Fraser Residence: trắng sọc ngang đen, chữ trên mái; số tầng | 27 tầng | suy đoán | đường bao way/1382551018; màu observed |
| -3884 | cổng 2 x 5 sườn cong trắng, dây cáp, biển CÔNG VIÊN HÒA BÌNH | 15 m | suy đoán | dạng observed; vị trí ước |
| -3649 | cột đài trong công viên, cao | 33 m | suy đoán | vị trí OSM: measured |
| -3450 | số dầm dưới mặt cầu 24 m | 10 dầm | suy đoán | Super-T: loại dầm đã công bố theo north.md; số dầm ước |
| -3450 | xà mũ: nửa bề rộng, chiều cao đầu cánh và nách | 10.8; 1.1; 1.2 m | suy đoán |  |
| -3450 | thân trụ: nửa rộng x nửa dày (khớp cọc va chạm của game) | 1.7 x 1.2 m | suy đoán | kích thước thật không có nguồn |
| -3450 | vị trí trụ theo track.piers (cách 37,5 m) | 37.5 m | suy đoán | công bố dầm Super-T 38 m: theo north.md |
| -2552 | MM Mega Market Thăng Long: nhà thấp, biển tên | 11 m | suy đoán | màu unknown |
| -1822 | Bộ Công Thương: số tầng | 11 tầng | suy đoán | màu, biển, cờ: estimated |
| -1025 | AEON The Nine: đế và một tháp | 90 m | suy đoán | màu biển estimated |
| -606 | đáy dầm metro; chiều cao dầm | 12; 1.7 m | suy đoán | OSM height=8 không qua được cầu vượt |
| -590 | rồng vàng trên lan can cầu cũ | không dựng | chưa rõ | ảnh 2015, trước khi có cầu thép |
| -590 | cầu vượt vàng kem: tự phát sáng nhẹ để không ngả màu ô liu trong bóng | 0.22 tỉ lệ | suy đoán | chỉ là cách vẽ, tắt dần khi tối |
| -590 | trụ xòe, xà mũ rộng 17,2 m; đặt theo cọc va chạm của game | 17.2 m | suy đoán |  |
| -590 | bề rộng cầu thép trong game | 3.05 m | suy đoán | thu hẹp cho vừa dải giữa; màu xám xanh: unknown |

**road.csv**: 24 trong 95 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| -7500 | cầu Thăng Long: cao độ mặt đường tầng trên | 20 m | suy đoán | chưa tìm được số công bố; dốc đầu cầu dưới 5% |
| -3300 | cầu cạn Phạm Văn Đồng: cao độ | 12 m | suy đoán | s -5340..-1580; hai đầu xuống đất ở s -5750 và -1165 theo thẻ bridge của OSM; báo vtcnews.vn ghi nâng dầm lên ~15 m, không rõ mốc |
| -653 | đèn tín hiệu ở các nút mới | 9 nút | suy đoán | s -4172, -1665, -653, 6925, 8513, 9021, 9559, 10463, 13257 |
| -590 | cầu vượt Mai Dịch: cao độ | 6.5 m | suy đoán | đầu, cuối cầu theo OSM (s -878..-303) |
| 1522 | khe co giãn | 189 m | suy đoán | đo trên ảnh: hai khe ở khoảng s 1522 và 1711, tức 5 nhịp một khe; ngoài nút này là suy ra |
| 1615 | dải phân cách giữa | 1.5 m | suy đoán | hai tường bê tông thấp, ở giữa để hở có thanh ngang; bề rộng 1,5 m để vừa mặt cắt 24 m, ảnh cho khoảng 1,9 m |
| 1615 | lan can | 1 m | suy đoán | tường bê tông đặc, không có thanh thép ở đoạn này; cao khoảng 1 m |
| 1615 | vạch phân làn | 6 / 9 m | suy đoán | ảnh: vạch 6-6,5 m, bước khoảng 15,6 m |
| 1615 | cột đèn hai tay trên dải giữa | 45 m | suy đoán | kiểu cột thấy trong ảnh; khoảng cách đo trên ảnh 44-45 m; cao 10 m là ước lượng |
| 3348 | Cầu vượt Hoàng Minh Giám - Nguyễn Chánh (vẽ trên cao, cách tim khoảng 460 m) | 6 m | suy đoán | vị trí theo OSM; cao 6 m, hai dốc 90 m, bản dày 1 m và trụ 30 m một cột là ước lượng |
| 3400 | nhịp cầu | 37.5 m | suy đoán | suy ra: 39 nhịp từ trụ T219 tới T180 dài 1.460 m; không phải số công bố |
| 8000 | cầu cạn Nghiêm Xuân Yêm - Linh Đàm: cao độ | 8.5 m | suy đoán | giữ như đoạn Nguyễn Xiển |
| 10600 | cao độ qua nút Ngọc Hồi - Giải Phóng | 10.5 m | suy đoán | s 10300..10900; xuống đất ở s 11580 theo OSM |
| 13275 | cầu ngắn qua Tam Trinh: cao độ | 7 m | suy đoán | OSM chỉ ghi cầu 56 m (s 13247..13303); đường dẫn hai đầu khoảng 220 m là giả định, cao 7 m để gầm đủ 4,5 m |
| 16100 | Cầu Lĩnh Nam: cao độ | 6.5 m | suy đoán |  |
| 18100 | cầu Thanh Trì: cao độ | 17 m | suy đoán | khổ thông thuyền của cầu chưa tìm được nguồn; mặt đường hạ về 0 đúng ở s 19760 |
|  | dầm dọc chữ T dưới bản mặt cầu | 10 dầm | suy đoán | ảnh thấy nhiều dầm song song, số dầm và chiều cao 1,55 m là ước lượng |
|  | cao độ mặt cầu | 8 - 10.5 m | suy đoán | không tìm thấy số công bố; s 2500-4000 cao hơn để qua nút Trung Hòa |
|  | biển QUAY ĐẦU ở hai đầu tuyến |  | suy đoán | của trò chơi, ngoài đời không có |
|  | đèn tín hiệu ở s 271, 3296, 3400, 4128, 4158 |  | suy đoán | báo có nhắc đèn ở nút Trung Hòa; các nút khác suy ra; kiểu cột tay vươn theo ảnh Mễ Trì |
|  | bề rộng làn đường dưới | 3.5 m | suy đoán | 4 làn mỗi chiều, 3 làn cạnh dốc, 5 làn trước nút lớn theo OSM |
|  | đèn đường một tay | 38 m | suy đoán | không có nguồn cho khoảng cách và chiều cao 9 m |
|  | cầu vượt đi bộ trên đoạn này |  | chưa rõ | OSM trích không có, tìm trên báo không thấy; phần đường không dựng (cầu bộ hành cạnh nhà chờ BRT Tố Hữu do south-brt.ts dựng, ước lượng) |
|  | đèn tín hiệu ở s 271, 1615, 3296, 3400, 4128, 4158, 5213, 5274 |  | suy đoán | OSM trích không có nút traffic_signals; chỗ đặt cột và đèn là của game |

**south.csv**: 34 trong 58 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| 4100 | Viwaseen Tower: kính xanh giật cấp giữa các dải bạc, đế đá tối, chữ VIWASEEN TOWER | theo ảnh | suy đoán | không còn địa chỉ trang nguồn nên không ghi là quan sát có nguồn |
| 4100 | chiều cao Viwaseen (hai khối) và Lilama 10 | 90; 64; 62 m | suy đoán | chưa có số công bố |
| 4143 | nhà chờ BRT Lê Văn Lương và Tố Hữu: vị trí, dài 34 m, cầu bộ hành | 34 m | suy đoán | OpenStreetMap không có hai nhà chờ này |
| 4145 | Handiresco: chiều cao, màu và nhịp cửa sổ | 85 m | suy đoán | không tìm được ảnh |
| 4145 | chiều cao Times Tower | 92 m | suy đoán | đếm tầng trên ảnh |
| 4178 | chiều cao HUD Tower (tháp cao) | 125 m | suy đoán | chỉ thấy trong một tin rao; game dựng 121 m tường + 4 m đỉnh, tháp thấp 102 m |
| 4185 | HH2 Bắc Hà: chiều cao, màu và nhịp cửa sổ | 92 m | suy đoán | không tìm được ảnh công trình đã hoàn thiện |
| 4190 | C37 Bắc Hà: chiều cao, màu và nhịp cửa sổ | 88 m | suy đoán | không tìm được ảnh |
| 4195 | chiều cao tháp đôi Ban Cơ yếu | 88 m | suy đoán | đếm tầng trên ảnh |
| 4195 | Golden West: chiều cao, màu và nhịp cửa sổ | 92 m | suy đoán | không tìm được ảnh xác nhận |
| 4200 | Tây Hà Tower: chiều cao, màu và nhịp cửa sổ | 86 m | suy đoán | không tìm được ảnh |
| 4375 | Vicem Comatce: chiều cao, màu và nhịp cửa sổ | 73 (đế 25) m | suy đoán | không tìm được ảnh |
| 4450 | chiều cao Stellar Garden | 100; 94 m | suy đoán | đếm tầng trên ảnh |
| 4455 | chiều cao The Legend | 100 m | suy đoán | đếm tầng trên ảnh |
| 4500 | chiều cao The Legacy | 82 m | suy đoán | đếm tầng trên ảnh |
| 4600 | chiều cao các khối Hapulico | 84; 73; 60 m | suy đoán | theo số tầng OpenStreetMap |
| 4700 | chiều cao Imperia Garden | 120; 100; 94 m | suy đoán | đếm tầng trên ảnh |
| 4735 | Bohemia Residence: chiều cao, màu và nhịp cửa sổ | 111 m | suy đoán | chưa có số công bố |
| 4735 | Bohemia Residence: nâu xám, gờ đứng, đế tối, chữ VINACONEX trên mái | theo ảnh | suy đoán | không còn địa chỉ trang nguồn |
| 4810 | Dream Home: chiều cao, màu và nhịp cửa sổ | 58 m | suy đoán | không tìm được ảnh |
| 4870 | chiều cao Royal City R1 | 131 m | suy đoán | chưa có số công bố |
| 4900 | Thống Nhất Complex: chiều cao, màu và nhịp cửa sổ | 84; 100 m | suy đoán | không tìm được ảnh |
| 4925 | Nhà ở xã hội Bộ Công an: chiều cao, màu và nhịp cửa sổ | 70 m | suy đoán | không tìm được ảnh |
| 5010 | chiều cao Zen Tower | 50 m | suy đoán | đếm tầng trên ảnh |
| 5020 | chiều cao GoldSeason Autumn | 116 m | suy đoán | CTBUH ghi là ước tính |
| 5180 | Constrexim 8: chiều cao, màu và nhịp cửa sổ | 66 m | suy đoán | không tìm được ảnh |
| 5245 | trụ nút giao đặt ngoài /d/ 34 m, một nhịp vượt cả Vành đai 3 | 74.6 m | suy đoán | trụ thật đứng giữa các làn của Vành đai 3; game bỏ để làn xe thông |
| 5245 | đáy ga 8 m, đỉnh mái 22,5 m, ray ga 15 m, chiều dày dầm 1,9 m, thân ga 101 m, nhịp trụ 30 m, đoàn tàu 4 toa 19 m | 8; 22.5; 15; 1.9; 101; 30 m | suy đoán | theo ảnh và bản đồ, chưa có số đo |
| 5294 | Học viện Khoa học Xã hội: chiều cao, màu và nhịp cửa sổ | 36 đến 58 m | suy đoán | không tìm được ảnh |
| 5350 | số tầng Golden Land B | 27 tầng | suy đoán | báo ghi chung 3 tháp 27 tầng; OpenStreetMap ghi 24-25 |
| 5390 | số tầng Golden Land A | 27 tầng | suy đoán | báo ghi chung 3 tháp 27 tầng; OpenStreetMap ghi 24-25 |
| 5390 | Golden Land: trắng, dải kính xanh, đế tối, chiều cao 86 và 83 m | 86; 83 m | suy đoán | không xác nhận được ảnh nào đúng tòa này |
| 5430 | số tầng Golden Land C | 27 tầng | suy đoán | báo ghi chung 3 tháp 27 tầng; OpenStreetMap ghi 24-25 |
| 6180 | Five Star Garden: trắng, dải kính xanh nhạt | 111 m | suy đoán | chỉ thấy phối cảnh quảng cáo |

**south-long.csv**: 24 trong 67 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| 6280 | cao 4 tòa Eco-Green City (OSM ghi 35 tầng) | 120 m | suy đoán |  |
| 6280 | màu mặt tiền Eco-Green City | trắng ngà | chưa rõ | chưa thấy ảnh |
| 7003 | cao Bea Sky (OSM ghi 26 tầng) | 92 m | suy đoán |  |
| 7111 | cao tòa án (OSM ghi 7 tầng) | 26 m | suy đoán |  |
| 7111 | mặt tiền tòa án | kem, băng cửa ngang | chưa rõ | chưa thấy ảnh; không gắn biển |
| 8154 | tòa mang biển và mặt cong được gán cho tòa B (way/843817908); cỡ và chỗ đặt biển | tòa B; biển 4,4 m ở hai mép mái | suy đoán | ảnh không xác định được đường bao nào; biển phía nam là giả định |
| 8828 | cao khách sạn (20 tầng); thân trên màu kem | 68 m | suy đoán | thân trên chưa thấy ảnh |
| 9490 | cao và màu VP2, VP3, VP5 | 82; 106; 100; trắng ngà m | suy đoán | số tầng OSM 25, 33, 31 |
| 10510 | vị trí và kích thước showroom, khối lam, cột biển Ford (bên trái chiều nam) | s 10482-10556, d -39..-62 m | suy đoán | OSM không có đường bao |
| 10560 | bãi xe, hàng xe khách, nhà ga 3 tầng có mái hiên | dáng chung | chưa rõ | chưa thấy ảnh mặt bến; không gắn biển |
| 10751 | cao South Tower | 80 m | suy đoán | 23 tầng OSM |
| 10768 | cao và màu Phương Đông Green Park A, B | 98; trắng kem m | suy đoán | 29 tầng OSM; màu theo ảnh nuocngam-2 chỉ gần đúng |
| 10873 | showroom trắng 2 tầng, chữ TOYOTA (tên theo OSM) | 9,5 m | suy đoán |  |
| 11100 | cao độ nhánh (ngang cầu chính khi đi sát, rồi hạ đều xuống đất), rộng 7 m, dầm 1,2 m, trụ cách 30 m | theo luật vẽ | suy đoán | đoạn trong /d/<15,4 được đẩy ra để không đè làn xe |
| 12316 | cao LePARC | 14,4 m | suy đoán | 2-4 tầng |
| 12822 | cao Hateco Hoàng Mai A, B | 84 m | suy đoán | số tầng không rõ |
| 13000 | chùa, đình, nhà thờ: tường vàng, mái ngói đỏ, số gian | dáng chung | chưa rõ | chỉ có đường bao OSM, chưa thấy ảnh (Pháp Vân, Tứ Kỳ, Sở Thượng, Hưng Phúc, Khuyến Lương); mái đao cong, hiên cột gỗ, cổng ba cửa là dáng thường gặp ở miền Bắc, không phải số đo |
| 13800 | bến xe Yên Sở, trạm đăng kiểm, hai nhà máy nước: dáng nhà và bể | dáng chung | chưa rõ | chưa thấy ảnh; không gắn biển |
| 14500 | cao The ONE, The TWO | 87; 101 m | suy đoán | 26, 30 tầng OSM |
| 14760 | cao tòa A, B, C | 111; 117; 104 m | suy đoán | 33, 35, 31 tầng OSM |
| 17300 | cột ngăn và cột lan can cách 4 m, đèn cách 32 m | 4; 32 m | suy đoán |  |
| 17500 | tiết diện trụ 6 x 3 m, bệ trụ dưới sông | 6; 3 m | suy đoán |  |
| 18100 | 2 dầm hộp cao 2,6 m, vát dày tới 6 m ở trụ sông; rộng đáy 6 m | 2,6; 6 m | suy đoán |  |
| 18100 | nhịp 50 m trên bãi, 130 m qua sông | 50; 130 m | suy đoán | không tìm được nguồn |

**street.csv**: 15 trong 38 dòng còn suy đoán hoặc chưa rõ.

| s | Hạng mục | Giá trị | Mức | Ghi chú |
|---:|---|---|---|---|
| -9220 | open land where no ground road runs beside (both banks of both rivers, s -9220..-5920 and 16060..19760) | fields of grass or earth to 400 m, bushes and scattered trees within 112 m, none in water, on roads or in buildings | suy đoán | Plot sizes and planting density are not taken from any source. Lakes and rivers come from public/map/water.json (OpenStreetMap). |
| 2400 | grounds of the convention center and the museum | 2400-3250 m | suy đoán | s 2400 đến 3250. No fences, yard trees, scrub, grass patches or billboards there; pavement trees thinned to about one in three so the buildings are seen. |
|  | bus stops | no road bus stop is mapped within 250 m of the road, only metro platforms | chưa rõ | The 9 shelters are the game's. |
|  | yards, bare earth, vacant grass, fences, hoardings | by distance to houses and streets | suy đoán |  |
|  | low-voltage poles and cables in side streets | 31 m | suy đoán | That they exist is common knowledge in Hanoi; no source for single poles. |
|  | parked motorbikes and cars, stools, sunshades, bins |  | suy đoán | Positions made up by the game. |
|  | facades of the six kinds of house |  | suy đoán | Floors of 3.4 m as in the map script; details drawn from memory of the pictures above, no real house is copied. |
|  | tin roofs, stair heads, water tanks | 42 % of low houses with tin | suy đoán | Share read off the aerial view of the VTC article by eye. |
|  | awnings over shop fronts | 0.55 share | suy đoán | Canvas or tin awnings; common in Hanoi shop streets, no source for single ones. Colours chosen by the game. |
|  | shop front pictures | 4 kinds | suy đoán | Showroom, two roller shutters, open shop with shelves; drawn in code, no real shop or name. |
|  | pavement tree shapes | 3 shapes | suy đoán | Uneven crowns of the same kind as street-01, so that rows do not repeat. |
|  | tin hoarding and wall colours | 4 and 3 colours | suy đoán | Galvanized, green, blue and weathered tin; the run of fence picks one. |
|  | shapes of the plain cars, minibus and scooters |  | suy đoán | Generic shapes without a maker; the scooter's proportions follow three freely licensed photographs (docs/LICENSES.md), the cars are drawn from memory. |
|  | balconies, window hoods, coolers and cages standing out of the fronts | 0.1 to 1 m | suy đoán | Depths in src/config/relief.json chosen by the game; which house has which is made up. |
|  | stalls, stools, bins, shelters, lamp posts, traffic lights, meter boxes |  | suy đoán | Common shapes in Hanoi drawn from memory; no single one is a copy of a real thing. |

<!-- uoc-luong: ket thuc -->
