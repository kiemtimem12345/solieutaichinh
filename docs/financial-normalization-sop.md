# Quy trình chuẩn hóa BCTC bắt buộc (bổ sung 09/12/2026)

Áp dụng cho mã đang xử lý và các mã mới; không chạy lại các kỳ đã đạt chỉ vì thay đổi quy trình. Chỉ mở lại khi có bằng chứng sai lệch cụ thể hoặc phiên bản nguồn mới. Phạm vi từ Q1/2025 đến kỳ mới nhất, tối đa 20 kỳ.

## 1. Checkpoint và bằng chứng
- Đọc checkpoint mới nhất, CI và production; xử lý đúng một mã mỗi lần. Lập danh sách trường thiếu theo kỳ, phạm vi hợp nhất/riêng, đơn vị, phiên bản nguồn.
- Trường đã xác minh hoặc terminal_manual_review: bỏ qua. Artifact hết hạn không làm mất hiệu lực trường đã xác minh. Chỉ phục hồi đúng trường/trang còn thiếu. Ưu tiên theo R14 tại mục 5; nguồn sở/UBCKNN/IR là tài liệu chính thức, VietstockFinance là kênh tìm và tải bản sao.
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

## 5. R14 — Ưu tiên nguồn và xử lý điểm nghẽn (16/12/2026)
- Nguồn gốc ưu tiên theo sàn: HOSE cho mã HOSE, HNX cho mã HNX/UPCoM, UBCKNN cho công ty đại chúng chưa niêm yết. Tiếp theo IR doanh nghiệp, cổng công bố UBCKNN (đối với mã đã niêm yết), VietstockFinance làm kênh tìm/tải bản sao có chứng cứ, WiData/CafeF để tra cứu/đối chiếu. Sàn chưa xác định: kiểm chứng trước khi chọn sàn. Không đoán URL hoặc ID tài liệu.
- Tách thẩm quyền tài liệu khỏi khả năng truy cập. Cổng công bố một đầu mối HNX triển khai 08/03/2024 theo thông báo UBCKNN: https://ssc.gov.vn/webcenter/portal/ubck/pages_r/l/chitit?dDocName=APPSSCGOVVN1620142366&dID=145854 . SSC công khai tại https://congbothongtin.ssc.gov.vn/; không yêu cầu dùng hệ thống đăng nhập để lấy báo cáo công khai. Nếu cổng lỗi, chuyển ngay nguồn chính thức kế tiếp, không kết luận doanh nghiệp chưa công bố.
- Chạy `python scripts/financial_source_router.py` để tạo kế hoạch từ hàng chờ hiện hành, không sửa snapshot. `--probe` chỉ kiểm tra khả năng truy cập catalog HTTPS công khai với timeout/giới hạn bytes; HTTP 200 không chứng minh đã truy vấn theo mã. Workflow `financial-source-health.yml` chạy theo yêu cầu, không tự bật lịch cũ đang tạm dừng. Manifest ghi rõ ticker_query_verified=false cho probe catalog.
- Đọc báo cáo gốc có chữ ký; khi website/chữ ký/ảnh bị lỗi, thử bản công bố tiếng Anh hoặc cùng tài liệu trên sở/IR, VietstockFinance, và worker GitHub Actions tải có giới hạn, đối chiếu hash/ảnh trang. Cùng tài liệu ở nhiều nơi không phải nhiều bản đính chính độc lập. Không hạ TLS, vượt đăng nhập/captcha, hoặc coi lỗi mạng là nguồn thiếu.
- Chỉ mở lại trường terminal khi có bằng chứng mới. Hash mới hoặc URL mới chỉ là tín hiệu kiểm tra, không đủ thay số. Bắt buộc xác minh đúng kỳ, phạm vi, phiên bản, ảnh nguồn, phép đối chiếu và đúng trường trước khi mở PR; `evidence_gate` chỉ trả candidate_ready_for_CI, không tự cấp production. Giữ số gốc bất biến, lũy kế và phần quý đủ chứng cứ; trường chưa rõ giữ null, không suy lại qua giao diện. Phân biệt đã hoàn thành luồng xử lý với ngoại lệ nguồn chưa đóng.
- Các quy tắc kế toán, sai số có điều kiện, giữ tối đa 20 kỳ, CI/main/production và nguyên tắc không tải lại báo cáo đã xác minh tiếp tục áp dụng. R14 được kiểm thử trong validate.yml; mọi worker mới phải tuân thủ cấu hình config/financial-source-routing.json. Không tuyên bố toàn bộ worker cũ đã chuyển đổi khi chưa kiểm thử từng worker.

