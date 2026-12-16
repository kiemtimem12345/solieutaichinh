# Quy tắc dự án dữ liệu tài chính

Bắt buộc đọc và thực hiện [SOP chuẩn hóa chỉ số tài chính và định giá](reports/FINANCIAL-VALUATION-SOP.md) trước khi thay đổi dữ liệu hoặc giao diện. SOP bổ sung các quy tắc nguồn, phạm vi báo cáo và kiểm thử đã có. Đọc checkpoint/PR mới nhất; không làm lại kỳ đã đạt; không merge trước CI PASS; kiểm tra production trước khi đóng mã. Giữ bí mật đăng nhập, chỉ lưu nguồn được phép.

Bắt buộc đọc thêm [SOP nguồn R14](docs/financial-normalization-sop.md#5-r14--ưu-tiên-nguồn-và-xử-lý-điểm-nghẽn-16122026) và dùng `config/financial-source-routing.json` / `scripts/financial_source_router.py` khi lập kế hoạch ngoại lệ. Nếu nguồn chính thức không truy cập được, chuyển kênh được phép và ghi rõ trạng thái; không tự giải phóng số liệu. Chỉ kiểm tra nguồn mới đối với hồ sơ terminal.
