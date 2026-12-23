#!/usr/bin/env python3
"""Render reviewed HNX monthly primary and selected secondary factual references, offline only."""
import argparse
from datetime import date
from pathlib import Path
from html import escape
import json
from decimal import Decimal
import re
from urllib.parse import urlsplit, parse_qs

ROOT=Path(__file__).resolve().parents[1]
START="<!-- BEGIN HNX PRIMARY MONTHLY REFERENCE -->"
END="<!-- END HNX PRIMARY MONTHLY REFERENCE -->"
TENORS=(3,5,10,15,20,30)
METHOD="hnx_primary_report_monthly"
SECONDARY_METHOD="hnx_secondary_report_selected_monthly"
SECONDARY_START="<!-- BEGIN HNX SECONDARY MONTHLY REFERENCE -->"
SECONDARY_END="<!-- END HNX SECONDARY MONTHLY REFERENCE -->"
DAILY_RANGE_START="<!-- BEGIN HNX DAILY TRANSACTION RANGE REFERENCE -->"
DAILY_RANGE_END="<!-- END HNX DAILY TRANSACTION RANGE REFERENCE -->"
DAILY_RANGE_METHOD="hnx_secondary_daily_report_domestic_range"
DAILY_RANGE_TENORS=(5,10,20)
MOF_SPOT_START="<!-- BEGIN MOF SPOT RESEARCH REFERENCE -->"
MOF_SPOT_END="<!-- END MOF SPOT RESEARCH REFERENCE -->"
MOF_SPOT_METHOD="mof_research_annual_spot_reference"
MOF_SPOT_TENORS=(3,6,9,12,24,36,60,84,120,180,240)
MOF_SPOT_URL="https://www.mof.gov.vn/quan-ly-no-kinh-te-doi-ngoai-1/du-lieu-va-thong-ke/de-tai-danh-gia-chi-phi-rui-ro-trong-viec-huy-dong-von-vay-cua-chinh-phu-hien-nay"
EXACT=("6m","1","2","3","5","7","10","15","20","25","30")
RANGES=("3-5","5-7","7-10","10-15","15-20","20-25","25-30")


def period_key(value):
    if not isinstance(value,str) or not re.fullmatch(r"20\d\d-(0[1-9]|1[0-2])",value):
        raise ValueError("Use YYYY-MM, not a synthetic auction date")
    y,m=map(int,value.split("-"))
    return y*12+m-1

def official_article(url):
    p=urlsplit(url)
    if p.scheme!="https" or p.username or p.password or p.port not in (None,443) or p.fragment:
        raise ValueError("Invalid official article URL")
    h=p.hostname or ""
    if h=="ssc.gov.vn":
        if not p.path.endswith("/chitit") or not re.fullmatch(r"APPSSCGOVVN\d+",parse_qs(p.query).get("dDocName",[""])[0]):
            raise ValueError("Official SSC article required")
    elif h=="hnx.vn" or h.endswith(".hnx.vn"):
        if not re.search(r"-600\d+-0\.html$",p.path):
            raise ValueError("Public HNX news article required")
    else:
        raise ValueError("Not HNX/SSC")
    return url

def validate(ref,today=None):
    today=today or date.today()
    if ref.get("method")!=METHOD or ref.get("unit")!="percent_per_year" or ref.get("period_type")!="reported_month":
        raise ValueError("Wrong primary reference method or unit")
    if any(ref.get(k) is not False for k in ("approved","automated_access_approved","secondary_curve_eligible")):
        raise ValueError("Reference only; no collector or secondary permission")
    if ref.get("tenor_years")!=list(TENORS):
        raise ValueError("Unexpected tenor columns")
    records=ref.get("observations")
    if not isinstance(records,list) or not records:
        raise ValueError("No evidence records")
    last=period_key(today.strftime("%Y-%m"))
    seen=set(); prev=None; urls=set()
    for r in records:
        d=r["period"]; k=period_key(d)
        if not period_key("2025-01")<=k<last or d in seen or (prev is not None and k<=prev):
            raise ValueError("Duplicate, unsorted, future/incomplete month")
        url=official_article(r["source_url"])
        if url in urls:
            raise ValueError("Each report month needs its own source")
        rates=r["rates_bps"]
        if not isinstance(rates,dict) or not rates or any(t not in {str(x) for x in TENORS} or type(v) is not int or not 0<v<2000 for t,v in rates.items()):
            raise ValueError("Only explicit positive integer-bp rates; omit missing observations")
        seen.add(d); urls.add(url); prev=k
    return records

