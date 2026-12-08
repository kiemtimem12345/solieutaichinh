# Quy trình chuẩn hóa BCTC bắt buộc (bổ sung 09/12/2026)

Áp dụng cho mã đang xử lý và các mã mới; không chạy lại các kỳ đã đạt chỉ vì thay đổi quy trình. Chỉ mở lại khi có bằng chứng sai lệch cụ thể hoặc phiên bản nguồn mới. Phạm vi từ Q1/2025 đến kỳ mới nhất, tối đa 20 kỳ.

## 1. Checkpoint và bằng chứng
- Đọc checkpoint mới nhất, CI và production; xử lý đúng một mã mỗi lần. Lập danh sách trường thiếu theo kỳ, phạm vi hợp nhất/riêng, đơn vị, phiên bản nguồn.
- Trường đã xác minh hoặc terminal_manual_review: bỏ qua. Artifact hết hạn không làm mất hiệu lực trường đã xác minh. Chỉ phục hồi đúng trường/trang còn thiếu. Ưu tiên VietstockFinance, sau đó nguồn được phép (WiData, SSC, HOSE, HNX, IR).
- Ghi URL, SHA256, ngày ký, loại bản, số trang PDF (1-based), giá trị nguyên VND, phương trình và sai số vào JSON source-audit được commit. Không lưu toàn bộ PDF có hạn chế quyền. Artifact ảnh là bằng chứng tạm; đề nghị 30 ngày nếu chính sách repo cho phép. Tách jobs giá/nguồn; không chạy lại giá đã khớp.
- PDF scan có watermark nhưng không có nội dung hữu ích: không kết luận thiếu chỉ tiêu. Chọn trang cụ thể hoặc khoảng thuyết minh giới hạn; chạy scripts/source_evidence_policy.py select_pages, kiểm tra hash và manifest. Nếu vượt giới hạn trang, chia lô; không cắt bỏ âm thầm. Chỉ đánh dấu đã xác minh sau khi đọc ảnh thực tế.

## 2. Số liệu và phiên bản
- B01: kiểm tra tổng tài sản = nợ + vốn, các cấu phần, lợi ích CĐ không kiểm soát; chuẩn hóa từ nguyên VND sang triệu VND một lần.
- B02: giữ cột quý công bố trực tiếp. Bản gốc, soát xét, kiểm toán, số trình bày lại là các phiên bản độc lập. Không suy ngược một kỳ từ lũy kế khác phiên bản rồi gọi là số công bố. Lưu chênh lệch và lý do; kiểm tra phân bổ LNST mẹ/NCI.
- B03: cùng cơ sở và phạm vi, lấy lũy kế trừ lũy kế trước; tách ảnh hưởng tỷ giá. Kiểm tra CFO+CFI+CFF=biến động tiền thuần; tiền đầu kỳ+biến động+FX=tiền cuối kỳ. Dòng vay/đầu tư ròng không được biến thành dòng thu/trả gộp. Không suy diễn dòng tiền thu từ thay đổi vốn.
- Nếu tổng khớp nhưng cấu phần sai, giữ tổng nguồn, chặn đúng nhóm cấu phần chưa đủ căn cứ. Sai số <=0,1% chỉ chấp nhận khi đã đối chiếu nguồn độc lập phù hợp, giữ số in và lưu sai số. Không dùng ngưỡng để tạo số bù hoặc đảo dấu. Trường thiếu là null, không phải 0.
- ROA/ROE quý thường niên hóa: LNST quý x 4 x100 / bình quân số dư đầu-cuối quý liền kề, cùng phạm vi. Không dùng đầu năm cho Q2/Q3/Q4. Nếu vốn âm hoặc mẫu số không phù hợp, không tự tính.
- P/B: giá đóng cửa chưa điều chỉnh tại ngày giao dịch cuối kỳ, nhân số cổ phiếu phổ thông thực lưu hành cùng thời điểm, chia VCSH thuộc cổ đông mẹ (VCSH hợp nhất trừ NCI). Không dùng vốn điều lệ thay thuyết minh số cổ phiếu, EPS weighted average, giá đã điều chỉnh hoặc số lượng hiện tại. Không áp dụng trước niêm yết.

## 3. Kiểm thử và đóng mã
- Chạy test source_evidence_policy chung, test số liệu nguyên VND riêng mã, đối chiếu nguồn, test giao diện đúng mã/kỳ/đơn vị và null.
- Chỉ hợp nhất khi CI dữ liệu và browser của HEAD đều PASS. Xác minh CI main và production SHA256/HTTP. Lưu checkpoint commit + workflow.
- Cho phép đóng mã có ghi chú khi các tổng và tỷ số đã xác minh, ngoại lệ cấu phần được cô lập và có điều kiện mở lại (báo cáo kiểm toán hoặc giải trình chính thức). Không đánh dấu toàn bộ cấu phần đã xong khi còn null. Không tải lại tự động ngoại lệ terminal nếu không có nguồn mới.
- Tiếp theo tự chuyển mã chưa hoàn thành theo danh sách, không hỏi lại nếu không có lỗi nghiêm trọng.

## 4. Ca kiểm thử BSR
- Scan Q2/2026 chỉ có watermark trong text layer: nguồn B01/B02 xác nhận, chỉ khôi phục thuyết minh cổ phiếu.
- Q2/2026 ROA 28,13%, ROE 41,70% thay cho 31,32%/44,26% do sai mốc bình quân.
- Q1/2025 lợi nhuận gốc được nhắc lại ở Q1/2026, không thay bằng Q1 suy ngược từ H1 soát xét.
- FY2025 CFI cấu phần bản đầu lệch 126 triệu: giữ tổng, lưu bản kiểm toán riêng; không tự tạo cấu phần bù.
