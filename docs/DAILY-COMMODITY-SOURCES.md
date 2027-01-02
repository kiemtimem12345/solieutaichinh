# Daily commodity sources (2026-12-18)
Eight user-requested providers recorded in config/market-economic-source-routing.json and linked within HÀNG HÓA. Thị Trường Hàng Hóa explicitly offers free daily embeds at https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam; use their exact iframe URL https://www.thitruonghanghoa.com/nhung/gia-ca-thi-truong-viet-nam, retain attribution and separate from native history. No copying the embed into stored data. Provider updates its own display; no claim of real-time price. Seven other sources linked for cross-check (Investing official tools https://vn.investing.com/webmaster-tools/ require terms and generated code; not enabled); not blanket permission for bulk numeric reuse.
Native fuel ceiling observations: https://moit.gov.vn/tin-tuc/cong-thuong-cong-luan/mot-so-thong-tin-ve-viec-dieu-hanh-gia-xang-dau.html, effective 15:00 ICT 17 December 2026. Four factual official maximum prices, distinct from retail quotes, futures or EIA spot. Daily official release discovery at 17:23 ICT; fetch robots policy and official tag page; max four discovered links plus seed; parse exact price section, units, effective date, reject older/conflicting/invalid releases. Stage changed candidate only, not auto-merge. Network execution not yet verified; source layout/redirect failures retain the last verified snapshot. Existing EIA daily worker unchanged. No additional root JSON; existing BCTC and unrelated commodity observations preserved. Future licensed source adapters must document definition, market, product, unit, observation date and permission. Do not infer a price from news title or replace a missing price with zero.

## Bổ sung Bảng Giá Nông Sản — 29/12/2026
- https://banggianongsan.com/ có 21 mặt hàng liên kết từ menu. Bổ sung link trực tiếp theo mặt hàng; giữ toàn bộ 19 embed đã được phép, World Bank, MOIT, EIA, vàng/LPG và lịch sử sẵn có. Ca cao, mắc ca, ớt, hạt điều màu vào Nông sản; khoai lang vào Lương thực; bơ, dưa hấu, dừa, măng cụt, mít, thanh long, chuối vào Trái cây. Phân bón giữ nhóm Vật liệu xây dựng – hóa chất; đậu nành/ngô giữ tham chiếu quốc tế riêng.
- Lưu hẹp một mức giá tham khảo đại diện theo sản phẩm, không sao chép bảng hoàn chỉnh hoặc nội dung bài viết. 18 chuỗi, 19 quan sát; giữ cả biên dưới/trên, đơn vị gốc (bao, 12 trái, kg), nguồn, ngày được ghi ở bảng, vị trí dòng, ngày kiểm tra. Tiêu đề ngày hiện tại không được thay ngày bảng. Ba mặt hàng (đậu nành, ngô, chuối) chỉ link khi chưa đủ ngày/giá/phạm vi; nhà cung cấp chưa có xác nhận quyền thu thập tự động hoặc nhúng. Không dùng crawler hoặc iframe; nếu điều khoản thay đổi, dừng thu thập. Giá là dữ kiện tham khảo công khai, không phải feed được cấp phép hay giá giao dịch thực tế.
- Tác vụ Đồng bộ dữ liệu web rà soát cập nhật hằng ngày trong phạm vi được phép. Tạo ứng viên JSON dạng danh sách chuỗi giống agriPriceHistory, chỉ các dòng đã đọc theo bảng nguồn. Chạy `python scripts/sync_agri_reference.py --candidate /tmp/agri-candidate.json --output /tmp/market-prices.json`; validator kiểm tra ngày, nguồn HTTPS, biên, id và định nghĩa, chỉ thêm kỳ mới hơn, báo xung đột cùng ngày, giữ nguyên toàn bộ khóa khác. Không có giá mới không tạo PR; lỗi giữ giá gần nhất và ngày gốc; không nối qua ngày thiếu. Dùng main mới nhất và CI/production như SOP. Không suy diễn ngày của cột giá cũ nếu nguồn không ghi rõ.

## Lịch sử từ đầu năm 2026 — 29/12/2026
- Bổ sung 480 kỳ tháng 1–8 cho 60 chuỗi World Bank Pink Sheet, giữ nguyên 180 kỳ tháng 9–11 và mọi dữ liệu đã duyệt. T1–T3: bản 02/04; T4–T6: bản 02/07; T7–T8: bản 02/09. Mỗi kỳ có URL bản chính, trang và ngày công bố. Dùng số công bố từng thời điểm, không coi là chuỗi đã điều chỉnh lại theo một phiên bản mới. T12 chưa công bố, không suy diễn.
- Bổ sung 9 quan sát nội địa có nguồn chính thức: cà phê Đắk Lắk (bình quân tuần và tháng tách riêng) và tiêu Đắk Lắk (giá thu mua theo ngày bản tin); giữ tách khỏi Bảng Giá Nông Sản. Không gán lại giá khác nguồn cho lịch sử BGNS; những ngày không có giá xác minh vẫn trống. Chuỗi BGNS hiển thị từ 01/01 đến hiện tại; các tham chiếu quốc tế bình quân tháng nằm trong danh mục tương ứng, không thay giá nội địa và không khôi phục panel thế giới đã xóa. Chưa có chuỗi ngày đầy đủ cho mọi mặt hàng.

