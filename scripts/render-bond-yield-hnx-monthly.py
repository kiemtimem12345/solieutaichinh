#!/usr/bin/env python3
"""Render reviewed HNX monthly factual references, offline only. Never fetch or ingest."""
import argparse
from datetime import date
from pathlib import Path
from html import escape
import json
import re
from urllib.parse import urlsplit, parse_qs

ROOT=Path(__file__).resolve().parents[1]
START="<!-- BEGIN HNX PRIMARY MONTHLY REFERENCE -->"
END="<!-- END HNX PRIMARY MONTHLY REFERENCE -->"
TENORS=(3,5,10,15,20,30)
METHOD="hnx_primary_report_monthly"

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

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    g=ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--check",action="store_true")
    g.add_argument("--write",action="store_true")
    args=ap.parse_args()
    ref=json.loads((ROOT/"config/bond-yield-sources.json").read_text())["primary_monthly_reference"]
    path=ROOT/"index.html"; original=path.read_text()
    if original.count(START)!=1 or original.count(END)!=1 or original.index(START)>original.index(END):
        raise ValueError("Unique monthly reference block required")
    before,rest=original.split(START,1); _,after=rest.split(END,1)
    updated=before+render(ref)+after
    if args.check:
        if updated!=original:
            raise SystemExit("Monthly reference HTML differs from reviewed registry. Run --write and review diff.")
        print("PASS: reviewed HNX monthly reference block equals registry; no network")
    else:
        path.write_text(updated)

if __name__=="__main__":
    main()