def fmt_bp(v):
    return f"{v//100},{v%100:02d}%"

def render(ref,today=None):
    rows=validate(ref,today)
    counts=sum(len(r["rates_bps"]) for r in rows)
    first,last=rows[0]["period"],rows[-1]["period"]
    month_label=lambda s:s[5:]+"/"+s[:4]
    body=[]
    for r in reversed(rows):
        d=r["period"]; rates=r["rates_bps"]
        cells=[]
        for t in TENORS:
            v=rates.get(str(t))
            attr=f' data-rate-bps="{v}"' if v is not None else ""
            cells.append(f'<td data-tenor-years="{t}"{attr}>{fmt_bp(v) if v is not None else "—"}</td>')
        host=urlsplit(r["source_url"]).hostname
        source="UBCKNN (HNX)" if host=="ssc.gov.vn" else "HNX"
        links=f'<a href="{escape(r["source_url"],quote=True)}" target="_blank" rel="noopener noreferrer">{source}</a>'
        if r.get("corroboration_url"):
            # The one fixed corroborating article, not a general third-party ingestion route.
            u=r["corroboration_url"]
            if u!="https://thoibaonganhang.vn/diem-lai-thong-tin-kinh-te-truoc-nghi-le-304-163671.html":
                raise ValueError("Unexpected corroborating source")
            links+=f' · <a href="{escape(u,quote=True)}" target="_blank" rel="noopener noreferrer">Đối chiếu</a>'
        note=f'<small class="muted">{escape(r["note"])}</small>' if r.get("note") else ""
        body.append(f'            <tr data-report-month="{d}"><td>{month_label(d)}</td>'+''.join(cells)+f'<td>{links}{note}</td></tr>')
    return f'''{START}
      <div class="currency-panel" id="hnxMonthlyPrimaryPanel">
        <div class="currency-panel-heading"><div><h3>Lãi suất trúng thầu trái phiếu Chính phủ — bản tin tháng HNX (sơ cấp)</h3><p class="muted">Mức lãi suất được nêu theo kỳ báo cáo tháng; phần lớn là phiên trúng thầu cuối tháng. Không phải lợi suất giao dịch thứ cấp hay lãi suất bình quân tháng.</p></div><span class="status-pill neutral">Kỳ cuối: {month_label(last)}</span></div>
        <div class="chart-canvas-wrap" id="hnxMonthlyPrimaryWrap" hidden><canvas id="hnxMonthlyPrimaryChart" aria-label="Biểu đồ lãi suất trúng thầu theo kỳ báo cáo tháng HNX" role="img"></canvas></div>
        <p class="muted" id="hnxMonthlyPrimaryNote">{counts} mức lãi suất từ {len(rows)} bản tin, {month_label(first)}–{month_label(last)}. Ô trống: không có số xác minh; không nội suy và không nối qua kỳ thiếu.</p>
        <details><summary>Xem bảng đối chiếu theo tháng (nguồn từng bản tin)</summary><div id="bondYieldsTable" class="table-scroll"><table><thead><tr><th>Kỳ báo cáo</th>{''.join(f'<th>{t} năm</th>' for t in TENORS)}<th>Nguồn</th></tr></thead><tbody>
{chr(10).join(body)}
        </tbody></table></div></details>
        <p class="small muted">Nguồn: các bản tin công khai HNX / UBCKNN, trích dẫn các số liệu riêng lẻ đã xác minh. Tham khảo <a href="https://vst.mof.gov.vn/webcenter/ShowProperty?nodeId=%2FUCM56%2FKBNN220003%2F%2FidcPrimaryFile&amp;revision=latestreleased&amp;rid=1#page=3" target="_blank" rel="noopener noreferrer">biểu đồ phát hành TPCP của Kho bạc (01–07/2025)</a>; không nhập số ước lượng từ hình. Chưa tự động thu thập.</p>
      </div>
      {END}'''