- Hợp nhất trên main df525043b3705e54203feeca636c79a58ea9395b (PR #405): giữ nguyên toàn bộ 80 retailQuotes, 56 goldDailyHistory, 20 quan sát agriPriceHistory, mọi khóa/giá ngoài 60 chuỗi WB. Bổ sung thêm 14 quan sát chính thức (5 chuỗi): dưa hấu và thanh long ruột trắng ĐBSCL tháng 1, 7; dưa hấu, sầu riêng Ri 6 loại đẹp và thanh long ruột trắng theo tuần 12–16/1, 23–27/2; sầu riêng và thanh long tuần 23–27/11, 30/11–4/12. Báo cáo ISPAE/AGROINFOS tháng 1, 7 và tuần 4, 9, 47; lấy số chính xác trong phần giá nội địa/phụ lục theo URL từng kỳ, không lấy giá Trung Quốc, không lấy số ước tính của cột tuần hiện tại ở tuần 4 và 9. Các chuỗi tháng/tuần tách riêng; không số hóa các đường đồ thị xấp xỉ. Không thay đổi 9 quan sát chính thức trước đó; tổng 23 kỳ. Cần tiếp tục thu thập các kỳ thiếu; chưa có nguồn chuỗi ngày đầy đủ được phép.

## Lịch sử lúa gạo, chăn nuôi, thủy sản — 30/12/2026
- Thêm 64 quan sát có nguồn chính thức, tách 18 chuỗi: 39 giá lúa khô (Jasmine, IR50404, OM6976, OM9764) từ báo cáo tuần ISPAE/AGROINFOS 02, 06, 08, 10, 13, 17, 20, 23, 40, 47, 49 và bản tháng 5, 7. Lấy số in rõ trong phần giá nội địa (không đọc xấp xỉ đường đồ thị); OM6976 và OM9764 giữ riêng đúng nhãn nguồn. Các số tuần 02, 06, 08, 10, 13 có lỗi đánh máy ngày bắt đầu; ngày cuối kỳ xác định từ ngày/số bản tin và nhãn cuối trục thời gian, lưu nhãn tuần kết thúc, không tự gán ngày đầu kỳ. Bình quân tháng là mức công bố (có làm tròn), tách khỏi bình quân tuần và giá lúa tươi/gạo xuất khẩu.
- 17 quan sát tôm: ba quy cách nguyên liệu Cà Mau (tôm sú 20, 30 con/kg; tôm thẻ 20 con/kg) từ bản tin Bộ Công Thương ngày 12/01, 20/03, 21/05, 11/11, 21/12/2026; số đúng theo đoạn giá nguyên liệu, nhãn kỳ đầu/giữa tháng đúng bản tin. `datePrecision=period_chart_anchor` ghi mốc cuối biểu đồ cùng bản tin để định vị trục, không khẳng định ngày giao dịch chính xác; tăng cường tooltip và bảng hiển thị kỳ. Tôm thẻ 30–40 con/kg Đồng Nai dùng khoảng giá tháng 9 và 11 từ Sở Tài chính, không trộn với Cà Mau hoặc giá tại ao, giá bán lẻ.
- Heo hơi: khoảng giá thị trường Đồng Nai tháng 9, 11 và Cần Thơ tháng 10 (nguồn địa phương riêng). Cá tra: NSO tháng 3 và quý III (tách kỳ); Cần Thơ tháng 1 (thương phẩm), tháng 11 (nguyên liệu) tách định nghĩa; Đồng Tháp 9 tháng đầu năm, quy cách 600–900 g/con. Giữ nguyên cặp low/high, không lấy trung điểm; nguồn chính thức trên allowlist chính xác, dữ liệu thiếu/vượt ngày/đảo biên/khác loại hoặc HTTPS giả bị loại. Với chuỗi tháng/quý, date là mốc cuối kỳ, không phải ngày niêm yết. Chỉ đọc dữ kiện hẹp; không sao chép toàn bộ bảng/biểu đồ nguồn. Những bài Đồng Nai còn lỗi mở trực tiếp không đưa vào lần này.
- 23 quan sát chính thức trước đó giữ nguyên; tổng 87. Không thay đổi data ngoài officialAgriHistory. Không khôi phục danh mục đã bỏ; gắn officialKey riêng với heo hơi, thủy sản và tôm; không giả liên kết Bảng Giá Nông Sản. Kiểm thử renderer và browser riêng các nhóm, giữ nguyên widget nguồn. Chưa có lịch sử liên tục ngày cho tất cả hàng hóa; cần tiếp tục bổ sung các kỳ còn thiếu.

## Lịch sử vật liệu xây dựng và phân bón — 30/12/2026
- Thêm 56 quan sát có nguồn chính thức, 18 chuỗi độc lập (30 phân bón; 5 thép; 4 xi măng; 7 cát; 6 đá; 4 gạch). Tổng 143 quan sát officialAgriHistory; 87 điểm trước đó và toàn bộ các khóa khác giữ nguyên. Nhà cung cấp giá trực tuyến/BGNS không đổi.
- Báo cáo Sở Tài chính An Giang tháng 2, 3, 4, 8/2026: lấy mức giá ghi trực tiếp, không tính ngược từ chênh lệch so tháng trước (có chênh lệch không nhất quán). Bỏ giá xi măng PCB40 tháng 2 do không khớp mức so sánh tháng 3, tháng 1 không suy diễn từ câu không đổi. Tách DAP từ báo cáo SNNMT và khảo sát xã/phường/đặc khu. Phân bón, thép, xi măng, cát, gạch ghi đúng quy cách và nguồn, đơn vị gốc. Giá báo cáo địa phương không đại diện toàn quốc.
- Nghệ An: công bố chính thức quý I (2562/LS-XD-TC), quý II và quý III (9273), phụ lục 1, riêng cột phường Thành Vinh: cát vàng, đá 1x2, đá 2x4; giá tham khảo chưa VAT, không lấy dự thảo, không quy đổi thành giá tháng. Cần Thơ: công bố tháng 11, phần A, STT 1 và 7, giá tại nhà máy chưa VAT của Tây Đô (PCB40 50kg và cuộn D6 CB240T). Các kỳ đại diện giá công bố, không phải giao dịch hàng ngày.
- Khuyến nông Hà Nội: bản tin 13, 15, 19, 25, 27, 29; lấy các khoảng giá được công bố và ngày đăng từ bản tin, không nội suy, không tính trung điểm, không gộp NPK Văn Điển với bản tin không nêu hãng. Một số URL mở trực tiếp không ổn định, dữ kiện và ngày đăng đã đọc từ nội dung được lập chỉ mục; không tự động tải hay sao chép bảng. Những kỳ chưa tìm được giữ trống; kiểm tra lại nguồn gốc khi có tài liệu/chỉnh sửa mới. Chỉ áp dụng allowlist tên miền chính thức đã sử dụng và kiểm thử từ chối hostname giả.

## Cây công nghiệp — 30/12/2026
- Bổ sung 48 quan sát tham khảo tại 12 bản tin của Sở Công Thương Đắk Lắk (12/02–28/12/2026), tổng 191 quan sát officialAgriHistory. Lấy riêng dữ kiện được ghi trực tiếp trong từng bản tin, không sao chép toàn bảng, không suy diễn các ngày thiếu; mốc ngày là ngày trên bản tin, không phải ngày giao dịch.
- Tách mủ nước Bình Long tại nhà máy (đồng/độ TSC/kg), điều tươi Bình Phước (mức giá đơn đến tháng 8 và khoảng giá từ tháng 9 là hai chuỗi riêng), ca cao xô không nêu vùng, mắc ca tươi Đắk Lắk (không gộp với mắc ca sấy). Khoảng giá giữ nguyên hai biên. Không trộn với dữ liệu BGNS; chưa xác minh được kỳ tháng 1 hoặc bản tin sau 28/12 cho 4 mặt hàng này.
- Cho phép chính xác tên miền socongthuong.daklak.gov.vn, kiểm tra hostname giả, đơn vị, kỳ, khoảng giá và chuyển sản phẩm trên browser. Không đổi các khóa dữ liệu khác hoặc chuỗi đã duyệt.

## Rau củ, ngô, đậu tương và trái cây bán lẻ — 30/12/2026
- Thêm 35 quan sát, tổng 226 quan sát officialAgriHistory; giữ nguyên mọi lịch sử đã duyệt và khóa khác, không làm thay đổi World Bank, BGNS hay widget.
- Trung tâm Khuyến nông Hà Nội: trích dữ kiện hẹp từ bản tin số 8, 13, 14, 19, 21, 22, 25, 26, 27, 29 (20/05–21/12). Tách khoảng giá bán lẻ Hà Nội của cà chua, khoai tây, dưa chuột, đậu tương khô, dưa hấu, bưởi da xanh. Không dùng khoảng giá chung của nhiều loại trái cây, không dùng số của tỉnh khác, không tính trung điểm. Một số bài trực tiếp mở không ổn định: số và ngày xác minh từ nội dung lập chỉ mục và danh mục bản tin; không tải bảng toàn bộ. Mốc là ngày đăng, không phải giờ/ ngày giao dịch.
- Lâm Đồng: Chi cục Chất lượng, Chế biến và Phát triển thị trường, ngô hạt làm nguyên liệu thức ăn chăn nuôi tháng 5–7, mức hiện tại ghi trực tiếp (11.000 đồng/kg), tách khỏi ngô ngọt bán lẻ và báo giá quốc tế. Thanh Hóa: tin vắn tháng 2, mục cây có hạt, mức giá ghi trực tiếp tại điểm chợ/siêu thị phường Hạc Thành của ngô ngọt và đậu tương; không gộp với Hà Nội hay Lâm Đồng. Mốc tháng là cuối kỳ quy ước, không phải giá ngày. Chưa có chuỗi đầy đủ từ tháng 1; không nội suy và không giả dữ liệu ngày.
- Gắn officialKey vegetables và fruit-retail đúng hai nút bán lẻ; ngô/đậu tương dùng agriKey đã có, giữ bảng tham chiếu thế giới riêng. Bổ sung đúng hostname cơ quan, kiểm tra hostname giả, chuỗi độc lập và browser.

## Giá bơ và đường nối quan sát — 30/12/2026
- Thêm 65 quan sát, tách 5 giống bơ Sáp, Booth, 034, Hass và Pinkerton; 13 bản tin Sở Công Thương Đắk Lắk (12/02–29/12/2026), mục giá bơ trong nước, cột giá lẻ tại thị trường (đồng/kg), không nêu vùng. Ngày là ngày bản tin; không gán thành giá ngày giao dịch hoặc giá thu mua. 226 quan sát đã duyệt giữ nguyên, tổng 291. Không suy diễn tháng 1 hoặc ngày chưa có bản tin.
- Theo yêu cầu hiển thị ngày 30/12: biểu đồ lịch sử nội địa BGNS và nguồn chính thức nối thẳng các mốc đã xác minh. Hai biên dưới/trên giữ đường riêng; nét liền chỉ nối ngày liền kề, nét đứt nối qua khoảng thiếu. Dữ liệu ngày thiếu vẫn null, không nội suy, không sinh điểm mới, không đổi tooltip/bảng số liệu nguồn; không áp dụng cho giá vàng và World Bank. Quy tắc hiển thị này cập nhật chỉ dẫn không nối qua ngày thiếu ở phần BGNS phía trên, không thay quy tắc kiểm duyệt số liệu.

## Mật ong, cà phê, tiêu, sầu riêng, xoài và quả địa phương — 30/12/2026
- Thêm 88 quan sát độc lập, tổng 379 officialAgriHistory. 291 quan sát cũ và mọi khóa dữ liệu khác giữ nguyên. Sở Công Thương Đắk Lắk: 13 bản tin 12/02–29/12, hai loại mật ong nuôi hoa cà phê và hoa nhãn (26 giá thị trường, đồng/lít theo đầu bảng), 13 cà phê nhân xô Đắk Lắk (giá trung bình tại bản tin, đơn vị đồng/kg đối chiếu báo Công Thương 12/02, 02/03; QĐND 07/08, 29/12 và các bản tin thị trường khác), 13 giá thu mua hồ tiêu Đắk Lắk. Tách khỏi giá tuần/tháng và BGNS. Ngày trên tiêu đề là mốc bản tin, không phải giá ngày giao dịch. Không dùng cột biến động để suy giá trước đó. Tháng 1 chưa xác minh tương đương cho các chuỗi này.
- 18 giá Ri6 loại A và B ĐBSCL từ 05/06–29/12: giữ riêng khoảng giá và mức giá đơn, không gộp quy cách đẹp lựa/Ri6 xô hoặc địa phương khác, không đổi thành trung điểm. Các dòng trùng trong cùng bản tin chỉ dùng một lần nếu trùng số. Hai biên vẫn nối theo quy tắc nét liền/nét đứt đã triển khai.
- Xoài Cát Chu: 13 giá bình quân tuần ĐBSCL ghi chính xác tại trang 4 báo cáo ISPAE/AGROINFOS số 1, 2, 9, 10, 12, 14, 18, 19, 20, 21, 22, 23, 47; do không xác nhận đồng nhất nhãn ngày cuối tuần mọi kỳ, chuỗi riêng lấy ngày phát hành bản tin (frequency=bulletin) làm mốc, ghi rõ nhãn kỳ; không gọi là giá ngày. Hai mức bình quân tháng 1, 7 lấy số ghi trực tiếp trang 24. Không đọc xấp xỉ đồ thị, không lấy giá Trung Quốc. Thêm nút Xoài ở Trái cây và Mật ong ở Chăn nuôi – thủy sản, chỉ nguồn công bố chính thức, không giả widget hay giá live.
- 3 quan sát địa phương: UBND Bàu Hàm ngày 30/01 chuối cấy mô tươi 16–18 nghìn đồng/kg, Trung tâm DVCI xã Mẫu Sơn 12/05 ớt vụ xuân 20–25 nghìn đồng/kg, Liên hiệp Hội Vĩnh Long bản tin 15/08 (kỳ đầu tháng 8) dừa khô nguyên liệu 20–35 nghìn đồng/chục 12 trái. Không coi mức giá địa phương là đại diện toàn quốc/hàng xuất khẩu. Cho phép đúng 3 hostname công bố, không nới rộng toàn bộ .gov.vn. Khoai lang Thanh Hóa mới tìm thấy mức giá trong chỉ mục nhưng không mở được bảng để xác định rõ cột khu vực; chưa nhập. Các kỳ chưa xác minh tiếp tục trống.

## Củng cố chuỗi Nông sản từ đầu năm — 30/12/2026
- Thêm 114 quan sát, tổng 493; chỉ bổ sung vào officialAgriHistory, giữ nguyên mọi quan sát đã duyệt và các khóa còn lại. 74 mức từ 10 bản tin Sở Công Thương Đắk Lắk (04/02, 06/02, 29/04, 08/10, 12/10, 30/10, 11/12, 16/12, 18/12, 25/12): 6 nhóm cà phê, tiêu, cao su Bình Long, điều Bình Phước, ca cao xô, mắc ca tươi; thêm Ri6 A/B ĐBSCL, tách mức đơn và khoảng, đúng đơn vị gốc. Không sử dụng phần chênh lệch để suy giá ngày cũ, không sao chép toàn bảng. Kho lưu trữ Sở tại trang 44 nhảy từ 04/02 về 31/12/2025; chưa có bản tháng 1 tương đương.
- 12 bổ sung bình quân tuần cà phê nhân xô Đắk Lắk ISPAE/AGROINFOS số 1,4,6,7,8,12,14,16,17,18,36,41. Kỳ kết thúc theo nội dung, hoặc nhãn cuối trục ở số 36/41; kỳ 02/01 bắt đầu 29/12/2025 được ghi rõ. Lấy đúng số bình quân in trong báo cáo, không số hóa đường biểu đồ. Bỏ bản tin 11/21 có kỳ ghi mâu thuẫn với ngày phát hành hoặc ngày bắt đầu. Chưa đủ tất cả các tuần/tháng.
- 28 quan sát từ 14 bản tin công khai Báo Quân đội nhân dân (02/01–30/12), mỗi bài chỉ lấy hai mức giá của Đắk Lắk, một cà phê và một hồ tiêu. Có ít nhất một mốc của mỗi tháng; không phải chuỗi giao dịch hằng ngày liên tục. Tách nguồn và ghi mốc ngày đăng, giá tham khảo theo bản tin, không ghi chồng Sở (có thể khác giá cùng ngày 29/12), không sao chép văn bản. Ngày 30/12: cà phê 74.600, hồ tiêu 133.500 đồng/kg; ngày 02/01: 98.300 và 151.500. Cho phép đúng hostname và đường dẫn tin kinh tế www.qdnd.vn/kinh-te/tin-tuc/; từ chối hostname giả và đường dẫn khác. Giữ biểu đồ nối nét đứt qua ngày thiếu, ngày thiếu vẫn null.

## Tiếp tục giá rau quả và nông sản địa phương — 30/12/2026
- Thêm 101 bản ghi, tổng 594; giữ nguyên 493 quan sát và các khóa khác. ISPAE/AGROINFOS: thêm các mức giá tuần dưa hấu, dưa leo, Ri6 loại đẹp, thanh long ruột trắng từ 20 bản tin (số 1,2,4,5,7,9–23), dùng số in rõ trang 4 hoặc cột tuần hiện tại (ước tính) trang 7, không suy diễn kỳ trước từ mức thay đổi; mỗi mốc là ngày công bố bản tin, không phải ngày cuối tuần hoặc giá ngày. Bỏ các ô không đọc được. Xoài Cát Chu thêm bảy mốc còn thiếu, không thay thế bản ghi cũ. Các chuỗi mốc bản tin độc lập với chuỗi kỳ có ngày bắt đầu/kết thúc xác nhận; có thể cùng phản ánh một kỳ được công bố. Số 39 xác nhận giá kỳ 05–09/10, bổ sung ba giá vào chuỗi tuần đã có và giá dưa leo vào chuỗi mốc bản tin. Không dùng giá Trung Quốc hoặc đọc xấp xỉ đồ thị. Các báo cáo 48/49 chỉ mở được tóm tắt, chưa xác minh bảng giá.
- Khoai lang Vĩnh Long: Báo Vĩnh Long dẫn Sở NN&MT, bản 17/03 và ngày 01/12 (kỳ tháng 11), giữ nguyên đồng/tạ, tách trắng sữa, trắng giấy, tím Nhật mức cao nhất loại xô và khoảng giá tím Nhật; không suy ngược giá tháng 10. VOV: giá mít ruột đỏ/theo hạng, ớt Đồng Tháp, dừa khô bán xô Vĩnh Long. Báo Công Thương: măng cụt bán xô và dừa khô loại lớn ĐBSCL, bản tin 30/04. Tách nguồn, khu vực, quy cách, đơn vị và giá tham khảo; không trộn với BGNS hoặc giá toàn quốc. Chỉ cho phép đường tin kinh tế cụ thể trên hostname chính xác, kiểm thử hostname giả. Còn thiếu nhiều kỳ tháng 7–12 (rau quả), tháng 1 và các tháng của sản phẩm địa phương; không dựng số liệu ngày.

## Chuỗi giá quý và khảo sát Cà Mau — 30/12/2026 (tiếp tục)
- Bổ sung 43 quan sát, tổng 637 officialAgriHistory (10 chuỗi mới); 594 quan sát đã duyệt cùng tất cả khóa dữ liệu khác giữ nguyên. Thêm 6 dữ kiện giá từ bản tin Sở Công Thương Đắk Lắk 30/12 (cà phê, tiêu, mủ nước Bình Long, điều tươi Bình Phước, mật ong hoa cà phê/nhãn), bản tin lập chỉ mục có ngày và giá, URL mở trực tiếp bằng công cụ tìm kiếm không ổn định. Không dùng phần chênh lệch để suy giá ngày trước.
- ISPAE/AGROINFOS: thêm 15 giá thu mua bình quân quý I–III của bí đao, chuối sim, dưa hấu, mít ruột đỏ, sầu riêng Ri6 loại xô từ trang 21/31/38 của ba báo cáo quý; không dùng số đọc xấp xỉ trên biểu đồ, không lấy quý IV chưa công bố. Thêm 3 bình quân tuần cà phê nhân xô Đắk Lắk số 42, 43, 47 từ các phụ lục ghi BQ tuần, định kỳ theo ngày ở đầu bảng; thêm dưa leo tại ĐBSCL bản tin 47 (mốc ngày phát hành). Không trộn kỳ quý, tuần, ngày hay giá khác quy cách.
- Thương mại biên giới miền núi, nguồn dẫn Nông nghiệp Cà Mau: hai mốc khảo sát 20/01 và 13/02 cho dưa leo, dưa hấu, chuối; sáu mốc 15/01–20/04 cho tôm thẻ chân trắng ao bạt 30 con/kg, 40 con/kg. Chỉ đọc các dòng dữ kiện hẹp, giữ hai biên, lấy ngày ghi trên bảng chứ không dùng ngày đăng. Không nhập hàng có giá 0 hoặc suy diễn giá tháng khác. Chỉ cho phép chính xác hostname, đường dẫn giá hàng hóa 2026 tháng 1–4 với các bài Cà Mau đã đọc; kiểm thử loại hostname và path giả.
- Không có chuỗi liên tục đầy đủ. Duy trì nối các điểm đã xác minh qua khoảng thiếu bằng nét đứt; giữ điểm giữa null, không nội suy. Các mốc quý IV hoặc các tháng chưa có nguồn hợp lệ tiếp tục chờ.

## Bổ sung các kỳ giữa năm và giá bình quân tháng — 30/12/2026 (tiếp tục)
- Thêm 60 quan sát, tổng 697 trên 107 chuỗi officialAgriHistory, giữ nguyên 637 quan sát cũ và tất cả khóa khác. Từ 13 bản tin Sở Công Thương Đắk Lắk 18/03–30/11: 13 giá mủ nước Bình Long tại nhà máy, 12 điều tươi Bình Phước (9 giá đơn, 3 khoảng), 12 cà phê nhân xô, 12 tiêu Đắk Lắk. Chỉ lấy mức hẹp được ghi trực tiếp ở mục tương ứng; mốc ngày trên tiêu đề, không suy từ cột biến động. Bản 30/03 và 11/05 mở trực tiếp không ổn định, chỉ dùng dữ kiện rõ trong nội dung lập chỉ mục; 11/05 chỉ thêm cao su. Không nhập kỳ trùng hay chuyển mức đơn thành khoảng.
- Báo cáo thường niên rau quả ISPAE/AGROINFOS 2026, mục 2.4 trang in 31–32: thêm 11 giá tháng từ số in trong diễn giải (xoài Cát Chu 3, thanh long ruột trắng 2, Ri6 loại đẹp 2, chuối già 3, dưa leo 1). Quy đổi nghìn đồng/kg sang đồng/kg, giữ độ chính xác làm tròn của nguồn, mốc cuối tháng quy ước. Tách chuối già khỏi chuối sim, Ri6 đẹp khỏi Ri6 xô; không nhập T12 nửa tháng như giá cả tháng. Bỏ giá thanh long tháng 6–7 nêu xấp xỉ; giá tháng 7 đã duyệt 13.000 đồng/kg giữ nguyên. Không số hóa hình 34 hoặc suy ra giá từ phần trăm. Không thêm giá năm 2026 khi báo cáo còn có dữ liệu nửa đầu tháng 12.
- Không thay đổi renderer/allowlist hay danh mục; kiểm thử nguồn, kỳ, biên, các giá tháng mới và đường nối qua ngày thiếu. Tháng 1 cao su/điều chưa tìm được bản tin cùng cơ sở; các ngày thiếu vẫn null, chưa có chuỗi đầy đủ theo ngày.

## Bổ sung giá nông sản từ đầu năm — 31/12/2026

- Thêm 466 quan sát trên 20 chuỗi, tổng 1.163 quan sát trong 107 chuỗi officialAgriHistory. Giữ nguyên 697 quan sát cũ cùng các khóa khác. Mỗi giá có URL, ngày bản tin và vị trí kiểm tra. Không coi ngày bản tin là ngày giao dịch.
- Sở Công Thương Đắk Lắk, 41 bản tin từ 04/02 đến 29/12. Bổ sung 19 mốc mủ nước Bình Long tại nhà máy, 20 mốc điều tươi Bình Phước (9 đơn, 11 khoảng), 31 mốc ca cao xô, 31 mốc mắc ca tươi Đắk Lắk, 195 khoảng giá bán lẻ của 5 giống bơ, 80 khoảng mật ong nuôi, 19 giá cà phê và 19 giá tiêu Đắk Lắk, 46 mốc Ri6 A/B ĐBSCL. Không dùng hai khoảng giá ca cao mâu thuẫn trong bản tin 17/07. Không nhập bơ ghi vùng riêng vào chuỗi không nêu vùng. Không gộp Ri6 xô hoặc đẹp lựa vào loại A/B.
- Báo Quân đội nhân dân, 4 bản tin tháng 1. Đắk Lắk có thêm giá cà phê ngày 01, 23, 26 và hồ tiêu ngày 01, 12, 23. Không dùng giá riêng Cư M’gar cho toàn tỉnh.
- Bảng Giá Nông Sản giữ mốc cũ khi chỉ tiêu đề đổi ngày. Dưa hấu tại ruộng miền Tây ghi rõ 01/12. Dừa ta lớn hàng xổ khác hàng chuẩn đẹp. Các ngày chưa có chứng cứ vẫn để trống, đường nối chỉ để hiển thị.

## Bổ sung 21 bản tin Đắk Lắk — 31/12/2026

- Thêm 304 mốc tại 18 chuỗi trên 21 ngày bản tin từ 10/02 đến 17/12/2026, giữ 1.163 quan sát cũ và các khóa khác. Tổng 1.467 mốc thuộc 107 chuỗi officialAgriHistory. Mỗi dòng lưu ngày bản tin, URL, vị trí và quy cách.
- Cao su Bình Long tại nhà máy 21 mốc. Điều tươi Bình Phước 11 mức đơn và 10 khoảng. Ca cao xô 21, mắc ca tươi Đắk Lắk 20, cà phê và tiêu Đắk Lắk mỗi loại 21, bơ 105, mật ong 42. Ri6 ĐBSCL loại A có 14 khoảng và 2 mức đơn, loại B có 11 khoảng và 5 mức đơn. Nếu bảng lặp cùng dòng và cùng giá, chỉ ghi một lần. Ngày 28/09 ghi Ri6 A theo khoảng, B theo mức đơn.
- Mốc theo tiêu đề bản tin, có thể khác giờ đăng. Tiêu đề 16/4//2026 và 15/6//2026 có dấu gạch chéo lặp, đã đối chiếu đường dẫn của Sở. Chưa có bản tháng 1 cùng cơ sở cho mủ nước Bình Long và điều tươi Bình Phước. Không thay bằng mủ chén hoặc điều nhân.
- [Kho lưu trữ của Sở, trang 44](https://socongthuong.daklak.gov.vn/vi/news/author/SCT-Gia-ca-thi-truong/page-44/) tại thời điểm kiểm tra chuyển từ bản tin 04/02/2026 sang 31/12/2025. Khi tìm lại, đối chiếu tiêu đề vì số trang thay đổi theo bài mới.

## Khôi phục các mốc tháng 2 và bổ sung đến tháng 11 — 31/12/2026

- Bổ sung 354 mốc thuộc 18 chuỗi từ 25 bản tin Sở Công Thương Đắk Lắk. Tổng 1.821 mốc thuộc 107 chuỗi. Các ngày 09, 23, 25, 26/02 có 13 quan sát mỗi ngày. Khi liên kết trực tiếp không tải được, đối chiếu nội dung bảng được lập chỉ mục đúng URL, tiêu đề ngày và dòng sản phẩm. Không lấy số từ cột thay đổi. Không suy diễn tháng 1 từ báo giá tháng 2.
- Mủ nước Bình Long tại nhà máy, điều tươi Bình Phước, cà phê, tiêu và mắc ca mỗi loại thêm 25 mốc. Thêm 24 mốc ca cao xô, 125 khoảng giá bán lẻ bơ, 50 khoảng giá mật ong nuôi và 30 mốc Ri6 ĐBSCL. Không nhập giá ca cao ngày 01/04 do chưa thấy dòng tương ứng. Đơn giá và khoảng giá tách theo chuỗi cũ.
- Mỗi quan sát trong officialAgriHistory được trình bày trên một dòng JSON. Kiểm tra dữ liệu sau khi đọc JSON để phân biệt thay đổi khoảng trắng với thay đổi giá. Giữ nguyên 1.467 mốc đã duyệt và mọi trường ngoài chuỗi này.

## 31/12/2026 — Bổ sung 98 quan sát và giữ lịch sử qua năm mới

- Thêm 45 bản tin Báo Quân đội nhân dân cho từng chuỗi cà phê và hồ tiêu Đắk Lắk. Mỗi chuỗi có 62 mốc theo ngày đăng, từ 01/01 đến 30/12/2026.
- Bổ sung khoảng giá hạt ca cao xô ngày 01/04/2026 theo dòng Hạt cacao xô trong bản tin 6209 của Sở Công Thương Đắk Lắk. Không gán vùng thu mua.
- Trang 4 của hai bản tin tuần 38 cung cấp 3 giá lúa khô ĐBSCL theo ngày cuối kỳ 02/10 và 4 giá rau quả ĐBSCL theo ngày công bố 05/10. Chỉ nhập số in trên thẻ. Các trang còn mơ hồ khi nhận dạng chữ chưa được dùng.
- Biểu đồ lịch sử nông sản và giá bình quân tháng World Bank giữ dữ liệu từ 01/01/2026 khi qua năm mới. Đường nối giữa các mốc có nguồn không tạo thêm quan sát. Kiểm tra ngày 01/01/2027 trong scripts/test_market_freshness.cjs.

## 31/12/2026 — Bổ sung 20 giá lúa và rau quả ĐBSCL từ 6 bản tin tuần năm 2026

- Bổ sung 12 giá lúa khô Jasmine, IR50404 và OM9764 tuần 37, 44, 46, 48. Dùng ngày cuối kỳ in trên bảng. Riêng tuần 37 ghi 21–28/09, lấy đơn vị VNĐ/kg trên từng thẻ vì chú thích đồ thị bên dưới ghi USD/tấn.
- Bổ sung 8 giá dưa hấu, dưa leo, sầu riêng Ri6 loại đẹp và thanh long ruột trắng tuần 37, 40 theo ngày bản tin 28/09 và 19/10. Giữ kỳ khảo sát trong nhãn.
- Đọc trực tiếp thẻ giá trang 4 từng bản tin. Jasmine tuần 44 và 46 đều 7.300 đồng/kg, trùng mức cao nhất và thấp nhất in trên thẻ. Loại kết quả OCR 7.500. Không suy giá từ đường biểu đồ.
- Kiểm thử đủ giá, ngày, tuần, đơn vị và nguồn trang 4. Giữ 1.919 điểm cũ, tổng mới 1.939.

## 31/12/2026 — Bổ sung 67 giá cà phê và hồ tiêu Đắk Lắk tháng 11–12/2026

Đọc trực tiếp 36 bản tin nông sản Báo Quân đội nhân dân. Theo ngày đăng, bổ sung 35 mốc cà phê và 32 mốc hồ tiêu Đắk Lắk, đơn vị đồng/kg. Tổng hai chuỗi lần lượt 97 và 94 mốc. Giữ mốc cuối 30/12. Không gán bình quân cả nước hoặc giá tỉnh khác cho Đắk Lắk.

Các bản tin ngày 02/11, 15/11, 08/12, 19/12 chỉ bổ sung cà phê. Ngày 11/12 chỉ bổ sung hồ tiêu. Ngày 21/12 chưa có giá riêng phù hợp. Kiểm thử ngày, giá, nguồn, trùng lặp và khoảng trống. Đã đối chiếu giữ nguyên 1.939 mốc cũ, tổng mới 2.006. Rút gọn khoảng trắng ở data, retailQuotes và goldDailyHistory để giữ tệp dưới 1 MiB, dữ liệu ba nhóm này không đổi.

## 31/12/2026 — Bổ sung 977 mốc giá năm 2026 và biểu đồ năng lượng, cao su, heo hơi, tôm thẻ

- EIA công bố 30/12, 748 giá giao ngay từ đầu năm đến 29/12 (Brent 251, WTI 249, Henry Hub 248). Bổ sung 718 mốc, đối chiếu 30 giá đã lưu. Dùng cột thứ Hai đến thứ Sáu của từng tuần, để trống ô thiếu.
- 58 bản ghi xăng dầu bổ sung 247 giá tối đa. Mốc 01/01 là giá đang có hiệu lực theo thông báo 31/12/2025, đối chiếu bản tin ngày 01/01. Giữ nhãn giờ Việt Nam theo văn bản, kể cả 24:00 ngày 26/03. Tách xăng khoáng và E10, giữ riêng madút theo kg. Hai kỳ 17 và 24/12 lấy từ dữ liệu sẵn có. Chưa xác minh được kỳ 24/03 và kỳ mới sau 24/12.
- Sở Tài chính Đồng Nai bổ sung 7 khoảng giá heo hơi và 5 khoảng giá tôm thẻ 30–40 con/kg. Tháng 6 dùng dòng chi tiết 63.000–67.000 đồng/kg, đoạn dẫn ghi thiếu số 0. Loại giá tôm không ghi kích cỡ.
- Hiển thị thêm hai biểu đồ giá cao su xuất và nhập khẩu theo tháng từ 20 quan sát hiện có. Các đồ thị dùng chung bộ chọn thời gian, trục từ 01/01/2026, đường nối qua ngày thiếu không tạo dữ liệu. Rút gọn khoảng trắng JSON để giữ giới hạn đọc tệp.

### Các chuỗi nội địa còn một mốc, cần nguồn cùng quy cách

|Chuỗi|Mốc|Nguồn|
|---|---|---|
|Cá tra thương phẩm 0,7–1,0 kg/con · Việt Nam · giá bình quân tháng|2026-06-30|[Cục Thống kê](https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/2026/07/thuy-san-viet-nam-sau-thang-dau-nam-2026-nuoi-trong-tiep-tuc-la-dong-luc-tang-truong-xuat-khau-ghi-nhan-tin-hieu-kha-quan/)|
|Cá tra nguyên liệu · Việt Nam · khoảng giá tháng|2026-03-31|[Cục Thống kê](https://www.nso.gov.vn/bai-top/2026/04/mot-so-net-chinh-tinh-hinh-kinh-te-xa-hoi-quy-i-nam-2026/)|
|Cá tra nguyên liệu · Việt Nam · khoảng giá quý|2026-09-30|[Cục Thống kê](https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/2026/10/thuy-san-viet-nam-chin-thang-nam-2026-nuoi-trong-tiep-tuc-dan-dat-tang-truong-huong-den-nang-cao-gia-tri-va-phat-trien-ben-vung/)|
|Cá tra nguyên liệu · Cần Thơ · khoảng giá tháng|2026-11-30|[Thống kê Cần Thơ](https://thongkecantho.nso.gov.vn/storage/manager/news/pYsssQV-8c607bec-6ced-4b8e-aef3-d5ba58502d77.pdf#page=6)|
|Cá tra nguyên liệu 600–900 g/con · Đồng Tháp · khoảng giá 9 tháng|2026-09-30|[Sở NN&MT Đồng Tháp / Cổng TTĐT tỉnh](https://dongthap.gov.vn/tin-tuc/chi-tiet?id=12374905)|
|Ớt vụ xuân · Mẫu Sơn, Lạng Sơn · khoảng giá thị trường|2026-05-12|[Cổng thông tin xã Mẫu Sơn, Lạng Sơn](https://mauson.langson.gov.vn/tin-tuc-su-kien/xa-mau-son-buoc-vao-mua-thu-hoach-ot-vu-xuan-nam-2026.html)|
|Khoai lang tím Nhật · Tân Lược và Mỹ Thuận · khoảng giá công bố|2026-12-01|[Báo Vĩnh Long · dẫn Sở Nông nghiệp và Môi trường](https://baovinhlong.com.vn/kinh-te/thi-truong/202612/gia-khoai-lang-tang-manh-b0626b7/)|
|Măng cụt bán xô · Cần Thơ và ĐBSCL · khoảng giá thu mua|2026-04-30|[Báo Công Thương · giá tham khảo theo bản tin](https://congthuong.vn/gia-nong-san-hom-nay-ngay-30-4-nhieu-mat-hang-co-muc-gia-tot-454546.html?device=pc)|

### Rà soát ngày 31/12/2026

- Bổ sung 5 giá trần kỳ 23h ngày 24/03 theo Cục Quản lý và Phát triển thị trường trong nước và 4 giá trần từ 15h ngày 31/12 theo công văn 11608/BCT-TTTN. Tách riêng mức áp dụng từ 0h ngày 01/01/2027 ngoài phạm vi. Xem liên kết trong từng quan sát.
- [Công bố của Sở Xây dựng Cần Thơ](https://kinhtexaydung.gov.vn/tinh-thanh/thanh-pho-can-tho/) bổ sung thép Tây Đô cuộn D6 CB240T tháng 7–10 và xi măng Tây Đô PCB40 tháng 10, tại nhà máy trước VAT. Tháng 1–9 phải tìm thêm công văn giá xi măng của Tây Đô, không thay bằng nhãn khác.
- Báo Cần Thơ ngày 14/11 bổ sung khoảng giá dừa khô loại lớn tại vườn ĐBSCL theo chục 12 trái. Chỉ tính bản gốc. 
- Thống kê Cần Thơ, phần Chăn nuôi trang PDF 15, bổ sung lợn hơi tháng 9 từ 57.000 đến 63.000 đồng/kg. Trước đợt bổ sung Vĩnh Long còn 19 chuỗi một mốc. Đường nối không tạo giá trung gian.

### Bổ sung giá tại nông hộ ngày 31/12/2026

- Sở Tài chính Đồng Nai, báo cáo tháng 3 và quý I, phần mặt bằng giá tháng 3. Bổ sung 65.000–69.000 đồng/kg heo hơi.
- VOV ngày 11/11 dẫn lại mức mít Thái siêu sớm của khoảng một tháng trước. Dùng mốc đăng bài và ghi rõ kỳ hồi cứu trên biểu đồ và bảng. Không phải giá giao dịch ngày 11/11.
- Trung tâm Khuyến nông Vĩnh Long, bảng giá tại nông hộ. 15 bản tin từ 05/01 đến 11/05, 386 mốc trên 33 chuỗi. Dữ liệu trong phần JSON vinhLongFarmPrices của index.html, theo thứ tự ngày và mã bài. Liên kết nguồn ở từng dòng biểu đồ. Máy chạy CI gặp lỗi DNS của trang gốc, các bảng được đối chiếu qua bản công khai đã lập chỉ mục. Các ảnh tháng 9–10 chưa đọc được.
- Không tự sửa hai ô cá tra 16 và 19/01 có cận trên 33.5000, năm ô tôm sú 20 con có cận dưới 315.00. Với chuỗi có cả giá đơn và khoảng, giá đơn hiển thị một số và hai đường gặp nhau.
- Tại thời điểm PR 427 còn 12 chuỗi cũ. Cá tra tại Vĩnh Long khác phạm vi toàn quốc, Cần Thơ và Đồng Tháp. Mít xô khác mít loại A/B. Dừa khô tính theo chục của doanh nghiệp khác dừa bán xô tại vườn tính 12 trái. Khoai lang theo kg khác theo tạ. Chưa có kỳ phù hợp cho ngô ngọt theo kg, ớt Mẫu Sơn, măng cụt bán xô, dưa leo bình quân tháng. Hai giá sầu riêng Ri 6 xô mới chỉ có một mốc mỗi nơi, An Bình 04/05 và Chợ Lách, Phụ Phụng 11/05.

- Bổ sung giá khảo sát đậu tương Hạc Thành ở cột đầu bảng III tháng 8. Ngô ngọt cùng bảng có đơn vị đồng/bắp nên mở chuỗi riêng. Báo Đồng Nai qua Vietnam.vn ngày 11/12 ghi nhận chuối cấy mô tại vườn ở Bàu Hàm. TTXVN ngày 14/07 xác nhận giá ớt tại ruộng Đồng Tháp. Mít Thái loại A tại Hiệp Đức theo Báo Đồng Tháp ngày 23/05 có khoảng giá, mốc đơn 10.000 đồng/kg của VOV giữ nguyên, hai biên trùng nhau.

- Mít Thái B tại Thạnh Phú ngày 23/05 theo Báo Đồng Tháp. VOV ngày 05/07 và 05/08 cùng ghi giá dừa khô khi thương lái tự thu hoạch tại vườn, không dùng giá chủ vườn thu hoạch sẵn. Đơn vị chục 12 trái. Các nhãn tháng trùng hoàn toàn định dạng mặc định được sinh từ ngày cuối kỳ.

### Tháng chưa có quan sát năm 2026 trong các chuỗi tháng nội địa

|Chuỗi|Tháng chưa có giá|
|---|---|
|Cà phê · Đắk Lắk · bình quân tháng|1, 3, 4, 5, 6, 7, 9, 10, 11, 12|
|Dưa hấu · ĐBSCL · bình quân tháng|2, 3, 4, 5, 6, 8, 9, 10, 11, 12|
|Thanh long ruột trắng · ĐBSCL · bình quân tháng|3, 4, 5, 6, 8, 9, 10, 12|
|Lúa Jasmine khô · ĐBSCL · bình quân tháng|1, 2, 3, 4, 6, 8, 9, 10, 11, 12|
|Lúa IR50404 khô · ĐBSCL · bình quân tháng|1, 2, 3, 4, 6, 8, 9, 10, 11, 12|
|Lúa OM6976 khô · ĐBSCL · bình quân tháng|1, 2, 3, 4, 6, 8, 9, 10, 11, 12|
|Heo hơi · Đồng Nai · khoảng giá phổ biến theo tháng|1, 12|
|Lợn hơi · Cần Thơ · khoảng giá theo tháng|1, 3, 4, 5, 6, 8, 11, 12|
|Tôm thẻ chân trắng 30–40 con/kg · Đồng Nai · khoảng giá theo tháng|1, 2, 3, 4, 12|
|Tôm thẻ chân trắng 40–45 con/kg · Đồng Nai · khoảng giá tại chợ theo tháng|1, 2, 3, 7, 10, 11, 12|
|Cá tra nguyên liệu · Việt Nam · khoảng giá tháng|1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12|
|Cá tra thương phẩm 0,7–1,0 kg/con · Việt Nam · giá bình quân tháng|1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12|
|Cá tra thương phẩm · Cần Thơ · khoảng giá tháng|2, 3, 4, 5, 6, 7, 9, 10, 11, 12|
|Cá tra nguyên liệu · Cần Thơ · khoảng giá tháng|1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12|
|Cá tra giống · Cần Thơ · khoảng giá tháng|3–12|
|Mít Thái · Cần Thơ · khoảng giá tháng|1–9|
|Bưởi da xanh · Cần Thơ · khoảng giá tháng|1–9|
|Cam sành · Cần Thơ · khoảng giá tháng|1–9, 12|
|Sầu riêng · Cần Thơ · khoảng giá tháng|1–9, 12|
|Xoài cát Hòa Lộc · Cần Thơ · khoảng giá tháng|1–10|
|Urê Cà Mau · An Giang · giá tháng theo báo cáo SNNMT|1, 5, 7, 9, 10, 11, 12|
|NPK Việt Nhật 16-6-8 · An Giang · giá tháng theo báo cáo SNNMT|1, 5, 6, 7, 9, 10, 11, 12|
|DAP Cà Mau · An Giang · theo báo cáo SNNMT|1, 4, 5, 6, 7, 8, 9, 10, 11, 12|
|DAP Cà Mau · An Giang · khảo sát xã/phường/đặc khu|1, 2, 3, 5, 7, 9, 10, 11, 12|
|Thép cuộn D6 CB240 · An Giang · giá công bố tháng|9, 10, 11, 12|
|Xi măng PCB40 · An Giang · giá công bố tháng (bao 50 kg)|1, 2, 9, 10, 11, 12|
|Cát xây · An Giang · bình quân khảo sát địa phương|9, 10, 11, 12|
|Gạch xây · An Giang · giá công bố tháng|9, 10, 11, 12|
|Xi măng Tây Đô PCB40 · Cần Thơ · tại nhà máy chưa VAT|1, 2, 3, 4, 5, 6, 7, 8, 9|
|Thép Tây Đô cuộn D6 CB240T · Cần Thơ · tại nhà máy chưa VAT|Đủ 12 tháng|
|Ngô hạt · Lâm Đồng · nguyên liệu thức ăn chăn nuôi · bình quân kỳ tháng|3, 8, 9, 10, 11, 12|
|Gạo ST25 · Lâm Đồng · bình quân tháng|3, 8, 9, 10, 11, 12|
|Gạo OM 5451 · Lâm Đồng · bình quân tháng|3, 8, 9, 10, 11, 12|
|Gạo Đài Thơm 8 · Lâm Đồng · bình quân tháng|3, 7, 8, 9, 10, 11, 12|
|Heo hơi · Lâm Đồng · bình quân tháng|3, 8, 9, 10, 11, 12|
|Tôm thẻ chân trắng 40–45 con/kg · Lâm Đồng · bình quân tháng|3, 4, 8, 9, 10, 11, 12|
|Ngô ngọt · phường Hạc Thành, Thanh Hóa · giá khảo sát chợ/siêu thị cuối tháng|4–12 (nguồn chuyển sang đồng/bắp)|
|Xoài Cát Chu · ĐBSCL · bình quân tháng|3, 4, 6, 9, 10, 11, 12|
|Sầu riêng Ri6 loại đẹp · ĐBSCL · bình quân thu mua tháng|1, 2, 4, 5, 6, 7, 9, 10, 11, 12|
|Chuối già · ĐBSCL · bình quân thu mua tháng|1, 2, 3, 4, 5, 6, 7, 8, 12|
|Dưa leo · ĐBSCL · bình quân thu mua tháng|1, 2, 4, 5, 6, 7, 8, 9, 11, 12|
|Đậu tương · Hạc Thành · theo tháng|Đủ 12 tháng|
|Ngô ngọt · Hạc Thành · bán lẻ theo bắp|1–3 (nguồn ghi đồng/kg)|

### Đối chiếu bổ sung bản tin Sở Công Thương Đắk Lắk đến 31/12/2026

96 ngày từ 24/02 đến 31/12, bổ sung 1.367 quan sát cho 18 chuỗi đã có. Mốc ngày theo tiêu đề bản tin, không xác nhận ngày giao dịch. Hai bản 26/03 trùng số chỉ tính một lần. Bản 09/06 có tiêu đề đầy đủ dù đường dẫn thiếu tháng. [Bản tin cuối năm](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-31-12-2026-6719.html) ghi ngày 31/12, thời gian đăng 23:16 ngày 30/12.

Dữ liệu bổ sung nằm trong JSON dakLakPriceBulletins của index.html. Mỗi hàng có ngày, URL và các giá xếp theo cột tên chuỗi, đơn vị, số trị số. Giá đơn và khoảng giá tách riêng. Không ghép Ri6 đẹp lựa với loại A hoặc Ri6 xô với loại B. Chỉ đọc dòng mủ nước tại nhà máy Bình Long. Khi đồng bộ thêm, đối chiếu cả bảng này lẫn market-prices.json, ưu tiên mốc đã có trong tệp JSON. Tại thời điểm PR 430 còn 15 chuỗi một mốc.

|Chuỗi|Mốc thêm|Tổng|
|---|---:|---:|
|Mủ nước cao su · Bình Long · tại nhà máy|96|197|
|Hạt điều tươi · Bình Phước · mức giá công bố|64|122|
|Hạt điều tươi · Bình Phước · khoảng giá công bố|32|75|
|Hạt ca cao xô · giá tham khảo (không nêu vùng)|96|195|
|Mắc ca tươi · Đắk Lắk · khoảng giá tham khảo|95|193|
|Bơ sáp · giá bán lẻ trong nước (không nêu vùng)|96|194|
|Bơ Booth · giá bán lẻ trong nước (không nêu vùng)|96|194|
|Bơ 034 · giá bán lẻ trong nước (không nêu vùng)|96|194|
|Bơ Hass · giá bán lẻ trong nước (không nêu vùng)|96|194|
|Bơ Pinkerton · giá bán lẻ trong nước (không nêu vùng)|96|194|
|Mật ong hoa cà phê · mật ong nuôi · giá tham khảo trong nước|96|196|
|Mật ong hoa nhãn · mật ong nuôi · giá tham khảo trong nước|96|196|
|Cà phê nhân xô · Đắk Lắk · giá bình quân tại mốc bản tin|96|197|
|Hồ tiêu · Đắk Lắk · giá thu mua tại mốc bản tin|96|197|
|Sầu riêng Ri6 loại A · ĐBSCL · khoảng giá công bố|50|108|
|Sầu riêng Ri6 loại A · ĐBSCL · mức giá đơn công bố|10|22|
|Sầu riêng Ri6 loại B · ĐBSCL · khoảng giá công bố|45|99|
|Sầu riêng Ri6 loại B · ĐBSCL · mức giá đơn công bố|15|31|

### Bổ sung dưa leo và giá tại Vĩnh Long ngày 31/12/2026

- Dưa leo ĐBSCL tháng 3, 8.700 đồng/kg. Báo cáo năm mục 2.4 trang in 31 ghi biên độ 8,7–10,9 nghìn đồng/kg và tháng 3 thấp nhất, tháng 10 cao nhất. Không đọc xấp xỉ từ đồ thị.
- Dừa khô nguyên liệu Vĩnh Long thêm ngày 12/04 và 08/07. Dừa thương lái tự hái tại Nhơn Phú thêm 16/01 và 17/03, ghi rõ lần tháng 3 là mức hỏi mua. Không gộp báo giá doanh nghiệp tính chục 10 trái.
- Khoai lang tím Nhật loại xô, Tân Lược và Mỹ Thuận. Giữ đúng 15 khoảng giá nông hộ theo kg. Cận trên nhân 60 để hiển thị cùng giá cao nhất theo tạ ngày 17/03. [Báo Vĩnh Long về đơn vị khoai tím Nhật](https://baovinhlong.com.vn/kinh-te/202408/gia-khoai-lang-tim-nhat-giam-59c0d60/) và [ghi nhận tại Tân Lược 08/07/2026](https://www.vietnam.vn/gia-nhieu-loai-nong-san-giam-manh). Các giá quy đổi không cộng vào số quan sát gốc. Không gán loại xô cho bản tin tháng 11 không nêu loại.
- Sau ghép còn 12 chuỗi một mốc. Bảng trên còn 9 dòng, cộng ngô ngọt Hạc Thành theo bắp, Ri6 xô An Bình và Ri6 xô Chợ Lách, Phụ Phụng. Giữ nguyên kỳ 9 tháng của Đồng Tháp vì mỗi năm chỉ có một kỳ như vậy. Khi cập nhật kiểm tra cả hai bảng nhúng và dữ liệu JSON.

### Đối chiếu ngô hạt Lâm Đồng ngày 01/01/2027

Chi cục công bố bình quân [tháng 1](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/02/1331.aspx) và [tháng 2](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/03/1345.aspx) cùng 10.000 đồng/kg. Cột giá phổ biến ghi 8.000 đồng/kg. [Bảng tháng 5](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/07/759.aspx) ghi trực tiếp 10.500 đồng/kg ở cột bình quân kỳ trước của dòng đầu nhóm nguyên liệu thức ăn chăn nuôi. Phần diễn giải xác nhận mặt hàng qua mức 11.000 đồng/kg và mức tăng 500 đồng/kg. Dùng ngày cuối tháng làm mốc biểu đồ.

Đã có 6 tháng, còn thiếu tháng 3 và tháng 8–12. Tổng cộng 2.042 quan sát trong officialAgriHistory, vẫn còn 12 chuỗi một mốc sau ghép. Hai bảng nhúng và quy đổi khoai tím không chứa ngô hạt Lâm Đồng.

### An Giang · đối chiếu ngày 01/01/2027

Thêm 17 giá tháng cho 6 chuỗi, nâng officialAgriHistory lên 2.059 quan sát. Sau ghép vẫn còn 12 chuỗi một mốc. Bảng thiếu phía trên đã trừ các kỳ này.

- [Phụ lục tháng 2](https://stc.angiang.gov.vn/Lists/QuanLyVanBan/Attachments/523/B%E1%BA%A3ng%20gi%C3%A1%20TT%20th%C3%A1ng%2002.2026%20%28trinh.pdf), [tháng 6](https://stc.angiang.gov.vn/Lists/QuanLyVanBan/Attachments/609/B%E1%BA%A3ng%20gi%C3%A1%20TT%20th%C3%A1ng%2006.2026.pdf) và [tháng 8](https://stc.angiang.gov.vn/Lists/QuanLyVanBan/Attachments/624/Bang%20gia%20thi%20truong%20thang%2008.2026.signed.pdf) ghi trực tiếp giá bình quân kỳ trước cho tháng 1, 5 và 7. Dùng STT 28 (PCB40 bao 50 kg), 30 (D6 CB240), 41 (cát xây) và 44 (gạch xây). Giữ trống PCB40 tháng 1–2 vì hai phụ lục tháng 2 và 3 mâu thuẫn. Tháng 6 dùng cột kỳ này, đối chiếu trang 4 báo cáo. Ngày cuối tháng là mốc kỳ.
- [Báo cáo 668/BC-STC](https://stc.angiang.gov.vn/Lists/QuanLyVanBan/Attachments/609/6Th-2026-AGI.pdf#page=3) ghi riêng giá tháng 6 của Urê Cà Mau và DAP Cà Mau, lần lượt theo SNNMT và khảo sát địa phương. Không dùng giá chung cho 6 tháng. Chưa ghép kỳ trước của phân bón vì phụ lục cho phép hàng tương đương. NPK ghi 16-6-8 trong báo cáo nhưng 16-16-8 trong phụ lục, chờ xác nhận.

### Giá Đắk Lắk theo ngày đăng báo · 01/01/2027

Đối chiếu 18 bản tin Báo Quân đội nhân dân từ [21/10](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-21-10-gia-ca-phe-tang-nhe-tren-hai-san-quoc-te-1061404) đến [26/12/2026](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-26-12-gia-ca-phe-va-ho-tieu-dong-loat-tang-1070574). Bổ sung 17 mốc cà phê và 13 mốc hồ tiêu theo đồng/kg. Hai chuỗi lần lượt có 114 và 107 mốc, còn thiếu 251 và 258 ngày trong năm. Không gán giá cho ngày thiếu bản tin. Ngày 26/10 chỉ lấy hồ tiêu vì giá cà phê nêu xấp xỉ. Liên kết gốc nằm ở từng quan sát.

Giữ riêng chuỗi của Sở Công Thương Đắk Lắk và các phép quy đổi khoai tím. Tổng 2.089 quan sát trong officialAgriHistory, còn 12 chuỗi một mốc sau ghép. Bảng tháng thiếu giữ nguyên vì dữ liệu bổ sung theo ngày đăng.

### Cần Thơ và Đắk Lắk · 01/01/2027

- Thống kê Cần Thơ, trang PDF 5 của hai báo cáo. Giá heo hơi [tháng 2](https://thongkecantho.nso.gov.vn/storage/manager/news/eEsSO5U-5405a239-da29-4a2a-8d5c-dad653c133ae.pdf#page=5) 73.000–79.000 đồng/kg và [tháng 7](https://thongkecantho.nso.gov.vn/storage/manager/news/hF932cL-010d5023-42a8-472e-89cf-65cd20abca00.pdf#page=5) 58.000–65.000 đồng/kg. Báo cáo tháng 2 phát hành tháng 3. Giữ trống tháng 1 vì chỉ có ngưỡng dưới và tháng 3 vì chưa tách rõ kỳ quý I.
- Báo Quân đội nhân dân, [01/10](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-1-10-gia-ho-tieu-gia-ca-phe-tang-giam-trai-chieu-1058947) đến [20/10](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-20-10-gia-ca-phe-tang-1061267). Thêm 17 giá cà phê và 16 giá hồ tiêu Đắk Lắk theo ngày đăng, đồng/kg. Riêng 07/10 chỉ xác minh cà phê. Tổng lần lượt 131 và 123 mốc, còn 234 và 242 ngày chưa có giá trên hai chuỗi này. Tách riêng bảng Sở Công Thương.
- Tổng 2.124 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc. Bảng thiếu đã cập nhật cho lợn hơi Cần Thơ.

### Đắk Lắk · hoàn tất tháng 9/2026 theo bản tin ngày · 01/01/2027

Bổ sung 44 giá từ 22 bản tin Báo Quân đội nhân dân, từ [01/09](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-1-9-gia-ca-phe-tang-1055486) đến [29/09](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-29-9-gia-ca-phe-tiep-tuc-di-ngang-1058709). Mỗi chuỗi đủ 30 ngày tháng 9, theo ngày đăng, đơn vị đồng/kg. [Bản tin 27/09](https://www.qdnd.vn/quoc-te/doi-song/ban-tin-nong-san-hom-nay-27-9-gia-ca-phe-tang-nhe-ho-tieu-on-dinh-1058502) được duyệt theo URL riêng vì nằm ở chuyên mục khác. Giữ riêng bảng của Sở Công Thương và chuỗi bình quân tháng.

Cà phê có 153 mốc, còn 212 ngày trống. Hồ tiêu có 145 mốc, còn 220 ngày trống. Tổng 2.168 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc. Các kỳ thiếu theo tháng không đổi.

### Đắk Lắk · hoàn tất tháng 8/2026 theo bản tin ngày · 01/01/2027

Bổ sung 44 giá từ 22 bản tin Báo Quân đội nhân dân, gồm [03/08](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-3-8-gia-ca-phe-tang-gia-ho-tieu-giam-1051828), [04/08](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-4-8-gia-ca-phe-giam-1051947) và [05/08](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-5-8-gia-ca-phe-chung-lai-ho-tieu-on-dinh-1052089) tra từ danh mục lưu trữ. Từng quan sát có liên kết riêng. Cà phê và hồ tiêu Đắk Lắk có đủ 31 ngày tháng 8, theo ngày đăng, đơn vị đồng/kg. Không quy thành giá bình quân tháng hoặc gộp với bảng của Sở Công Thương.

Cà phê có 175 mốc, còn 190 ngày trống. Hồ tiêu có 167 mốc, còn 198 ngày trống. Tổng 2.212 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc. Các kỳ thiếu theo tháng không đổi.

### Đắk Lắk · bản tin tháng 7/2026 · 01/01/2027

Bổ sung 54 giá Đắk Lắk (đồng/kg) từ 28 bản tin Báo Quân đội nhân dân, theo ngày đăng. Hồ tiêu đủ 31/31 ngày tháng 7, cà phê đạt 29/31. Giữ trống cà phê [06/07](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-6-7-gia-ca-phe-cao-nhat-trong-3-thang-gia-ho-tieu-on-dinh-1047806) do thiếu giá tỉnh và [26/07](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-26-7-gia-ca-phe-duy-tri-o-muc-thap-1050787) do có hai mức riêng ở Cư M’gar và Buôn Hồ. Không gộp với giá của Sở Công Thương.

Năm 2026 có 201 mốc cà phê (thiếu 164 ngày) và 195 mốc hồ tiêu (thiếu 170 ngày). Tổng 2.266 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi.

### Đắk Lắk · bản tin tháng 6/2026 · 01/01/2027

Bổ sung 47 giá Đắk Lắk (đồng/kg) từ 24 bản tin Báo Quân đội nhân dân theo ngày đăng. Hồ tiêu đủ 30/30 ngày tháng 6, cà phê đạt 29/30. [Ngày 27/06](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-27-6-gia-ca-phe-tang-ho-tieu-on-dinh-1046426) chưa có mức cà phê riêng của tỉnh. Giữ chú thích xấp xỉ cho giá cà phê các ngày [03/06](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-3-6-gia-ca-phe-va-ho-tieu-dong-loat-giam-1042216), [06/06](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-6-6-gia-ho-tieu-dao-chieu-tang-tro-lai-1042974) và [16/06](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-16-6-gia-ho-tieu-on-dinh-1044475) theo cách diễn đạt của nguồn.

Năm 2026 có 224 mốc cà phê (thiếu 141 ngày) và 219 mốc hồ tiêu (thiếu 146 ngày). Tổng 2.313 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi.

### Đắk Lắk · bản tin tháng 5/2026 · 01/01/2027

Bổ sung 48 giá Đắk Lắk (đồng/kg) từ 25 bản tin Báo Quân đội nhân dân theo ngày đăng, giữ nhãn xấp xỉ cho 15 mức được mô tả là quanh hoặc khoảng. Hồ tiêu đạt 30/31 ngày tháng 5, cà phê đạt 28/31. Chưa xác minh được bản tin 25/05. Các bản tin [03/05](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-3-5-gia-ca-phe-tang-1037843) và [24/05](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-24-5-gia-ca-phe-tang-1041008) chỉ có giá hồ tiêu riêng cho Đắk Lắk.

Năm 2026 có 247 mốc cà phê (thiếu 118 ngày) và 244 mốc hồ tiêu (thiếu 121 ngày). Tổng 2.361 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi. [Báo Cần Thơ 30/04](https://baocantho.com.vn/dao-quanh-thi-truong-30-4-2026--a203408.html) xác nhận măng cụt bán xô 60.000–65.000 đồng/kg đã lưu cùng ngày, không thêm điểm trùng.

### Đắk Lắk · bản tin tháng 4/2026 · 01/01/2027

Bổ sung 47 giá Đắk Lắk (đồng/kg) từ 25 bản tin Báo Quân đội nhân dân theo ngày đăng. Giữ nhãn xấp xỉ cho 6 mức giá. Cà phê đủ 30/30 ngày tháng 4, hồ tiêu đạt 27/30. Các bản tin [20/04](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-20-4-gia-ca-phe-giam-ho-tieu-phuc-hoi-nhe-lua-gao-di-ngang-1035878), [29/04](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-29-4-gia-ca-phe-giam-nhe-1037301) và [30/04](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-30-4-gia-ca-phe-tang-manh-1037503) chưa có giá hồ tiêu riêng cho Đắk Lắk.

Năm 2026 có 272 mốc cà phê (thiếu 93 ngày) và 266 mốc hồ tiêu (thiếu 99 ngày). Tổng 2.408 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi. [Bài đăng ngày 05/05 tại Vĩnh Long](https://giaca.nsvl.com.vn/Info.aspx?id=55202614515154) dẫn lại bản tin Báo Cần Thơ 30/04, không tạo mốc măng cụt mới.

### Đắk Lắk · bản tin tháng 3/2026 · 01/01/2027

Bổ sung 52 giá Đắk Lắk (đồng/kg) từ 27 bản tin Báo Quân đội nhân dân theo ngày đăng. Giữ nhãn xấp xỉ cho 5 mức giá. Cà phê đạt 30/31 ngày tháng 3, hồ tiêu đạt 28/31. Chưa xác minh được bản tin 14/03. Các bản tin [09/03](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-9-3-gia-ca-phe-di-ngang-ho-tieu-tang-nhe-1029372) và [25/03](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-25-3-gia-ca-phe-giam-lua-gao-lang-song-ho-tieu-on-dinh-1031857) chưa có giá hồ tiêu riêng cho Đắk Lắk. [Bản tin 24/03](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-gia-ca-phe-ho-tieu-di-ngang-1031702) có ngày trong bài nhưng không có ngày trong URL, kiểm thử bằng đường dẫn chính xác.

Năm 2026 có 299 mốc cà phê (thiếu 66 ngày) và 291 mốc hồ tiêu (thiếu 74 ngày). Tổng 2.460 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi.

### Đắk Lắk · bản tin tháng 2/2026 · 01/01/2027

Bổ sung 38 giá Đắk Lắk (đồng/kg) từ 22 bản tin Báo Quân đội nhân dân theo ngày đăng. Giữ nhãn xấp xỉ cho 6 mức giá. Cà phê đạt 22/28 ngày tháng 2. Ngày 04, 12, 20 và 23 chỉ có giá theo địa bàn nhỏ hơn tỉnh, [16/02](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-gia-ca-phe-va-ho-tieu-duy-tri-o-muc-cao-1026530) tổng kết tuần trước, [26/02](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-26-2-gia-ca-phe-tang-manh-1027620) chưa rõ giá riêng Đắk Lắk. Hồ tiêu đạt 26/28 ngày. [12/02](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-12-2-gia-ca-phe-tang-gia-ho-tieu-giam-nhe-1025874) chỉ nêu mức giảm, [27/02](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-27-2-gia-ca-phe-duy-tri-da-tang-ho-tieu-tiep-tuc-giam-1027774) nêu khoảng giá theo chất lượng.

Năm 2026 có 316 mốc cà phê (thiếu 49 ngày) và 312 mốc hồ tiêu (thiếu 53 ngày). Tổng 2.498 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi.

### Đắk Lắk · bản tin tháng 1/2026 · 01/01/2027

Bổ sung 43 giá Đắk Lắk (đồng/kg) từ 23 bản tin Báo Quân đội nhân dân theo ngày đăng. Cà phê đạt 26/31 ngày tháng 1, thiếu 11, 12, 13, 24 và 25. Hồ tiêu đạt 27/31 ngày, thiếu 11, 13, 26 và 28. Chưa xác minh được ngày 11. [Ngày 13/01](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-13-1-gia-ca-phe-ho-tieu-di-ngang-1021293) chỉ có khoảng giá hồ tiêu và không có giá cà phê đơn của tỉnh. Ngày 12 và 24 chỉ có giá cà phê theo địa bàn nhỏ hơn tỉnh. Không lấy giá hồ tiêu từ liên kết [25/01](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-25-1-gia-ho-tieu-cham-moc-150-000-dong-1023023) trong bài [26/01](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-26-1-gia-ca-phe-neo-cao-1023062) làm giá ngày 26.

Năm 2026 có 337 mốc cà phê (thiếu 28 ngày) và 334 mốc hồ tiêu (thiếu 31 ngày). Tổng 2.541 quan sát trong officialAgriHistory. Sau ghép còn 12 chuỗi một mốc, bảng thiếu theo tháng không đổi.

Ngày chưa có giá đơn theo bản tin QĐND tại Đắk Lắk năm 2026, tách khỏi các chuỗi của Sở Công Thương.

|Tháng|Cà phê|Hồ tiêu|
|---|---|---|
|01|11, 12, 13, 24, 25|11, 13, 26, 28|
|02|04, 12, 16, 20, 23, 26|12, 27|
|03|14|09, 14, 25|
|04|Đủ|20, 29, 30|
|05|03, 24, 25|25|
|06|27|Đủ|
|07|06, 26|Đủ|
|08|Đủ|Đủ|
|09|Đủ|Đủ|
|10|Đủ|07, 21, 23|
|11|21|02, 15, 21, 25, 28, 29|
|12|09, 10, 11, 12, 21, 24, 31|08, 09, 10, 12, 19, 21, 24, 31|

### Hạc Thành · đối chiếu 12 phụ lục năm 2026 · 01/01/2027

Bổ sung 20 giá tại phường Hạc Thành, Thanh Hóa từ 10 phụ lục tháng. Giữ nguyên 4 quan sát tháng 2 và 8 đã có. Đối chiếu cột Hạc Thành với đơn vị ở từng dòng mục III, không lấy bình quân tỉnh. Mốc cuối tháng dùng để định danh kỳ khảo sát.

- Đậu tương đủ 12 tháng theo đồng/kg, dòng 8 quý I và dòng 9 từ tháng 4.
- Ngô ngọt có 3 tháng theo đồng/kg (dòng 6 tháng 1–3) và 9 tháng theo đồng/bắp (dòng 7 tháng 4–12). Giữ hai biểu đồ riêng, không nối giá khác đơn vị hoặc quy đổi trọng lượng bắp.
- Tổng 2.561 quan sát trong officialAgriHistory. Sau ghép còn 10 chuỗi một mốc, gồm 8 chuỗi trong bảng và 2 chuỗi Ri6 xô theo xã ở bảng nhúng.

Bản tin Trung tâm tư vấn quy hoạch Thanh Hóa theo tháng năm 2026 gồm [T1](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-1-2026/), [T2](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-2-2026/), [T3](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-3-2026/), [T4](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-4-2026/), [T5](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-5-2026/), [T6](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-6-2026/), [T7](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-7-2026/), [T8](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-8-2026/), [T9](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-9-2026/), [T10](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-10-2026/), [T11](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-11-2026/), [T12](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-12-2026/).

### Đắk Lắk · bổ sung bản tin tháng 10/2026 · 01/01/2027

Đối chiếu bản tin Báo Quân đội nhân dân tại Đắk Lắk theo ngày đăng, đơn vị đồng/kg. [Ngày 14/10](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-14-10-gia-ca-phe-va-ho-tieu-tang-nhe-1060531) ghi cà phê 93.200, hồ tiêu 139.000. [Ngày 26/10](https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-26-10-gia-ca-phe-tai-tay-nguyen-duoi-muc-90-000-dong-kg-1062056) ghi cà phê quanh 89.500, giữ nhãn xấp xỉ như các bản tin tháng 2–5. Giữ nguyên giá hồ tiêu 26/10 đã có. Các mức giá khớp bảng Sở Công Thương nhúng trong index.html, hai nguồn có chuỗi riêng trong app.js. Chỉ thêm ba mốc còn thiếu của báo.

Cà phê đủ 31 ngày tháng 10, đạt 339/365 ngày năm 2026, còn thiếu 26. Hồ tiêu có 28 ngày tháng 10, thiếu 07, 21 và 23, đạt 335/365 ngày năm 2026, còn thiếu 30. Tổng 2.564 quan sát trong officialAgriHistory. Sau ghép còn 10 chuỗi một mốc. Các khoảng trống theo tháng không đổi.

### Đắk Lắk · rà soát bảng giá tháng 6–12/2026 · 01/01/2027

Bổ sung 311 mốc trên 16 chuỗi từ 21 bảng giá gốc của Sở Công Thương Đắk Lắk. Dùng ngày ở tiêu đề, trong đó bản 30/07 đăng 03/08 và bản 05/08 đăng 04/08. Ngày 12/06 khớp ngày đăng và URL dù tiêu đề thừa một dấu gạch chéo. Khi đó chưa dùng bản ghi sai năm 13/10/226, đã đối chiếu bổ sung ngày 02/01/2027.

- Mỗi ngày có giá cà phê và tiêu Đắk Lắk, mủ nước tại nhà máy Bình Long, điều tươi Bình Phước (17 giá đơn, 4 khoảng), 5 loại bơ bán lẻ, 2 loại mật ong nuôi và Ri6 loại A, B ĐBSCL. Giữ riêng Ri6 xô theo xã.
- Ca cao xô và mắc ca tươi Đắk Lắk có 19 mốc mỗi chuỗi. Ngày 20 và 21/07 có hai khoảng ca cao mâu thuẫn, không có dòng mắc ca tươi Đắk Lắk. Dòng mắc ca lặp cùng giá chỉ tính một lần.
- Bảng dakLakPriceBulletins trong index.html đạt 117 ngày, 1.678 mốc. market-prices.json giữ 2.564 mốc officialAgriHistory. Sau ghép còn 10 chuỗi một mốc. Bảng tháng thiếu và các ngày thiếu của Báo Quân đội nhân dân giữ nguyên.

Nguồn năm 2026 gồm [12/06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-6-2026-6308.html), [02/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-7-2026-6347.html), [20/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-7-2026-6378.html), [21/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-7-2026-6381.html), [22/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-7-2026-6388.html), [23/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-7-2026-6391.html), [24/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-7-2026-6393.html), [28/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-7-2026-6401.html), [30/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-7-2026-6408.html), [31/07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-31-7-2026-6407.html), [04/08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-8-2026-6410.html), [05/08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-8-2026-6411.html), [10/08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-8-2026-6427.html), [13/08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-13-8-2026-6437.html), [14/08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-14-8-2026-6438.html), [20/08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay20-8-2026-6449.html), [04/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-4-9-2026-6469.html), [05/11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-11-2026-6595.html), [06/11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-06-11-2026-6598.html), [12/11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-11-2026-6608.html), [02/12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-2-12-2026-6651.html).

### Thép Tây Đô · bổ sung tháng 1–6/2026 · 01/01/2027

Đối chiếu sáu phụ lục công bố giá vật liệu xây dựng của Sở Xây dựng TP Cần Thơ, mục V, doanh nghiệp 5.1, cột [5]. Thép Tây Đô cuộn phi 6 CB240T tại nhà máy trước VAT, đồng/kg. Ngày cuối tháng là mốc biểu đồ cho kỳ công bố. Lưu ngày báo giá của doanh nghiệp riêng trong evidenceLocator. Đọc độc lập từng phụ lục kể cả khi giá không đổi.

|Kỳ công bố|Trang PDF|STT|Ngày báo giá|Đồng/kg|
|---|---:|---:|---|---:|
|[Tháng 1/2026](https://kinhtexaydung.gov.vn/wp-content/uploads/2026/09/CBGVLXD-Can-Tho-T1-2026.pdf#page=16)|16|203|12/01/2026|13.360|
|[Tháng 2/2026](https://kinhtexaydung.gov.vn/wp-content/uploads/2026/09/1578.-Cong-bo-gia-thang-02-nam-2026-da-gop.pdf#page=16)|16|203|10/02/2026|13.760|
|[Tháng 3/2026](https://kinhtexaydung.gov.vn/wp-content/uploads/2026/09/2473-CV-Cong-bo-gia-VLXD-TPCT-Thang-03-da-gop.pdf#page=15)|15|198|10/02/2026|13.760|
|[Tháng 4/2026](https://kinhtexaydung.gov.vn/wp-content/uploads/2026/09/CV-Cong-bo-gia-VLXD-TPCT-T4.signed-da-gop.pdf#page=18)|18|233|31/03/2026|14.810|
|[Tháng 5/2026](https://kinhtexaydung.gov.vn/wp-content/uploads/2026/09/CV-Cong-bo-gia-VLXD-TPCT-T5.signed-da-gop.pdf#page=18)|18|233|29/04/2026|14.810|
|[Tháng 6/2026](https://kinhtexaydung.gov.vn/wp-content/uploads/2026/09/CBGVLXD-T6.pdf#page=18)|18|233|29/04/2026|14.810|

Chuỗi có 11 tháng liên tiếp, thiếu tháng 12. Giữ nguyên các mốc tháng 7–11 và khoảng trống xi măng Tây Đô PCB40. Tổng 2.570 mốc trong officialAgriHistory, sau ghép còn 10 chuỗi một mốc.

### Rau quả ĐBSCL · đối chiếu bản tin 1, 5 và 14 · 01/01/2027

Bổ sung 6 giá bình quân tuần tại ĐBSCL theo ngày phát hành bản tin ISPAE / AGROINFOS. Đọc mức giá in trực tiếp trong phần diễn giải trang 4, đơn vị đồng/kg. Cột giá tuần này ở [phụ lục trang 7 số 14](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2014_2026.pdf#page=7) cũng xác nhận cả hai mức tháng 4.

|Bản tin|Ri 6 loại đẹp|Thanh long ruột trắng|Xoài Cát Chu|
|---|---:|---:|---:|
|[05/01/2026 · số 1](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2001_2026%281%29.pdf#page=4)|62.333|19.000|Đã có|
|[02/02/2026 · số 5](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2005_2026.pdf#page=4)|Đã có|24.000|25.667|
|[13/04/2026 · số 14](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2014_2026.pdf#page=4)|76.833|13.500|Đã có|

Giữ nhãn ước tính tuần theo ngày công bố, tách khỏi chuỗi ngày cuối kỳ, giá tháng và Ri6 xô theo xã. Ba chuỗi trên lần lượt đạt 23, 23 và 21 mốc. Tổng 2.576 quan sát trong officialAgriHistory. Sau ghép còn 10 chuỗi một mốc, bảng tháng thiếu giữ nguyên.

### Giá nông hộ Vĩnh Long từ 30/11 đến 28/12/2026

Bổ sung 243 giá tại nông hộ Vĩnh Long từ 9 bảng gốc, mỗi bảng 27 mặt hàng. Hai bản ngày 14/12 có ảnh giống nhau, chỉ tính một lần. Tách riêng lúa OM 18 và OM 5451 ướt vụ Thu Đông. Không ghép cá tra tại doanh nghiệp chế biến với chuỗi khác. Giữ nguyên dừa theo chục. Khoai tím Nhật xô Mỹ Thuận, Tân Lược có 24 khoảng giá theo kg và 25 mốc cao nhất theo tạ 60 kg sau quy đổi, không tính thêm 9 giá quy đổi vào số quan sát gốc.

[30/11](https://giaca.nsvl.com.vn/Info.aspx?id=3011202610368486) · [04/12](https://giaca.nsvl.com.vn/Info.aspx?id=4122026102745344) · [07/12](https://giaca.nsvl.com.vn/Info.aspx?id=712202695149189) · [11/12](https://giaca.nsvl.com.vn/Info.aspx?id=111220269502888) · [14/12](https://giaca.nsvl.com.vn/Info.aspx?id=14122026135520524) · [18/12](https://giaca.nsvl.com.vn/Info.aspx?id=18122026101843155) · [21/12](https://giaca.nsvl.com.vn/Info.aspx?id=2112202610026135) · [25/12](https://giaca.nsvl.com.vn/Info.aspx?id=2512202695922101) · [28/12](https://giaca.nsvl.com.vn/Info.aspx?id=281220269528298)

vinhLongFarmPrices có 629 quan sát trên 35 chuỗi, 24 ngày khảo sát. Chưa có bảng từ 12/05 đến 29/11 trong tập này. Không có Ri6 ở 9 bảng mới. officialAgriHistory giữ 2.576 quan sát. Sau ghép còn 10 chuỗi một mốc, gồm hai chuỗi Ri6 xô theo xã. Bảng tháng thiếu giữ nguyên.

### Khảo sát Vĩnh Long từ 23/01 đến 27/11/2026 · cá tra, khoai tím và Ri6

Từ 66 bảng tại nông hộ của Trung tâm Khuyến nông Vĩnh Long, thêm 148 khoảng giá gốc theo ngày khảo sát, đơn vị đồng/kg. URL từng ngày nằm trong vinhLongFarmPrices.

- Cá tra tại các công ty chế biến thêm 66, đạt 88 mốc. Không ghép sang địa bàn khác.
- Khoai tím Nhật xô Mỹ Thuận, Tân Lược thêm 61, đạt 85 mốc. Biểu đồ giá cao nhất có 86 mốc sau quy đổi theo tạ 60 kg.
- Ri6 xô Chợ Lách, Phụ Phụng thêm 21, đạt 22 mốc từ [08/05](https://giaca.nsvl.com.vn/Info.aspx?id=85202610958637) đến [20/07](https://giaca.nsvl.com.vn/Info.aspx?id=2072026101534626). An Bình vẫn chỉ có 04/05.
- Khoai tím ngày 22, 25/05 và 15, 19, 22/06 chờ xác minh vì giá 49.000–80.000 có dấu hiệu lệch dòng với xà lách xoong và chanh. Không đảo giá. Hai bảng [17/08](https://giaca.nsvl.com.vn/Info.aspx?id=178202694929794) và [21/08](https://giaca.nsvl.com.vn/Info.aspx?id=218202610658328) cùng ghi 17/08, xem kết quả đối chiếu từng dòng ngày 02/01/2027 bên dưới. Các ngày 17/04, 09/10, 26/10 chưa rõ ngày khảo sát. Ngày 27/07 chỉ lấy một bảng.
- Còn rà các mặt hàng khác trong 66 bảng. Tổng nhúng Vĩnh Long 777 quan sát trên 35 chuỗi, 90 ngày. officialAgriHistory giữ 2.576 quan sát. Sau ghép còn 9 chuỗi một mốc gồm 8 chuỗi trong bảng và Ri6 An Bình. Bảng tháng thiếu giữ nguyên.

### Giá nông hộ Vĩnh Long năm 2026 · các mặt hàng còn lại trong 66 bảng

Đã đối chiếu 66 bảng giá tại nông hộ của Trung tâm Khuyến nông Vĩnh Long từ [23/01](https://giaca.nsvl.com.vn/Info.aspx?id=2312026101747381) đến [27/11](https://giaca.nsvl.com.vn/Info.aspx?id=2711202695635476). Trong 1.773 dòng, giữ nguyên 148 mốc đã có, thêm 1.581 mốc trên 34 chuỗi và để trống 44 dòng chờ xác minh.

- Giữ dừa theo chục, các mặt hàng khác theo kg. Tách nghêu, tôm theo cỡ và địa bàn. Tách lúa OM 5454 và OM 5451. Bổ sung riêng vụ Hè Thu cho OM 18 và OM 5451 từ [10/07](https://giaca.nsvl.com.vn/Info.aspx?id=1072026102727281), mỗi giống 23 mốc. Lúa ML tròn ướt vụ Hè Thu có 10 mốc.
- Chưa dùng 30 dòng từ nhãn đến chanh ở năm bảng 22, 25/05 và 15, 19, 22/06 có dấu hiệu lệch giá. Bốn dòng lúa 02 và 06/03 thiếu đơn vị. Mười giá ghi số chưa rõ gồm tôm sú 20 con ngày 23 và 30/01, cam sành 30/01, chanh không hạt 01 và 05/06, xà lách xoong 29/06 và 30/10, lúa ML 07, 11 và 14/09.
- vinhLongFarmPrices có 2.358 quan sát trên 38 chuỗi và 90 ngày. Giữ nguyên 2.576 quan sát trong officialAgriHistory và các phép quy đổi. Sau ghép còn 9 chuỗi một mốc, gồm 8 chuỗi trong bảng và Ri6 xô An Bình. Các ngày chưa rõ ở checkpoint trước và bảng thiếu theo tháng vẫn giữ nguyên.

### Đắk Lắk · xác minh bản tin ngày 13/10/2026 · 02/01/2027

Bổ sung 15 giá trong [bản tin 6535 của Sở Công Thương Đắk Lắk](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-10-226-6535.html). Tiêu đề và URL ghi năm 226. Mục giá tiêu ghi hôm nay 13/10, trang gốc hiển thị 13/10/2026 lúc 11:02. Cả [bản 12/10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-10-2026-6533.html) và [bản 14/10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-10-2026-6536.html) đều dẫn đến bài 6535 và ghi 13/10/2026. Dùng ngày bản tin theo các bằng chứng này.

Giữ riêng hồ tiêu Đắk Lắk 139.000 đồng/kg của Sở và 138.500 đồng/kg của Báo Quân đội nhân dân. Ri6 ĐBSCL loại A 65.000–70.000 đồng/kg và loại B 58.000 đồng/kg không ghép với Ri6 xô theo xã. Những giá khác lấy trực tiếp từ các bảng mủ nước, điều tươi, ca cao, mắc ca, bơ, mật ong và cà phê.

dakLakPriceBulletins có 1.693 giá trên 118 ngày. Sau khi ghép với dữ liệu gốc, cà phê và tiêu của Sở đều đạt 219 ngày, mỗi chuỗi còn 146 ngày chưa có mốc. officialAgriHistory giữ 2.576 quan sát, Vĩnh Long giữ 2.358. Còn 9 chuỗi một mốc, 44 dòng Vĩnh Long chờ xác minh và các khoảng trống trong bảng tháng.

### Vĩnh Long · đối chiếu hai bảng cùng ghi 17/08/2026 ngày 02/01/2027

[Bảng đăng ngày 17/08](https://giaca.nsvl.com.vn/Info.aspx?id=178202694929794) và [bảng đăng ngày 21/08](https://giaca.nsvl.com.vn/Info.aspx?id=218202610658328) đều ghi ngày khảo sát 17/08/2026. Đối chiếu từng dòng của hai ảnh gốc theo mặt hàng, địa bàn, quy cách, đơn vị và cả hai cận giá. Ghi một lần 19 dòng khớp hoàn toàn vào ngày 17/08, dùng URL bản đăng cùng ngày. Giữ dừa theo chục, các mặt hàng khác theo kg. Không tạo mốc 21/08.

Tám dòng khác giá gồm lúa OM 18 và OM 5451 vụ Hè Thu, cá tra, heo hơi, mít Thái, xà lách xoong, khoai tím và tôm sú 20 con. Lúa ML chỉ có ở bảng đăng sau. Giữ trống cả 9 dòng này và không quy đổi khoai tím.

Vĩnh Long có 2.377 quan sát trên 38 chuỗi, 91 ngày. Vẫn còn 44 dòng chờ xác minh trong 66 bảng trước đó. Các ngày 17/04, 09/10 và 26/10 chưa có ngày khảo sát rõ ràng. Sau ghép còn 9 chuỗi một mốc, bảng thiếu theo tháng giữ nguyên.

### Cần Thơ · cá tra giống và trái cây năm 2026 · đối chiếu 02/01/2027

Bổ sung 14 khoảng giá theo tháng từ năm báo cáo của Thống kê Cần Thơ, đơn vị đồng/kg. Ngày cuối tháng dùng để đánh dấu kỳ báo cáo.

- Cá tra giống [tháng 1](https://thongkecantho.nso.gov.vn/storage/manager/report_ktxh/XKzAYG0-e92c62df-7537-4f28-94c4-8052933ecd3b.pdf#page=6) 82.000–84.000 và [tháng 2](https://thongkecantho.nso.gov.vn/storage/manager/news/eEsSO5U-5405a239-da29-4a2a-8d5c-dad653c133ae.pdf#page=5) 67.000–70.000. Không dùng cho cá thương phẩm hoặc cá nguyên liệu.
- [Tháng 10](https://thongkecantho.nso.gov.vn/storage/manager/report_ktxh/TAVNktG-b46b7c21-2552-4283-b52c-edfafd47f4e4.pdf#page=4) và [tháng 11](https://thongkecantho.nso.gov.vn/storage/manager/news/pYsssQV-8c607bec-6ced-4b8e-aef3-d5ba58502d77.pdf#page=4) đều ghi mít Thái 12.000–35.000, bưởi da xanh 22.000–28.000, cam sành 4.000–11.000 và sầu riêng 30.000–55.000. Xoài cát Hòa Lộc tháng 11 ở mức 35.000–45.000.
- [Báo cáo năm, trang PDF 17](https://thongkecantho.nso.gov.vn/storage/manager/news/zx18Y9u-03f47db4-ea20-42ca-8d0e-2e86c0c0b0d1.pdf#page=17) ghi rõ giá tháng 12 của mít Thái, bưởi da xanh và xoài cát Hòa Lộc, từng mức trùng với tháng 11. Không lấy giá sầu riêng ghi chung cuối năm làm giá tháng 12. Không gộp sầu riêng với Ri6 xô, xoài cát Hòa Lộc với Cát Chu hoặc mít Thái với mít phân loại.

Tổng 2.590 quan sát trong officialAgriHistory. Sau ghép còn 9 chuỗi một mốc. Vĩnh Long vẫn còn 44 dòng của 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### Cá tra thương phẩm Cần Thơ · đối chiếu 02/01/2027

[Thống kê Cần Thơ, báo cáo tháng 8, mục c) Thủy sản, trang in 3, trang PDF 5](https://thongkecantho.nso.gov.vn/storage/manager/news/6pxdtqV-e4df9631-3329-4e27-bc92-4143f942f49f.pdf#page=5) ghi giá cá tra thương phẩm 29.000–30.000 đồng/kg. Mốc 31/08 biểu thị kỳ tháng 8. Không áp dụng cho cá tra nguyên liệu, cá giống hay các tháng khác.

Chuỗi có giá tháng 1 và 8, còn thiếu tháng 2–7 và 9–12. Tổng 2.591 quan sát trong officialAgriHistory. Sau ghép còn 8 chuỗi một mốc gồm 7 chuỗi trong bảng và Ri6 xô xã An Bình. Vĩnh Long còn 44 dòng của 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### Vật liệu Tây Đô tháng 12/2026 · đối chiếu 02/01/2027

Đối chiếu [Công văn 11799 ngày 23/12/2026](https://cdn.thuvienphapluat.vn/uploads/tvpldatanew/phap-luat/tramydangtran/2026-12-26/CV-11799.pdf) và [phụ lục đóng dấu, trang 1](https://cdn.thuvienphapluat.vn/uploads/tvpldatanew/phap-luat/tramydangtran/2026-12-26/PL-CV-11799.pdf#page=1) của Sở Xây dựng Cần Thơ, bản lưu trên Thư Viện Pháp Luật. Phần A, dòng 1 của từng doanh nghiệp, cột [12] là giá bán tại nhà máy chưa VAT.

- Mục I, 1.1, xi măng bao Tây Đô PCB40 80.000 đồng/bao 50 kg theo văn bản ngày 25/11. Còn thiếu tháng 1–9.
- Mục III, 3.1, thép cuộn phi 6 CB240T 14.310 đồng/kg theo báo giá ngày 03/11. Đã đủ 12 tháng.

Mốc 31/12 đại diện tháng công bố. Giữ nguyên kỳ tháng 11. Tổng 2.593 quan sát trong officialAgriHistory. Sau ghép còn 8 chuỗi một mốc, gồm 7 chuỗi trong bảng và Ri6 xô xã An Bình. Vĩnh Long còn 44 dòng của 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### Mít Đồng Tháp · đối chiếu 02/01/2027

Bổ sung hai mốc theo ngày đăng tại Đồng Tháp, đơn vị đồng/kg.

- [VOV ngày 09/10/2026](https://vov.vn/thuong-tru-nhap/dong-thap-trai-mit-tang-gia-ky-luc-nha-vuon-phan-khoi-post1339703.vov) ghi mít Thái siêu sớm khoảng 40.000. Hai biên trùng nhau để biểu diễn một mức xấp xỉ, ghi rõ trên nhãn. Giữ riêng mốc hồi cứu đăng 11/11.
- [Báo Đồng Tháp ngày 09/11/2026](https://baodongthap.vn/gia-mit-giam-manh-a247041.html) ghi thương lái thu mua mít ruột đỏ tại Long Định khoảng 25.000–30.000. Bản tin VOV 11/11 có cùng khoảng giá nhưng khác ngày và nguồn. Không gộp giá loại A1, B hay mít Thái loại lớn.

Hai chuỗi đều có 3 bản tin. Tổng 2.595 quan sát trong officialAgriHistory, còn 8 chuỗi một mốc sau ghép. Bảng thiếu theo tháng không đổi. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### Dừa khô và măng cụt ĐBSCL · đối chiếu 02/01/2027

Bổ sung 13 khoảng giá từ 8 bản tin gốc của Báo Cần Thơ. Mốc biểu đồ theo ngày đăng năm 2026, không tính lại bài đăng lại ở Vĩnh Long.

|Ngày và nguồn|Dừa khô thương lái tự hái|Dừa khô hái sẵn|Dừa khô hái sẵn chuẩn xuất khẩu|Măng cụt bán cho thương lái và vựa|
|---|---:|---:|---:|---:|
|[29/05](https://baocantho.com.vn/dao-quanh-thi-truong-ngay-29-5-a205791.html)|35–45|50–55|—|—|
|[24/06](https://baocantho.com.vn/dao-quanh-thi-truong-ngay-24-6-a207938.html)|40–45|50–55|—|—|
|[20/06](https://baocantho.com.vn/dao-quanh-thi-truong-20-6-2026--a207619.html)|—|—|—|22–30|
|[17/07](https://baocantho.com.vn/dao-quanh-thi-truong-17-07-2026--a209902.html)|20–30|35–45|—|—|
|[22/08](https://baocantho.com.vn/dao-quanh-thi-truong-a213240.html)|25–40|50–60|—|—|
|[05/09](https://baocantho.com.vn/dao-quanh-thi-truong-ngay-5-9-a214407.html)|—|—|—|35–40|
|[19/09](https://baocantho.com.vn/dao-quanh-thi-truong-ngay-19-9-a215738.html)|50–60|—|65–70|—|
|[24/10](https://baocantho.com.vn/dao-quanh-thi-truong-a219043.html)|—|—|75–80|—|

Giá dừa tính bằng nghìn đồng/chục 12 trái, măng cụt bằng nghìn đồng/kg. Dữ liệu lưu bằng đồng. Ngày 20/06 và 24/10 nêu Cần Thơ và các tỉnh ĐBSCL. Măng cụt không nêu hạng, giữ riêng với măng cụt bán xô 30/04. Không gộp dừa loại lớn, giá riêng Vĩnh Long hay giá tại vựa vào các dòng mới. Ngày 24/10 không ghi rõ bên thu hoạch dừa tại vườn nên chỉ dùng giá dừa bẻ sẵn đạt chuẩn xuất khẩu.

Tổng 2.608 quan sát trong officialAgriHistory. Sau ghép còn 8 chuỗi một mốc. Bảng thiếu tháng không đổi. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### 02/01/2027 · Tôm thẻ tại chợ Đồng Nai năm 2026

Thêm 5 kỳ tôm thẻ chân trắng 40–45 con/kg tại các chợ Đồng Nai. Phụ lục Sở Tài chính, STT 13, mã 01.011, cột (5) và (6) ghi giá phổ biến thấp nhất và cao nhất trong kỳ. [Tháng 4](https://stc.dongnai.gov.vn/uploads/stc/news/2026/05/phu-luc-thang-4.pdf#page=1), [Tháng 5](https://stc.dongnai.gov.vn/uploads/stc/news/2026/06/phu-luc-thang-5.pdf#page=1), [Tháng 6](https://stc.dongnai.gov.vn/uploads/stc/news/2026/07/bc-gia-thi-truong-thang-6.pdf#page=7), [Tháng 8](https://stc.dongnai.gov.vn/uploads/stc/news/2026/09/phu-luc-thang-8.xls), [Tháng 9](https://stc.dongnai.gov.vn/vi/news/Tin-Gia-ca-thi-truong/bao-cao-tinh-hinh-gia-ca-thi-truong-thang-9-nam-2026-12205.html?download=1&id=0#page=4). Tháng 4 ghi 220.000–250.000 đồng/kg, bốn kỳ còn lại đều ghi 220.000–240.000 đồng/kg. Tháng 8 dùng Sheet2!F22:G22, tháng 9 dùng trang 4 của PDF (bản quét đảo thứ tự). Ngày cuối tháng chỉ dùng để đặt mốc biểu đồ. Giữ riêng chuỗi 30–40 con/kg. Còn thiếu tháng 1–3, 7 và 10–12 cho cỡ 40–45.

Sau bổ sung có 2613 quan sát, 8 chuỗi một mốc. Vĩnh Long còn 44/66 bảng cần xác minh và 9 dòng ngày 17/08 đang giữ lại.

### 02/01/2027 · Giá lúa khô ĐBSCL theo tuần

Bổ sung 36 giá lúa khô trung bình tại một số tỉnh ĐBSCL, đồng/kg, theo mục thị trường trong nước trang 4 của từng báo cáo. Tuần 01 giữ nguyên kỳ 29/12/2025–02/01/2026 và đặt mốc tại ngày kết thúc. Tuần 03, 04, 05, 07, 09 và 11 ghi năm bắt đầu 2025, chỉ lưu ngày kết thúc ghi rõ trong bản tin năm 2026. Bản số 15 xác nhận bằng đầu trang 20/04/2026 và kỳ 13–17/04 trong nội dung dù tiêu đề tệp còn ghi số 14. Chưa dùng số 14 do tháng kết thúc không khớp. Không quy đổi thành giá tháng.

|Bản tin|Cuối tuần 2026|Jasmine|IR50404|OM6976|
|---|---|---:|---:|---:|
|[1](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2001_2026.pdf#page=4)|02/01|7700|6700|7133|
|[3](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2003_2026.pdf#page=4)|16/01|7800|6800|7233|
|[4](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2004_2026.pdf#page=4)|23/01|7800|6820|7267|
|[5](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2005_2026.pdf#page=4)|30/01|7900|6820|7233|
|[7](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2007_2026.pdf#page=4)|20/02|8050|6960|7267|
|[9](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2009_2026.pdf#page=4)|06/03|7350|6920|7500|
|[11](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2011_2026.pdf#page=4)|20/03|7300|6520|6700|
|[15](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2015_2026.pdf#page=4)|17/04|6900|6480|6733|
|[18](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2018_2026.pdf#page=4)|08/05|7200|6700|7133|
|[21](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2021_2026.pdf#page=4)|29/05|7200|6720|7100|
|[22](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2022_2026.pdf#page=4)|05/06|7200|6720|7067|
|[24](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2024_2026.pdf#page=4)|19/06|7400|6720|7133|

Jasmine và IR50404 mỗi chuỗi có 28 mốc tuần, OM6976 có 20 mốc. Trong các số 01–24 còn thiếu 12, 14, 16 và 19. Giữ riêng OM9764. Tổng 2.649 quan sát trong officialAgriHistory. Bảng thiếu theo tháng và 8 chuỗi một mốc sau ghép không đổi. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### 02/01/2027 · Cà phê nhân xô Đắk Lắk theo tuần

Thêm 7 giá cà phê nhân xô Đắk Lắk từ trang 8 các báo cáo tuần, dòng tỉnh, cột Trung bình. Giữ riêng giá ngày của Sở Công Thương và Báo Quân đội nhân dân. Tuần 09 in sai năm bắt đầu, tuần 21 ghi ngày bắt đầu sau ngày kết thúc nên chỉ lưu ngày cuối kỳ. Tuần 24 dùng kỳ 15–19/06 ghi ở phần thị trường trong nước, khớp báo cáo phát hành 22/06.

|Bản tin|Ngày cuối kỳ 2026|Đồng/kg|
|---|---|---:|
|[3](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2003_2026.pdf#page=8)|16/01|98113|
|[9](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Ca%20phe/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2009_2026.pdf#page=8)|06/03|95753|
|[11](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Ca%20phe/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2011_2026.pdf#page=8)|20/03|91693|
|[19](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2019_2026.pdf#page=8)|15/05|87833|
|[20](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2020_2026.pdf#page=8)|22/05|86153|
|[21](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2021_2026.pdf#page=8)|29/05|88073|
|[24](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Ca%20phe/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2024_2026.pdf#page=8)|19/06|89353|

Chuỗi đạt 27 mốc tuần. Trong các báo cáo số 01–24 còn thiếu 15 và 23. Tổng 2.656 quan sát trong officialAgriHistory, còn 8 chuỗi một mốc sau ghép. Bảng thiếu tháng không đổi. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### 02/01/2027 · Ri 6 loại đẹp theo địa phương

Bổ sung 40 giá Ri 6 loại đẹp từ 20 phụ lục trang 7 của báo cáo rau quả ISPAE / AGROINFOS. Mỗi địa phương dùng dòng riêng và cột giá tuần này (ước tính), đồng/kg. Mốc là ngày phát hành. Giữ nguyên bình quân ĐBSCL, giá tháng và Ri 6 xô theo xã. Ngày 25/05 hai địa phương cùng ghi 48.667 đồng/kg.

|Bản tin 2026|Đồng Tháp|TP. Cần Thơ|
|---|---:|---:|
|[2026-01-05](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2001_2026%281%29.pdf#page=7)|61667|63000|
|[2026-01-12](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2002_2026.pdf#page=7)|60333|62500|
|[2026-01-26](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2004_2026.pdf#page=7)|59333|64000|
|[2026-02-02](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2005_2026.pdf#page=7)|69000|64000|
|[2026-02-24](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20tu%E1%BA%A7n%207_2026.pdf#page=7)|74333|65000|
|[2026-03-09](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2009_2026.pdf#page=7)|86000|70667|
|[2026-03-16](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2010_2026.pdf#page=7)|95667|70000|
|[2026-03-23](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2011_2026.pdf#page=7)|94000|70000|
|[2026-03-30](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2012_2026.pdf#page=7)|87667|73000|
|[2026-04-06](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2013_2026.pdf#page=7)|90333|78333|
|[2026-04-13](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2014_2026.pdf#page=7)|79667|74000|
|[2026-04-20](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2015_2026.pdf#page=7)|79333|75000|
|[2026-04-28](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2016_2026.pdf#page=7)|76667|77000|
|[2026-05-04](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2017_2026.pdf#page=7)|49000|65333|
|[2026-05-11](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2018_2026.pdf#page=7)|50000|67333|
|[2026-05-18](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2019_2026.pdf#page=7)|52000|51000|
|[2026-05-25](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2020_2026.pdf#page=7)|48667|48667|
|[2026-06-01](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2021_2026.pdf#page=7)|48000|50000|
|[2026-06-08](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2022_2026.pdf#page=7)|46000|51667|
|[2026-06-15](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2023_2026.pdf#page=7)|44333|50000|

Hai chuỗi còn thiếu số 03, 06, 08 trong các bản tin 01–23 và chưa có kỳ sau 15/06. Tổng 2.696 quan sát trong officialAgriHistory. Sau ghép còn 8 chuỗi một mốc, gồm Ri 6 xô An Bình. Bảng thiếu tháng giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Giá rau quả theo địa phương năm 2026

Bổ sung 197 mức giá từ 20 bản tin rau quả ISPAE / AGROINFOS, trang 7, cột giá tuần này (ước tính), đồng/kg. Mốc là ngày phát hành. Mỗi biểu đồ dùng một dòng địa phương, tách khỏi bình quân ĐBSCL và giá ngày. Không sử dụng cột tuần trước hoặc mức thay đổi.

|Mặt hàng|Địa phương|Số mốc|
|---|---|---:|
|Dưa hấu|Đồng Tháp, TP. Cần Thơ, Vĩnh Long|60|
|Dưa leo|Đồng Tháp, TP. Cần Thơ|40|
|Thanh long ruột trắng|Đồng Tháp, Tây Ninh|40|
|Xoài Cát Chu|Đồng Tháp, Vĩnh Long, An Giang|57|

Nguồn theo ngày phát hành năm 2026 gồm [05/01](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2001_2026%281%29.pdf#page=7), [12/01](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2002_2026.pdf#page=7), [26/01](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2004_2026.pdf#page=7), [02/02](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2005_2026.pdf#page=7), [24/02](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20tu%E1%BA%A7n%207_2026.pdf#page=7), [09/03](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2009_2026.pdf#page=7), [16/03](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2010_2026.pdf#page=7), [23/03](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2011_2026.pdf#page=7), [30/03](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2012_2026.pdf#page=7), [06/04](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2013_2026.pdf#page=7), [13/04](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2014_2026.pdf#page=7), [20/04](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2015_2026.pdf#page=7), [28/04](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2016_2026.pdf#page=7), [04/05](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2017_2026.pdf#page=7), [11/05](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2018_2026.pdf#page=7), [18/05](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2019_2026.pdf#page=7), [25/05](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2020_2026.pdf#page=7), [01/06](https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2021_2026.pdf#page=7), [08/06](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2022_2026.pdf#page=7), [15/06](https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Rau%20qua/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2023_2026.pdf#page=7).

Ngày 30/03, giá thanh long vùng ghi 15.500 ở trang 4 và 15.000 ở trang 7. Giữ số trang 4 hiện có, đánh dấu chênh lệch. Trang 7 ghi riêng Đồng Tháp 22.000 và Tây Ninh 8.000. Riêng xoài An Giang chưa có dòng ở số 01, 02 và 04. Cả 10 chuỗi còn thiếu số 03, 06, 08 trong 23 bản tin đầu và chưa có mốc sau 15/06.

Tổng 2.893 quan sát trong officialAgriHistory. Bảng thiếu tháng không đổi. Sau ghép còn 8 chuỗi một mốc. Ri 6 xô An Bình 04/05 đã có trong dữ liệu nhúng. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### 02/01/2027 · Tôm nguyên liệu Cà Mau theo kỳ bản tin

Thêm 66 giá tại Cà Mau từ 22 bản tin Bộ Công Thương. Ba chuỗi có 27 kỳ mỗi chuỗi. Đọc số trực tiếp trong mục giá nguyên liệu tại Cà Mau, đơn vị đồng/kg. Ngày cuối trên trục biểu đồ của từng báo cáo chỉ dùng để đặt mốc đầu, giữa hoặc cuối tháng. Không lấy số xấp xỉ từ đường giá, không tính ngược từ chênh lệch. Giữ nguyên giá kỳ hiện tại kể cả khi phần so sánh với kỳ cũ không khớp.

|Kỳ năm 2026|Mốc trục|Sú 20 con/kg|Sú 30 con/kg|Thẻ 20 con/kg|
|---|---|---:|---:|---:|
|[Giữa tháng 01/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_01_2026_f121c.pdf#page=24)|2026-01-15|280000|165000|255000|
|[Đầu tháng 02/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_02_2026__1__15154.pdf#page=22)|2026-02-05|280000|166000|255000|
|[Cuối tháng 03/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_31_03_2026_58610.pdf#page=27)|2026-03-26|280000|165000|250000|
|[Giữa tháng 04/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_4_2026_8e393.pdf#page=28)|2026-04-16|280000|165000|248000|
|[Đầu tháng 05/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_5_2026_9e791.pdf#page=22)|2026-05-07|285000|170000|255000|
|[Cuối tháng 05/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_so_ra_ngay_29_5_2026_5bc2b.pdf#page=22)|2026-05-21|285000|170000|255000|
|[Đầu tháng 06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_6_2026_889ab.pdf#page=30)|2026-06-04|288000|170000|257000|
|[Giữa tháng 06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_22_6_2026_694be.pdf#page=22)|2026-06-11|288000|170000|257000|
|[Cuối tháng 06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_6_2026_a85f5.pdf#page=28)|2026-06-25|300000|170000|260000|
|[Đầu tháng 07/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_13_7_2026_cb613.pdf#page=26)|2026-07-09|300000|170000|264000|
|[Cuối tháng 07/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_h___p_qu___II_2026_ra_ng__y_31_7_2026_b497a.pdf#page=25)|2026-07-23|300000|170000|264000|
|[Đầu tháng 08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_8_2026_93736.pdf#page=25)|2026-08-06|300000|170000|262000|
|[Giữa tháng 08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_8_2026_a226f.pdf#page=22)|2026-08-13|304000|173000|263000|
|[Cuối tháng 08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_28_8_2026_8ef66.pdf#page=26)|2026-08-20|304000|173000|263000|
|[Đầu tháng 09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_9_2026_3f96b.pdf#page=24)|2026-09-04|300000|177000|265000|
|[Giữa tháng 09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_9_2026_4217d.pdf#page=29)|2026-09-17|300000|175000|262000|
|[Cuối tháng 09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_9_2026_47bae.pdf#page=27)|2026-09-24|300000|175000|262000|
|[Giữa tháng 10/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_10_2026_d237c.pdf#page=32)|2026-10-15|300000|171000|260000|
|[Cuối tháng 10/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_k___t_qu___III_2026_ra_ng__y_30_10_2026_480b4.pdf#page=26)|2026-10-22|300000|172000|262000|
|[Giữa tháng 11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_11_2026_a2d86.pdf#page=26)|2026-11-12|300000|170000|264000|
|[Cuối tháng 11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_11_2026_a7f04.pdf#page=28)|2026-11-26|300000|170000|265000|
|[Cuối tháng 12/2026](https://moit.gov.vn/tin-tuc/ban-tin-thi-truong-nong-lam-thuy-san-so-ra-ngay-30-12-2026.html)|2026-12-24|306000|175000|270000|

[Bản cuối tháng 12, trang PDF 27](https://cdn-v.congthuong.vn/files/2026/12/31/ban-tin-thi-truong-nlts-tong-ket-quy-iv-ra-ngay-30-12-2026-1798687284.pdf#page=27) theo liên kết của Bộ. Chưa nhập cuối tháng 1 vì [bản 30/01, trang 22](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_01_2026_e76ce.pdf#page=22) ghi năm 2025. Các khoảng chưa có mốc khác gồm giữa và cuối tháng 2, đầu tháng 3, đầu và cuối tháng 4, giữa tháng 7, đầu tháng 10 và đầu tháng 12. Không gộp tôm ao bạt hoặc giá chợ.

Tổng 2.959 quan sát trong officialAgriHistory. Bảng thiếu tháng và 8 chuỗi một mốc sau ghép giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Giá nguyên liệu tôm Phú Yên

Thêm 108 giá nguyên liệu tôm ở Phú Yên từ 27 bản tin của Bộ Công Thương, đủ cả 12 tháng. Mỗi giá được nêu trực tiếp trong mục Tại Phú Yên. Biểu đồ dùng ngày phát hành và giữ nhãn kỳ, không lấy ngày của biểu đồ Cà Mau. Đơn vị đồng/kg, cỡ tính theo con/kg.

|Bản tin và kỳ|Trang|Sú 50|Sú 40|Sú 30|Thẻ 100|
|---|---|---:|---:|---:|---:|
|[Đầu tháng 01/2026 · bản tin 12/01/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_01_2026_0c52a.pdf#page=30)|30|220000|250000|300000|104000|
|[Giữa tháng 01/2026 · bản tin 21/01/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_01_2026_f121c.pdf#page=24)|24|220000|250000|300000|105000|
|[Đầu tháng 02/2026 · bản tin 12/02/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_02_2026__1__15154.pdf#page=22)|22|220000|250000|300000|110000|
|[Giữa tháng 3/2026 · bản tin 20/03/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_3_2026_3df22.pdf#page=24)|24|220000|250000|300000|95000|
|[Cuối tháng 3/2026 · bản tin 31/03/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_31_03_2026_58610.pdf#page=27)|27|220000|250000|300000|95000|
|[Giữa tháng 4/2026 · bản tin 20/04/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_4_2026_8e393.pdf#page=28)|28|220000|250000|300000|95000|
|[Đầu tháng 5/2026 · bản tin 12/05/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_5_2026_9e791.pdf#page=22)|22|220000|250000|300000|95000|
|[Giữa tháng 5/2026 · bản tin 21/05/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_5_2026_f8918.pdf#page=28)|28|220000|250000|300000|95000|
|[Cuối tháng 5/2026 · bản tin 29/05/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_so_ra_ngay_29_5_2026_5bc2b.pdf#page=21)|21–22|220000|250000|300000|93000|
|[Đầu tháng 6/2026 · bản tin 12/06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_6_2026_889ab.pdf#page=30)|30|220000|250000|300000|93000|
|[Giữa tháng 6/2026 · bản tin 22/06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_22_6_2026_694be.pdf#page=22)|22|220000|250000|300000|90000|
|[Cuối tháng 6/2026 · bản tin 30/06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_6_2026_a85f5.pdf#page=28)|28|220000|250000|300000|90000|
|[Đầu tháng 7/2026 · bản tin 13/07/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_13_7_2026_cb613.pdf#page=26)|26|220000|250000|300000|90000|
|[Cuối tháng 7/2026 · bản tin 31/07/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_h___p_qu___II_2026_ra_ng__y_31_7_2026_b497a.pdf#page=25)|25|220000|250000|300000|90000|
|[Đầu tháng 8/2026 · bản tin 12/08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_8_2026_93736.pdf#page=25)|25|220000|250000|300000|87000|
|[Giữa tháng 8/2026 · bản tin 21/08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_8_2026_a226f.pdf#page=22)|22|220000|250000|300000|87000|
|[Cuối tháng 8/2026 · bản tin 28/08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_28_8_2026_8ef66.pdf#page=26)|26|220000|250000|300000|87000|
|[Đầu tháng 9/2026 · bản tin 11/09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_9_2026_3f96b.pdf#page=23)|23|220000|250000|300000|90000|
|[Giữa tháng 9/2026 · bản tin 21/09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_9_2026_4217d.pdf#page=29)|29|220000|250000|300000|90000|
|[Cuối tháng 9/2026 · bản tin 30/09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_9_2026_47bae.pdf#page=27)|27|220000|250000|300000|92000|
|[Giữa tháng 10/2026 · bản tin 20/10/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_10_2026_d237c.pdf#page=32)|32|220000|250000|300000|92000|
|[Cuối tháng 10/2026 · bản tin 30/10/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_k___t_qu___III_2026_ra_ng__y_30_10_2026_480b4.pdf#page=25)|25–26|220000|250000|300000|93000|
|[Đầu tháng 11/2026 · bản tin 11/11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_11_2026_67bd0.pdf#page=29)|29|220000|250000|300000|93000|
|[Giữa tháng 11/2026 · bản tin 20/11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_11_2026_a2d86.pdf#page=26)|26|220000|250000|300000|93000|
|[Cuối tháng 11/2026 · bản tin 30/11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_11_2026_a7f04.pdf#page=27)|27–28|220000|250000|300000|95000|
|[Giữa tháng 12/2026 · bản tin 21/12/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_12_2026_335ea.pdf#page=24)|24|220000|250000|300000|97000|
|[Cuối tháng 12/2026 · bản tin 30/12/2026](https://moit.gov.vn/tin-tuc/ban-tin-thi-truong-nong-lam-thuy-san-so-ra-ngay-30-12-2026.html)|27|220000|250000|300000|97000|

[Bản PDF 30/12, trang 27](https://cdn-v.congthuong.vn/files/2026/12/31/ban-tin-thi-truong-nlts-tong-ket-quy-iv-ra-ngay-30-12-2026-1798687284.pdf#page=27). Loại [kỳ cuối tháng 1](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_01_2026_e76ce.pdf#page=22) vì đoạn Phú Yên ghi 01/2025. Chưa có giá đối chiếu cho giữa và cuối tháng 2, đầu tháng 3, đầu và cuối tháng 4, giữa tháng 7, đầu tháng 10 và đầu tháng 12.

Checkpoint gồm 3067 quan sát trong officialAgriHistory. Bảng thiếu tháng và 8 chuỗi một mốc sau ghép giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Cá ngừ đại dương Phú Yên

Thêm 20 giá cá ngừ đại dương tại Phú Yên trong mục giá nguyên liệu trong nước của Bộ Công Thương. Ngày trên biểu đồ là ngày ra bản tin. Giữ nhãn đầu, giữa hoặc cuối tháng theo nguồn. Hai chuỗi độc lập, không dùng kỳ này để suy ra giá kỳ trước.

|Bản tin|Trang PDF|Cỡ|Đồng/kg|
|---|---:|---|---:|
|[Giữa tháng 01/2026 · bản tin 21/01/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_01_2026_f121c.pdf#page=24)|24|Không nêu|100000|
|[Cuối tháng 3/2026 · bản tin 31/03/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_31_03_2026_58610.pdf#page=27)|27|Không nêu|102000|
|[Cuối tháng 5/2026 · bản tin 29/05/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_so_ra_ngay_29_5_2026_5bc2b.pdf#page=22)|22|Không nêu|103000|
|[Giữa tháng 6/2026 · bản tin 22/06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_22_6_2026_694be.pdf#page=22)|22|30 kg/con|103000|
|[Cuối tháng 6/2026 · bản tin 30/06/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_6_2026_a85f5.pdf#page=28)|28|Không nêu|103000|
|[Đầu tháng 7/2026 · bản tin 13/07/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_13_7_2026_cb613.pdf#page=26)|26|30 kg/con|103000|
|[Cuối tháng 7/2026 · bản tin 31/07/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_h___p_qu___II_2026_ra_ng__y_31_7_2026_b497a.pdf#page=25)|25|Không nêu|103000|
|[Đầu tháng 8/2026 · bản tin 12/08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_8_2026_93736.pdf#page=26)|26|30 kg/con|103000|
|[Giữa tháng 8/2026 · bản tin 21/08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_8_2026_a226f.pdf#page=22)|22|30 kg/con|103000|
|[Cuối tháng 8/2026 · bản tin 28/08/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_28_8_2026_8ef66.pdf#page=26)|26|Không nêu|103000|
|[Đầu tháng 9/2026 · bản tin 11/09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_9_2026_3f96b.pdf#page=23)|23|30 kg/con|103000|
|[Giữa tháng 9/2026 · bản tin 21/09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_9_2026_4217d.pdf#page=29)|29|30 kg/con|103000|
|[Cuối tháng 9/2026 · bản tin 30/09/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_9_2026_47bae.pdf#page=27)|27|Không nêu|105000|
|[Giữa tháng 10/2026 · bản tin 20/10/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_10_2026_d237c.pdf#page=32)|32|30 kg/con|105000|
|[Cuối tháng 10/2026 · bản tin 30/10/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_k___t_qu___III_2026_ra_ng__y_30_10_2026_480b4.pdf#page=26)|26|Không nêu|105000|
|[Đầu tháng 11/2026 · bản tin 11/11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_11_2026_67bd0.pdf#page=29)|29|30 kg/con|115000|
|[Giữa tháng 11/2026 · bản tin 20/11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_11_2026_a2d86.pdf#page=26)|26|30 kg/con|115000|
|[Cuối tháng 11/2026 · bản tin 30/11/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_11_2026_a7f04.pdf#page=28)|28|Không nêu|115000|
|[Giữa tháng 12/2026 · bản tin 21/12/2026](https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_12_2026_335ea.pdf#page=24)|24|Không nêu|115000|
|[Cuối tháng 12/2026 · bản tin 30/12/2026](https://moit.gov.vn/tin-tuc/ban-tin-thi-truong-nong-lam-thuy-san-so-ra-ngay-30-12-2026.html)|27|30 kg/con|115000|

[Bản PDF 30/12, trang 27](https://cdn-v.congthuong.vn/files/2026/12/31/ban-tin-thi-truong-nlts-tong-ket-quy-iv-ra-ngay-30-12-2026-1798687284.pdf#page=27). Loại kỳ 30/01 vì mục Phú Yên ghi năm 2025. Các số 12/02, 20/03, 12/05, 21/05 và 12/06 ghi 30 con/kg, chưa xác minh được quy cách nên không đảo đơn vị.

Chuỗi 30 kg/con chưa có tháng 1–5. Chuỗi không nêu cỡ thiếu tháng 2 và 4. Tổng 3.087 quan sát trong officialAgriHistory. Bảng thiếu theo tháng của các chuỗi cũ và 8 chuỗi một mốc sau ghép giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Ri6 xô và đẹp lựa theo ba vùng

Bổ sung 90 khoảng giá trong 15 bảng của Sở Công Thương Đắk Lắk. Mỗi cặp cột theo vùng ghi giá Ri6 xô và đẹp lựa, đơn vị đồng/kg, ngày theo bản tin. Giữ riêng giá cấp xã Vĩnh Long, giá loại A/B và các bình quân tuần, tháng, quý.

|Ngày năm 2026|Tây Nam Bộ xô|Đẹp lựa|Đông Nam Bộ xô|Đẹp lựa|Tây Nguyên xô|Đẹp lựa|
|---|---:|---:|---:|---:|---:|---:|
|[04/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-02-2026-6137.html)|25000–28000|60000–65000|25000–30000|55000–60000|25000–30000|52000–54000|
|[05/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-02-2026-6138.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[06/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-02-2026-6140.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[09/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-02-2026-6147.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[10/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-02-2026-6149.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[11/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-02-2026-6150.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[12/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-02-2026-6151.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[23/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-02-2026-6154.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[24/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-02-2026-6157.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[25/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-02-2026-6160.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[26/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-02-2026-6161.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[02/03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-03-2026-6164.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[03/03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-3-2026-6165.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[04/03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-3-2026-6166.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|
|[05/03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-3-2026-6168.html)|25000–28000|55000–60000|25000–30000|55000–60000|25000–30000|52000–54000|

Có 11 kỳ tháng 2 và 4 kỳ tháng 3 trên mỗi chuỗi. Chưa có mốc tháng 1 và tháng 4–12 cho cùng quy cách. [Ngày 06/03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-3-2026-6171.html) chuyển sang bảng phân loại khác, không dùng dòng loại C và xô lùa cho Ri6 xô.

Checkpoint gồm 3.177 quan sát trong officialAgriHistory. Còn 8 chuỗi một mốc sau ghép, gồm Ri6 xô An Bình. Bảng thiếu tháng của các chuỗi cũ không đổi. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Sầu riêng Ri6 Đồng Nai và ĐBSCL

Bổ sung 235 mốc giá sầu riêng Ri6 từ 106 bảng của Sở Công Thương Đắk Lắk. Giữ địa bàn ghi ở từng dòng. Tách riêng mức giá đơn và khoảng giá. Ngày trên biểu đồ là ngày bản tin. Không dùng cột thay đổi hoặc dòng thương lượng. Giá loại A và B tại ĐBSCL trong các bảng này đã khớp dữ liệu hiện có sau ghép.

|Ngày bản tin|Đồng Nai A|Đồng Nai B|Đồng Nai C|ĐBSCL C|
|---|---:|---:|---:|---:|
|[2026-05-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-5-2026-6275.html)|46000–50000|35000|—|—|
|[2026-05-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-5-2026-6276.html)|48000–52000|35000–37000|—|—|
|[2026-05-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-5-2026-6279.html)|50000–52000|35000–37000|—|—|
|[2026-05-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-5-2026-6281.html)|50000–52000|35000–37000|—|—|
|[2026-05-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-5-2026-6282.html)|50000–52000|35000–37000|—|—|
|[2026-05-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-5-2026-6283.html)|49000|35000–37000|—|—|
|[2026-05-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-5-2026-6284.html)|40000–41000|25000|—|—|
|[2026-06-01](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-6-2026-6286.html)|40000–41000|25000|—|—|
|[2026-06-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-6-2026-6289.html)|41000–45000|27000–30000|—|—|
|[2026-06-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-6-2026-6294.html)|41000–45000|27000–30000|—|—|
|[2026-06-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-6-2026-6295.html)|41000|26000|—|—|
|[2026-06-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-6-2026-6296.html)|45000–48000|30000–34000|—|—|
|[2026-06-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-6-2026-6299.html)|45000–48000|30000–34000|—|—|
|[2026-06-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-2026-6303.html)|40000–45000|27000–29000|—|—|
|[2026-06-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-6-2026-6304.html)|40000–45000|27000–30000|—|—|
|[2026-06-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-6-2026-6307.html)|40000–45000|27000–30000|—|—|
|[2026-06-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-6-2026-6308.html)|40000–45000|27000–30000|—|—|
|[2026-06-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-6-2026-6311.html)|41000–45000|26000–29000|—|—|
|[2026-06-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-6-2026-6312.html)|41000–45000|26000–29000|—|—|
|[2026-06-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-6-2026-6323.html)|41000–45000|26000–29000|—|—|
|[2026-06-18](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-6-2026-6326.html)|40000–42000|25000|—|—|
|[2026-06-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-6-2026-6327.html)|40000–42000|25000|—|—|
|[2026-06-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-6-2026-6329.html)|40000–42000|25000|—|—|
|[2026-06-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-6-2026-6331.html)|40000–42000|25000|—|—|
|[2026-06-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-6-2026-6335.html)|42000–48000|30000–38000|—|—|
|[2026-06-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-6-2026-6338.html)|40000–48000|30000–38000|—|—|
|[2026-06-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-6-2026-6339.html)|40000–48000|30000–38000|—|—|
|[2026-06-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-6-2026-6343.html)|40000–45000|30000–35000|—|—|
|[2026-06-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-6-2026-6345.html)|40000–45000|30000–35000|—|—|
|[2026-07-01](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-7-2026-6346.html)|40000–45000|30000–35000|—|—|
|[2026-07-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-7-2026-6347.html)|40000–45000|30000–35000|—|—|
|[2026-07-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-7-2026-6348.html)|40000–45000|30000–35000|—|—|
|[2026-07-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6-7-2026-6350.html)|40000–45000|30000–35000|—|—|
|[2026-07-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-7-2026-6351.html)|40000–45000|30000–35000|—|—|
|[2026-07-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-7-2026-6353.html)|40000–45000|30000–35000|—|—|
|[2026-07-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-9-7-2026-6355.html)|40000–45000|30000–35000|—|—|
|[2026-07-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-7-2026-6357.html)|38000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-7-2026-6363.html)|38000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-7-2026-6364.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-7-2026-6369.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-7-2026-6371.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-7-2026-6374.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-7-2026-6378.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-7-2026-6381.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-7-2026-6388.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-7-2026-6391.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-7-2026-6393.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-7-2026-6397.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-7-2026-6401.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-7-2026-6403.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-7-2026-6408.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-07-31](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-31-7-2026-6407.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-08-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-8-2026-6409.html)|36000–42000|26000–30000|16000–20000|10000–15000|
|[2026-08-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-8-2026-6410.html)|36000–42000|26000–30000|16000–20000|10000–15000|
|[2026-08-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-8-2026-6411.html)|36000–42000|26000–30000|16000–20000|10000–15000|
|[2026-08-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-8-2026-6417.html)|36000–42000|26000–30000|16000–20000|10000–15000|
|[2026-08-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-07-8-2026-6426.html)|36000–42000|26000–30000|16000–20000|10000–15000|
|[2026-08-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-8-2026-6427.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-08-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-8-2026-6431.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-08-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-8-2026-6434.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-08-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-13-8-2026-6437.html)|35000–42000|25000–30000|15000–20000|10000–15000|
|[2026-08-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-14-8-2026-6438.html)|37000–40000|25000|—|—|
|[2026-08-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-8-2026-6442.html)|37000–40000|25000|—|—|
|[2026-08-18](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-8-2026-6443.html)|37000–40000|25000|—|—|
|[2026-08-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-8-2026-6447.html)|37000–40000|25000|—|—|
|[2026-08-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay20-8-2026-6449.html)|37000–40000|25000|—|—|
|[2026-08-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-8-2026-6450.html)|37000–40000|25000|—|—|
|[2026-08-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-8-2026-6455.html)|37000–40000|25000|—|—|
|[2026-08-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-8-2026-6458.html)|37000–40000|25000|—|—|
|[2026-08-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-8-2026-6460.html)|37000–40000|25000|—|—|
|[2026-08-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-8-2026-6462.html)|37000–40000|25000|—|—|
|[2026-09-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-9-2026-6466.html)|37000–40000|25000|—|—|
|[2026-09-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-4-9-2026-6469.html)|25000–35000|22000|—|—|
|[2026-09-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-9-2026-6472.html)|25000–35000|22000|—|—|
|[2026-09-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-9-2026-6473.html)|25000–35000|22000|—|—|
|[2026-09-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-9-2026-6474.html)|25000–35000|22000|—|—|
|[2026-09-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-9-2026-6475.html)|25000–35000|22000|—|—|
|[2026-09-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-9-2026-6477.html)|25000–35000|22000|—|—|
|[2026-09-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-9-2026-6486.html)|25000–35000|22000|—|—|
|[2026-10-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-10-2026-6536.html)|—|—|—|27000|
|[2026-10-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-10-2026-6539.html)|—|—|—|27000|
|[2026-10-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-10-2026-6557.html)|—|—|—|30000|
|[2026-10-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-101003-6561.html)|—|—|—|30000–33000|
|[2026-10-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-10-2026-6562.html)|—|—|—|30000–33000|
|[2026-10-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6563.html)|—|—|—|30000–33000|
|[2026-10-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-10-2026-6566.html)|—|—|—|30000–33000|
|[2026-10-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-10-2026-6568.html)|—|—|—|30000–33000|
|[2026-10-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-10-2026-6569.html)|—|—|—|30000–33000|
|[2026-10-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-10-2026-6571.html)|—|—|—|30000–33000|
|[2026-10-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-10-2026-6573.html)|—|—|—|30000–33000|
|[2026-10-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-10-2026-6577.html)|—|—|—|30000–33000|
|[2026-11-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-2-11-2026-6589.html)|—|—|—|30000–33000|
|[2026-11-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-3-11-2026-6591.html)|—|—|—|30000–33000|
|[2026-11-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-11-2026-6592.html)|—|—|—|35000|
|[2026-11-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-11-2026-6595.html)|—|—|—|35000|
|[2026-11-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-06-11-2026-6598.html)|—|—|—|35000|
|[2026-11-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-11-2026-6600.html)|—|—|—|35000|
|[2026-11-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-11-2026-6602.html)|—|—|—|35000|
|[2026-11-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-nong-san-gia-ca-ngay-11-11-2026-6603.html)|—|—|—|35000|
|[2026-11-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-11-2026-6608.html)|—|—|—|35000|
|[2026-11-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-13-2026-6612.html)|—|—|—|35000|
|[2026-11-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-16-11-2026-6615.html)|—|—|—|30000|
|[2026-11-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-11-2026-6617.html)|—|—|—|30000|
|[2026-11-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-11-2026-6630.html)|—|—|—|32000|
|[2026-11-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-11-2026-6633.html)|—|—|—|32000|
|[2026-11-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-11-2026-6637.html)|—|—|—|32000|

Đơn vị đồng/kg. Dấu gạch ngang biểu thị không có giá nhập từ bản tin này.

- Sầu riêng Ri6 loại A · Đồng Nai · khoảng giá công bố có 77 mốc, chưa có tháng 1, 2, 3, 4, 10, 11, 12.
- Sầu riêng Ri6 loại A · Đồng Nai · mức giá đơn công bố có 2 mốc, chưa có tháng 1, 2, 3, 4, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại B · Đồng Nai · khoảng giá công bố có 53 mốc, chưa có tháng 1, 2, 3, 4, 9, 10, 11, 12.
- Sầu riêng Ri6 loại B · Đồng Nai · mức giá đơn công bố có 26 mốc, chưa có tháng 1, 2, 3, 4, 7, 10, 11, 12.
- Sầu riêng Ri6 loại C · Đồng Nai · khoảng giá công bố có 25 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 9, 10, 11, 12.
- Sầu riêng Ri6 loại C · ĐBSCL · khoảng giá công bố có 36 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 9, 12.
- Sầu riêng Ri6 loại C · ĐBSCL · mức giá đơn công bố có 16 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7, 8, 9, 12.

Tổng 3412 quan sát trong officialAgriHistory. Bảng thiếu tháng cũ giữ nguyên. Sau ghép còn 8 chuỗi một mốc, gồm Ri6 xô An Bình. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Ri6 loại A và B tại bốn địa phương

Bổ sung 431 mốc Ri6 từ 145 bản tin của Sở Công Thương Đắk Lắk. Dùng ngày bản tin, giữ địa bàn và loại A/B theo từng dòng. Tách giá đơn và khoảng giá, không dùng cột thay đổi. Giá A/B của ĐBSCL đã khớp sau ghép nên giữ nguyên. Các chuỗi này không thay thế Ri6 xô theo xã.

|Bản tin|Bình Phước A|Bình Phước B|Tây Ninh A|Tây Ninh B|Đắk Lắk A|Đắk Lắk B|Gia Lai A|Gia Lai B|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|[2026-05-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-5-2026-6275.html)|50000–55000|35000–40000|48000|35000|—|—|—|—|
|[2026-05-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-5-2026-6276.html)|47000–52000|32000–35000|50000|35000|—|—|—|—|
|[2026-05-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-5-2026-6279.html)|52000|37000|49000|34000|—|—|—|—|
|[2026-05-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-5-2026-6281.html)|52000|37000|49000|34000|—|—|—|—|
|[2026-05-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-5-2026-6282.html)|52000|37000|49000|34000|—|—|—|—|
|[2026-05-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-5-2026-6283.html)|50000–51000|37000|47000|34000|—|—|—|—|
|[2026-05-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-5-2026-6284.html)|40000–42000|27000|47000|34000|—|—|—|—|
|[2026-06-01](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-6-2026-6286.html)|40000–42000|27000|47000|34000|—|—|—|—|
|[2026-06-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-6-2026-6289.html)|42000–45000|25000–30000|—|—|—|—|—|—|
|[2026-06-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-6-2026-6294.html)|42000–45000|25000–30000|—|—|—|—|—|—|
|[2026-06-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-6-2026-6295.html)|42000–45000|25000–30000|41000|26000|—|—|—|—|
|[2026-06-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-6-2026-6296.html)|45000–48000|30000–34000|—|—|—|—|—|—|
|[2026-06-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-6-2026-6299.html)|45000–48000|30000–34000|—|—|—|—|—|—|
|[2026-06-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-2026-6303.html)|—|—|42000|23000|—|—|—|—|
|[2026-06-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-6-2026-6304.html)|—|—|42000|23000|—|—|—|—|
|[2026-06-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-6-2026-6307.html)|—|—|42000|23000|—|—|—|—|
|[2026-06-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-6-2026-6308.html)|—|—|42000|23000|—|—|—|—|
|[2026-06-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-6-2026-6311.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-6-2026-6312.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-6-2026-6323.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-18](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-6-2026-6326.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-6-2026-6327.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-6-2026-6329.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-6-2026-6331.html)|—|—|41000|27000|—|—|—|—|
|[2026-06-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-6-2026-6335.html)|—|—|42000–48000|—|—|—|—|—|
|[2026-06-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-6-2026-6338.html)|—|—|40000–48000|—|—|—|—|—|
|[2026-06-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-6-2026-6339.html)|—|—|40000–48000|—|—|—|—|—|
|[2026-06-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-6-2026-6343.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-06-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-6-2026-6345.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-01](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-7-2026-6346.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-7-2026-6347.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-7-2026-6348.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6-7-2026-6350.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-7-2026-6351.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-7-2026-6353.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-9-7-2026-6355.html)|—|—|40000–45000|—|—|—|—|—|
|[2026-07-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-7-2026-6357.html)|—|—|38000–42000|—|—|—|—|—|
|[2026-07-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-7-2026-6363.html)|—|—|38000–42000|—|—|—|—|—|
|[2026-07-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-7-2026-6364.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-7-2026-6369.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-7-2026-6371.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-7-2026-6374.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-7-2026-6378.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-7-2026-6381.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-7-2026-6388.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-7-2026-6391.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-7-2026-6393.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-7-2026-6397.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-7-2026-6401.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-7-2026-6403.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-7-2026-6408.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-07-31](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-31-7-2026-6407.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-08-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-8-2026-6409.html)|—|—|36000–42000|—|—|—|—|—|
|[2026-08-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-8-2026-6410.html)|—|—|36000–42000|—|—|—|—|—|
|[2026-08-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-8-2026-6411.html)|—|—|36000–42000|—|—|—|—|—|
|[2026-08-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-8-2026-6417.html)|—|—|36000–42000|—|—|—|—|—|
|[2026-08-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-07-8-2026-6426.html)|—|—|36000–42000|—|—|—|—|—|
|[2026-08-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-8-2026-6427.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-08-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-8-2026-6431.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-08-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-8-2026-6434.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-08-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-13-8-2026-6437.html)|—|—|35000–42000|—|—|—|—|—|
|[2026-08-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-14-8-2026-6438.html)|—|—|—|—|35000–38000|20000–28000|—|—|
|[2026-08-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-8-2026-6442.html)|—|—|—|—|38000–40000|21000–25000|—|—|
|[2026-08-18](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-8-2026-6443.html)|—|—|—|—|35000–40000|20000–25000|—|—|
|[2026-08-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-8-2026-6447.html)|—|—|—|—|35000–40000|20000–25000|35000|20000|
|[2026-08-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay20-8-2026-6449.html)|—|—|—|—|35000–40000|20000–25000|35000|20000|
|[2026-08-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-8-2026-6450.html)|—|—|—|—|38000–40000|23000–28000|35000|20000|
|[2026-08-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-8-2026-6455.html)|—|—|—|—|35000–36000|20000–21000|35000|20000|
|[2026-08-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-8-2026-6458.html)|—|—|—|—|35000|20000|35000|22000|
|[2026-08-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-8-2026-6460.html)|—|—|—|—|35000|20000|35000|22000|
|[2026-08-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-8-2026-6462.html)|—|—|—|—|35000|20000|35000|22000|
|[2026-09-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-9-2026-6466.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-4-9-2026-6469.html)|—|—|—|—|35000|20000|—|—|
|[2026-09-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-9-2026-6472.html)|—|—|—|—|35000–36000|20000–23000|35000|20000|
|[2026-09-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-9-2026-6473.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-9-2026-6474.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-9-2026-6475.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-9-2026-6477.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-9-2026-6486.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-9-2026-6488.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-9-2026-6490.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/gia-ca-thi-truong-ngay-17-09-2026-6493.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-18](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-09-2026-6495.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-09-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-9-2026-6517.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-10-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-10-2026-6522.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-10-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-10-2026-6523.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-10-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-10-2026-6526.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-10-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-07-10-2026-6529.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-10-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-10-2026-6530.html)|—|—|—|—|35000|20000|35000|20000|
|[2026-10-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-10-2026-6532.html)|—|—|—|—|35000–40000|25000|35000|20000|
|[2026-10-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-10-2026-6533.html)|—|—|—|—|35000–40000|25000|35000|20000|
|[2026-10-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-10-226-6535.html)|—|—|—|—|35000–40000|25000|35000|20000|
|[2026-10-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-10-2026-6536.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-10-2026-6539.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-10-2026-6557.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-101003-6561.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-10-2026-6562.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6563.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-10-2026-6566.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-10-2026-6568.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-10-2026-6569.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-10-2026-6571.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-10-2026-6573.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-10-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-10-2026-6577.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-2-11-2026-6589.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-3-11-2026-6591.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-11-2026-6592.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-11-2026-6595.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-06](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-06-11-2026-6598.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-11-2026-6600.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-11-2026-6602.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-nong-san-gia-ca-ngay-11-11-2026-6603.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-11-2026-6608.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-13](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-13-2026-6612.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-16-11-2026-6615.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-11-2026-6617.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-19](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-11-2026-6630.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-20](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-11-2026-6633.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-11-2026-6637.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-11-2026-6642.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-26](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-11-2026-6644.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-27](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-11-2026-6646.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-11-30](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-11-2026-6648.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-01](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-1-12-2026-6649.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-2-12-2026-6651.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-3-12-2026-6653.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-04](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-4-12-2026-6656.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-07](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-7-12-2026-6657.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-08](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-8-12-2026-6663.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-ca-nong-san-9-12-2026-6662.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-12-2026-6664.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-12-2026-6665.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-14](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-12-2026-6669.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-15](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-12-2026-6673.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-16](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-12-2026-6677.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-17](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-ngay-17-12-2026-6681.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-18](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-12-2026-6682.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-12-2026-6685.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-12-2026-6686.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-12-2026-6689.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-tin-gia-ca-ngay-24-12-2026-6690.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-25-12-2026-6692.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-28-12-2026-6707.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-29-12-2026-6714.html)|—|—|—|—|35000|25000|35000|20000|
|[2026-12-31](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-31-12-2026-6719.html)|—|—|—|—|35000|25000|35000|20000|

Đơn vị đồng/kg. Dấu gạch ngang biểu thị không có giá nhập từ bản tin này. Đã đối chiếu bổ sung đơn vị ở mục tiếp theo cho 7 bản tin [21/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-9-2026-6496.html), [22/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-9-2026-6501.html), [23/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-9-2026-6505.html), [24/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-9-2026-6507.html), [25/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-9-2026-6509.html), [28/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-9-2026-6513.html), [29/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-9-2026-6514.html) có bảng sầu riêng không ghi đơn vị. Bản 13/10 dùng ngày đăng đã đối chiếu ở mục bản tin 6535.

- Sầu riêng Ri6 loại A · Bình Phước · khoảng giá công bố có 10 mốc, chưa có tháng 1, 2, 3, 4, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại A · Bình Phước · mức giá đơn công bố có 3 mốc, chưa có tháng 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại B · Bình Phước · khoảng giá công bố có 7 mốc, chưa có tháng 1, 2, 3, 4, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại B · Bình Phước · mức giá đơn công bố có 6 mốc, chưa có tháng 1, 2, 3, 4, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại A · Tây Ninh · khoảng giá công bố có 37 mốc, chưa có tháng 1, 2, 3, 4, 5, 9, 10, 11, 12.
- Sầu riêng Ri6 loại A · Tây Ninh · mức giá đơn công bố có 20 mốc, chưa có tháng 1, 2, 3, 4, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại B · Tây Ninh · mức giá đơn công bố có 20 mốc, chưa có tháng 1, 2, 3, 4, 7, 8, 9, 10, 11, 12.
- Sầu riêng Ri6 loại A · Đắk Lắk · khoảng giá công bố có 11 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7, 11, 12.
- Sầu riêng Ri6 loại A · Đắk Lắk · mức giá đơn công bố có 80 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7.
- Sầu riêng Ri6 loại B · Đắk Lắk · khoảng giá công bố có 8 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7, 10, 11, 12.
- Sầu riêng Ri6 loại B · Đắk Lắk · mức giá đơn công bố có 83 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7.
- Sầu riêng Ri6 loại A · Gia Lai · mức giá đơn công bố có 87 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7.
- Sầu riêng Ri6 loại B · Gia Lai · mức giá đơn công bố có 87 mốc, chưa có tháng 1, 2, 3, 4, 5, 6, 7.

Tổng 3843 quan sát trong officialAgriHistory. Bảng thiếu tháng cũ giữ nguyên. Sau ghép còn 8 chuỗi một mốc, gồm Ri6 xô An Bình. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Xác minh đơn vị giá Ri6 tháng 9

Bổ sung 28 mốc cho bốn chuỗi giá đơn. Bảng Sở Công Thương Đắk Lắk ghi số nhưng thiếu đơn vị ở mục sầu riêng. Từng bài đối chiếu cùng ngày ghi đồng/kg, khớp cả hai loại Ri6 tại từng tỉnh. Giữ giá và ngày bản tin của Sở, lưu liên kết gốc trong sourceUrl và bài đối chiếu trong unitSourceUrl. Không áp dụng kết quả cho ĐBSCL hay hàng xô theo xã.

|Ngày bản tin|Đắk Lắk A|Đắk Lắk B|Gia Lai A|Gia Lai B|Đối chiếu đồng/kg|
|---|---:|---:|---:|---:|---|
|[2026-09-21](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-9-2026-6496.html)|35000|20000|35000|20000|[congnghiepnongthon.vn](https://congnghiepnongthon.vn/gia-sau-rieng-hom-nay-21-9-2026--sau-thai-giam-tai-dak-lak--gia-tiep-tuc-phan-hoa-5022.htm)|
|[2026-09-22](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-9-2026-6501.html)|35000|20000|35000|20000|[index.vn](https://index.vn/tin-tuc/gia-sau-rieng-ngay-hom-nay-22-9-dak-lak-giam-5-000-dong-kg-gia-lai-giu-gia-cao)|
|[2026-09-23](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-9-2026-6505.html)|35000|20000|35000|20000|[doanhnghiepkinhtexanh.vn](https://doanhnghiepkinhtexanh.vn/gia-sau-rieng-hom-nay-2392026-thi-truong-bien-dong-a53732.html)|
|[2026-09-24](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-9-2026-6507.html)|35000|20000|35000|20000|[doanhnghiepkinhtexanh.vn](https://doanhnghiepkinhtexanh.vn/gia-sau-rieng-hom-nay-2492026-on-dinh-sau-thai-dak-lak-cao-nhat-95000-dongkg-a53787.html)|
|[2026-09-25](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-9-2026-6509.html)|35000|20000|35000|20000|[congnghiepnongthon.vn](https://congnghiepnongthon.vn/gia-sau-rieng-hom-nay-25-9--mot-so-phan-hang-tang-tai-dong-bang-song-cuu-long-5234.htm)|
|[2026-09-28](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-9-2026-6513.html)|35000|20000|35000|20000|[doanhnghiepkinhtexanh.vn](https://doanhnghiepkinhtexanh.vn/gia-sau-rieng-hom-nay-2892026-tang-tai-dong-bang-song-cuu-long-a53946.html)|
|[2026-09-29](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-9-2026-6514.html)|35000|20000|35000|20000|[doanhnhan.congly.vn](https://doanhnhan.congly.vn/nong-san-trong-nuoc-29-9-ca-phe-ho-tieu-di-ngang-gao-nguyen-lieu-tang-nhe.html)|

Bảy kỳ tháng 9 của bốn chuỗi trên đã được xác minh. Tổng 3.871 quan sát trong officialAgriHistory. Còn 8 chuỗi một mốc sau ghép, gồm Ri6 xô An Bình. Bảng thiếu theo tháng giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 chờ xác minh.

### 02/01/2027 · Cá tra thương phẩm 0,7–1,0 kg/con

[Cục Thống kê công bố ngày 15/07/2026](https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/2026/07/thuy-san-viet-nam-sau-thang-dau-nam-2026-nuoi-trong-tiep-tuc-la-dong-luc-tang-truong-xuat-khau-ghi-nhan-tin-hieu-kha-quan/) mức giá trung bình tháng 6 của cá tra thương phẩm cỡ 0,7–1,0 kg/con là 30.000 đồng/kg. Đoạn giá thủy sản trước biểu đồ sản lượng sáu tháng xác định riêng tháng 6. Mốc 30/06 đại diện tháng, không phải giá giao dịch ngày cuối tháng. Không gán cho các tháng 1–5 hoặc dùng để điền khoảng giá cá tra nguyên liệu, cá tra tại doanh nghiệp chế biến Vĩnh Long hay giá địa phương Cần Thơ.

Tổng 3.872 quan sát trong officialAgriHistory. Sau ghép có 9 chuỗi một mốc, gồm 8 chuỗi cũ và chuỗi bình quân này, còn thiếu tháng 1–5 và 7–12. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Khảo sát bán lẻ phường Hạc Thành

Bổ sung 48 quan sát bán lẻ từ 12 bảng khảo sát Thanh Hóa, cột phường Hạc Thành. [Tháng 1](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-1-2026/) đến [tháng 3](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-3-2026/) ghi ngô nếp theo kg, [tháng 4](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-4-2026/) đến [tháng 12](https://trungtamtuvanquyhoach.gov.vn/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-12-2026/) theo bắp. Tách hai chuỗi, không quy đổi. Ớt, khoai lang vàng và tôm thẻ cỡ 30–40 con/kg có đủ 12 tháng theo đồng/kg. Ngày cuối tháng chỉ đại diện kỳ khảo sát. Mỗi điểm có URL và vị trí dòng riêng. Đã đối chiếu cột với 24 mức giá ngô ngọt và đậu tương hiện có.

Tổng 3.920 quan sát trong officialAgriHistory. Vẫn còn 9 chuỗi một mốc, gồm cá tra thương phẩm cỡ 0,7–1,0 kg/con còn thiếu tháng 1–5 và 7–12. Giữ nguyên các kỳ trống của ớt Mẫu Sơn, khoai tím, măng cụt và Ri6 xô theo xã. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Điều tươi Đắk Lắk và Gia Lai

Đối chiếu 219 bản tin của Sở Công Thương Đắk Lắk từ [04/02](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-02-2026-6137.html) đến [31/12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-31-12-2026-6719.html) với giá Bình Phước trong market-prices.json và dakLakPriceBulletins của index.html. Thêm 437 giá tham khảo theo bản tin, đơn vị đồng/kg. Đắk Lắk có 138 giá đơn và 80 khoảng. Gia Lai có 139 giá đơn và 80 khoảng. Từ [07/09](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-9-2026-6472.html) dùng chuỗi khoảng giá riêng. Không coi ngày bản tin là ngày giao dịch.

[06/03](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-3-2026-6171.html) không có dòng Đắk Lắk nên để trống. [21/05](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-5-2026-6275.html) lặp bảng trùng giá, chỉ lấy một lần. [13/10](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-10-226-6535.html) ghi năm 226 ở tiêu đề, đối chiếu ngày đăng 13/10/2026 lúc 11:02. Chưa có bản tin tháng 1 cho hai vùng.

Tổng 4.357 quan sát trong officialAgriHistory. Sau ghép vẫn còn 9 chuỗi một mốc. Giữ nguyên bảng thiếu cá tra, ớt Mẫu Sơn, măng cụt, khoai tím và Ri6 xô theo xã. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 02/01/2027 · Gạo, heo hơi và tôm thẻ Lâm Đồng

Bổ sung 28 giá bình quân tháng (đồng/kg) từ các bảng của Chi cục Chất lượng, Chế biến và Phát triển thị trường Lâm Đồng [tháng 1](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/02/1331.aspx), [tháng 2](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/03/1345.aspx), [tháng 5](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/07/759.aspx), [tháng 6](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/thongtinhangthang/2026/08/792.aspx), [tháng 7](https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/08/793.aspx). Ngày cuối tháng đại diện kỳ. Giá tháng 4 được in ở cột bình quân kỳ trước của bảng tháng 5. Tôm thẻ tháng 5 lấy từ cột kỳ trước của bảng tháng 6 có cỡ 40–45 con/kg. Bảng tháng 5 không nêu cỡ, chưa dùng cho tôm tháng 4.

Gạo Đài Thơm 8 tháng 1 có bình quân 24.200 đồng/kg trong cả hai bảng tháng 1 và tháng 2, khác cột giá phổ biến. Tháng 7 phần diễn giải ghi 23.000, bảng ghi 23.500 đồng/kg, để trống. Giữ riêng gạo với lúa khô ĐBSCL và heo hơi với khoảng giá địa phương khác.

Tổng 4.385 quan sát trong officialAgriHistory, còn 9 chuỗi một mốc sau ghép. Chưa có thêm kỳ xác nhận cho cá tra, ngô, ớt Mẫu Sơn, măng cụt, khoai tím và Ri6 xô theo xã. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 03/01/2027 · Rau củ Hà Nội tháng 8 và tháng 10/2026

Bổ sung 4 khoảng giá bán lẻ Hà Nội (đồng/kg) từ Trung tâm Khuyến nông Hà Nội. [Bản tin 16 ngày 11/08](https://khuyennonghanoi.gov.vn/vi/bai-viet/danh-gia-thi-truong-so-16) ghi cà chua 20.000–25.000 và dưa chuột 15.000–25.000. [Bản tin 24 ngày 30/10](https://khuyennonghanoi.gov.vn/vi/bai-viet/tong-hop-thong-tin-thi-truong-so-24) ghi cà chua 25.000–30.000 và khoai tây 15.000–22.000 cuối tháng. Dùng ngày đăng, không tạo ngày cho mức so sánh đầu tháng. Bản tin 24 được xác minh qua nội dung gốc đã lập chỉ mục, đường dẫn trực tiếp trả lỗi khi kiểm tra. Chưa dùng bản tin 20/10 do chưa xác định rõ phạm vi khảo sát và có hai khoảng khoai tây khác nhau.

Tổng 4.389 quan sát trong officialAgriHistory. Cà chua Hà Nội có 11 mốc, khoai tây 10 và dưa chuột 5. Sau ghép còn 9 chuỗi một mốc. Bảng thiếu tháng giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.

### 03/01/2027 · Ri6 hàng dạt và hàng kém ĐBSCL

Đã kiểm tra riêng từng bảng trong 27 bản tin Sở Công Thương Đắk Lắk từ [25/11](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-11-2026-6642.html) đến [31/12](https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-31-12-2026-6719.html). Cột Giá tiền (đ/kg) ghi Ri6 hàng dạt ĐBSCL 34.000–35.000, hàng kém ĐBSCL 17.000. Thêm 54 quan sát theo ngày bản tin, mỗi mốc có URL gốc. Tách hai quy cách, giữ nguyên Ri6 loại A/B/C và Ri6 xô theo xã. Chưa có dòng cùng quy cách trước 25/11 trong 219 bản tin đã đối chiếu.

Tổng 4.443 quan sát trong officialAgriHistory. Sau ghép còn 9 chuỗi một mốc, gồm Ri6 xô An Bình. Bảng thiếu tháng giữ nguyên. Vĩnh Long còn 44 dòng trong 66 bảng và 9 dòng ngày 17/08 cần xác minh.