### R14 bổ sung 17/12/2026 — B03 chi tiết đã xác minh
- Kiểm tra không chỉ số liệu thiếu trong JSON, mà cả trường đã lưu và chưa được giao diện hiển thị. Dùng chung cơ chế signed_b03_ytd_detail: chứng cứ nguồn đúng phạm vi, từng trường được xác minh, đơn vị VND, tổng thành phần khớp chính xác với tổng nhóm; không suy ra riêng quý từ bằng chứng lũy kế. Các dòng chưa hiện trong PDF không mặc định bằng 0.
- Ưu tiên hash PDF đã kiểm chứng nếu có. Khi đọc trực tiếp trang B03 có chữ ký trên HOSE và đối chiếu bản sao, lưu URL, số trang, giá trị nguyên đồng và phép kiểm; ghi rõ nếu chưa xác minh toàn bộ byte/hash PDF. Không tạo hash giả. GEG Q3/2026 phục hồi 33 trường lũy kế theo hai trang 9–10 PDF chính thức; không ghi đè riêng quý. Mọi trường lũy kế đã được phê duyệt phải qua kiểm thử renderer, kiểm tra đúng đơn vị, phạm vi và không rò sang chế độ riêng quý.
- GEG/IDC: quá trình xử lý nguồn gốc lũy kế đã hoàn thành theo quyết định chấp nhận ngoại lệ trước đây, không đồng nghĩa B03 riêng Q2 được xác minh. Hàng chờ tiếp tục giữ production_eligible=false đối với các trường còn thiếu chứng cứ, không lặp lại hồ sơ terminal.

## 6. R15 — Bản chuẩn soát xét/kiểm toán (chỉ đạo 17/12/2026)
- Với đúng doanh nghiệp, kỳ báo cáo, phạm vi và cơ sở kế toán, ưu tiên bản đính chính có xác minh hiệu lực, bản kiểm toán, bản soát xét, rồi bản tự lập. Nguồn phải có chữ ký, bằng chứng công bố chính thức UBCKNN/HOSE/HNX hoặc bản sao IR khớp hồ sơ chính thức, nhận diện phiên bản, kiểm tra trực quan và đối chiếu các trường chịu ảnh hưởng. Công bố qua UBCKNN không đồng nghĩa UBCKNN kiểm toán hoặc chứng nhận mọi số liệu. Kiểm tra kết luận/ý kiến soát xét, không bỏ qua ngoại trừ.
- Nguồn tra cứu: sàn niêm yết và UBCKNN trước IR, sau đó nguồn thứ cấp. Bản chuẩn được lưu theo khóa kỳ/phạm vi/phiên bản; bản tự lập giữ nguyên để truy vết. Hai tài liệu cùng mức ưu tiên nhưng số liệu mâu thuẫn chưa có giải trình: giữ hàng chờ, không tự chọn.
- B01, B02, B03 và các tỷ số phải dùng cùng cơ sở nếu hiển thị dưới nhãn bản chuẩn. BCTC H1 soát xét là chuẩn lũy kế 6 tháng, không tự trở thành BCTC riêng Q2; chỉ tính riêng quý từ kỳ trước có cơ sở so sánh hoặc cầu nối điều chỉnh được xác minh. Không dùng sai số để hợp thức hóa chênh phiên bản. B01/B02/B03 gốc giữ nguyên; không ghép số dư B01 tự lập với dòng tiền soát xét rồi gọi là báo cáo chuẩn.
- DPG H1/2026: hồ sơ công bố HOSE ngày 27/08/2026 và IR cùng kỳ, báo cáo ký 25/08/2026; dùng bản soát xét làm mục tiêu chuẩn H1. Dữ liệu soát xét đã lưu trong source_validation.reviewed_h1, được hiển thị riêng B03 lũy kế theo PR332. Chưa xác minh trực tiếp bản ghi riêng trên cổng SSC hoặc đủ B01/B02 chi tiết cho giao diện chuẩn toàn bộ; giữ ba dòng B03 riêng quý II chưa xác minh. Không tải lại phần đã kiểm chứng.
- Bộ chọn select_canonical_report và config R15 chỉ định ứng viên nguồn, không tự ghi đè dữ liệu hoặc cấp quyền production. Kiểm thử CI và xác nhận website như R14. Chỉ mở lại các trường có nguồn mới hoặc sai lệch cụ thể; không chạy lại toàn bộ lịch sử.