def validate_secondary(ref,today=None):
    today=today or date.today()
    if ref.get("method")!=SECONDARY_METHOD or ref.get("unit")!="percent_per_year" or ref.get("period_type")!="reported_month":
        raise ValueError("Wrong selected secondary method or unit")
    if any(ref.get(k) is not False for k in ("approved","automated_access_approved","secondary_curve_eligible")):
        raise ValueError("Selected report facts only, no daily curve or collector approval")
    records=ref.get("observations")
    if not isinstance(records,list) or not records:
        raise ValueError("No evidence records")
    last=period_key(today.strftime("%Y-%m"))
    prev=period_key("2025-01")-1
    urls=set()
    count=0
    for r in records:
        k=period_key(r["period"])
        if k!=prev+1 or k>=last:
            raise ValueError("Use consecutive reported months; preserve explicit gaps, no incomplete month")
        if set(r)-{"period","source_url","yields_percent","note"}:
            raise ValueError("Unexpected secondary reference field")
        url=official_article(r["source_url"])
        if url in urls:
            raise ValueError("Duplicate report URL")
        rates=r["yields_percent"]
        if not isinstance(rates,dict) or (not rates and not r.get("note")):
            raise ValueError("Missing observations need explicit note")
        for t,v in rates.items():
            if t not in EXACT+RANGES or not isinstance(v,str) or not re.fullmatch(r"\d{1,2}(?:\.\d{1,4})?",v) or not Decimal(0)<Decimal(v)<Decimal(20):
                raise ValueError("Yield must be positive printed percentage, exact or explicit tenor group")
        count+=len(rates)
        urls.add(url)
        prev=k
    if not count:
        raise ValueError("No verified observations")
    return records

def label_group(t):
    return "6 tháng" if t=="6m" else t.replace("-","–")+" năm"

def render_secondary(ref,today=None):
    rows=validate_secondary(ref,today)
    month=lambda s:s[5:]+"/"+s[:4]
    available=[r for r in rows if r["yields_percent"]]
    exact_count=sum(t in EXACT for r in rows for t in r["yields_percent"])
    range_count=sum(t in RANGES for r in rows for t in r["yields_percent"])
    body=[]
    for r in reversed(rows):
        rates=r["yields_percent"]
        def cell(groups):
            return " · ".join(f'<span data-tenor-group="{t}" data-yield-percent="{rates[t]}">{label_group(t)}: {rates[t].replace(".",",")}%</span>' for t in groups if t in rates) or "—"
        url=r["source_url"]
        source="UBCKNN (HNX)" if urlsplit(url).hostname=="ssc.gov.vn" else "HNX"
        note=f'<small class="muted">{escape(r["note"])}</small>' if r.get("note") else ""
        body.append(f'<tr data-secondary-report-month="{r["period"]}"><td>{month(r["period"])}</td><td>{cell(EXACT)}</td><td>{cell(RANGES)}</td><td><a href="{escape(url,quote=True)}" target="_blank" rel="noopener noreferrer">{source}</a>{note}</td></tr>')
    return f"""{SECONDARY_START}
      <div class="currency-panel" id="hnxMonthlySecondaryPanel">
        <div class="currency-panel-heading"><div><h3>Lợi suất giao dịch trái phiếu Chính phủ — bản tin tháng HNX (thứ cấp)</h3><p class="muted">Các mức lợi suất giao dịch được HNX nêu khi báo cáo biến động theo tháng; không phải đường cong spot cuối ngày, không phải toàn bộ kỳ hạn mỗi tháng.</p></div><span class="status-pill neutral">Kỳ cuối có số: {month(available[-1]["period"])}</span></div>
        <label class="chart-range-label">Hiển thị <select id="hnxSecondaryGroup" aria-label="Chọn kỳ hạn lợi suất giao dịch HNX"><option value="exact" selected>Kỳ hạn đơn</option><option value="range">Nhóm kỳ hạn</option><option value="all">Tất cả kỳ hạn và nhóm</option></select></label>
        <div class="bond-tenor-picker" id="hnxSecondaryTenorPicker" hidden></div>
        <div class="chart-canvas-wrap" id="hnxMonthlySecondaryWrap" hidden><canvas id="hnxMonthlySecondaryChart" role="img" aria-label="Đường nối các quan sát lợi suất giao dịch theo từng kỳ hạn và nhóm kỳ hạn trong bản tin tháng HNX"></canvas></div>
        <p class="muted" id="hnxMonthlySecondaryNote">{exact_count+range_count} mức được nêu trong {len(available)}/{len(rows)} tháng, {month(rows[0]["period"])}–{month(rows[-1]["period"])}: {exact_count} kỳ hạn đơn, {range_count} nhóm kỳ hạn. Đường liền nối các điểm có chứng cứ của cùng kỳ hạn hoặc nhóm kỳ hạn. Tháng thiếu vẫn để trống; đường nối chỉ thể hiện xu hướng giữa các quan sát, không phải số liệu nội suy. Không quy nhóm thành kỳ hạn đơn.</p>
        <details><summary>Xem bảng lợi suất theo tháng và nguồn</summary><div class="table-scroll" id="hnxMonthlySecondaryTable"><table><thead><tr><th>Kỳ báo cáo</th><th>Kỳ hạn đơn (%/năm)</th><th>Nhóm kỳ hạn (%/năm)</th><th>Nguồn</th></tr></thead><tbody>
{chr(10).join(body)}
        </tbody></table></div></details>
        <p class="small muted">Nguồn: bản tin công khai HNX / UBCKNN, số liệu chọn lọc. Một số mức được công bố dưới dạng xấp xỉ. Kỳ thiếu để trống; không thay thế chuỗi giao dịch hằng ngày hoặc lãi suất sơ cấp. Chưa duyệt thu thập tự động.</p>
      </div>
      {SECONDARY_END}"""

