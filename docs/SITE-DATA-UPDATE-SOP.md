# Quy trình đồng bộ dữ liệu toàn website

**Phạm vi:** solieutaichinh.online — chỉ repository `kiemtimem12345/solieutaichinh`, main.
Áp dụng cùng AGENTS.md, PROJECT_AUTOMATION_RULES.md, các SOP nguồn đã được duyệt.
SOP chuyên ngành và quyền nguồn có ưu tiên; không nâng quyền hoặc mua API.
Registry: `config/site-data-update-routes.json`. Kiểm tra theo các danh mục đang hiển thị, không khôi phục tab đã bỏ.

## 1. Lịch kiểm tra và trách nhiệm

| Nhóm | Nguồn ưu tiên / bộ hiện có | Lịch kiểm tra (UTC+7) |
|---|---|---|
| Tiền tệ | NHNN và nguồn được duyệt, money-automatic-sync; FX widget giữ phương pháp riêng | Job hiện hữu mỗi 30 phút, chỉ chạy nhánh nguồn có quyền; công bố mới theo kỳ |
| Chứng khoán | Hai nguồn giá đóng cửa, daily-stock-quote-candidate | Ngày giao dịch 16:30 tạo ứng viên; tác vụ chuyên trách 17:30 |
| BCTC, chỉ số | HSX/HNX/UBCKNN và công bố DN, SOP tài chính | Rà soát công bố mới hằng ngày, từ Q1/2025, tối đa 20 kỳ; tiếp tục checkpoint |
| Hàng hóa VN | Bộ Công Thương, domestic-commodity-candidate, widget cho phép | 17:23 mỗi ngày tạo ứng viên xăng dầu; widget theo nguồn |
| Hàng hóa quốc tế | EIA spot và World Bank Pink Sheet, widget cho phép | EIA 08:32 mỗi ngày; Pink Sheet theo tháng; không đổi spot thành futures |
| Kinh tế vĩ mô | NSO, Hải quan, NHNN, World Bank theo định nghĩa chuỗi | Kiểm tra hằng ngày, cập nhật tháng/quý khi có bản công bố mới |
| Bất động sản | Bộ Xây dựng, NSO, chỉ tiêu TPDN theo VBMA/HNX | Theo kỳ tháng/quý |
| Trái phiếu | HNX, VBMA, SSC, nguồn theo BOND-YIELD-SOP | HNX có tác vụ riêng thứ Hai; kiểm tra cập nhật mới hằng ngày; tách đấu thầu và thứ cấp |

`site-data-update-audit.yml` chạy hằng ngày khoảng 22:09 và tại PR/push main;
xuất báo cáo các ngày quan sát theo từng mã/chỉ tiêu/tenor. Không tải dữ liệu mạng,
không tự ghi snapshot. Tác vụ **Đồng bộ dữ liệu web** kiểm tra mỗi ngày khoảng
22:15, xử lý ứng viên và công bố mới; không chạy đua với tác vụ giá cổ phiếu/HNX.
Lịch là thời gian kiểm tra, không bảo đảm nhà cung cấp đã công bố hoặc chạy đúng phút.
Kiểm tra lịch nghỉ và độ trễ công bố, không coi ngày tải là ngày quan sát.

## 2. Chu kỳ tự động

1. Đọc main HEAD, nhật ký/checkpoint mới nhất và báo cáo audit. Đối chiếu kỳ thực
   mới nhất theo từng chuỗi, không quét lại dữ liệu đã xác minh. Nếu có PR cùng
   nguồn đang xử lý, chuyển sang nhóm khác. Không tạo PR rỗng.
2. Tận dụng artifact các workflow hiện tại trước khi tải lại; kiểm tra commit
   gốc, nguồn, kỳ, phương pháp, đơn vị, trạng thái xác minh và quyền sử dụng.
   Với nguồn chưa cho phép tự động, chỉ xem công bố công khai có phạm vi hẹp
   khi được phép; không dùng API trả phí, vượt paywall, robots hoặc đăng nhập.
   Không xem widget là quyền trích xuất. Nếu không có đường lấy hợp lệ, ghi
   hàng chờ theo SOP và tiếp tục nhóm còn lại.