## 7. R16 — Chốt số công bố chính thức, không chờ xác nhận lặp lại (chỉ đạo bắt buộc 17/12/2026)
Quy định này ưu tiên áp dụng khi mâu thuẫn với yêu cầu chờ bổ sung của R14/R15. Báo cáo chính thức được công bố qua UBCKNN/HOSE/HNX (hoặc bản sao chính thức cùng hồ sơ) là nguồn chuẩn cho đúng doanh nghiệp, phạm vi, kỳ và phiên bản; thứ tự bản đính chính có hiệu lực, kiểm toán, soát xét, tự lập. Công bố thông tin không đồng nghĩa cơ quan quản lý kiểm toán/chứng nhận từng con số.
- Số in rõ ràng trong báo cáo chính thức: lấy nguyên số, đơn vị, dấu, mã chỉ tiêu và kỳ công bố; không chờ xác nhận độc lập, ảnh lại hoặc văn bản giải trình trùng lặp chỉ để sử dụng chính số in. Nếu có sai lệch nội tại thì giữ số in với ghi chú, không tự sửa số nguồn; kiểm tra lỗi nhập/đơn vị/phạm vi và ngăn suy diễn sai.
- Tuyệt đối không tự thêm số, điền 0 thay ô thiếu, tạo số bù hoặc tự phân bổ điều chỉnh. Không gọi chênh lệch lũy kế khác cơ sở là số riêng quý chính thức. Phép tính theo cùng cơ sở đủ đầu vào được phép và phải ghi rõ là số tính toán.
- Nếu không có số riêng quý cùng cơ sở, giữ null, ghi rõ không được công bố hoặc không xác định được từ nguồn hiện hành; dùng số lũy kế chuẩn đúng kỳ. Đóng đợt xử lý ngoại lệ là không chặn tiến độ, không đánh dấu trường thiếu là đã xác minh. Không chờ thêm, không tiếp tục tìm lặp; tự chuyển sang mã/kỳ tiếp theo. Chỉ mở lại khi có hồ sơ mới cụ thể hoặc lỗi nghiêm trọng mới phát hiện.
- DPG và HHV: giữ bản bán niên soát xét đã chọn làm chuẩn, giữ các trường riêng Q2 thiếu cơ sở ở null, đóng đợt tìm nguồn hiện hành, không đọc lại hồ sơ đã kiểm tra; chuyển NLG. CFF HHV đã triển khai giữ nguyên.
- Các kiểm tra kỹ thuật CI, đúng dữ liệu/đơn vị/phạm vi, triển khai và nhật ký checkpoint vẫn bắt buộc; không dùng quy định này để đánh dấu CI hoặc production đã đạt khi chưa chạy. Không tự thêm dữ liệu ngoài nguồn.
