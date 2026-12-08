# SOP chuẩn hóa chỉ số tài chính và định giá — 2026-12-06

Áp dụng bắt buộc cho các mã thuộc dự án, từ Q1/2025 trở đi, lưu tối đa 20 kỳ. Quy trình này bổ sung, không hủy các kiểm soát nguồn và kế toán trước đây. Chỉ đánh dấu hoàn thành sau kiểm thử và xác minh production.

## 1. Checkpoint và phạm vi
- Đọc main, PR đang mở và nhật ký CI mới nhất; xử lý một mã một lần. Không tải lại kỳ đã đạt nếu không có bằng chứng mâu thuẫn mới. Nếu kỳ có ngoại lệ không thể giải quyết, ghi hàng chờ riêng với điều kiện mở lại, không lặp cùng cách thất bại.
- Ưu tiên VietstockFinance eDocuments, sau đó WiData, SSC, HOSE/HNX và IR doanh nghiệp khi nguồn chính thiếu hoặc cần đối chiếu. VSDC và lịch sử giá giao dịch là nguồn bổ sung cho cổ phiếu và giá. Không dùng số ước đoán làm dữ liệu chính.
- B01/B02/B03 (ngân hàng dùng mẫu phù hợp) giữ nguyên phạm vi hợp nhất/riêng lẻ, bản công bố và dấu; đối chiếu nguyên đơn vị VND/triệu VND. Dữ liệu lưu triệu VND, giá/BVPS đồng/cổ phiếu, số cổ phiếu là số nguyên. Không ép khớp bản công bố khác nhau. Chỉ chấp nhận sai lệch <=0,1% nếu có đối chiếu độc lập, ghi rõ sai số và không tự bù vào dòng tiền hoặc lợi nhuận.

## 2. ROA/ROE
- Dùng LNST quý (toàn doanh nghiệp/hợp nhất tương ứng phạm vi) chia tài sản/VCSH bình quân đầu và cuối quý, nhân 4 và 100. Giữ đúng dấu, làm tròn 2 chữ số. Không dùng YTD thay quý.
- Q1 dùng cột đầu năm ngay trong B01 gốc cùng phạm vi; xác minh tài sản = nợ + VCSH và số LNST. Không nhập kỳ 2024 vào dashboard chỉ để lấy số đầu kỳ. Không có số đầu kỳ đáng tin cậy thì để trống.

