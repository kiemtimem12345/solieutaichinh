# SOP lợi suất trái phiếu Chính phủ — 20/12/2026

## Phạm vi
Từ 01/01/2025 đến ngày quan sát mới nhất, đơn vị %/năm. Không mua API. Không đồng nhất lợi suất giao ngay HNX, lợi suất outright theo tuần VBMA, tham chiếu tổng hợp WGB hoặc lãi suất trúng thầu sơ cấp. Chart chung theo từng phương pháp; không trộn phương pháp trong cùng chuỗi.

## Checkpoint hiện hành
- Snapshot `data/category-data.json` lưu bốn điểm WGB: 1Y 3,683%, 2Y 3,784%, 10Y 4,573% ngày 16/11/2026; 20Y 4,806% ngày 13/11/2026. Đó là dữ liệu tham chiếu đã lưu, không phải chuỗi mới hoặc đủ lịch sử. Không thay các điểm gốc.
- `data/financial-rates.json` giữ riêng lãi suất trúng thầu 3Y, 5Y, 10Y; không lấy để bù lợi suất thứ cấp.
- HNX: nguồn chính thức, lịch sử/tải lại chưa được chứng minh; lỗi xác minh chuỗi chứng chỉ đã ghi nhận. Không tắt TLS.
- VBMA: 403 khi tải báo cáo từ runner. ADB có dữ liệu Bloomberg; không coi quyền sử dụng trang là quyền tái phân phối dữ liệu bên thứ ba. Investing, WGB chưa có quyền nhập hàng loạt được xác nhận.
- Dữ Liệu Kinh Tế và nmquan.vn: 403; nmquan run 50572078094. Không lặp request đã thất bại nếu không có tín hiệu nguồn mới.
- TradingView: kiểm thử preview widget chính thức 20/12/2026 với TVC:VN10Y và TVC:VN02Y, chế độ Same scale: chart hiện “This symbol isn't available here”; VN02Y báo invalid symbol. Không nhúng widget lỗi; liên kết nguồn được dùng để tra cứu.
- Nguồn có quyền nhập tự động đã xác nhận: 0. Lịch sử đủ từ 2025: chưa đạt. Không coi CI synthetic PASS là dữ liệu thực.

## Quy trình nhập bổ sung
1. Kiểm chứng quyền sử dụng miễn phí, URL HTTPS chính thức, đủ ngày quan sát thực tế và phương pháp. Cập nhật `config/bond-yield-sources.json` với chứng cứ quyền cụ thể; không đổi approved nếu thiếu chứng cứ.
2. VBMA: nếu có văn bản bảng báo cáo được phép tải và lưu: `python scripts/import-vbma-yields.py table.txt https://vbma.org.vn/<report> > staging.csv`. Chỉ sau khi duyệt mới ghi reuse_status=approved và permission_reference trùng registry. HNX: tạo CSV có date, tenor_months, yield_pct, unit=percent_per_year, method=hnx_annual_spot_daily, source_id=hnx, source_url, reuse_status, permission_reference. Không nhập báo cáo sơ cấp vào chuỗi này. HNX gồm 3/6/9 tháng, 1/2/3/5/7/10/15/20 năm; VBMA gồm 1/2/3/5/7/10/15/20/30 năm. Không tạo 30Y HNX giả.
3. Chạy `python scripts/normalize-bond-yields.py staging.csv` và `python scripts/merge-bond-yields.py staging.csv` (dry run, báo phạm vi và kỳ hạn thiếu). Đối chiếu chứng cứ & ngày; kiểm tra lỗ trống tuần bằng `scripts/audit-bond-yield-coverage.py` cho nhóm VBMA. Thiếu kỳ không đồng nghĩa lợi suất 0; không forward-fill.
4. Khi đạt, `python scripts/merge-bond-yields.py staging.csv --write` lưu ứng viên nguyên tử vào thuộc tính bond_yield_history của category-data.json, giữ nguyên data cũ và 42 tệp JSON triển khai. Chạy lại không nhân đôi; xung đột giá hoặc metadata bị chặn — mở PR đính chính có chứng cứ, không tự ghi đè.
5. CI nguồn/định dạng, frontend, browser, kiểm thử hồi quy, merge đúng head SHA rồi xác minh main và production. Tách sự cố kết nối nguồn khỏi tính đúng của phần mềm. Chưa bật lịch thu thập khi không có endpoint phù hợp/quyền sử dụng; không lặp probe 403 theo cron. Khi nguồn mới được duyệt, chỉ lấy kỳ thiếu/mới sau checkpoint; giữ snapshot trước nếu thất bại.
6. Điều kiện đóng: dữ liệu thực lịch sử từ 2025 có chứng cứ, kiểm tra độ phủ từng kỳ hạn, lịch cập nhật nguồn miễn phí chạy thành công, CI và HTTPS production khớp. Cho tới khi đủ các điều kiện đó, trạng thái là “có tham chiếu đã lưu, thiếu chuỗi lịch sử”.

## Tham chiếu
- https://www.hnx.vn/vi-vn/trai-phieu.html
- https://vbma.org.vn/
- https://www.worldgovernmentbonds.com/country/vietnam/
- https://www.worldgovernmentbonds.com/terms-privacy-policy/
- https://www.tradingview.com/widget-docs/widgets/charts/legacy-advanced-chart/
- https://asianbondsonline.adb.org/vietnam/