3. Chuẩn hóa candidate. So sánh với main tại thời điểm sắp ghi. Chỉ thêm kỳ
   mới; trùng ngày và cùng giá trị thì bỏ qua; trùng khóa khác số thì queue
   xác minh theo quy trình hiệu chỉnh riêng, tuyệt đối không ghi đè tự động.
   Nguồn hoặc phạm vi khác phải là chuỗi riêng. Thiếu dữ liệu giữ nguyên.
   Không tự đổi đơn vị, không nội suy, không đặt số 0, không gắn realtime giả.
4. **Đặc biệt đối với candidate dùng chung market-prices.json:** hai job
   MOIT/EIA có thể tạo ứng viên từ các SHA khác nhau. Chỉ chuyển đúng các
   id được worker đó quản lý và các quan sát mới sang main hiện tại, giữ
   nguyên toàn bộ id khác. Nếu main đã đổi cùng khóa, kiểm tra lại, không
   copy nguyên artifact cũ. Với tiền tệ thực hiện đúng MONEY-AUTOMATIC-SYNC;
   không tự bật MONEY_AUTO_PUBLISH hoặc dùng token mới. Đối với cổ phiếu
   giữ các mã chưa có giá mới, chỉ khớp hai nguồn theo SOP. Với trái phiếu
   chạy validator chuyên dụng; không chỉ dựa vào gate chung.
5. Tạo PR chỉ gồm phần dữ liệu/bằng chứng cần thiết, không chứa cả tài liệu
   bị hạn chế. Chạy CI toàn dự án và gate chuyên ngành; kiểm tra diff giữ
   nguyên lịch sử. Merge đúng head đã PASS sau khi kiểm tra main không còn
   xung đột; nếu main đổi liên quan thì cập nhật lại và kiểm thử lại.
6. Kiểm tra main CI, deploy Hostinger, đối chiếu SHA/tệp dữ liệu thực, ngày,
   số và hiển thị web. Nếu lỗi không tuyên bố triển khai thành công. Lưu
   điểm tiếp tục/source evidence/ngoại lệ trong nhật ký thích hợp. Chỉ báo
   có dữ liệu mới đã xác minh hoặc điểm nghẽn thực sự mới.

## 3. Gate định kỳ có kiểm soát

`scripts/site_data_update_gate.py` hỗ trợ candidate bổ sung các chỉ tiêu
NSO/Hải quan/Bộ Xây dựng được đăng ký trong periodic_gate. Đây **không phải**
crawler và không tự chứng minh nội dung của URL. Người/tác vụ đọc công bố
chính thức, so sánh đúng định nghĩa kỳ, tính chất tháng/quý, và lưu bằng chứng
trước khi chạy. Registry chỉ là giới hạn URL, không là giấy phép tái phân phối
toàn bảng hay tải hàng loạt. Các nguồn/chuỗi khác tiếp tục theo SOP riêng.

Bản evidence JSON có schema_version = 1, facts là danh sách. Mỗi fact có:
category (khóa hiện hữu), name và unit trùng chính xác snapshot, date (ngày
đầu tháng hoặc cuối quý đúng quy ước), value (số hữu hạn, chuẩn hóa theo
đơn vị đã có), published_at (ngày công bố), reviewed_at (ngày xác minh),
url (đường dẫn công bố chính thức thật), status (Sơ bộ/Chính thức/Công bố
tháng/Công bố quý), note (định nghĩa và phép quy đổi nếu có), evidence_locator
(vị trí bảng hoặc đoạn nguồn xác thực), review_mode =
bounded_official_publication_reviewed. Không nhập kỳ chưa kết thúc; không
đổi số liệu tháng thành lũy kế. Cán cân thương mại lấy đúng số phát hành
trực tiếp; không tính hiệu lai ghép khác bản. Gate từ chối kỳ cũ thiếu,
sửa đổi cùng kỳ, kỳ tương lai, tên/đơn vị khác, nguồn ngoài allowlist, NaN,
giá trị chuỗi và bản ghi trùng trong lô. Batch lỗi không tạo candidate.