## 3. P/B
- Giá đóng cửa thực tế chưa điều chỉnh ở phiên cuối kỳ (nếu ngày cuối kỳ nghỉ, lấy phiên trước gần nhất và lưu ngày thật). Không lấy giá điều chỉnh hồi tố theo chia tách hoặc giá hiện tại.
- Số CP phổ thông lưu hành thực tế theo BCTC cuối kỳ, đối chiếu code006 hoặc thuyết minh vốn, VSDC và báo cáo phát hành. Không dùng CP niêm yết/free float thay CP lưu hành, không dùng vốn điều lệ chia mệnh giá nếu không chứng minh được số CP quỹ.
- Với BCTC hợp nhất, dùng VCSH thuộc cổ đông công ty mẹ, loại NCI, không lấy tổng VCSH nếu có NCI. Với báo cáo riêng dùng VCSH cùng phạm vi. BVPS = VCSH (VND) / số CP; P/B = giá / BVPS; vốn hóa triệu VND = giá * số CP / 1e6. Giữ số gốc trước làm tròn, P/B 2 chữ số. VCSH không dương, giá/số CP thiếu hoặc chưa niêm yết và không có giá giao dịch xác minh: để null, ghi lý do.
- Cổ phiếu thưởng/chia tách: nếu giá đã qua ngày không hưởng quyền và số CP thực tế phân phối được xác nhận, nhưng BCTC vẫn ghi số cũ, chỉ công bố P/B quy đổi sau quyền với nhãn riêng. Tách shares_outstanding (theo BCTC) và valuation_shares_outstanding; tách BVPS/vốn hóa quy đổi; không gọi vốn hóa quy đổi là vốn hóa pháp lý. Ví dụ VCI Q1/2026 PR #266.
- Chào bán thu tiền chưa hoàn tất: không cộng tiền hoặc số CP phát hành sau kỳ vào BCTC trước kỳ. Nếu hiển thị P/B theo số CP và VCSH báo cáo với giá sau quyền, ghi rõ "đang chào bán", không so sánh như chỉ số sau hoàn tất. Không thay bằng P/B pro forma mặc định. Ví dụ VIX Q1/2026 PR #270. Nếu đợt phát hành đã được ghi nhận tại ngày cuối kỳ, dùng CP và VCSH đã ghi nhận; lưu thời điểm đăng ký VSDC riêng.
- Trước niêm yết: để trống P/B nếu không có giá hợp lệ (VCK Q1–Q3/2025, PR #268). Không điền 0 hoặc dùng giá IPO/giá ngày đầu niêm yết hồi tố.
- Hồ sơ nguồn từng kỳ: URL, ngày giá, phạm vi, số CP, VCSH nguyên đơn vị, phép tính, nguồn và trang thuyết minh, ngày phát hành/đăng ký, trạng thái kiểm tra ảnh và SHA nếu có. Nếu không truy xuất được ảnh, chỉ dùng văn bản chính thức có chứng cứ độc lập phù hợp; ghi rõ giới hạn, không giả nhận đã đọc ảnh. Nếu nguồn mâu thuẫn, giữ null và xếp hàng chờ.

## 4. Khôi phục nguồn và hiển thị
- Thử bản IR/Vietstock/HOSE/HNX chính thức thay thế khi URL lỗi. Với PDF lớn, tải theo dải byte có kiểm tra Content-Range, tổng độ dài và SHA256, dựng chỉ trang cần đọc, lưu artifact ngắn hạn. Hash của bản khác không được coi là hash của bản gốc; lưu riêng. Không công khai PDF có quyền hạn chế.
- Trường mới đã xác minh nhưng bị ẩn bởi trạng thái cũ: thêm đúng trường vào financial_line_items_manually_verified_fields, chỉ khi có hồ sơ nguồn và không có trong danh sách rejected. Không tắt guard phạm vi hoặc tự gỡ các cờ chờ rà soát toàn kỳ. VCK PR #268 là lỗi tái phát đã sửa.
- Giao diện bảng/biểu đồ/so sánh phải cùng phạm vi, đơn vị, không dùng dữ liệu mã khác. Chú thích cơ sở P/B đặc biệt hiện ngay tại ô và tooltip.

## 5. Gate kiểm thử và hoàn thành
1. Tạo nhánh/PR, chỉ sửa mục còn thiếu, xác minh diff không thay kỳ đã đạt.
2. Chạy kiểm thử exact-VND, Decimal, nguồn, công thức, null/negative control, quy đổi đơn vị, phạm vi, danh sách trường xác minh. Kiểm tra trình duyệt cả triệu/tỷ, tab đúng phạm vi; kiểm thử hồi quy tất cả workflow được kích hoạt.
3. Chỉ merge đúng head SHA khi toàn bộ CI đạt, không bỏ qua lỗi giao diện. Khi CI chưa xong giữ checkpoint, không tuyên bố hoàn thành.
4. CI sau merge và HTTPS SHA256 khớp các tệp theo manifest production (hiện 45 URL, 41 JSON). Lưu PR/commit, run ID, kết quả và ngoại lệ còn lại. Không coi merge là đã deploy.
5. Khi đạt, đóng mã trong checkpoint, chuyển mã kế tiếp. Các ngoại lệ có đủ bằng chứng mới mới mở lại.

## Mốc kiểm chứng thực tế
- VCI #265/#266: 7/7 BCTC, ROA/ROE/P/B; tách P/B cổ phiếu thưởng sau quyền; 25/25 CI và production 47631599410 PASS.
- VCK #267/#268: 7/7 ROA/ROE, 4/4 P/B sau niêm yết; sửa danh sách cho phép hiển thị, giữ trống 3 kỳ trước niêm yết; production 47637337113 PASS.
- VIX #269/#270: 7/7 ROA/ROE/P/B, chú thích chào bán thu tiền; 24/24 CI, merge 7ecbd7e544a5aac69c3c9d13b1bb644ca68e160b, production 47642297664 PASS. Q3/2025 có đối chiếu số CP bằng văn bản và nguồn độc lập, chưa có ảnh trực tiếp mới; không tuyên bố đã đọc lại.
- Điểm tiếp tục: VDS Q1/2025 ROA/ROE và P/B 7 kỳ; không tái xử lý BCTC đã đạt.

## Bổ sung quy tắc xác minh giá theo ngày — VDS Q2/2025
- Khi giao diện lịch sử giá không truy xuất được kỳ cũ, dùng API công khai của nguồn đã được phép đối chiếu; truy vấn đúng mã và ngày, giới hạn dung lượng/thời gian, chỉ đọc, lưu SHA256 và dòng dữ liệu cần thiết. Bắt buộc kiểm tra ngày/mã trong phản hồi, không tin ngày ở URL (CafeF có thể bỏ qua định dạng DD/MM, dùng MM/DD và xác minh lại). Phân biệt `close`/`GiaDongCua` với `adClose`/`GiaDieuChinh`, kiểm tra đơn vị nghìn đồng và đối chiếu giá/khối lượng qua nguồn độc lập. Không suy ngược giá đã điều chỉnh. Ví dụ VDS 30/06/2025: ba nguồn khớp 14.350 đồng, 1.872.100 CP; hồ sơ nguồn và artifact tại PR #275.
- Nhãn sau quyền phải lấy số CP báo cáo và định giá từ metadata từng mã/kỳ, không hardcode số cổ phiếu của một mã. VDS dùng VCSH công ty mẹ (trừ NCI), số BCTC 243 triệu CP và số định giá sau phân phối 267,3 triệu CP; không ghi BVPS/vốn hóa pháp lý bằng số quy đổi. Chỉ công nhận hoàn tất quy trình mới khi CI và production đạt.

## Bổ sung xử lý cổ phiếu quỹ — PLX
- Cổ phiếu lưu hành = cổ phiếu phổ thông đã phát hành trừ cổ phiếu quỹ thực tế cuối kỳ. Xác minh số lượng qua thuyết minh vốn và báo cáo giao dịch có chữ ký; giá trị tài khoản 415 chỉ đối chiếu trạng thái, không chia giá trị ghi sổ cho mệnh giá để suy ra số lượng.
- Bán cổ phiếu quỹ: xác nhận ngày hoàn tất, số đã bán và tồn cuối kỳ; đối chiếu B01 cùng phạm vi. Không cộng lại tiền bán vào vốn chủ sở hữu đã ghi nhận. PLX: 1.293.878.081 phát hành, 23.285.846 cổ phiếu quỹ đến Q2/2026; bán hết 16/09/2026. Mẫu số 1.270.592.235 trước giao dịch, 1.293.878.081 từ Q3/2026. P/B Q4/2025 dùng NCI bản gốc 29/01/2026, không lấy bản kiểm toán có số khác. Giữ riêng báo cáo riêng/hợp nhất.
- Mở rộng bộ kiểm thử cho GAS và PLX, lọc phạm vi hợp nhất, kiểm tra alias NCI đã xác minh. Chỉ đóng sau CI và production PASS.

## Cơ sở P/B khi có cổ phiếu ưu đãi chuyển đổi — GEG
- Không giả định chuyển đổi 1:1, không đưa cổ phiếu ưu đãi vào số CP phổ thông. Xác minh mã 411a/411b/429, số CP lưu hành, thuyết minh biến động vốn và điều lệ. Nếu quyền ưu tiên theo hợp đồng chưa định lượng đầy đủ, chỉ hiển thị chỉ số P/B **theo vốn góp ưu đãi**, không gọi là giá trị thanh lý hay BVPS pha loãng. Mẫu số = VCSH công ty mẹ trừ vốn cổ phần ưu đãi được ghi nhận mã 411b; lưu riêng `bvps_common_book_vnd`, không ghi đè BVPS chung. GEG 642 tỷ đến Q3/2025, 564,96 tỷ từ Q4/2025; cổ tức ưu đãi đã ghi vào phải trả và giảm LNST chưa phân phối không trừ lần nữa; khoản mua lại đã ghi giảm vốn/thặng dư không trừ thêm. Nhãn bắt buộc ở bảng và so sánh. Nếu thiếu dữ liệu để xác định cơ sở kế toán, để trống. Giữ chú thích quyền hợp đồng chưa lượng hóa và không trộn kỳ gốc/kiểm toán.
- Khi tác vụ PDF dài bị hủy, lưu giá độc lập trước; khôi phục chỉ kỳ thiếu từ nguồn Vietstock/HOSE/doanh nghiệp, lưu trạng thái thật và bằng chứng. Không nhận artifact của tác vụ bị hủy là hoàn thành toàn bộ. GEG Q3/2026 khôi phục qua ảnh B01 trang PDF 7 và thuyết minh 24 trang PDF 39–40. CI và production đạt mới đóng.

## Đối chiếu giá khi khác khối lượng — IDC
- Không tự bỏ qua cổng xác minh khối lượng. Nếu giá gốc giữa hai nguồn trùng nhưng khối lượng khác, tách xác minh giá khỏi xác minh thanh khoản. Bắt buộc đúng mã/ngày, toàn bộ OHLC gốc và giá tham chiếu giữa hai nguồn; kiểm tra thêm nguồn thứ ba có OHLC gốc đúng ngày. Chỉ khi đủ mới dùng giá cho chỉ số không phụ thuộc khối lượng như P/B. Lưu đủ phản hồi nguồn, SHA256, số chênh khối lượng, lý do cổng ban đầu không đạt, và trạng thái chưa xác minh khối lượng. Không tự suy diễn nguyên nhân (lô lẻ/thỏa thuận) hoặc công bố khối lượng chuẩn. Nếu không có nguồn thứ ba, tiếp tục để trống. IDC: sáu kỳ áp dụng đối chiếu Stockbiz; Q1/2025 trùng cả giá/khối lượng. Không lặp lại tải BCTC đã có số nguồn chính xác. Số CP cuối kỳ từ thuyết minh, vốn điều lệ, kết quả phát hành/VSDC; không dùng số bình quân EPS trình bày lại.

## Vốn chờ ghi nhận theo giấy phép — SHB
- Khi đã thu tiền phát hành nhưng BCTC cuối kỳ chưa ghi nhận tăng vốn do thủ tục sửa giấy phép, phải đọc thuyết minh cổ phiếu và khoản thu. SHB H1/2026 thuyết minh 21.2 ghi 4.593.703.838 CP cuối kỳ và 5.343.703.838 CP tại ngày phát hành BCTC; thuyết minh 41 xác nhận 10.018.425 triệu đồng thu từ ba đợt. Không lấy số CP sau phát hành nhân giá rồi chia vốn chưa ghi nhận làm P/B mặc định, không tự cộng khoản thu vào VCSH. P/B theo vốn đã ghi nhận là chỉ số có nhãn riêng, không phải P/B sau tăng vốn. Q2/Q3 giữ số cổ phiếu báo cáo, tách số theo công bố và để trống BVPS/vốn hóa thông thường, lưu chỉ số theo cơ sở kế toán riêng. Chỉ dùng khi nguồn xác nhận tình trạng pháp lý và số CP cùng cơ sở, hiển thị nhãn tại bảng/so sánh/tooltip. Quyết định 2475/QĐ-NHNN ngày 12/11/2026 không áp dụng hồi tố Q2/Q3. Giữ B02/B03 bản công bố đầu như quy trình SHB trước đây, lưu riêng số B02 kiểm toán FY2025 và soát xét H1/2026, không trộn số phiên bản. Mở lại rà soát toàn bộ BCTC khi cần đổi phiên bản chuẩn; không tải lại giá đã đạt.

## ESOP đã phát hành nhưng BCTC chưa ghi nhận — TCB
- Q3/2025: thuyết minh 23.2 ghi 7.064.851.739 CP, công bố kết quả ESOP 06/08/2025 xác nhận 7.086.240.414 CP. B04 9T chưa trình bày riêng thu phát hành của ngân hàng mẹ; B04 FY ghi 213.822 triệu đồng. Không suy đoán lý do pháp lý hay tài khoản công nợ Q3. Dùng P/B theo cơ sở vốn/CP đã ghi nhận (1,63) có nhãn riêng; 1,64 nếu ghép số CP sau phát hành với vốn trước ghi nhận chỉ là phép nhạy cảm, không công bố là P/B thông thường. Tách BVPS và giá trị thị trường quy đổi, không ghi vốn hóa pháp lý. Nhãn/tooltip đọc metadata theo từng mã, không hardcode số SHB. Giá phiên 30/09/2025 là giá đóng cửa thực tế sau quyền cổ tức tiền, không dùng giá tham chiếu lý thuyết. Giữ nguyên các trường BCTC đã đạt; lưu riêng ngoại lệ chưa xác định hạch toán. Khi GitHub Actions/Pages lỗi khởi động và không có job, ghi checkpoint và không rerun liên tục nếu API từ chối; kích hoạt mới theo quy trình CI bình thường, không đánh dấu production PASS chỉ vì main đã hợp nhất.

## Cổ tức bằng cổ phiếu đã phân phối và ghi nhận trong vốn khác — VPB
- Khi BCTC cuối kỳ ghi rõ số cổ phiếu đã phân phối và lưu hành mới, đồng thời vốn khác tăng và LNST chưa phân phối giảm cùng số tiền, tổng VCSH không đổi do bút toán đó. Dùng số CP thực tế theo thuyết minh, không dùng vốn điều lệ cũ chia mệnh giá, không cộng lại số vốn chuyển nội bộ. VPB Q3/2026: 7.933.923.601 + 2.066.076.399 = 10.000.000.000 CP; chuyển 20.660.764 triệu đồng, NCI 13.115.244 triệu, VCSH mẹ 186.963.010 triệu. Đăng ký VSDC tháng 10 không phủ định số lưu hành ngày 30/09 đã công bố. Khác SHB/TCB vì số CP mới được xác nhận ngay trong thuyết minh BCTC. Khi ZIP đã được kiểm tra, chỉ khôi phục trang thuyết minh với SHA256 đúng ZIP và từng PDF; không coi ảnh được dựng là đã đọc trực quan. Dùng văn bản PDF tra cứu gốc và VSDC đối chiếu, ghi riêng giới hạn ảnh bản ký. Không tải lại giá đã đạt.
