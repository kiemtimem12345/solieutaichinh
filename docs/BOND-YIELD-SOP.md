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