def validate_daily_range(ref,today=None):
    today=today or date.today()
    required={"method":DAILY_RANGE_METHOD,"unit":"percent_per_year",
              "period_type":"trading_session","security_type":"government_bond",
              "currency":"VND","investor_scope":"domestic",
              "tenor_years":list(DAILY_RANGE_TENORS)}
    if any(ref.get(k)!=v for k,v in required.items()):
        raise ValueError("Wrong daily report scope, method, currency or tenors")
    if any(ref.get(k) is not False for k in ("approved","automated_access_approved","secondary_curve_eligible")):
        raise ValueError("Selected factual range references only")
    rows=ref.get("observations")
    if not isinstance(rows,list) or not rows:
        raise ValueError("No reviewed session references")
    prev=date(2024,12,31)
    for r in rows:
        if set(r)!={"date","source_url","ranges_percent"}:
            raise ValueError("Unexpected range reference fields")
        d=r["date"]
        if not isinstance(d,str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",d):
            raise ValueError("Require an actual report date")
        actual=date.fromisoformat(d)
        if not prev<actual<=today:
            raise ValueError("Duplicate, unsorted, future or out-of-scope date")
        ymd=d.replace("-","")
        # Both published language editions use the same session/date path; allow only
        # the two exact verified report names, not arbitrary files or query parameters.
        expected={f"https://owa.hnx.vn/ftp/THONGKEGIAODICH/{ymd}/TP/{ymd}_TP_{name}.pdf#page=1"
                  for name in ("Thong_ke_bien_dong_loi_suat","Yield_change_statistics")}
        if not isinstance(r["source_url"],str) or r["source_url"] not in expected:
            raise ValueError("The official yield report URL must match the report date and edition")
        ranges=r["ranges_percent"]
        if not isinstance(ranges,dict) or not ranges:
            raise ValueError("Missing selected factual ranges")
        for t,pair in ranges.items():
            if t not in {str(t) for t in DAILY_RANGE_TENORS} or not isinstance(pair,list) or len(pair)!=2:
                raise ValueError("Exact tenor and two printed bounds required")
            if any(not isinstance(x,str) or not re.fullmatch(r"\d{1,2}(?:\.\d{1,4})?",x) for x in pair):
                raise ValueError("Retain printed percentage precision")
            lo,hi=map(Decimal,pair)
            if not Decimal(0)<lo<=hi<Decimal(20):
                raise ValueError("Invalid or reversed selected range")
        prev=actual
    return rows

def render_daily_range(ref,today=None):
    rows=validate_daily_range(ref,today)
    count=sum(len(r["ranges_percent"]) for r in rows)
    body=[]
    for r in reversed(rows):
        cells=[]
        for t in DAILY_RANGE_TENORS:
            pair=r["ranges_percent"].get(str(t))
            if pair:
                lo,hi=pair
                shown=lo.replace(".",",")+" – "+hi.replace(".",",")+"%"
                cells.append(f'<td data-range-tenor="{t}" data-low-percent="{lo}" data-high-percent="{hi}">{shown}</td>')
            else:
                cells.append(f'<td data-range-tenor="{t}">—</td>')
        link=escape(r["source_url"],quote=True)
        dd=date.fromisoformat(r["date"]).strftime("%d/%m/%Y")
        body.append(f'<tr data-range-report-date="{r["date"]}"><td>{dd}</td>'+''.join(cells)+f'<td><a href="{link}" target="_blank" rel="noopener noreferrer">PDF HNX</a></td></tr>')
    return f"""{DAILY_RANGE_START}
      <div class="currency-panel" id="hnxDailyRangePanel">
        <div class="currency-panel-heading"><div><h3>Vùng lợi suất giao dịch TPCP — thống kê phiên HNX</h3><p class="muted">Khoảng thấp–cao của giao dịch trong nước, VND, theo kỳ hạn còn lại. Không phải spot rate, lợi suất bình quân hay lãi suất trúng thầu.</p></div></div>
        <div class="bond-tenor-picker" id="hnxDailyRangeTenorPicker" hidden></div>
        <div class="chart-canvas-wrap" id="hnxDailyRangeWrap" hidden><canvas id="hnxDailyRangeChart" role="img" aria-label="Khoảng lợi suất giao dịch trong nước, kỳ hạn 5, 10 và 20 năm, các phiên được trích dẫn từ HNX"></canvas></div>
        <p class="muted" id="hnxDailyRangeNote">{count} khoảng lợi suất từ {len(rows)} phiên được trích dẫn, {date.fromisoformat(rows[0]["date"]).strftime("%d/%m/%Y")}–{date.fromisoformat(rows[-1]["date"]).strftime("%d/%m/%Y")}, chọn lọc 5, 10 và 20 năm. Mốc phiên không cách đều theo thời gian; không suy ra giá đóng cửa từ khoảng, không nối phiên, không điền ô thiếu.</p>
        <details><summary>Xem khoảng lợi suất và PDF gốc</summary><div class="table-scroll" id="hnxDailyRangeTable"><table><thead><tr><th>Ngày phiên</th>{''.join(f'<th>{t} năm (%/năm)</th>' for t in DAILY_RANGE_TENORS)}<th>Nguồn</th></tr></thead><tbody>
{chr(10).join(body)}
        </tbody></table></div></details>
        <p class="small muted">Nguồn: <a href="https://www.hnx.vn/vi-vn/trai-phieu/thong-ke-giao-dich.html" target="_blank" rel="noopener noreferrer">thống kê giao dịch HNX</a>. Không bao gồm giao dịch nước ngoài, trái phiếu địa phương hoặc được Chính phủ bảo lãnh. Chỉ trích dẫn hữu hạn, chưa duyệt tải tự động hoặc toàn bộ lịch sử.</p>
      </div>
      {DAILY_RANGE_END}"""

def replace_block(original,start,end,body):
    if original.count(start)!=1 or original.count(end)!=1 or original.index(start)>original.index(end):
        raise ValueError("Unique monthly reference block required")
    before,rest=original.split(start,1)
    _,after=rest.split(end,1)
    return before+body+after

def validate_mof_spot(ref,today=None):
    """One reviewed research-document snapshot, not an approved HNX daily data source."""
    today=today or date.today()
    required={"method":MOF_SPOT_METHOD,"unit":"percent_per_year","period_type":"reported_reference_date",
              "security_type":"government_bond","currency":"VND","source_url":MOF_SPOT_URL,
              "reference_date":"2025-11-24","published_on":"2026-02-05",
              "tenor_months":list(MOF_SPOT_TENORS)}
    if any(ref.get(k)!=v for k,v in required.items()):
        raise ValueError("Incorrect reviewed MOF research source or methodology")
    if any(ref.get(k) is not False for k in ("approved","automated_access_approved","secondary_curve_eligible")):
        raise ValueError("Research reference must not enter daily or automated ingestion")
    checked=date.fromisoformat(ref["verified_on"])
    if not date.fromisoformat(ref["reference_date"])<=date.fromisoformat(ref["published_on"])<=checked<=today:
        raise ValueError("Invalid source publication or review date")
    for name in ("source_title","review_scope","note"):
        if not isinstance(ref.get(name),str) or not ref[name].strip():
            raise ValueError("Research reference needs explicit provenance and limitations")
    rates=ref.get("rates_percent")
    if not isinstance(rates,dict) or set(rates)!={"3","24","84","120","240"}:
        raise ValueError("Only the five textually stated individual tenors are reviewed")
    for t,r in rates.items():
        if not isinstance(r,dict) or set(r)!={"value","qualifier"}:
            raise ValueError("Retain each printed estimate and its qualifier")
        value=r["value"]
        if not isinstance(value,str) or not re.fullmatch(r"\d{1,2}\.\d{2}",value) or not Decimal(0)<Decimal(value)<Decimal(20):
            raise ValueError("Use the printed percentage, without added precision")
        if r["qualifier"]!=("as_printed" if t=="24" else "approximate"):
            raise ValueError("Do not promote a research approximation to an exact quote")
    return rates

def render_mof_spot(ref,today=None):
    rates=validate_mof_spot(ref,today)
    label=lambda m:f"{m} tháng" if m<12 else f"{m//12} năm"
    row=[]
    for m in MOF_SPOT_TENORS:
        r=rates.get(str(m))
        if not r:
            row.append(f'<tr data-mof-spot-tenor="{m}"><td>{label(m)}</td><td>—</td><td>Không nêu số riêng</td></tr>')
        else:
            value=r["value"]; qualifier=r["qualifier"]
            shown=("≈ " if qualifier=="approximate" else "")+value.replace(".",",")+"%"
            note="Xấp xỉ theo tài liệu" if qualifier=="approximate" else "Mức được nêu trong văn bản"
            row.append(f'<tr data-mof-spot-tenor="{m}" data-yield-percent="{value}" data-qualifier="{qualifier}"><td>{label(m)}</td><td>{shown}</td><td>{note}</td></tr>')
    dd=date.fromisoformat(ref["reference_date"]).strftime("%d/%m/%Y")
    published=date.fromisoformat(ref["published_on"]).strftime("%d/%m/%Y")
    return f'''{MOF_SPOT_START}
        <details id="mofSpotReference"><summary>Spot Rate tham chiếu — Bộ Tài chính, {dd} (5/11 kỳ hạn)</summary>
          <p class="small muted">Mốc Spot Rate theo năm được nêu trong nghiên cứu cấp Cục năm 2025, công bố {published}. Không phải bảng giao dịch hằng ngày của HNX; số xấp xỉ chỉ dùng đối chiếu, không đưa vào đường lịch sử.</p>
          <div class="table-scroll"><table id="mofSpotReferenceTable"><thead><tr><th>Kỳ hạn</th><th>Spot Rate (%/năm)</th><th>Ghi chú</th></tr></thead><tbody>
{chr(10).join(row)}
          </tbody></table></div>
          <p class="small muted">{escape(ref["note"])}</p>
          <p class="small">Nguồn: <a href="{escape(ref["source_url"],quote=True)}" target="_blank" rel="noopener noreferrer">{escape(ref["source_title"])} — Bộ Tài chính</a>.</p>
        </details>
        {MOF_SPOT_END}'''

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    g=ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--check",action="store_true")
    g.add_argument("--write",action="store_true")
    args=ap.parse_args()
    registry=json.loads((ROOT/"config/bond-yield-sources.json").read_text())
    path=ROOT/"index.html"; original=path.read_text()
    updated=replace_block(original,START,END,render(registry["primary_monthly_reference"]))
    updated=replace_block(updated,SECONDARY_START,SECONDARY_END,render_secondary(registry["secondary_monthly_reference"]))
    updated=replace_block(updated,DAILY_RANGE_START,DAILY_RANGE_END,render_daily_range(registry["daily_transaction_range_reference"]))
    updated=replace_block(updated,MOF_SPOT_START,MOF_SPOT_END,render_mof_spot(registry["official_spot_research_reference"]))
    if args.check:
        if updated!=original:
            raise SystemExit("Monthly reference HTML differs from reviewed registry. Run --write and review diff.")
        print("PASS: reviewed HNX and MOF reference blocks equal registry; no network")
    else:
        path.write_text(updated)

if __name__=="__main__":
    main()