Chạy trên checkout đúng HEAD:
```sh
python scripts/test_site_data_update_gate.py
python scripts/site_data_update_gate.py audit --output /tmp/site-data-audit.json
python scripts/site_data_update_gate.py stage --evidence /tmp/reviewed-release.json --output /tmp/new-category-data.json
```
Gate không ghi thẳng data/, chỉ tạo candidate ngoài thư mục production
nếu thực có số mới. Dùng output mới và sau đối chiếu diff, đưa candidate
vào PR dữ liệu. Lần lặp cùng giá trị là no-op. Kiểm thử dùng fixture tổng
hợp, không dùng test làm dữ liệu sản xuất. Audit chỉ quan sát hiện trạng,
không khẳng định nguồn mới tuyệt đối; các route `missing`, `review`,
undated_keys chuyển kiểm tra đúng SOP. BCTC báo kỳ quý mới nhất đã lưu,
không xác nhận đủ tất cả chỉ số chỉ dựa trên kỳ đó.

## 4. Tiêu chuẩn đóng vòng

- Không có số mới: không commit, không đổi ngày dữ liệu, không thông báo lặp.
- Nguồn lỗi, không có quyền, sai định nghĩa: giữ giá trị đã xác minh, ghi hàng chờ.
- Vượt gate nhưng chưa chạy CI/triển khai: chỉ là ứng viên, chưa được gọi là live.
- CI và deploy thành công, website đúng số mới: đóng và chuyển tới nhóm tiếp theo.

### Rebase ứng viên hàng hóa độc lập

Sau khi xác minh artifact xuất phát từ run thành công của đúng workflow, dùng
checkout main hiện tại và một output chưa tồn tại:

```sh
python scripts/site_data_update_gate.py commodity --worker moit --artifact /tmp/moit/market-prices.json --output /tmp/new-market-prices.json
python scripts/site_data_update_gate.py commodity --worker eia --artifact /tmp/eia/market-prices.json --output /tmp/new-market-prices.json
```

Chọn một lệnh cho mỗi worker (không dùng lại output); sau khi ứng viên thứ nhất
được merge, dùng main mới nhất để rebase ứng viên thứ hai. Gate chỉ nhập điểm
mới đúng ID, đơn vị, phạm vi và URL; kiểm tra đụng lịch sử, ngày quan sát, và
đòi đủ bốn mức trần nhiên liệu cùng quyết định. Các id không thuộc worker
không được nhập từ artifact. Gate không thay thế việc xác minh run/provenance.


## 5. Giá đóng cửa và giá gas/LPG, vàng theo ngày

**Giá cổ phiếu:** 32 mã, ưu tiên candidate 16:30 ngày giao dịch; 17:30 tác vụ giá.
GitHub có thể thực thi cron muộn (đã thấy lượt chạy đầu ngày 22/23-12). Nếu
SUMMARY.cutoff không phải phiên đã kết thúc hoặc thiếu ứng viên, kích hoạt
workflow_dispatch read-only trên main, kiểm tra đúng SHA và kết quả, không
bỏ qua kiểm tra hai nguồn VNDIRECT/CafeF. Không dùng giá điều chỉnh thay giá
đóng cửa. Cùng hai response đã đối chiếu: OHLC chỉ dùng trường khớp; biến
động VND và % = (đóng cửa mới - đóng cửa phiên liền trước) / giá đóng cửa
phiên liền trước. Cả hai nguồn phải cùng ngày phiên trước và giá. Đây là
chênh lệch giá không điều chỉnh, không khẳng định là biến động theo giá
tham chiếu của sàn trong phiên giao dịch không hưởng quyền. Nếu thiếu hoặc
lệch, bỏ trường biến động; không dùng hai phiên cách nhau bất kỳ. Cho phép
bổ sung trường còn thiếu cùng phiên khi mọi trường đã duyệt giữ nguyên,
validator PASS; không sửa giá cùng phiên. ROA, ROE và BCTC giữ kỳ nguồn.