## Bổ sung 20/12/2026 — nguồn VIRA (ứng viên, chưa duyệt quyền)
- Tìm được bản tin công khai của Hội Nghiên cứu thị trường liên ngân hàng Việt Nam: [kho tuần](https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan.html), [kho ngày](https://vira.org.vn/tin/Ban-tin-Kinh-te-Tai-chinh-ngay.html). Bốn bài mẫu có đoạn chốt phiên và giá trị tám kỳ hạn 1/2/3/5/7/10/15/30Y: [03/01/2025](https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/Tong-hop-Kinh-te-Tai-chinh-tuan-30-12-03-01-2025-.html), [07/02/2025](https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/Tong-hop-Kinh-te-Tai-chinh-tuan-03-02-07-02-2025-.html), [12/12/2025](https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/Tong-hop-Kinh-te-Tai-chinh-tuan-08-12-12-12-2025-.html), [04/12/2026](https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/Tong-hop-Kinh-te-Tai-chinh-tuan-30-11-04-12-2026-.html). Kiểm tra số liệu chép lại từ phần văn bản nguồn: 4 × 8 = 32 điểm, đúng ngày và số, không lưu các giá trị đó vào snapshot. Chưa xác minh đủ từng tuần, 20Y không có trong bốn bài.
- Phân loại là `vira_secondary_weekly` (lợi suất tham chiếu cuối tuần như bản tin ghi, chưa xác định tương đương VBMA/HNX). Bản tin ngày 18/12/2026 dùng số chốt 17/12 và chỉ nêu một số kỳ hạn; không gán ngày đăng làm ngày quan sát, không hợp nhất ngày/tuần một cách mặc định.
- Parser `python scripts/import-vira-yields.py article.txt URL > staging.csv` chỉ nhận văn bản đã có hợp lệ, không kết nối mạng. Xác định cửa sổ tuần theo URL (kể cả giáp năm), chốt phiên theo văn bản, số và đơn vị %, phân biệt số trúng thầu, từ chối ngày sai/URL sai/tenor trùng/đơn vị thiếu, giữ hàng thiếu. Mọi dòng mặc định pending; cổng chuẩn hóa vẫn từ chối ngay cả khi CSV tự khai approved. Chạy audit `python scripts/audit-bond-yield-coverage.py staging.csv YYYY-MM-DD --method vira_secondary_weekly` để đánh dấu tuần cần tìm và 20Y chưa có, không điền bù. Chỉ hiện phương pháp VIRA khi tồn tại quan sát đã duyệt; không thêm biểu đồ rỗng vào giao diện.
- Chưa tìm thấy điều khoản công khai cấp phép miễn phí tái phân phối số liệu nguồn VIRA hoặc quyền truy cập tự động. Liên hệ chính thức: https://vira.org.vn/tin/Gioi-thieu.html (contact@vira.org.vn). Chưa gửi thư/đại diện người dùng. Chỉ duyệt khi có xác nhận bằng văn bản về nguồn gốc dữ liệu, quyền hiển thị công khai và cách thu thập tự động giới hạn tần suất. Trước đó không tải hàng loạt, không bật lịch, không đổi `approved`.
- Các hướng mới không đạt: vnbond (mã nguồn mở không cấp quyền dữ liệu; VBMA fixing cần đăng nhập); Macrosights (10Y đến 26/08/2025, dữ liệu gốc Stooq); BOP Data (snapshot 3 điểm ngày 24/09/2026, quyền dữ liệu gốc không được cấp lại bởi điều khoản nền tảng); Trendonify (cấm tự động trích xuất và phân phối lại nếu không có cho phép); catalog công bố HNX tại cbisprod.hnx.vn lập chỉ mục được nhưng direct web open lỗi, chưa xác thực dữ liệu.
- **Checkpoint:** nguồn ứng viên VIRA đã có parser, test offline, registry và cách kiểm kê lịch sử. Nguồn được duyệt để import: 0; production mới: 0 điểm. Điều kiện mở lại: văn bản cho phép hoặc nguồn mở hợp lệ mới; khi đó kiểm tra tải một bài trực tiếp bằng TLS, lập danh mục tuần thực tế, thiếu tuần/ngày nghỉ và độ phủ 20Y, nhập qua pipeline, CI và production. Không lặp các lần probe đã thất bại.

### Mẫu đề nghị cấp quyền miễn phí (chưa gửi)
Kính gửi VIRA, tôi đang xây dựng dashboard dữ liệu kinh tế tại https://solieutaichinh.online/. Xin xác nhận liệu có thể sử dụng các số lợi suất TPCP thị trường thứ cấp được nêu trong bản tin tuần (từ 01/2025), ghi rõ nguồn và liên kết bài gốc, để hiển thị công khai biểu đồ lịch sử, không sao chép bài viết/PDF hoặc bán lại dữ liệu. Xin cung cấp thông tin về quyền dữ liệu gốc, điều kiện thu thập tự động định kỳ với tần suất thấp, và nếu có, đường dẫn tải dữ liệu lịch sử hoặc file bảng được phép sử dụng miễn phí, bao gồm kỳ hạn 20Y. Xin cảm ơn.