**Hàng hóa**: tab Năng lượng có LPG theo thương hiệu/khu vực/bình 12, 45, 48 kg
và khí tự nhiên/LNG quốc tế với kỳ đúng EIA/Pink Sheet. Tab Giá vàng gồm
giá mua/bán vàng miếng, nhẫn theo thương hiệu (SJC, PNJ, DOJI, Bảo Tín Minh
Châu, Phú Quý) và giá giao ngay XAU/USD. Không đồng nhất LPG với LNG; không
đồng nhất vàng nhẫn với vàng miếng hay giá giao ngay với futures.
Mỗi ngày tác vụ Đồng bộ dữ liệu web kiểm tra công bố mới từ nguồn doanh
nghiệp (Petrolimex Gas, Saigon Petro, PV GAS, SJC, PNJ, DOJI, BTMC), hơn nữa
chỉ dùng dữ kiện công khai giới hạn do báo chí được phép công bố khi
nguồn hãng chưa có hoặc chưa xác minh được. Không vượt paywall, không mua
API, không coi URL trong allowlist là quyền crawl. Với nguồn có ngày và giờ
công bố phải lưu nguyên ngày/giờ (UTC+7). Giá niêm yết LPG theo tháng chỉ
gắn kỳ tháng; không giả mạo giá mới mỗi ngày dù giá không đổi. Khi chưa có
dữ liệu mới ghi giá gần nhất đúng nguồn. Không gán giá 0 cho chiều mua/bán.

Các bản ghi lịch sử nằm trong khoá retailQuotes của data/market-prices.json
(không thêm tệp production; mọi chuỗi data hiện có được giữ nguyên).
Chỉ nhập từng số liệu công khai có evidenceLocator, sourceUrl, sourceKind,
reviewedOn, ngày/giờ thực tế và isRealtime=false. Giá theo ngày có observedAt
ISO-8601 timezone; giá theo tháng dùng ngày đầu tháng làm khóa kỳ, không
hiển thị ngày này là ngày niêm yết. ID ổn định theo loại giá, thương hiệu,
khu vực, kỳ và khối lượng. Giá vàng mua/bán là một bản ghi không tách đôi.
Quy đổi PNJ (nghìn đồng/chỉ) sang VND/lượng nhân 10.000; báo giá tính triệu
đồng/lượng nhân 1.000.000. XAU/USD giữ USD/ounce troy; không tự quy đổi FX.
Nếu nguồn không nêu khu vực, giữ "Không nêu khu vực".

```sh
python scripts/test_daily_retail_market.py
python scripts/daily_retail_market.py
python scripts/daily_retail_market.py --evidence /tmp/retail-reviewed-facts.json --output /tmp/new-market-prices.json
```
Evidence là mảng JSON các bản ghi theo schema của script và ví dụ trong
snapshot đã duyệt. Gate offline kiểm tra đơn vị, timestamp, giá, provenance
và tính bất biến, không tự xác nhận nội dung trang web. Không có số mới
không tạo file candidate; khác số cùng timestamp đưa hàng chờ. Thực hiện
rebase ứng viên MOIT/EIA trên main mới nhất và giữ nguyên retailQuotes.
Bổ sung route audit daily-retail-market. Kiểm thử PR, merge/deploy và
kiểm tra byte production như quy trình hiện hành.

### Giá vàng – so sánh ngày liền trước, biểu đồ SJC 30 ngày và XAU/USD trực tuyến (23/12/2026)
- Bảng giá nội địa thay cột Nguồn bằng chênh lệch mua và bán (đồng/lượng)
  so với đúng ngày lịch liền trước của báo giá, cùng ID, thương hiệu, sản phẩm,
  khu vực, đơn vị. Giữ link nguồn trong mục thu gọn. Không lấy giá ngày gần
  nhất tùy ý thay hôm qua; không có đối chiếu thì hiển thị chưa có.
- Khoá riêng `goldDailyHistory` trong market-prices.json lưu mức giá ngày
  đã kiểm chứng, không phá vỡ schema retailQuotes. ID chuẩn biểu đồ là
  gold-sjc-hcm-benchmark, Vàng SJC 1L, 10L, 1KG tại TP.HCM, VND/lượng.
  Ưu tiên SJC (https://www.sjc.com.vn/bieu-do-gia-vang và trang niêm yết);
  nếu nguồn lịch sử trực tiếp chưa lấy được, đối chiếu mức cuối trong ngày
  từ kho Webgia ghi nguồn SJC với đúng sản phẩm/khu vực tại GiaVang.TV.
  Chỉ lưu dữ kiện giới hạn được phép, không thu thập hàng loạt hay dùng API
  chưa được phép. Mỗi điểm lưu nguồn chính, bằng chứng, ngày kiểm tra; nếu
  có giờ niêm yết gốc thì kind=observed và observedAt chính xác; nếu bảng
  theo ngày không cho giờ thì kind=daily_reference, không tự gán giờ. Khi
  kho lịch sử công bố rõ mức giữ nguyên trong ngày không có dòng mới,
  kind=archive_held (điểm rỗng, nét đứt); không giả là quan sát mới. Ngày
  chưa có dữ liệu giữ null. Vẽ cửa sổ lăn 30 ngày lịch theo UTC+7, hai
  đường mua/bán và bảng đối chiếu theo ngày.
- Mỗi ngày kiểm tra nguồn SJC và báo giá đúng ID của các hãng. Khi đủ giá
  mới, dùng gate retail như trước và stage gold history từ snapshot ứng viên
  đã giữ nguyên chuỗi khác. Chỉ thêm điểm ngày đã xác minh; không ghi đè
  điểm cũ/khác giá. Nếu giá cùng ngày thay đổi trước khi chốt, lưu báo giá
  thời gian thực tế qua retailQuotes; lịch sử ngày xung đột cần duyệt riêng.
  Không coi giờ tải trang là giờ công bố. Với lịch sử còn thiếu có thể thêm
  ngày đã xác minh qua gate riêng, không gọi là niêm yết mới.
  
  ```sh
  python scripts/daily_retail_market.py --gold-evidence /tmp/gold-reviewed-daily.json --output /tmp/new-gold-market-prices.json
  ```
  Evidence là mảng goldDailyHistory theo schema trong script, sourceKind và
  evidenceLocator bắt buộc, không điền 0. Dữ liệu khởi tạo 24/11–23/12 gồm
  30 giá ngày, trong đó 10 giá lưu trữ giữ nguyên, 19 có mốc giờ, 1 mức giá
  ngày 23/12 chưa chốt; thêm 8 đối chiếu giá ngày 22/12 của các dòng bán lẻ.
  Các worker MOIT/EIA phải bảo toàn cả retailQuotes và goldDailyHistory.
- Biểu đồ quốc tế: Webgia (https://webgia.com/gia-vang/the-gioi/) dùng widget
  TradingView Advanced Chart với FX_IDC:XAUUSD, mặc định 5 phút. Nhúng qua
  widget chính thức TradingView, không khai thác dữ liệu từ iframe, không
  mua API, không tự gán trạng thái realtime khi chỉ tải mã nhúng. Giá và
  độ trễ do nhà cung cấp quyết định; có link Webgia và giá lưu gần nhất
  với mốc thời gian riêng khi không tải được widget.
- Kiểm thử schema, ngày/ID/đơn vị, ngày trống, tăng/giảm/không đổi, giá
  30 ngày, giao diện desktop/mobile, cấu hình widget và hồi quy các tab.
  CI và xác minh production bắt buộc trước khi gọi là triển khai.

## Bổ sung chuỗi tham khảo nông sản (29/12/2026)
Rà soát Bảng Giá Nông Sản theo mục DAILY-COMMODITY-SOURCES.md trong tác vụ Đồng bộ dữ liệu web. Chỉ dữ kiện công khai phạm vi hẹp đã kiểm tra; không tự chạy crawler/nhúng khi chưa rõ quyền. Gate `scripts/sync_agri_reference.py` thêm quan sát mới vào `agriPriceHistory`, không thay đổi nguồn giá lịch sử, vùng, quy cách hoặc đơn vị. Các worker MOIT/EIA/LPG/vàng và cập nhật khác tuyệt đối giữ khóa này. Khi source chậm/lỗi, giữ nguyên ngày và giá gần nhất; không nội suy hoặc chèn giá giả. Audit danh mục báo rõ chuỗi link-only thiếu quan sát.
