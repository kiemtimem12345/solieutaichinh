(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const state = { commodities: [], stockChart: null };

  const GROUPS = {
    29387: 'metals',
    29388: 'metals',
    29380: 'metals',
    33414: 'metals',
    29406: 'agriculture',
    66457: 'agriculture',
    33392: 'agriculture',
    33408: 'agriculture',
    37694: 'energy',
    37695: 'energy',
    37826: 'energy',
    37827: 'energy',
    37828: 'energy'
  };

  const fmt = (value, maximumFractionDigits = 3) => {
    if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return '—';
    return new Intl.NumberFormat('vi-VN', { maximumFractionDigits }).format(Number(value));
  };

  // BEGIN top-axis units
  // Keep native X-axis titles; paint Y-axis units horizontally above their own axes.
  // Use Chart.js layout hooks, not a DOM overlay, so labels stay attached on resize/export.
  const topAxisUnitScales=chart=>Object.values(chart.scales||{}).filter(scale=>
    scale.axis==='y'&&scale.options?.display!==false&&scale.options?.title?.display===false&&
    typeof scale.options.title.text==='string'&&scale.options.title.text.trim());
  const topAxisUnitFontSize=chart=>chart.width<480?11:12;
  const topAxisUnitPadding=new WeakMap();
  const topAxisUnitsPlugin={
    id:'topAxisUnits',
    beforeLayout(chart){
      const scales=topAxisUnitScales(chart);
      if(!scales.length)return;
      const size=topAxisUnitFontSize(chart);
      if(!topAxisUnitPadding.has(chart)){
        const padding=chart.options.layout.padding;
        const side=key=>typeof padding==='number'?padding:Number(padding?.[key])||0;
        topAxisUnitPadding.set(chart,{top:side('top'),right:side('right'),bottom:side('bottom'),left:side('left')});
      }
      const base=topAxisUnitPadding.get(chart);
      // Allow one row per axis in the worst case (very narrow screens / 3+ axes).
      chart.options.layout.padding={...base,top:Math.max(base.top,8+scales.length*(size+4))};
    },
    afterDraw(chart){
      chart.$topAxisUnitLabels=[];
      const area=chart.chartArea,ctx=chart.ctx;
      if(!area||!ctx||chart.width<16||area.width<=0||area.height<=0)return;
      const scales=topAxisUnitScales(chart).filter(scale=>scale.width>0&&scale.height>0);
      if(!scales.length)return;
      const size=topAxisUnitFontSize(chart),lineHeight=size+4,rows=[];
      const maxWidth=chart.width-8;
      ctx.save();
      ctx.font='600 '+size+'px '+(chart.options.font?.family||'Arial, sans-serif');
      ctx.textAlign='left';
      ctx.textBaseline='bottom';
      for(const scale of scales){
        const text=scale.options.title.text;
        const width=Math.min(maxWidth,ctx.measureText(text).width);
        // The regular left axis is at scale.right, the right axis at scale.left.
        // Align inwards, then clamp to the canvas on compact cards.
        const x=Math.max(4,Math.min(chart.width-4-width,scale.options.position==='right'?scale.left-width:scale.right));
        let row=0;
        while(rows[row]?.some(p=>x<p.right+8&&x+width>p.left-8))row++;
        if(!rows[row])rows[row]=[];
        rows[row].push({left:x,right:x+width});
        const y=area.top-9-row*lineHeight;
        ctx.fillStyle=scale.options.title.color||'#4b5563';
        ctx.fillText(text,x,y,maxWidth);
        chart.$topAxisUnitLabels.push({axisId:scale.id,text,x,y,width,fontSize:size,row});
      }
      ctx.restore();
    }
  };
  // END top-axis units
  if(window.Chart?.register)window.Chart.register(topAxisUnitsPlugin);

  const DATA_CDN_BASE = 'https://cdn.jsdelivr.net/gh/kiemtimem12345/solieutaichinh@main/data/';
  const DATA_FALLBACK_BASE = 'https://raw.githubusercontent.com/kiemtimem12345/solieutaichinh/main/data/';

  // Some shared-hosting configurations return index.html with HTTP 200 for a
  // missing JSON file. Validate the body, not only the status/content-type,
  // before accepting a same-origin snapshot. Then try two public repo mirrors.
  const MONEY_REFRESH_FILES = new Set(['category-data.json','financial-rates.json','currency-rates.json','omo-latest.json','policy-rates.json','credit-growth.json']);
  const moneyLoadedVersions = new Map();
  let moneyRefreshBusy = false;
  function moneyCanRefresh() {
    if (document.visibilityState !== 'visible') return false;
    const visible=['tong-quan','tien-te','bat-dong-san','trai-phieu','vi-mo'].some(id=>{const rect=document.getElementById(id)?.getBoundingClientRect();return rect&&rect.top<window.innerHeight&&rect.bottom>0;});
    return visible &&
      !document.activeElement?.closest('input,select,textarea,button,[contenteditable=true]') &&
      !window.getSelection()?.toString();
  }
  async function pollMoneySnapshot() {
    if (moneyRefreshBusy || !moneyCanRefresh() || !moneyLoadedVersions.size) return;
    moneyRefreshBusy = true;
    try {
      // Compare only same-origin validated snapshots, not potentially lagging mirror copies.
      const checks = await Promise.all([...moneyLoadedVersions].map(async ([filename,previous]) => {
        const response = await fetch('data/'+encodeURIComponent(filename)+'?v='+Date.now(),{cache:'no-store'});
        if (!response.ok || (response.headers.get('content-type')||'').includes('text/html')) throw Error('Snapshot not available');
        const payload = await response.json();
        if (!payload || !Array.isArray(payload.data)) throw Error('Snapshot schema invalid');
        return JSON.stringify(payload)!==previous;
      }));
      if (checks.some(Boolean) && moneyCanRefresh()) window.location.reload();
    } catch (error) { console.info('[money-refresh] retaining last loaded snapshot'); }
    finally { moneyRefreshBusy = false; }
  }

  // BEGIN independent FX reference adapter
  const REFERENCE_FX_CODES = ['USD','EUR','GBP','JPY','CHF','CAD','AUD','SGD','KRW','THB'];
  const REFERENCE_FX_URL = 'https://api.frankfurter.dev/v2/rates?base=VND&quotes='+REFERENCE_FX_CODES.join(',');
  const REFERENCE_FX_CACHE = 'solieutaichinh.reference-fx.v1';
  function parseReferenceFx(payload, today) {
    if (!Array.isArray(payload) || payload.length > REFERENCE_FX_CODES.length) throw Error('Invalid FX response');
    const seen = new Set();
    const rows = [];
    for (const p of payload) {
      if (!p || p.base !== 'VND' || !REFERENCE_FX_CODES.includes(p.quote) || seen.has(p.quote) ||
          typeof p.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
          !Number.isFinite(Date.parse(p.date)) || new Date(p.date).toISOString().slice(0,10) !== p.date ||
          p.date > today || typeof p.rate !== 'number' || !Number.isFinite(p.rate) || p.rate <= 0) throw Error('Invalid FX observation');
      const value = 1/p.rate;
      if (!Number.isFinite(value) || value <= 0 || value > 1000000) throw Error('Invalid reciprocal FX');
      seen.add(p.quote);
      rows.push({code:p.quote,date:p.date,value});
    }
    if (!seen.has('USD')) throw Error('Missing USD reference');
    return rows;
  }
  // END independent FX reference adapter
  function setupReferenceFx() {
    const root = $('#referenceFx');
    const status = $('#referenceFxStatus');
    const table = $('#referenceFxTable');
    if (!root || !status || !table) return;
    let busy=false, lastAttempt=0, latest=null;
    const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const render=()=>{
      const rows=new Map(latest.rows.map(p=>[p.code,p]));
      table.innerHTML='<table><thead><tr><th>Mã</th><th>VND / 1 đơn vị</th><th>Ngày dữ liệu</th></tr></thead><tbody>'+REFERENCE_FX_CODES.map(code=>{
        const p=rows.get(code);
        return '<tr><td><strong>'+code+'</strong></td><td>'+(p?fmt(p.value,4):'—')+'</td><td>'+(p?escapeHtml(dateFmt(p.date)):'Chưa có dữ liệu')+'</td></tr>';
      }).join('')+'</tbody></table>';
      const usd=rows.get('USD');
      const stale=Date.now()-Date.parse(usd.date)>4*86400000;
      status.textContent=(stale?'Dữ liệu cũ · USD: ':'Ngày tỷ giá USD: ')+dateFmt(usd.date);
      status.className='status-pill '+(stale?'warning':'neutral');
    };
    try {
      const cached=JSON.parse(localStorage.getItem(REFERENCE_FX_CACHE)||'null');
      if (cached && Number.isFinite(cached.checkedAt) && cached.checkedAt<=Date.now()) {
        latest={checkedAt:cached.checkedAt,rows:parseReferenceFx(cached.payload,today())};
        lastAttempt=cached.checkedAt;render();
      }
    } catch (_) {}
    const refresh=async()=>{
      const rect=root.getBoundingClientRect();
      if (busy || document.visibilityState!=='visible' || rect.bottom<0 || rect.top>window.innerHeight+200 || Date.now()-lastAttempt<30*60000) return;
      busy=true;lastAttempt=Date.now();
      try {
        const response=await fetch(REFERENCE_FX_URL,{cache:'no-store',signal:AbortSignal.timeout(15000),credentials:'omit'});
        if (!response.ok) throw Error('FX HTTP '+response.status);
        const payload=await response.json();
        const rows=parseReferenceFx(payload,today());
        if(latest) {
          const previous=new Map(latest.rows.map(p=>[p.code,p.date]));
          if(rows.some(p=>previous.has(p.code)&&p.date<previous.get(p.code))) throw Error('Older FX observation');
        }
        latest={checkedAt:Date.now(),rows};
        render();
        try {localStorage.setItem(REFERENCE_FX_CACHE,JSON.stringify({checkedAt:latest.checkedAt,payload}));} catch (_) {}
      } catch (_) {
        status.textContent=latest?'Nguồn tạm lỗi · giữ kỳ gần nhất':'Chưa kết nối được nguồn';
        status.className='status-pill warning';
      } finally {busy=false;}
    };
    if ('IntersectionObserver' in window) {
      const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)) refresh();},{rootMargin:'200px'});
      observer.observe(root);
    }
    window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    refresh();
  }

  async function fetchDataFile(filename) {
    // The versioned same-origin /data snapshots are deployed from the same
    // Git commit as the frontend. Prefer them over third-party mirrors, which
    // may lag or point to older data; retain GitHub Raw/CDN as fallbacks.
    const cacheKey = Date.now().toString(36);
    const encoded = encodeURIComponent(filename);
    const candidates = [
      { url: 'data/' + encoded + '?v=' + cacheKey, label: 'website' },
      { url: DATA_FALLBACK_BASE + encoded + '?v=' + cacheKey, label: 'GitHub Raw fallback' },
      { url: DATA_CDN_BASE + encoded + '?v=' + cacheKey, label: 'GitHub CDN fallback' }
    ];
    const failures = [];
    for (const candidate of candidates) {
      try {
        const response = await fetch(candidate.url, { cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        const body = await response.clone().text();
        const trimmed = body.trimStart();
        const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');
        if (contentType.includes('text/html') || !looksLikeJson) {
          throw new Error('Phản hồi không phải JSON (' + (contentType || 'không rõ content-type') + ')');
        }
        if (candidate.label === 'website' && MONEY_REFRESH_FILES.has(filename) && !moneyLoadedVersions.has(filename)) {
          const obj = JSON.parse(body);
          if (Array.isArray(obj.data)) moneyLoadedVersions.set(filename,JSON.stringify(obj));
        }
        console.info('[data-loaded]', filename, 'from', candidate.label);
        return response;
      } catch (error) {
        failures.push(candidate.label + ': ' + (error?.message || error));
        console.warn('[data-fallback]', filename, candidate.label, error);
      }
    }
    throw new Error('Không tải được ' + filename + '. ' + failures.join(' | '));
  }

  const dateFmt = value => {
    if (!value) return '—';
    const d = new Date(value.length === 10 ? value + 'T00:00:00' : value);
    return Number.isNaN(d.getTime()) ? value : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(d);
  };

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  let fuelBulletins=[];
  let retailQuotes=[],goldDailyHistory=[],agriPriceHistory=[],agriHistoryChart=null,officialAgriHistory=[],officialAgriCharts=[],benchmarkHistoryChart=null;
  function goldDayOffset(day,offset){
    const ms=Date.parse(day+'T00:00:00Z');
    return Number.isFinite(ms)?new Date(ms+offset*86400000).toISOString().slice(0,10):'';
  }
  function goldPriceValid(r){
    return r&&r.unit==='VND/lượng'&&Number.isSafeInteger(r.buy)&&Number.isSafeInteger(r.sell)&&r.buy>0&&r.sell>=r.buy;
  }
  function goldPriceComparison(row,history,quotes){
    const previous=goldDayOffset(row.date,-1);
    const matching=r=>goldPriceValid(r)&&r.id===row.id&&r.date===previous&&['brand','product','region','unit'].every(k=>r[k]===row[k])&&r.isRealtime===false&&/^https:\/\//.test(r.sourceUrl||'');
    const ref=history.find(r=>matching(r)&&r.kind==='daily_reference');
    const candidates=[...history.filter(r=>matching(r)&&r.kind==='observed'),...quotes.filter(r=>matching(r)&&r.observedAt)].sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));
    const prior=ref||candidates[0];
    return prior?{date:previous,buy:row.buy-prior.buy,sell:row.sell-prior.sell,prior}:null;
  }
  function goldBenchmarkWindow(history,today){
    const byDate=new Map(history.filter(r=>goldPriceValid(r)&&r.id==='gold-sjc-hcm-benchmark'&&r.brand==='SJC'&&r.product==='Vàng SJC 1L, 10L, 1KG'&&r.region==='TP.HCM'&&r.isRealtime===false&&/^https:\/\//.test(r.sourceUrl||'')).map(r=>[r.date,r]));
    return Array.from({length:30},(_,i)=>{const date=goldDayOffset(today,i-29);return {date,row:byDate.get(date)||null};});
  }
  function mountGoldWidgets(host,points){
    const canvas=host.querySelector('#goldSjc30DayChart');
    if(canvas&&typeof Chart!=='undefined'&&points.some(p=>p.row)){
      const makeSeries=(key,label,color)=>({label,data:points.map(p=>p.row?p.row[key]/1e6:null),borderColor:color,backgroundColor:color,borderWidth:2.3,pointRadius:points.map(p=>p.row?.kind==='archive_held'?2.5:3.5),pointBackgroundColor:points.map(p=>p.row?.kind==='archive_held'?'#fff':color),pointBorderColor:color,pointHoverRadius:5,tension:0,spanGaps:false,segment:{borderDash:ctx=>points[ctx.p0DataIndex]?.row?.kind==='archive_held'||points[ctx.p1DataIndex]?.row?.kind==='archive_held'?[5,4]:undefined}});
      new Chart(canvas,{type:'line',data:{labels:points.map(p=>p.date.slice(8,10)+'/'+p.date.slice(5,7)),datasets:[makeSeries('buy','Mua vào','#0e7490'),makeSeries('sell','Bán ra','#b8860b')]},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom'},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+fmt(ctx.parsed.y,3)+' triệu đ/lượng',afterBody:items=>{const r=points[items[0]?.dataIndex]?.row;return r?[r.kind==='archive_held'?'Giá lưu trữ không đổi (không có giờ mới)':'Giá ghi nhận tại nguồn',r.source]:[];}}}},scales:{x:{title:{display:true,text:'Ngày/tháng (giờ Việt Nam)'},ticks:{maxTicksLimit:10}},y:{title:{display:true,text:'Triệu đồng/lượng'},ticks:{callback:v=>fmt(v,1)}}}}});
    }
    const widget=host.querySelector('#goldWorldLiveChart'),status=host.querySelector('#goldWorldLiveStatus');
    if(!widget||!status)return;
    const root=document.createElement('div');root.className='tradingview-widget-container';root.style.height='100%';
    const body=document.createElement('div');body.className='tradingview-widget-container__widget';body.style.height='calc(100% - 30px)';root.append(body);
    const branding=document.createElement('div');branding.className='tradingview-widget-copyright';
    const link=document.createElement('a');link.href='https://vn.tradingview.com/symbols/XAUUSD/?exchange=FX_IDC';link.target='_blank';link.rel='noopener nofollow';link.textContent='XAU/USD bởi TradingView';branding.append(link);root.append(branding);
    const script=document.createElement('script');script.type='text/javascript';script.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';script.async=true;
    script.textContent=JSON.stringify({autosize:true,symbol:'FX_IDC:XAUUSD',interval:'5',timezone:'Asia/Ho_Chi_Minh',theme:'light',style:'1',locale:'vi',allow_symbol_change:false,withdateranges:true,details:true,hide_side_toolbar:true,calendar:false,support_host:'https://www.tradingview.com'});
    script.onload=()=>{status.textContent='Đã kết nối mã nhúng · xem giá và trạng thái thị trường trong biểu đồ';};
    script.onerror=()=>{status.textContent='Không tải được biểu đồ trực tuyến · mở Webgia để xem giá';};
    root.append(script);widget.append(root);
  }
  function renderDailyRetailMarket(){
    const host=$('#dailyRetailMarket');if(!host||host.hidden)return;
    const oldCanvas=host.querySelector('#goldSjc30DayChart');
    if(oldCanvas&&typeof Chart!=='undefined')Chart.getChart(oldCanvas)?.destroy();
    const now=new Date(),today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const latest=new Map();
    for(const r of retailQuotes){
      if(!r||typeof r.id!=='string'||r.isRealtime!==false||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||r.date>today||!/^https:\/\//.test(r.sourceUrl||'')||(r.observedAt&&(!Number.isFinite(Date.parse(r.observedAt))||Date.parse(r.observedAt)>now.getTime())))continue;
      const old=latest.get(r.id);
      if(!old||(r.observedAt||r.date)>(old.observedAt||old.date))latest.set(r.id,r);
    }
    const data=[...latest.values()];
    const money=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?fmt(v,0):'—';
    const time=r=>r.period==='month'?'Tháng '+r.date.slice(5,7)+'/'+r.date.slice(0,4):(r.observedAt?new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(r.observedAt)):dateFmt(r.date))+(r.date<today?' · gần nhất':'');
    const src=r=>'<a href="'+escapeHtml(r.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(r.source)+'</a>';
    const td=t=>'<td>'+t+'</td>';
    const table=(headers,body)=>'<div class="table-scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+escapeHtml(h)+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>';
    const empty='<p class="small muted">Chưa có báo giá đã xác minh.</p>';
    if(host.dataset.mode==='gold'){
      const rows=data.filter(r=>r.market==='gold_domestic'&&r.unit==='VND/lượng'&&Number.isFinite(r.buy)&&Number.isFinite(r.sell)&&r.buy>0&&r.sell>=r.buy).sort((a,b)=>a.brand.localeCompare(b.brand,'vi')||b.product.localeCompare(a.product,'vi'));
      const spot=data.filter(r=>r.market==='gold_global'&&r.product==='XAU/USD giao ngay'&&r.unit==='USD/oz troy'&&Number.isFinite(r.value)&&r.value>0);
      const points=goldBenchmarkWindow(goldDailyHistory,today),available=points.filter(p=>p.row),last=available.at(-1)?.row;
      const countHeld=available.filter(p=>p.row.kind==='archive_held').length;
      const delta=v=>'<span class="gold-delta '+(v>0?'gold-up':v<0?'gold-down':'gold-flat')+'">'+(v>0?'▲ +':v<0?'▼ −':'– ')+fmt(Math.abs(v),0)+'</span>';
      const compare=r=>{
        const c=goldPriceComparison(r,goldDailyHistory,retailQuotes);
        return c?'<div class="gold-day-change" title="'+escapeHtml('So với '+dateFmt(c.date)+' · '+c.prior.source)+'"><span>Mua '+delta(c.buy)+'</span><span>Bán '+delta(c.sell)+'</span><small>'+escapeHtml(dateFmt(c.date))+'</small></div>':'<span class="muted">Chưa có đối chiếu</span>';
      };
      const sourceDetail='<details class="gold-sources"><summary>Nguồn và thời điểm niêm yết theo sản phẩm</summary><ul>'+rows.map(r=>'<li>'+escapeHtml(r.brand+' · '+r.product+' · '+r.region)+': '+src(r)+' · '+escapeHtml(time(r))+'</li>').join('')+'</ul></details>';
      host.innerHTML='<section class="gold-chart-card"><div class="gold-chart-heading"><div><h4>Giá vàng SJC – 30 ngày gần nhất</h4><p class="small muted">Vàng miếng SJC 1L, 10L, 1KG · TP.HCM · triệu đồng/lượng</p></div><a class="gold-source-link" href="https://www.sjc.com.vn/bieu-do-gia-vang" target="_blank" rel="noopener noreferrer">Nguồn chuẩn SJC</a></div>'+
        (last?'<div class="gold-quote-summary"><div><small>Mua vào</small><strong>'+fmt(last.buy/1e6,3)+'</strong></div><div><small>Bán ra</small><strong>'+fmt(last.sell/1e6,3)+'</strong></div><div><small>Ngày ghi nhận gần nhất</small><strong>'+escapeHtml(dateFmt(last.date))+'</strong></div></div>':'')+
        '<div class="gold-chart-canvas"><canvas id="goldSjc30DayChart" role="img" aria-label="Biểu đồ mua vào và bán ra vàng miếng SJC trong 30 ngày"></canvas></div>'+
        '<p class="small muted">'+escapeHtml(dateFmt(points[0].date))+' – '+escapeHtml(dateFmt(today))+' · '+available.length+'/30 ngày có mức giá được nguồn ghi nhận; '+countHeld+' ngày kho lịch sử giữ nguyên, hiển thị điểm rỗng/nét đứt. Ngày thiếu để trống; không nội suy.</p>'+
        '<details class="gold-sources"><summary>Bảng số liệu và nguồn từng ngày</summary>'+(available.length?table(['Ngày','Mua vào (đ/lượng)','Bán ra (đ/lượng)','Trạng thái','Nguồn'],available.map(({row:r})=>'<tr>'+td(escapeHtml(dateFmt(r.date)))+td(money(r.buy))+td(money(r.sell))+td(r.kind==='archive_held'?'Giá lưu trữ không đổi':r.kind==='observed'?'Có giờ ghi nhận':'Mức giá trong ngày')+td(src(r))+'</tr>')):empty)+'</details></section>'+
        '<h4>Giá vàng trong nước</h4><p class="small muted">Đồng/lượng · Mức tăng/giảm ở cả hai chiều so với báo giá cùng sản phẩm, cùng khu vực của ngày liền trước; không so sánh lùi nhiều ngày.</p>'+
        '<div id="goldDomesticPrices">'+(rows.length?table(['Thương hiệu','Sản phẩm','Khu vực','Mua vào','Bán ra','Chênh mua – bán','Thời điểm','Tăng/giảm so với hôm qua'],rows.map(r=>'<tr>'+td(escapeHtml(r.brand))+td(escapeHtml(r.product))+td(escapeHtml(r.region))+td(money(r.buy))+td(money(r.sell))+td(fmt(r.sell-r.buy,0))+td(escapeHtml(time(r)))+td(compare(r))+'</tr>')):empty)+'</div>'+sourceDetail+
        '<section class="gold-chart-card gold-world-card"><div class="gold-chart-heading"><div><h4>Giá vàng quốc tế - biểu đồ trực tuyến</h4><p class="small muted">XAU/USD giao ngay · USD/ounce troy · dữ liệu TradingView FX_IDC, cùng mã biểu đồ Webgia (5 phút mặc định).</p></div><a class="gold-source-link" href="https://webgia.com/gia-vang/the-gioi/" target="_blank" rel="noopener noreferrer">Webgia – nguồn biểu đồ</a></div><p id="goldWorldLiveStatus" class="small muted">Đang kết nối biểu đồ trực tuyến; độ trễ theo nhà cung cấp.</p><div id="goldWorldLiveChart" aria-label="Biểu đồ giá vàng giao ngay quốc tế"></div>'+
        '<details class="gold-sources"><summary>Giá quốc tế lưu gần nhất (không phải giá trực tuyến)</summary>'+
        (spot.length?table(['Chỉ tiêu','Giá','Thời điểm (VN)','Nguồn'],spot.map(r=>'<tr>'+td(escapeHtml(r.product))+td(fmt(r.value,2))+td(escapeHtml(time(r)))+td(src(r))+'</tr>')):empty)+'</details></section>';
      mountGoldWidgets(host,points);
    }else if(host.dataset.mode==='lpg'){
      const rows=data.filter(r=>r.market==='lpg_domestic'&&r.unit==='VND/bình'&&Number.isFinite(r.value)&&r.value>0).sort((a,b)=>a.brand.localeCompare(b.brand,'vi')||a.region.localeCompare(b.region,'vi')||a.weightKg-b.weightKg);
      host.innerHTML='<h4>Giá gas dân dụng và công nghiệp (LPG)</h4><p class="small muted">Đồng/bình · Kỳ báo giá thực tế, không phải giá khí tự nhiên LNG. Niêm yết tháng giữ nguyên tháng hiệu lực.</p>'+
        (rows.length?table(['Thương hiệu','Khu vực','Loại bình','Giá bán (đ/bình)','Ngày / kỳ','Nguồn'],rows.map(r=>'<tr>'+td(escapeHtml(r.brand))+td(escapeHtml(r.region))+td(escapeHtml(r.weightKg)+' kg')+td(money(r.value))+td(escapeHtml(time(r)))+td(src(r))+'</tr>')):empty);
    }else{
      const ids=['eia-henry-hub-spot','wb-monthly-lng-japan'];
      const rows=ids.map(id=>state.commodities.find(r=>r.id===id)).filter(Boolean);
      host.innerHTML='<h4>Khí tự nhiên và LNG quốc tế</h4><p class="small muted">Khí tự nhiên Henry Hub: giá giao ngay theo ngày. LNG Nhật Bản: giá bình quân tháng, không phải LPG đóng bình.</p>'+
        (rows.length?table(['Chỉ tiêu','Giá','Đơn vị','Ngày / kỳ','Nguồn'],rows.map(r=>'<tr>'+td(escapeHtml(r.name))+td(fmt(r.value,3))+td(escapeHtml(r.unit))+td(escapeHtml(r.priceType==='monthly_average'?'Tháng '+r.date.slice(5,7)+'/'+r.date.slice(0,4):dateFmt(r.date)))+td(src(r))+'</tr>')):empty);
    }
  }
  async function loadMarketSnapshot() {
    const domestic = $('#domesticCommodityHistory');
    try {
      const response = await fetchDataFile('market-prices.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data)) throw new Error('Cấu trúc dữ liệu không hợp lệ');
      state.commodities = snapshot.data
        .filter(item => item.value !== null && item.value !== undefined && item.value !== '' && Number.isFinite(Number(item.value)) && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && item.date <= new Date(Date.now()+7*3600000).toISOString().slice(0,10) && item.name)
        .map(item => ({ ...item, group: item.group || GROUPS[item.id] || 'other' }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
      retailQuotes=Array.isArray(snapshot.retailQuotes)?snapshot.retailQuotes:[];
      goldDailyHistory=Array.isArray(snapshot.goldDailyHistory)?snapshot.goldDailyHistory:[];
      agriPriceHistory=Array.isArray(snapshot.agriPriceHistory)?snapshot.agriPriceHistory:[];
      fuelBulletins=Array.isArray(snapshot.fuelBulletins)?snapshot.fuelBulletins:[];
      officialAgriHistory=[...mergeDakLakBulletins(Array.isArray(snapshot.officialAgriHistory)?snapshot.officialAgriHistory:[],
        document.getElementById('dakLakPriceBulletins')?.textContent),
        ...vinhLongSeries(document.getElementById('vinhLongFarmPrices')?.textContent)];
      officialAgriHistory=withVinhLongPotatoHighs(officialAgriHistory);
      renderAgriPriceHistory();
      renderDailyRetailMarket();
      renderDomesticCommodityHistory();
      renderDomesticFoodReference();
      renderOfficialAgriHistory();
      renderBenchmarkHistory();
      updateMarketSource(snapshot);
      updateBrentHighlight();
      renderDomesticFuelSummary();
    } catch (error) {
      if (domestic) domestic.innerHTML = '<p class="muted">Không tải được dữ liệu giá xăng dầu và xuất nhập khẩu.</p>';
      console.error('[market-prices]', error);
    }
  }

  function renderDomesticCommodityHistory() {
    const host=$('#domesticCommodityHistory');if(!host)return;
    const rows=state.commodities.filter(item=>item.scope==='domestic');
    host.innerHTML=rows.length?'<table><thead><tr><th>Mặt hàng</th><th>Giá / đơn vị</th><th>Kỳ dữ liệu</th></tr></thead><tbody>'+rows.map(item=>'<tr><td><a href="'+escapeHtml(item.sourceUrl||'https://www.customs.gov.vn/')+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(item.name)+'</a></td><td>'+fmt(item.value)+' '+escapeHtml(item.unit)+'</td><td>'+escapeHtml(dateFmt(item.date))+'</td></tr>').join('')+'</tbody></table>':'<p class="muted">Chưa có chuỗi giá hợp lệ.</p>';
  }

  function updateMarketSource(snapshot) {
    const foot = $('#footerBuild');
    if (foot) foot.textContent = 'Giá hàng hóa đồng bộ lúc ' + dateFmt(snapshot.fetchedAt);
  }

  function updateBrentHighlight() {
    const brent = state.commodities.find(item => item.id === 'eia-brent-spot') || state.commodities.find(item => Number(item.id) === 37827);
    if (!brent) return;
    const highlight = $$('.highlight-grid article').find(card => /Dầu Brent/i.test(card.textContent));
    if (highlight) {
      const strong = $('strong', highlight);
      const em = $('em', highlight);
      if (strong) strong.textContent = fmt(brent.value) + ' ' + brent.unit;
      if (em) em.textContent = (brent.priceType === 'spot_daily' ? 'Giao ngay EIA · ' : 'Dữ liệu ngày ') + dateFmt(brent.date);
    }
  }


  async function loadCurrencyRates() {
    const table = $('#currencyRatesTable');
    const updated = $('#currencyUpdated');
    const status = $('#currencySourceStatus');
    if (!table) return;
    try {
      const response = await fetchDataFile('currency-rates.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data) || !snapshot.data.length || !snapshot.lastUpdatedUtc) {
        throw new Error('Snapshot tỷ giá không hợp lệ');
      }
      const rows = snapshot.data.filter(item =>
        item && item.code && item.name && Number.isFinite(Number(item.vndPerUnit)) && Number(item.vndPerUnit) > 0
      );
      if (!rows.length) throw new Error('Không có tỷ giá hợp lệ');
      table.innerHTML = `<table><thead><tr><th>Mã</th><th>Tên ngoại tệ</th><th>VND / 1 đơn vị</th><th>Phương pháp</th></tr></thead><tbody>${rows.map(item => `
        <tr><td><strong>${escapeHtml(item.code)}</strong></td><td>${escapeHtml(item.name)}</td>
        <td>${fmt(item.vndPerUnit, 4)}</td><td>${item.method === 'direct' ? 'Nguồn trực tiếp' : 'Tỷ giá chéo tính toán'}</td></tr>`).join('')}</tbody></table>`;
      const sourceUpdated = Date.parse(snapshot.lastUpdatedUtc);
      const ageDays = Number.isFinite(sourceUpdated) ? Math.max(0, Math.floor((Date.now() - sourceUpdated) / 86400000)) : Infinity;
      const stale = ageDays > 3;
      if (updated) {
        updated.textContent = (stale ? 'Cảnh báo tỷ giá cũ · ' : 'Nguồn cập nhật: ') + dateFmt(snapshot.lastUpdatedUtc);
        updated.className = 'status-pill ' + (stale ? 'warning' : 'positive');
      }
      if (status) status.innerHTML = 'Nguồn: <a href="' + escapeHtml(snapshot.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(snapshot.sourceName) + '</a> · ' + escapeHtml(snapshot.rateType || 'Tỷ giá tham khảo');
      const disclaimer = $('#currencyDisclaimer');
      if (disclaimer) disclaimer.textContent = (snapshot.rateType || 'Tỷ giá tham khảo') + ' Ngày hiệu lực: ' + dateFmt(snapshot.effectiveDate || snapshot.lastUpdatedUtc) + '. ' + (stale ? 'CẢNH BÁO: dữ liệu đã cũ ' + ageDays + ' ngày. ' : '') + ' Không phải tỷ giá trung tâm NHNN.';
    } catch (error) {
      table.innerHTML = '<div class="empty-state"><h3>Chưa tải được tỷ giá</h3><p>Kiểm tra file data/currency-rates.json và GitHub Actions đã chạy thành công chưa.</p></div>';
      if (updated) { updated.textContent = 'Chưa có dữ liệu'; updated.className = 'status-pill neutral'; }
      if (status) status.textContent = 'Chưa đồng bộ được tỷ giá';
      console.error('[currency-rates]', error);
    }
  }


  let omoHistoryChartInstance = null;
  async function setupOmoChartControls() {
    const canvas = $('#omoHistoryChart');
    const note = $('#omoHistoryChartNote');
    const table = $('#omoLatestTable');
    const chartWrap = $('#omoHistoryChartWrap');
    const typeSelect = $('#omoChartType');
    const rangeSelect = $('#omoChartRange');
    const toolbar = $('#omoDataContent .data-view-toolbar');
    if (!canvas || !window.Chart || !toolbar) return;
    let seriesPicker = $('#omoChartSeriesPicker');
    if (!seriesPicker) {
      seriesPicker = document.createElement('div');
      seriesPicker.id = 'omoChartSeriesPicker';
      seriesPicker.className = 'chart-series-picker';
      seriesPicker.setAttribute('aria-label', 'Chọn các chỉ tiêu đưa vào biểu đồ');
      toolbar.insertAdjacentElement('afterend', seriesPicker);
    }
    toolbar.querySelectorAll('[data-omo-view]').forEach(button => button.addEventListener('click', () => {
      toolbar.querySelectorAll('[data-omo-view]').forEach(b => b.classList.toggle('is-active', b === button));
      const showChart = button.dataset.omoView === 'chart';
      if (chartWrap) chartWrap.hidden = !showChart;
      if (table) table.hidden = showChart;
    }));
    try {
      const response = await fetchDataFile('category-data.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      const keys = ['omo-buy-total', 'omo-net-outstanding', 'omo-buy-63d', 'omo-buy-91d'];
      const items = (snapshot.data || []).filter(item => keys.includes(item.category) && Array.isArray(item.observations));
      seriesPicker.innerHTML = items.map((item, index) => '<label><input type="checkbox" data-series-index="' + index + '" checked> ' + escapeHtml(item.name) + '</label>').join('');
      seriesPicker.querySelectorAll('input[type="checkbox"]').forEach(input => input.addEventListener('change', () => draw()));
      const draw = () => {
        const selectedIndexes = [...seriesPicker.querySelectorAll('input[type="checkbox"]:checked')].map(input => Number(input.dataset.seriesIndex));
        const days = rangeSelect.value === 'all' ? Infinity : Number(rangeSelect.value);
        const cutoff = Number.isFinite(days) ? new Date(Date.now() - days * 86400000).toISOString().slice(0,10) : '0000-01-01';
        const points = items.filter((item, index) => selectedIndexes.includes(index)).map(item => ({
          ...item,
          observations: item.observations.filter(p => p && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.date <= new Date().toISOString().slice(0,10) && p.date >= cutoff && Number.isFinite(Number(p.value))).sort((a,b)=>a.date.localeCompare(b.date))
        })).filter(item => item.observations.length);
        if (!points.length) {
          if (omoHistoryChartInstance) { omoHistoryChartInstance.destroy(); omoHistoryChartInstance = null; }
          if (note) note.textContent = 'Hãy tick chọn ít nhất một chỉ tiêu có dữ liệu trong khoảng thời gian đã chọn.';
          return;
        }
        const dates = [...new Set(points.flatMap(item => item.observations.map(p=>p.date)))].sort();
        if (!dates.length) {
          if (note) note.textContent = 'Chưa có chuỗi lịch sử OMO hợp lệ để vẽ; dữ liệu không được tự tạo.';
          return;
        }
        if (omoHistoryChartInstance) omoHistoryChartInstance.destroy();
        const combo = typeSelect.value === 'combo';
        omoHistoryChartInstance = new Chart(canvas, {
          type: combo ? 'bar' : typeSelect.value,
          data: { labels: dates.map(dateFmt), datasets: points.map((item,index) => {
            const values = new Map(item.observations.map(p=>[p.date,Number(p.value)]));
            return { type: combo ? (index === 0 ? 'bar' : 'line') : typeSelect.value, label:item.name, data:dates.map(d=>values.has(d)?values.get(d):null), borderWidth:2, pointRadius:dates.length>48?0:2, tension:0.15, spanGaps:false, yAxisID:'y' };
          })},
          options: { responsive:true, maintainAspectRatio:false, interaction:{mode:'index',intersect:false}, plugins:{legend:{display:true,position:'bottom'},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+fmt(ctx.parsed.y,2)+' '+(points[ctx.datasetIndex]?.unit||'')}}}, scales:{x:{title:{display:true,text:"Ngày/tháng/năm",font:{size:11},color:'#4b5563'},ticks:{maxTicksLimit:9,maxRotation:0},grid:{display:false}},y:{beginAtZero:false,ticks:{callback:v=>fmt(v,2)},title:{display:false,text:[...new Set(points.map(p=>p.unit).filter(Boolean))].join(' / '),font:{size:11},color:'#4b5563'}}}}
        });
        if (note) note.textContent = 'Nguồn: Dữ Liệu Kinh Tế · ' + dates.length + ' ngày có quan sát. Các ngày thiếu dữ liệu không được nội suy. Chọn “Kết hợp cột + đường” để phân biệt hai chỉ tiêu.';
      };
      typeSelect.addEventListener('change',draw);
      rangeSelect.addEventListener('change',draw);
      draw();
    } catch(error) {
      if(note) note.textContent='Không tải được chuỗi lịch sử OMO từ snapshot.';
      console.error('[omo-history-chart]',error);
    }
  }

  async function loadOmoData() {
    const content = $('#omoDataContent');
    const updated = $('#omoDataUpdated');
    if (!content) return;
    try {
      const response = await fetchDataFile('omo-latest.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data) || !snapshot.fetchedAt) throw new Error('Snapshot OMO không hợp lệ');
      const wanted = ['omo-buy-total', 'omo-net-outstanding'];
      const rows = snapshot.data.filter(item =>
        wanted.includes(item.category) && item.name && item.date && item.url && item.unit &&
        Number.isFinite(Number(item.value)) && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      );
      if (rows.length !== 2) throw new Error('Snapshot phải có đủ hai chỉ tiêu OMO hợp lệ');
      const now = Date.now();
      const isStale = item => {
        const date = new Date(item.date + 'T00:00:00Z').getTime();
        return !Number.isFinite(date) || now - date > 5 * 24 * 60 * 60 * 1000;
      };
      const newest = rows.reduce((latest, item) => item.date > latest ? item.date : latest, rows[0].date);
      const anyStale = rows.some(isStale);
      content.innerHTML = `<div class="data-view-toolbar"><div class="view-switch" role="group" aria-label="Chế độ hiển thị OMO"><button type="button" data-omo-view="chart" class="is-active">Biểu đồ</button><button type="button" data-omo-view="table">Bảng số liệu</button></div><label class="chart-type-label">Kiểu biểu đồ <select id="omoChartType" aria-label="Kiểu biểu đồ OMO"><option value="line">Đường</option><option value="bar">Cột</option><option value="combo">Kết hợp cột + đường</option></select></label><label class="chart-type-label">Khoảng thời gian <select id="omoChartRange" aria-label="Khoảng thời gian OMO"><option value="90">90 ngày</option><option value="365" selected>1 năm</option><option value="all">Tất cả</option></select></label></div><div id="omoHistoryChartWrap" class="data-chart-view"><div class="chart-canvas-wrap"><canvas id="omoHistoryChart" role="img" aria-label="Biểu đồ lịch sử hoạt động OMO"></canvas></div><p class="muted data-chart-note" id="omoHistoryChartNote">Đang tải chuỗi lịch sử OMO.</p></div><div id="omoLatestTable" hidden><table><thead><tr><th>Chỉ tiêu</th><th>Giá trị</th><th>Đơn vị</th><th>Ngày dữ liệu</th><th>Trạng thái</th><th>Nguồn</th></tr></thead><tbody>${rows.map(item => `
        <tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${fmt(item.value, 2)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(dateFmt(item.date))}</td><td>${isStale(item) ? '<span class="status-pill warning">Dữ liệu cũ</span>' : '<span class="status-pill neutral">Mới</span>'}</td><td><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Xem nguồn</a></td></tr>`).join('')}</tbody></table></div><p class="muted">Snapshot đồng bộ lúc ${escapeHtml(dateFmt(snapshot.fetchedAt))}. Khối lượng mua OMO là tổng giao dịch mua trúng thầu trong ngày; chênh lệch lưu hành OMO − tín phiếu là chỉ tiêu tồn lượng. Hai chỉ tiêu này không thay thế cho bơm/hút ròng trong ngày. Cảnh báo dữ liệu cũ nếu kỳ quan sát quá 5 ngày.</p>`;
      setupOmoChartControls();
      if (updated) {
        updated.textContent = anyStale ? 'Cảnh báo: dữ liệu OMO cũ' : 'Ngày mới nhất: ' + dateFmt(newest);
        updated.className = anyStale ? 'status-pill warning' : 'status-pill positive';
      }
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Chưa tải được dữ liệu OMO mới</h3><p>Snapshot OMO riêng chưa có hoặc không hợp lệ. Không dùng dữ liệu lịch sử cũ để giả lập số liệu mới.</p></div>';
      if (updated) { updated.textContent = 'Chưa có dữ liệu mới'; updated.className = 'status-pill neutral'; }
      console.error('[omo-data]', error);
    }
  }

  async function loadPolicyRates() {
    const content = $('#policyRatesContent');
    const updated = $('#policyRatesUpdated');
    if (!content) return;
    try {
      const response = await fetchDataFile('policy-rates.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data) || !snapshot.data.length || !snapshot.sourceUrl || !snapshot.confirmedThrough) {
        throw new Error('Snapshot lãi suất điều hành không hợp lệ');
      }
      const rows = snapshot.data.filter(item => item.name && Number.isFinite(Number(item.value)) && item.unit === '%/năm' && item.effectiveDate);
      if (!rows.length) throw new Error('Không có mức lãi suất hợp lệ');
      content.innerHTML = `<table><thead><tr><th>Chỉ tiêu</th><th>Mức lãi suất</th><th>Đơn vị</th><th>Ngày đối chiếu</th></tr></thead><tbody>${rows.map(item => `<tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${fmt(item.value, 2)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(dateFmt(item.observedOn || snapshot.confirmedThrough))}</td></tr>`).join('')}</tbody></table><p class="muted">Đối chiếu trạng thái đến ${escapeHtml(dateFmt(snapshot.confirmedThrough))}. <a href="${escapeHtml(snapshot.sourceUrl)}" target="_blank" rel="noopener noreferrer">Xem nguồn chính</a></p>`;
      const policyChartBox = document.createElement('div');
      policyChartBox.className = 'extra-money-series';
      policyChartBox.innerHTML = '<div class="data-view-toolbar"><div class="view-switch"><button type="button" data-view="chart" class="is-active">Biểu đồ</button><button type="button" data-view="table">Bảng số liệu</button></div><label class="chart-type-label">Kiểu biểu đồ <select class="extra-chart-type"><option value="line">Đường</option><option value="bar">Cột</option></select></label></div><div class="chart-canvas-wrap"><canvas role="img" aria-label="Biểu đồ lãi suất điều hành NHNN"></canvas></div><p class="muted extra-chart-note">Mức lãi suất hiện hành; không phải chuỗi lịch sử theo ngày.</p>';
      content.insertAdjacentElement('afterend', policyChartBox);
      const policyCanvas = policyChartBox.querySelector('canvas');
      let policyChart = null;
      const drawPolicyChart = () => {
        if (policyChart) policyChart.destroy();
        if (!window.Chart) return;
        policyChart = new Chart(policyCanvas, { type: policyChartBox.querySelector('.extra-chart-type').value, data: { labels: rows.map(item => item.name), datasets: [{ label: 'Lãi suất (%/năm)', data: rows.map(item => Number(item.value)), borderWidth: 2 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { title:{display:true,text:"Loại lãi suất",font:{size:11},color:'#4b5563'}, ticks: { maxRotation: 0 } }, y: { title:{display:false,text:"%/năm",font:{size:11},color:'#4b5563'}, beginAtZero: true } } } });
      };
      policyChartBox.querySelector('.extra-chart-type').addEventListener('change', drawPolicyChart);
      policyChartBox.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
        policyChartBox.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('is-active', b === button));
        const showChart = button.dataset.view === 'chart';
        policyChartBox.querySelector('.chart-canvas-wrap').hidden = !showChart;
        content.hidden = showChart;
      }));
      drawPolicyChart();
      if (updated) { updated.textContent = 'Xác minh đến ' + dateFmt(snapshot.confirmedThrough); updated.className = 'status-pill neutral'; }
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Chưa tải được lãi suất điều hành</h3><p>Không có snapshot hợp lệ; không hiển thị giá trị thay thế.</p></div>';
      if (updated) { updated.textContent = 'Chưa có dữ liệu'; updated.className = 'status-pill neutral'; }
      console.error('[policy-rates]', error);
    }
  }

  async function loadCreditGrowth() {
    const content = $('#creditGrowthContent');
    const updated = $('#creditGrowthUpdated');
    if (!content) return;
    try {
      const response = await fetchDataFile('credit-growth.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data) || !snapshot.data.length || !snapshot.sourceUrl || !snapshot.observationDate) {
        throw new Error('Snapshot tăng trưởng tín dụng không hợp lệ');
      }
      const rows = snapshot.data.filter(item => item && item.name && item.unit && Number.isFinite(Number(item.value)));
      if (!rows.length) throw new Error('Không có chỉ tiêu hợp lệ');
      content.innerHTML = `<table><thead><tr><th>Chỉ tiêu</th><th>Giá trị</th><th>Đơn vị</th><th>Ngày dữ liệu</th></tr></thead><tbody>${rows.map(item => `<tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${fmt(item.value, 2)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(dateFmt(snapshot.observationDate))}</td></tr>`).join('')}</tbody></table><p class="muted">Công bố ngày ${escapeHtml(dateFmt(snapshot.publishedDate || snapshot.sourceUpdatedDate))}. <a href="${escapeHtml(snapshot.sourceUrl)}" target="_blank" rel="noopener noreferrer">Xem nguồn gốc</a></p>`;
      if (updated) { updated.textContent = 'Ngày dữ liệu: ' + dateFmt(snapshot.observationDate); updated.className = 'status-pill neutral'; }
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Chưa tải được dữ liệu</h3><p>Snapshot thiếu hoặc không hợp lệ; không hiển thị số liệu thay thế.</p></div>';
      if (updated) { updated.textContent = 'Chưa có dữ liệu'; updated.className = 'status-pill neutral'; }
      console.error('[credit-growth]', error);
    }
  }

  async function loadCreditGrowthHistoryChart() {
    const canvas = $('#creditGrowthHistoryChart');
    const note = $('#creditGrowthHistoryNote');
    if (!canvas || !window.Chart) return;
    try {
      const response = await fetchDataFile('category-data.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      const series = (snapshot.data || []).find(item => item.category === 'credit-growth' && Array.isArray(item.observations));
      const points = (series?.observations || []).filter(p => p && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Number(p.value))).sort((a,b)=>a.date.localeCompare(b.date));
      if (!points.length) throw new Error('Không có chuỗi lịch sử tăng trưởng tín dụng');
      new Chart(canvas, { type:'line', data:{labels:points.map(p=>dateFmt(p.date)),datasets:[{label:series.name || 'Tăng trưởng tín dụng so đầu năm',data:points.map(p=>Number(p.value)),borderWidth:2,tension:.2,pointRadius:2,spanGaps:false}]}, options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:true,position:'bottom'}},scales:{x:{title:{display:true,text:"Ngày/tháng/năm",font:{size:11},color:'#4b5563'},ticks:{maxTicksLimit:8,maxRotation:0},grid:{display:false}},y:{title:{display:false,text:series.unit||'%',font:{size:11},color:'#4b5563'},beginAtZero:false}}}});
      if(note) note.textContent = 'Nguồn: NHNN qua các nguồn ghi theo từng quan sát · Cập nhật đến ' + dateFmt(points[points.length-1].date) + '. Đây là chuỗi tăng trưởng lũy kế từ đầu năm, khác với số tăng so cùng kỳ trong bảng trên.';
    } catch(error) { if(note) note.textContent='Chưa có chuỗi lịch sử biểu đồ; bảng số liệu công bố vẫn được giữ riêng.'; console.error('[credit-growth-chart]',error); }
  }

  async function loadBalanceOfPayments() {
    const content=$('#bopContent'),updated=$('#bopUpdated'),canvas=$('#bopChart'),note=$('#bopChartNote');
    if(!content)return;
    try{
      const snap=await (await fetchDataFile('category-data.json')).json();
      const keys=['bop-current-account','bop-overall','bop-current-capital','bop-financial'];
      const labels=['Cán cân vãng lai','Cán cân tổng thể','Tổng cán cân vãng lai và vốn','Cán cân tài chính'];
      const rows=keys.map((key,i)=>({label:labels[i],m:seriesMetric(snap.data?.find(r=>r.category===key&&r.unit==='Triệu USD'),'quarter')}));
      const valid=rows.filter(r=>r.m);
      if(!valid.length)throw Error('Chưa có cấu phần được xác minh');
      content.innerHTML='<table><thead><tr><th>Chỉ tiêu</th><th>Giá trị</th><th>Đơn vị</th><th>Kỳ dữ liệu</th><th>Nguồn</th></tr></thead><tbody>'+rows.map(({label,m})=>'<tr><td><strong>'+escapeHtml(label)+'</strong></td><td>'+(m?fmt(m.value,2):'—')+'</td><td>Triệu USD</td><td>'+(m?escapeHtml(m.period):'—')+'</td><td>'+(m?sourceLink(m.source,m.url):'Chưa xác minh cấu phần cùng đơn vị')+'</td></tr>').join('')+'</tbody></table>';
      if(canvas&&window.Chart){
        const quarters=[...new Set(valid.flatMap(r=>r.m.points.map(p=>p.date)))].sort();
        const datasets=valid.map(r=>{const map=new Map(r.m.points.map(p=>[p.date,p.value]));return {label:r.label,data:quarters.map(q=>map.has(q)?map.get(q):null),borderWidth:2,pointRadius:3,spanGaps:false};});
        if(canvas._bopChart)canvas._bopChart.destroy();
        canvas._bopChart=new Chart(canvas,{type:'line',data:{labels:quarters.map(q=>periodText(q,'quarter')),datasets},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom'}},scales:{x:{title:{display:true,text:"Quý/năm",font:{size:11},color:'#4b5563'}},y:{title:{display:false,text:"Triệu USD",font:{size:11},color:'#4b5563'}}}}});
      }
      const newest=valid.map(r=>r.m.date).sort().at(-1);
      if(updated){updated.textContent='Kỳ mới nhất: '+periodText(newest,'quarter');updated.className='status-pill '+(valid.some(r=>r.m.stale)?'warning':'positive');}
      if(note)note.textContent='Nguồn: NHNN được dẫn trong bản tin tài chính; triệu USD. Q2/2026 dùng giá trị vãng lai theo thông tin quý III. Chỉ hiển thị cấu phần đã xác minh, không suy ngược cấu phần thiếu.';
    }catch(error){content.innerHTML='<div class="empty-state"><h3>Chưa có dữ liệu cán cân thanh toán đã xác minh</h3></div>';if(updated)updated.textContent='Chưa đồng bộ';if(note)note.textContent='Không tự tạo hoặc ước tính số liệu.';console.warn('[balance-of-payments]',error);}
  }

  async function loadUsdVndReference() {
    const content = $('#usdVndReferenceContent');
    const updated = $('#usdVndReferenceUpdated');
    if (!content) return;
    try {
      const response = await fetchDataFile('currency-rates.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      const usd = snapshot.data?.find(item => item.code === 'USD');
      if (!usd || !Number.isFinite(Number(usd.vndPerUnit)) || Number(usd.vndPerUnit) <= 0 || !snapshot.lastUpdatedUtc) {
        throw new Error('Snapshot không có tỷ giá USD/VND tham khảo hợp lệ');
      }
      content.innerHTML = `<table><thead><tr><th>Chỉ tiêu</th><th>Giá trị</th><th>Đơn vị</th><th>Thời điểm nguồn cập nhật</th></tr></thead><tbody><tr><td><strong>${escapeHtml(snapshot.usdReferenceLabel || 'USD/VND tham khảo')}</strong></td><td>${fmt(usd.vndPerUnit, 2)}</td><td>VND / 1 USD</td><td>${escapeHtml(dateFmt(snapshot.effectiveDate || snapshot.lastUpdatedUtc))}</td></tr>${snapshot.centralRate ? '<tr><td><strong>Tỷ giá trung tâm NHNN</strong></td><td>'+fmt(snapshot.centralRate.value,2)+'</td><td>VND / 1 USD</td><td>'+escapeHtml(dateFmt(snapshot.centralRate.date))+' · <a href="'+escapeHtml(snapshot.centralRate.url)+'" target="_blank" rel="noopener noreferrer">Nguồn</a></td></tr>' : ''}</tbody></table>`;
      const usdChartBox = document.createElement('div');
      usdChartBox.className = 'extra-money-series';
      usdChartBox.innerHTML = '<div class="data-view-toolbar"><div class="view-switch"><button type="button" data-view="chart" class="is-active">Biểu đồ</button><button type="button" data-view="table">Bảng số liệu</button></div><label class="chart-type-label">Kiểu biểu đồ <select class="extra-chart-type"><option value="line">Đường</option><option value="bar">Cột</option></select></label></div><div class="chart-canvas-wrap"><canvas role="img" aria-label="Tỷ giá USD/VND tham khảo"></canvas></div><p class="muted extra-chart-note">Lịch sử tỷ giá bán chuyển khoản NCB; chỉ hiển thị các ngày đã xác minh.</p>';
      content.insertAdjacentElement('afterend', usdChartBox);
      const usdCanvas = usdChartBox.querySelector('canvas');
      let usdChart = null;
      const drawUsdChart = () => {
        if (usdChart) usdChart.destroy();
        if (!window.Chart) return;
        usdChart = new Chart(usdCanvas, { type: usdChartBox.querySelector('.extra-chart-type').value, data: { labels: (snapshot.usdHistory || [{date:snapshot.effectiveDate || snapshot.lastUpdatedUtc,value:usd.vndPerUnit}]).map(p=>dateFmt(p.date)), datasets: [{ label: snapshot.usdHistoryType || 'VND / 1 USD', data: (snapshot.usdHistory || [{value:usd.vndPerUnit}]).map(p=>Number(p.value)), borderWidth: 2 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { title:{display:true,text:"Ngày/tháng/năm",font:{size:11},color:'#4b5563'}, grid: { display: false } }, y: { title:{display:false,text:"VND/USD",font:{size:11},color:'#4b5563'}, beginAtZero: false } } } });
      };
      usdChartBox.querySelector('.extra-chart-type').addEventListener('change', drawUsdChart);
      usdChartBox.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
        usdChartBox.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('is-active', b === button));
        const showChart = button.dataset.view === 'chart';
        usdChartBox.querySelector('.chart-canvas-wrap').hidden = !showChart;
        content.hidden = showChart;
      }));
      drawUsdChart();
      if (updated) {
        updated.textContent = 'Nguồn cập nhật: ' + dateFmt(snapshot.lastUpdatedUtc);
        updated.className = 'status-pill positive';
      }
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Chưa tải được tỷ giá tham khảo</h3><p>Không có dữ liệu hợp lệ trong snapshot. Vui lòng thử lại sau khi đồng bộ nguồn.</p></div>';
      if (updated) { updated.textContent = 'Chưa có dữ liệu'; updated.className = 'status-pill neutral'; }
      console.error('[usd-vnd-reference]', error);
    }
  }

  // Individually cited primary auction reference points (not secondary curve input).
  function renderKbnnAuctionReference() {
    const canvas = $('#kbnnAuctionChart'), wrap = $('#kbnnAuctionWrap'), pickerRoot=$('#kbnnAuctionTenorPicker');
    if (!canvas || !wrap || !pickerRoot || typeof Chart === 'undefined') return;
    const groups = new Map();
    document.querySelectorAll('#kbnnAuctionReferenceTable tbody tr').forEach(row => {
      const d = row.dataset.auctionDate, t = Number(row.dataset.tenorYears), y = Number(row.dataset.ratePct);
      if (!validDataDay(d) || d < '2025-01-01' || d > localDataDay() || ![1,2,3,5,7,10,15,20,30].includes(t)
          || !Number.isFinite(y) || y <= 0 || !(Number(row.dataset.winningVolume) > 0)) return;
      if (!groups.has(t)) groups.set(t, []);
      groups.get(t).push({x:Date.parse(d), y});
    });
    if (!groups.size) return;
    const palette = ['#2563eb','#b45309','#059669','#7c3aed','#be123c','#0e7490','#475569','#ca8a04','#4338ca'];
    const available=[...groups.keys()].sort((a,b)=>a-b);
    let chart;
    const draw=()=>{
      if(chart){chart.destroy();chart=null;}
      const datasets=available.filter(t=>picker.has(t)).map(t=>({
        label:t+' năm', data:groups.get(t).slice().sort((a,b)=>a.x-b.x),
        backgroundColor:palette[available.indexOf(t)],borderColor:palette[available.indexOf(t)],
        pointRadius:5,pointHoverRadius:7,showLine:false,spanGaps:false
      }));
      wrap.hidden=!datasets.length;
      if(!datasets.length)return;
      chart=new Chart(canvas,{type:'scatter',data:{datasets},options:{
        responsive:true,maintainAspectRatio:false,parsing:false,
        plugins:{legend:{display:true,position:'bottom',onClick:()=>{}},tooltip:{callbacks:{
          title:items=>items.length?dateFmt(new Date(items[0].parsed.x).toISOString().slice(0,10)):'',
          label:ctx=>ctx.dataset.label+': '+fmt(ctx.parsed.y,2)+' %/năm'
        }}},
        scales:{x:{type:'linear',min:Date.parse('2025-01-01'),max:Date.parse(localDataDay()),
          title:{display:true,text:'Tháng/năm'},ticks:{maxTicksLimit:8,callback:v=>new Date(v).toISOString().slice(0,7).split('-').reverse().join('/')}},
          y:{beginAtZero:false,title:{display:true,text:'%/năm'}}}
      }});
    };
    const picker=createBondTenorPicker(pickerRoot,draw);
    picker.setOptions('kbnn-auction',available.map(t=>({key:t,label:t+' năm'})),[2,5,10]);
    draw();
  }

  // Monthly primary rates: display the report month, never a fabricated session date.
  function renderHnxMonthlyPrimaryReference() {
    const canvas = $('#hnxMonthlyPrimaryChart'), wrap = $('#hnxMonthlyPrimaryWrap');
    if (!canvas || !wrap || typeof Chart === 'undefined') return;
    const tenors = [3,5,10,15,20,30];
    const colors = ['#7c3aed','#059669','#2563eb','#b45309','#be123c','#0e7490'];
    const monthly = new Map();
    document.querySelectorAll('#bondYieldsTable tbody tr[data-report-month]').forEach(row => {
      const d = row.dataset.reportMonth;
      if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(d) || d < '2025-01' ||
          d >= localDataDay().slice(0,7) || monthly.has(d)) return;
      const rates = new Map();
      row.querySelectorAll('td[data-tenor-years][data-rate-bps]').forEach(cell => {
        const t = Number(cell.dataset.tenorYears), bp = Number(cell.dataset.rateBps);
        if (tenors.includes(t) && Number.isInteger(bp) && bp > 0 && bp < 2000 && !rates.has(t)) rates.set(t,bp/100);
      });
      if (rates.size) monthly.set(d,rates);
    });
    if (!monthly.size) return;
    const latest = [...monthly.keys()].sort().at(-1), months=[];
    for (let y=2025,m=1; ; ) {
      const d=y+'-'+String(m).padStart(2,'0');
      if (d>latest) break;
      months.push(d);
      if (++m===13) {m=1;y++;}
    }
    const datasets=tenors.filter(t=>[...monthly.values()].some(r=>r.has(t))).map(t=>({
      label:t+' năm',data:months.map(d=>monthly.get(d)?.get(t)??null),
      borderColor:colors[tenors.indexOf(t)],backgroundColor:colors[tenors.indexOf(t)],
      spanGaps:false,tension:0,pointRadius:3,pointHoverRadius:6,borderWidth:2
    }));
    wrap.hidden=false;
    new Chart(canvas,{type:'line',data:{labels:months.map(d=>d.slice(5)+'/'+d.slice(0,4)),datasets},options:{
      responsive:true,maintainAspectRatio:false,
      interaction:{mode:'index',intersect:false},
      plugins:{legend:{display:true,position:'bottom'},tooltip:{callbacks:{
        label:ctx=>ctx.dataset.label+': '+fmt(ctx.parsed.y,2)+' %/năm'
      }}},
      scales:{x:{title:{display:true,text:'Tháng/năm (kỳ báo cáo)'},ticks:{maxTicksLimit:12,maxRotation:90,minRotation:45}},
        y:{beginAtZero:false,title:{display:true,text:'%/năm'}}}
    }});
  }


  // One explicit multi-select control, independent per chart and source/mode.
  // Selections affect rendering only: source observations and tables stay intact.
  function createBondTenorPicker(container,onChange){
    container.innerHTML='<details class="bond-tenor-details"><summary>Chọn kỳ hạn</summary>'+
      '<div class="bond-tenor-options"><div class="bond-tenor-actions">'+
      '<button type="button" data-tenor-action="default">Mặc định</button>'+
      '<button type="button" data-tenor-action="all">Chọn tất cả</button>'+
      '<button type="button" data-tenor-action="none">Bỏ chọn tất cả</button></div>'+
      '<div class="bond-tenor-list" role="group" aria-label="Kỳ hạn hiển thị"></div></div></details>'+
      '<p class="small muted bond-tenor-empty" role="status" hidden>Chưa chọn kỳ hạn. Mở Chọn kỳ hạn để hiển thị biểu đồ.</p>';
    const details=container.querySelector('details'), summary=details.querySelector('summary'),
      list=container.querySelector('.bond-tenor-list'),empty=container.querySelector('.bond-tenor-empty');
    const preferences=new Map();
    let scope='', choices=[], defaults=[], selected=new Set();
    const update=()=>{
      summary.textContent='Chọn kỳ hạn ('+selected.size+'/'+choices.length+')';
      list.querySelectorAll('input').forEach(input=>{input.checked=selected.has(input.value);});
      empty.hidden=!choices.length||selected.size>0;
    };
    const commit=()=>{
      preferences.set(scope,new Set(selected));
      update();onChange();
    };
    list.addEventListener('change',event=>{
      const input=event.target;
      if(input.type!=='checkbox'||!choices.some(item=>item.key===input.value))return;
      if(input.checked)selected.add(input.value);else selected.delete(input.value);
      commit();
    });
    container.querySelector('.bond-tenor-actions').addEventListener('click',event=>{
      const action=event.target.closest('button')?.dataset.tenorAction;
      if(!action)return;
      selected=new Set(action==='all'?choices.map(item=>item.key):action==='default'?defaults:[]);
      commit();
    });
    return {
      setOptions(key,options,preferred){
        scope=key;
        choices=options.map(item=>({...item,key:String(item.key)}));
        const available=new Set(choices.map(item=>item.key));
        defaults=preferred.map(String).filter(key=>available.has(key));
        if(!defaults.length)defaults=choices.slice(0,3).map(item=>item.key);
        selected=preferences.has(scope)?new Set([...preferences.get(scope)].filter(key=>available.has(key))):new Set(defaults);
        list.innerHTML=choices.map(item=>'<label><input type="checkbox" value="'+escapeHtml(item.key)+'"><span>'+escapeHtml(item.label)+'</span></label>').join('');
        container.hidden=!choices.length;
        update();
      },
      has(key){return selected.has(String(key));}
    };
  }

  // Selected secondary transaction yields from monthly reports. A tenor range
  // is a distinct category; never use it as a single-tenor daily spot rate.
  function renderHnxMonthlySecondaryReference() {
    const canvas = $('#hnxMonthlySecondaryChart'), wrap = $('#hnxMonthlySecondaryWrap'), selector = $('#hnxSecondaryGroup'), pickerRoot=$('#hnxSecondaryTenorPicker');
    if (!canvas || !wrap || !selector || !pickerRoot || typeof Chart === 'undefined') return;
    const exact = ['6m','1','2','3','5','7','10','15','20','25','30'];
    const ranges = ['3-5','5-7','7-10','10-15','15-20','20-25','25-30'];
    const groups = [...exact,...ranges];
    const colors = ['#64748b','#0e7490','#059669','#7c3aed','#b45309','#be123c','#2563eb','#9a3412','#0f766e','#a21caf','#4338ca',
                    '#0284c7','#16a34a','#e11d48','#9333ea','#ea580c','#475569','#0d9488'];
    const label = t => t==='6m'?'6 tháng':t.replace('-','–')+' năm';
    const monthly = new Map();
    document.querySelectorAll('#hnxMonthlySecondaryTable tbody tr[data-secondary-report-month]').forEach(row => {
      const d = row.dataset.secondaryReportMonth;
      if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(d) || d < '2025-01' || d >= localDataDay().slice(0,7) || monthly.has(d)) return;
      const rates = new Map();
      row.querySelectorAll('[data-tenor-group][data-yield-percent]').forEach(cell => {
        const t=cell.dataset.tenorGroup, raw=cell.dataset.yieldPercent, y=Number(raw);
        if (groups.includes(t) && /^\d{1,2}(?:\.\d{1,4})?$/.test(raw) && Number.isFinite(y) && y>0 && y<20 && !rates.has(t)) rates.set(t,raw);
      });
      monthly.set(d,rates);
    });
    if (!monthly.size) return;
    const latest=[...monthly.keys()].sort().at(-1), months=[];
    for (let y=2025,m=1;;) {
      const d=y+'-'+String(m).padStart(2,'0');
      if(d>latest) break;
      months.push(d);
      if(++m===13){m=1;y++;}
    }
    let chart;
    const draw = () => {
      if(chart){chart.destroy();chart=null;}
      const datasets=groups.filter(t=>picker.has(t)).map(t=>({
        label:label(t),group:t,data:months.map(d=>monthly.get(d)?.has(t)?Number(monthly.get(d).get(t)):null),
        borderColor:colors[groups.indexOf(t)],backgroundColor:colors[groups.indexOf(t)],
        // Connect only verified observations of this exact tenor/group.
        // Null months remain null; no additional observation or tooltip is created.
        showLine:true,spanGaps:true,tension:0,borderWidth:2,pointRadius:4,pointHoverRadius:7,
        pointStyle:ranges.includes(t)?'triangle':'circle'
      }));
      wrap.hidden=!datasets.length;
      if(!datasets.length) return;
      chart=new Chart(canvas,{type:'line',data:{labels:months.map(d=>d.slice(5)+'/'+d.slice(0,4)),datasets},options:{
        responsive:true,maintainAspectRatio:false,interaction:{mode:'nearest',intersect:true},
        plugins:{legend:{display:true,position:'bottom',onClick:()=>{}},tooltip:{callbacks:{
          label:ctx=>ctx.dataset.label+': '+monthly.get(months[ctx.dataIndex]).get(ctx.dataset.group).replace('.',',')+' %/năm'
        }}},
        scales:{x:{title:{display:true,text:'Tháng/năm (kỳ báo cáo)'},ticks:{maxTicksLimit:12,maxRotation:90,minRotation:45}},
          y:{beginAtZero:false,title:{display:true,text:'%/năm'}}}
      }});
    };
    const picker=createBondTenorPicker(pickerRoot,draw);
    const chooseMode=()=>{
      const mode=selector.value, candidates=mode==='range'?ranges:mode==='all'?groups:exact;
      const options=candidates.filter(t=>[...monthly.values()].some(r=>r.has(t))).map(t=>({key:t,label:label(t)}));
      picker.setOptions(mode,options,mode==='range'?['3-5','7-10','10-15']:['2','5','10']);
      draw();
    };
    selector.addEventListener('change',chooseMode);
    chooseMode();
  }

  // Observed transaction ranges, not daily spot rates or single-point yields.
  function renderHnxDailyRangeReference() {
    const canvas = $('#hnxDailyRangeChart'), wrap = $('#hnxDailyRangeWrap'), pickerRoot=$('#hnxDailyRangeTenorPicker');
    if (!canvas || !wrap || !pickerRoot || typeof Chart === 'undefined') return;
    const tenors = ['5','10','20'], colors = ['#b45309','#2563eb','#0f766e'];
    const records = new Map();
    document.querySelectorAll('#hnxDailyRangeTable tbody tr[data-range-report-date]').forEach(row => {
      const d = row.dataset.rangeReportDate, at = Date.parse(d);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(at) ||
          new Date(at).toISOString().slice(0,10)!==d || d<'2025-01-01' ||
          d>localDataDay() || records.has(d)) return;
      const ranges = new Map();
      row.querySelectorAll('[data-range-tenor][data-low-percent][data-high-percent]').forEach(cell => {
        const t=cell.dataset.rangeTenor, a=cell.dataset.lowPercent, b=cell.dataset.highPercent;
        const low=Number(a), high=Number(b), valid=/^\d{1,2}(?:\.\d{1,4})?$/;
        if (tenors.includes(t) && valid.test(a) && valid.test(b) && low>0 && low<=high && high<20 && !ranges.has(t)) ranges.set(t,[a,b]);
      });
      if (ranges.size) records.set(d,ranges);
    });
    if (!records.size) return;
    const dates=[...records.keys()].sort();
    const available=tenors.filter(t=>dates.some(d=>records.get(d).has(t)));
    let chart;
    const draw=()=>{
      if(chart){chart.destroy();chart=null;}
      const datasets=available.filter(t=>picker.has(t)).map(t=>({
        label:t+' năm',tenor:t,
        data:dates.map(d=>records.get(d).has(t)?records.get(d).get(t).map(Number):null),
        backgroundColor:colors[tenors.indexOf(t)]+'66',borderColor:colors[tenors.indexOf(t)],
        borderWidth:1,borderSkipped:false,minBarLength:2
      }));
      wrap.hidden=!datasets.length;
      if(!datasets.length)return;
      chart=new Chart(canvas,{type:'bar',data:{labels:dates.map(dateFmt),datasets},options:{
        responsive:true,maintainAspectRatio:false,interaction:{mode:'nearest',intersect:true},
        plugins:{legend:{display:true,position:'bottom',onClick:()=>{}},tooltip:{callbacks:{
          label:ctx=>{
            const pair=records.get(dates[ctx.dataIndex]).get(ctx.dataset.tenor);
            return ctx.dataset.label+': '+pair.map(v=>v.replace('.',',')).join(' – ')+' %/năm';
          }
        }}},
        scales:{x:{type:'category',title:{display:true,text:'Phiên được trích dẫn (không cách đều)'}},
          y:{beginAtZero:false,title:{display:true,text:'Vùng lợi suất (%/năm)'}}}
      }});
    };
    const picker=createBondTenorPicker(pickerRoot,draw);
    picker.setOptions('hnx-session-range',available.map(t=>({key:t,label:t+' năm'})),['2','5','10']);
    draw();
  }

  async function loadFinancialRates() {
    const interestTable = $('#interestRatesTable');
    const interestUpdated = $('#interestRatesUpdated');
    try {
      const response = await fetchDataFile('financial-rates.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data) || !snapshot.data.length) throw new Error('Snapshot lãi suất không hợp lệ');
      const valid = snapshot.data.flatMap(item => {
        const m=seriesMetric(item,'day');
        return item?.name&&m&&item.unit==='%/năm'?[{...item,date:m.date,value:m.value,source:m.source}]:[];
      });
      if (!valid.length) throw new Error('Không có dữ liệu lãi suất hợp lệ');

      const renderTable = rows => rows.length
        ? `<table><thead><tr><th>Chỉ tiêu</th><th>Giá trị mới nhất</th><th>Đơn vị</th><th>Ngày dữ liệu</th><th>Nguồn</th></tr></thead><tbody>${rows.map(item => `
          <tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${fmt(item.value, 4)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(dateFmt(item.date))}</td><td>${escapeHtml(item.source)}</td></tr>`).join('')}</tbody></table>`
        : '<div class="empty-state"><h3>Chưa có dữ liệu</h3><p>Snapshot không có chuỗi phù hợp cho danh mục này.</p></div>';

      const rates = valid.filter(item => item.category === 'interest').sort((a, b) => a.id - b.id);
      if (interestTable) interestTable.innerHTML = renderTable(rates);
      if (interestUpdated) { const d=rates.map(x=>x.date).sort().at(-1); interestUpdated.textContent = 'Kỳ dữ liệu: ' + dateFmt(d); interestUpdated.className = 'status-pill ' + (Date.now()-Date.parse(d)>7*86400000?'warning':'neutral'); }

      const chartState = { interest: null };
      const renderHistoryChart = (category, rows, canvasId, rangeId, noteId) => {
        const canvas = document.getElementById(canvasId);
        const rangeControl = document.getElementById(rangeId);
        const note = document.getElementById(noteId);
        if (!canvas || !rangeControl) return;
        const draw = () => {
          if (chartState[category]) { chartState[category].destroy(); chartState[category] = null; }
          if (typeof Chart === 'undefined') {
            if (note) note.textContent = 'Không tải được thư viện biểu đồ Chart.js.';
            return;
          }
          const days = Number(rangeControl.value) || 30;
          const cutoff = new Date();
          cutoff.setDate(cutoff.getDate() - days);
          const series = rows.map(item => ({
            label: item.name,
            points: verifiedSeriesPoints(item)
              .filter(point => new Date(point.date + 'T00:00:00') >= cutoff)
              .sort((a, b) => a.date.localeCompare(b.date))
          })).filter(item => item.points.length);
          const dates = [...new Set(series.flatMap(item => item.points.map(point => point.date)))].sort();
          if (!dates.length) {
            if (note) note.textContent = 'Nguồn hiện chưa cung cấp quan sát lịch sử trong khoảng này. Hãy chạy lại workflow để lấy chuỗi lịch sử; không tạo dữ liệu giả.';
            return;
          }
          chartState[category] = new Chart(canvas, {
            type: 'line',
            data: {
              labels: dates.map(dateFmt),
              datasets: series.map((item, index) => {
                const values = new Map(item.points.map(point => [point.date, Number(point.value)]));
                return {
                  label: item.label,
                  data: dates.map(date => values.has(date) ? values.get(date) : null),
                  spanGaps: false,
                  tension: 0.2,
                  pointRadius: 2,
                  pointHoverRadius: 5,
                  borderWidth: 2
                };
              })
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'nearest', intersect: false },
              plugins: { legend: { display: true, position: 'bottom' } },
              scales: {
                x: { title:{display:true,text:"Ngày/tháng/năm",font:{size:11},color:'#4b5563'} },
                y: { title:{display:false,text:"%/năm",font:{size:11},color:'#4b5563'}, beginAtZero: false }
              }
            }
          });
          if (note) note.textContent = 'Hiển thị ' + dates.length + ' ngày có quan sát trong ' + days + ' ngày gần nhất. Các ngày thiếu dữ liệu được để trống, không nội suy.';
        };
        rangeControl.addEventListener('change', draw);
        draw();
      };
      renderHistoryChart('interest', rates, 'interestRatesChart', 'interestChartRange', 'interestChartNote');
    } catch (error) {
      const message = '<div class="empty-state"><h3>Chưa tải được dữ liệu</h3><p>Kiểm tra data/financial-rates.json và trạng thái workflow GitHub Actions.</p></div>';
      if (interestTable) interestTable.innerHTML = message;
      if (interestUpdated) { interestUpdated.textContent = 'Chưa có dữ liệu'; interestUpdated.className = 'status-pill neutral'; }
      console.error('[financial-rates]', error);
    }
  }

  const categoryCharts = {};
  async function loadCategoryData() {
    const targets = {
      gdp: { table: '#gdpDataTable', updated: '#gdpUpdated', canvas: '#gdpHistoryChart', note: '#gdpChartNote', frequency:'quarter' },
      'gdp-real-yoy': { table: '#gdpGrowthDataTable', updated: '#gdpGrowthUpdated', canvas: '#gdpGrowthHistoryChart', note: '#gdpGrowthChartNote', frequency:'quarter' },
      'iip-yoy': { table: '#iipDataTable', updated: '#iipUpdated', canvas: '#iipHistoryChart', note: '#iipChartNote', frequency:'month' },
      'trade-balance': { table: '#tradeBalanceDataTable', updated: '#tradeBalanceUpdated', canvas: '#tradeBalanceHistoryChart', note: '#tradeBalanceChartNote', frequency:'month' },
      property: { frequency:'quarter', table: '#propertyDataTable', updated: '#propertyUpdated', canvas: '#propertyHistoryChart', note: '#propertyChartNote' },
      retail: { table: '#retailDataTable', updated: '#retailUpdated', canvas: '#retailHistoryChart', note: '#retailChartNote' },
      exports: { table: '#exportsDataTable', updated: '#exportsUpdated', canvas: '#exportsHistoryChart', note: '#exportsChartNote' },
      imports: { table: '#importsDataTable', updated: '#importsUpdated', canvas: '#importsHistoryChart', note: '#importsChartNote' },
      cpi: { table: '#cpiDataTable', updated: '#cpiUpdated', canvas: '#cpiHistoryChart', note: '#cpiChartNote' },

    };
    try {
      const response = await fetchDataFile('category-data.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data)) throw new Error('Snapshot không có mảng data');
      for (const [category, target] of Object.entries(targets)) {
        const table = $(target.table);
        const updated = $(target.updated);
        const canvas = $(target.canvas);
        const note = $(target.note);
        if (!table) continue;
        const item = snapshot.data.find(row => row.category === category);
        const isMacro=category!=='property';
        const observations = isMacro?macroHistoryPoints(item):verifiedSeriesPoints(item);
        const period=target.frequency||'month';
        const timeline=isMacro?macroHistoryTimeline(observations,period):observations;
        if (!item || !observations.length) {
          table.innerHTML = '<div class="empty-state"><h3>Chưa có dữ liệu hợp lệ</h3><p>Nguồn chưa trả về quan sát đã xác minh cho danh mục này.</p></div>';
          if (updated) { updated.textContent = 'Chưa có dữ liệu'; updated.className = 'status-pill neutral'; }
          if (note) note.textContent = 'Chưa có quan sát lịch sử hợp lệ để vẽ biểu đồ.';
          continue;
        }
        const latest = observations[observations.length - 1];
        const rows = (isMacro?observations.slice():observations.slice(-24)).reverse();
        table.innerHTML = `<table><thead><tr><th>Chỉ tiêu</th><th>Giá trị</th><th>Đơn vị</th><th>Kỳ dữ liệu</th><th>Nguồn</th></tr></thead><tbody>${rows.map(point => `
          <tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${fmt(point.value, 3)}</td><td>${escapeHtml(item.unit || '—')}</td><td>${escapeHtml(periodText(point.date,period))}</td><td>${sourceLink(point.source || item.source,point.url || point.source_url || item.url)}${point.status ? '<br><small>' + escapeHtml(point.status) + (point.published_at ? ' · Công bố ' + escapeHtml(dateFmt(point.published_at)) : '') + '</small>' : ''}</td></tr>`).join('')}</tbody></table>`;
        const ageDays = Math.max(0, Math.floor((Date.now() - new Date(latest.date + 'T00:00:00Z').getTime()) / 86400000));
        const staleAfterDays = ({
          'omo-buy-total': 5, 'omo-net-outstanding': 5,
          'logistics-index': 150, 'coastal-shipping-index': 150,
          'agri-price': 120, 'cpi': 120,
          'property': 180, 'gdp':150, 'gdp-real-yoy':150, 'iip-yoy':75, 'trade-balance':75
        })[category] || 75;
        const stale = ageDays > staleAfterDays;
        if (updated) {
          updated.textContent = (stale ? 'Cảnh báo dữ liệu cũ · ' : 'Kỳ mới nhất: ') + periodText(latest.date,period);
          updated.className = 'status-pill ' + (stale ? 'warning' : 'positive');
        }
        if (canvas && window.Chart) {
          const panel = table.closest('.currency-panel') || table.parentElement;
          let toolbar = panel.querySelector('.category-chart-toolbar');
          if (!toolbar) {
            toolbar = document.createElement('div');
            toolbar.className = 'data-view-toolbar category-chart-toolbar';
            toolbar.innerHTML = '<div class="view-switch" role="group" aria-label="Chế độ dữ liệu"><button type="button" data-mode="chart" class="is-active">Biểu đồ</button><button type="button" data-mode="table">Bảng số liệu</button></div><label class="chart-type-label">Kiểu biểu đồ <select class="category-chart-type"><option value="line">Đường</option><option value="bar">Cột</option></select></label>';
            table.parentNode.insertBefore(toolbar, table);
            toolbar.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => {
              toolbar.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-active', b === button));
              const chartMode = button.dataset.mode === 'chart';
              const chartWrap = panel.querySelector(target.canvas)?.closest('.chart-panel, .data-chart-view');
              if (chartWrap) chartWrap.hidden = !chartMode;
              table.hidden = chartMode;
            }));
            toolbar.querySelector('.category-chart-type').addEventListener('change', () => drawCategoryChart(toolbar.querySelector('.category-chart-type').value));
          }
          const drawCategoryChart = type => {
            if (categoryCharts[category]) categoryCharts[category].destroy();
            categoryCharts[category] = new Chart(canvas, {
              type: type || 'line',
              data: {
                labels: timeline.map(point => periodText(point.date,period)),
                datasets: [{
                  label: item.name,
                  data: timeline.map(point => point.value),
                  spanGaps: false,
                  borderWidth: 2,
                  pointRadius: observations.length > 48 ? 0 : 2,
                  pointHoverRadius: 4,
                  tension: 0.15,
                  fill: false
                }]
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                  legend: { display: false },
                  tooltip: { callbacks: { label: context => fmt(context.parsed.y, 3) + ' ' + (item.unit || '') } }
                },
                scales: {
                  x: { title:{display:true,text:axisPeriodTitle(period),font:{size:11},color:'#4b5563'}, ticks: { maxTicksLimit: 8, maxRotation: 0 }, grid: { display: false } },
                  y: { title:{display:false,text:item.unit,font:{size:11},color:'#4b5563'}, beginAtZero: false, ticks: { callback: value => fmt(value, 2) } }
                }
              }
            });
          };
          table.hidden = true;
          const chartWrap = canvas.closest('.chart-panel, .data-chart-view');
          if (chartWrap) chartWrap.hidden = false;
          drawCategoryChart(toolbar.querySelector('.category-chart-type').value);
          if (note) note.textContent = 'Nguồn kỳ mới nhất: ' + (latest.source || item.source) + (latest.status ? ' · ' + latest.status : '') + (latest.published_at ? ' · Công bố ' + dateFmt(latest.published_at) : '') + ' · Đơn vị: ' + (item.unit || 'theo nguồn') + ' · ' + observations.length + ' quan sát. ' + (isMacro?'Giai đoạn: '+periodText(MACRO_START,period)+' – '+periodText(latest.date,period)+' · '+timeline.filter(p=>p.value===null).length+' kỳ thiếu (để trống). ':'') + (stale ? 'Cảnh báo: kỳ mới nhất đã cũ ' + ageDays + ' ngày.' : 'Các kỳ tương lai bị loại khỏi hiển thị.');
        } else if (note) {
          note.textContent = 'Không tải được thư viện Chart.js; bảng số liệu vẫn hoạt động.';
        }
      }
    } catch (error) {
      for (const target of Object.values(targets)) {
        const table = $(target.table);
        const updated = $(target.updated);
        if (table) table.innerHTML = '<div class="empty-state"><h3>Chưa tải được dữ liệu</h3><p>Kiểm tra data/category-data.json và workflow đồng bộ danh mục.</p></div>';
        if (updated) { updated.textContent = 'Chưa đồng bộ'; updated.className = 'status-pill neutral'; }
      }
      console.error('[category-data]', error);
    }
  }


  function drawEconomicPanelChart(panel, items, chartType) {
    const canvas = panel.querySelector('.data-chart-view canvas');
    const note = panel.querySelector('.data-chart-note');
    if (!canvas || !window.Chart || !items.length) return;
    const existing = canvas._economicChart;
    if (existing) existing.destroy();
    const allDates = [...new Set(items.flatMap(item => (item.observations || [])
      .filter(point => point && /^\d{4}-\d{2}-\d{2}$/.test(point.date) &&
        Number.isFinite(Number(point.value)) && point.date <= new Date().toISOString().slice(0, 10))
      .map(point => point.date)))].sort();
    const datasets = items.map((item, index) => {
      const values = new Map((item.observations || []).map(point => [point.date, Number(point.value)]));
      return {
        label: item.name,
        data: allDates.map(date => values.has(date) ? values.get(date) : null),
        borderWidth: 2,
        pointRadius: allDates.length > 48 ? 0 : 2,
        tension: 0.18,
        spanGaps: false
      };
    });
    const frequency=items.every(item=>['m2','household-deposits','corporate-deposits'].includes(item.category))?'month':'day';
    canvas._economicChart = new Chart(canvas, {
      type: chartType || 'line',
      data: { labels: allDates.map(day=>periodText(day,frequency)), datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: items.length > 1, position: 'bottom' },
          tooltip: { callbacks: { label: context => context.dataset.label + ': ' + fmt(context.parsed.y, 3) + ' ' + (items[context.datasetIndex]?.unit || '') } }
        },
        scales: {
          x: { title:{display:true,text:axisPeriodTitle(frequency),font:{size:11},color:'#4b5563'}, ticks: { maxTicksLimit: 8, maxRotation: 0 }, grid: { display: false } },
          y: { title:{display:false,text:[...new Set(items.map(item=>item.unit).filter(Boolean))].join(' / '),font:{size:11},color:'#4b5563'}, beginAtZero: false, ticks: { callback: value => fmt(value, 2) } }
        }
      }
    });
    if (note) note.textContent = 'Nguồn: Dữ Liệu Kinh Tế · ' + allDates.length + ' kỳ có dữ liệu. Khoảng trống được giữ nguyên, không nội suy.';
  }

  async function loadDLKTEconomicPanels() {
    const groups = {
      m2: { content: '#m2DataContent', updated: '#m2DataUpdated', categories: ['m2', 'household-deposits', 'corporate-deposits'], staleDays: 75 },
      deposits: { content: '#depositRatesContent', updated: '#depositRatesUpdated', categories: ['deposit-mb-12m'], staleDays: 45 }
    };
    try {
      const response = await fetchDataFile('category-data.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.data)) throw new Error('Snapshot không có mảng data');
      for (const group of Object.values(groups)) {
        const target = $(group.content);
        const updated = $(group.updated);
        if (!target) continue;
        const items = snapshot.data.filter(item => group.categories.includes(item.category) &&
          Array.isArray(item.observations) && item.observations.length &&
          Number.isFinite(Number(item.value)) && item.date);
        if (!items.length) {
          target.innerHTML = '<div class="empty-state"><h3>Chưa có dữ liệu hợp lệ</h3><p>Workflow đồng bộ chưa trả về các chuỗi cần thiết; không hiển thị số liệu tự tạo.</p></div>';
          if (updated) { updated.textContent = 'Chưa có dữ liệu'; updated.className = 'status-pill neutral'; }
          continue;
        }
        target.innerHTML = '<table><thead><tr><th>Chỉ tiêu</th><th>Giá trị mới nhất</th><th>Đơn vị</th><th>Kỳ dữ liệu</th><th>Nguồn</th></tr></thead><tbody>' +
          items.map(item => '<tr><td><strong>' + escapeHtml(item.name) + '</strong></td><td>' + fmt(item.value, 3) + '</td><td>' + escapeHtml(item.unit || '—') + '</td><td>' + escapeHtml(dateFmt(item.date)) + '</td><td><a href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.source || 'Dữ Liệu Kinh Tế') + '</a></td></tr>').join('') +
          '</tbody></table>';
        const panel = target.closest('.currency-panel');
        if (panel && window.Chart) {
          let toolbar = panel.querySelector('.data-view-toolbar');
          if (!toolbar) {
            toolbar = document.createElement('div');
            toolbar.className = 'data-view-toolbar';
            toolbar.innerHTML = '<div class="view-switch" role="group" aria-label="Cách hiển thị dữ liệu"><button type="button" data-view="chart" class="is-active">Biểu đồ</button><button type="button" data-view="table">Bảng số liệu</button></div><label class="chart-type-label">Kiểu biểu đồ <select class="data-chart-type" aria-label="Kiểu biểu đồ"><option value="line">Đường</option><option value="bar">Cột</option></select></label>';
            target.parentNode.insertBefore(toolbar, target);
            const chartPanel = document.createElement('div');
            chartPanel.className = 'data-chart-view';
            chartPanel.innerHTML = '<div class="chart-canvas-wrap"><canvas role="img" aria-label="Biểu đồ chuỗi dữ liệu"></canvas></div><p class="muted data-chart-note"></p>';
            target.insertAdjacentElement('afterend', chartPanel);
            toolbar.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
              toolbar.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('is-active', b === button));
              const showChart = button.dataset.view === 'chart';
              target.hidden = showChart;
              chartPanel.hidden = !showChart;
            }));
            toolbar.querySelector('.data-chart-type').addEventListener('change', () => drawEconomicPanelChart(panel, items, toolbar.querySelector('.data-chart-type').value));
          }
          target.hidden = true;
          const chartPanel = panel.querySelector('.data-chart-view');
          if (chartPanel) chartPanel.hidden = false;
          drawEconomicPanelChart(panel, items, toolbar.querySelector('.data-chart-type').value);
        }
        const latest = items.map(item => item.date).sort().pop();
        const oldest = items.map(item => item.date).sort()[0];
        const latestTime = new Date(latest.length === 10 ? latest + 'T00:00:00' : latest).getTime();
        const ageDays = Number.isFinite(latestTime) ? Math.floor((Date.now() - latestTime) / 86400000) : Infinity;
        const stale = items.some(item=>Date.now()-Date.parse(item.date)>group.staleDays*86400000);
        if (updated) {
          updated.textContent = (stale ? 'Có chuỗi cũ · ' : 'Theo kỳ · ') + (oldest===latest?dateFmt(latest):dateFmt(oldest)+' – '+dateFmt(latest));
          updated.className = 'status-pill ' + (stale ? 'neutral' : 'positive');
          updated.title = stale ? 'Dữ liệu đã quá ' + group.staleDays + ' ngày; kiểm tra nguồn trước khi sử dụng.' : 'Ngày quan sát mới nhất trong snapshot.';
        }
      }
    } catch (error) {
      console.error('[DLKT economic panels]', error);
      for (const group of Object.values(groups)) {
        const target = $(group.content), updated = $(group.updated);
        if (target) target.innerHTML = '<div class="empty-state"><h3>Chưa tải được dữ liệu</h3><p>Kiểm tra snapshot và workflow đồng bộ danh mục.</p></div>';
        if (updated) { updated.textContent = 'Chưa đồng bộ'; updated.className = 'status-pill neutral'; }
      }
    }
  }

  function setupNavigation() {
    const sidebar = $('#siteSidebar');
    $('#mobileMenu')?.addEventListener('click', () => sidebar?.classList.toggle('sidebar-open'));
    $$('#mainNav a').forEach(link => link.addEventListener('click', () => sidebar?.classList.remove('sidebar-open')));
    $('#siteSearch')?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        const query = event.currentTarget.value.trim().toLocaleLowerCase('vi');
        if (!query) return;
        const target = [
          ['hàng hóa', '#hang-hoa'], ['dầu', '#hang-hoa'], ['brent', '#hang-hoa'],
          ['vĩ mô', '#vi-mo'], ['gdp', '#vi-mo'], ['cpi', '#vi-mo'],
          ['chứng khoán', '#co-phieu'], ['tài chính', '#co-phieu'],
          ['nguồn', '#nguon'], ['tỷ giá', '#tien-te'], ['bất động sản', '#bat-dong-san']
        ].find(([term]) => term.includes(query) || query.includes(term));
        if (target) document.querySelector(target[1])?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else if (state.commodities.some(item=>item.name.toLocaleLowerCase('vi').includes(query))) {
          $('#hang-hoa')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  }

  // BEGIN online provider quotes
  const ONLINE_QUOTE_GROUPS={
    forexOnlineQuotes:[{name:'Ngoại hối quốc tế',symbols:['EURUSD','GBPUSD','USDJPY','USDCHF','AUDUSD','USDCAD'].map(symbol=>({name:'FX:'+symbol,displayName:symbol.slice(0,3)+'/'+symbol.slice(3)}))}]
  };
  // BEGIN domestic commodity category registry (provider-published embeds only)
  const DOMESTIC_COMMODITY_GROUPS = [
  {
    "id": "agriculture",
    "name": "Nông sản",
    "items": [
      {
        "label": "Cà phê",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-ca-phe-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-ca-phe-hom-nay",
        "agriKey": "coffee",
        "agriUrl": "https://banggianongsan.com/bang-gia-ca-phe/"
      },
      {
        "label": "Hồ tiêu",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-tieu-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-tieu-hom-nay",
        "agriKey": "pepper",
        "agriUrl": "https://banggianongsan.com/bang-gia-tieu/"
      },
      {
        "label": "Cao su",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-cao-su-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-cao-su-hom-nay",
        "agriKey": "rubber",
        "agriUrl": "https://banggianongsan.com/bang-gia-cao-su-hom-nay/"
      },
      {
        "label": "Hạt điều",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-hat-dieu-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-hat-dieu-hom-nay",
        "agriKey": "cashew",
        "agriUrl": "https://banggianongsan.com/bang-gia-hat-dieu/"
      },
      {
        "label": "Sầu riêng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-sau-rieng-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-sau-rieng-hom-nay",
        "agriKey": "durian",
        "agriUrl": "https://banggianongsan.com/bang-gia-sau-rieng/"
      },
      {
        "label": "Ca cao",
        "source": "https://banggianongsan.com/bang-gia-cacao-hom-nay/",
        "agriKey": "cacao",
        "agriUrl": "https://banggianongsan.com/bang-gia-cacao-hom-nay/"
      },
      {
        "label": "Mắc ca",
        "source": "https://banggianongsan.com/bang-gia-macca-hom-nay/",
        "agriKey": "macadamia",
        "agriUrl": "https://banggianongsan.com/bang-gia-macca-hom-nay/"
      },
      {
        "label": "Ớt",
        "source": "https://banggianongsan.com/bang-gia-ot/",
        "agriKey": "chili",
        "agriUrl": "https://banggianongsan.com/bang-gia-ot/"
      },
      {
        "label": "Hạt cà ri (điều màu)",
        "source": "https://banggianongsan.com/gia-hat-ca-ri/",
        "agriKey": "annatto",
        "agriUrl": "https://banggianongsan.com/gia-hat-ca-ri/"
      }
    ],
    "links": [
      [
        "Thị trường nông sản",
        "https://thitruongnongsan.gov.vn/vn/nguonwmy.aspx"
      ],
      [
        "Bảng giá nông sản",
        "https://banggianongsan.com/"
      ]
    ]
  },
  {
    "id": "metals",
    "name": "Kim loại",
    "items": [
      {
        "label": "Thép xây dựng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-thep-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-thep-hom-nay",
        "officialKey": "steel"
      }
    ],
    "links": [
      [
        "Bạc Phú Quý – giá niêm yết",
        "https://giabac.phuquygroup.vn/"
      ],
      [
        "Đồng, nhôm, sắt, inox – giá phế liệu tham khảo",
        "https://www.thegioididong.com/hoi-dap/bang-gia-phe-lieu-1606808"
      ]
    ]
  },
  {
    "id": "energy",
    "name": "Năng lượng",
    "items": [
      {
        "label": "Xăng dầu",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-xang-dau-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-xang-dau-hom-nay"
      },
      {
        "label": "Gas / LPG",
        "retailMode": "lpg",
        "source": "https://pgas.com.vn/"
      },
      {
        "label": "Khí tự nhiên / LNG quốc tế",
        "retailMode": "lng",
        "source": "https://www.worldbank.org/en/research/commodity-markets"
      }
    ],
    "links": []
  },
  {
    "id": "gold",
    "name": "Giá vàng",
    "items": [
      {
        "label": "Vàng trong nước và quốc tế",
        "retailMode": "gold",
        "source": "https://www.sjc.com.vn/gia-vang-online"
      }
    ],
    "links": []
  },
  {
    "id": "materials",
    "name": "Vật liệu xây dựng – hóa chất",
    "items": [
      {
        "label": "Phân bón (Urê, DAP, NPK, Kali)",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-phan-bon-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-phan-bon-hom-nay",
        "agriKey": "fertilizer",
        "agriUrl": "https://banggianongsan.com/bang-gia-phan-bon-hom-nay/"
      },
      {
        "label": "Xi măng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-xi-mang-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-xi-mang-hom-nay",
        "officialKey": "cement"
      },
      {
        "label": "Cát xây dựng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-cat-xay-dung-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-cat-xay-dung-hom-nay",
        "officialKey": "sand"
      },
      {
        "label": "Đá xây dựng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-da-xay-dung-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-da-xay-dung-hom-nay",
        "officialKey": "stone"
      },
      {
        "label": "Gạch xây dựng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-gach-xay-dung-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-gach-xay-dung-hom-nay",
        "officialKey": "brick"
      }
    ],
    "links": [
      [
        "Thông báo giá VLXD TP.HCM tháng 11/2026 (công bố 09/12)",
        "https://dutoanf1.com.vn/ho-chi-minh-gia-vat-lieu-thang-11-nam-2026/"
      ]
    ]
  },
  {
    "id": "meat-seafood",
    "name": "Chăn nuôi – thủy sản",
    "items": [
      {
        "label": "Heo hơi",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-heo-hoi-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-heo-hoi-hom-nay",
        "officialKey": "hog"
      },
      {
        "label": "Thịt và trứng",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-thit-trung-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-thit-trung-hom-nay",
        "officialKey": "cattle"
      },
      {
        "label": "Thủy sản",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-thuy-san-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-thuy-san-hom-nay",
        "officialKey": "seafood"
      },
      {
        "label": "Tôm (giá tại ao)",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-tom-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-tom-hom-nay",
        "retailReference": true,
        "officialKey": "shrimp"
      },
      {
        "label": "Mật ong",
        "source": "https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/",
        "officialKey": "honey"
      }
    ],
    "links": []
  },
  {
    "id": "food",
    "name": "Lương thực",
    "items": [
      {
        "label": "Lúa gạo",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-lua-gao-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-lua-gao-hom-nay",
        "agriKey": "rice",
        "agriUrl": "https://banggianongsan.com/gia-lua-gao-hom-nay/"
      },
      {
        "label": "Rau củ bán lẻ",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-rau-cu-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-rau-cu-hom-nay",
        "officialKey": "vegetables"
      },
      {
        "label": "Đậu nành (đậu tương)",
        "referenceId": "wb-monthly-soybeans",
        "source": "https://www.thitruonghanghoa.com/gia-hang-hoa/gia-dau-nanh-the-gioi",
        "agriKey": "soy",
        "agriUrl": "https://banggianongsan.com/bang-gia-dau-nanh-hom-nay/"
      },
      {
        "label": "Ngô (bắp)",
        "referenceId": "wb-monthly-maize",
        "source": "https://www.thitruonghanghoa.com/gia-hang-hoa/gia-bap-ngo-the-gioi",
        "agriKey": "corn",
        "agriUrl": "https://banggianongsan.com/bang-gia-ngo-hom-nay/"
      },
      {
        "label": "Khoai lang",
        "source": "https://banggianongsan.com/gia-khoai-lang/",
        "agriKey": "sweetpotato",
        "agriUrl": "https://banggianongsan.com/gia-khoai-lang/"
      }
    ],
    "links": []
  },
  {
    "id": "fruit",
    "name": "Trái cây",
    "items": [
      {
        "label": "Trái cây bán lẻ",
        "embed": "https://www.thitruonghanghoa.com/nhung/gia-trai-cay-hom-nay",
        "source": "https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam/gia-trai-cay-hom-nay",
        "officialKey": "fruit-retail"
      },
      {
        "label": "Bơ",
        "source": "https://banggianongsan.com/bang-gia-bo-hom-nay/",
        "agriKey": "avocado",
        "agriUrl": "https://banggianongsan.com/bang-gia-bo-hom-nay/"
      },
      {
        "label": "Dưa hấu",
        "source": "https://banggianongsan.com/bang-gia-dua-hau/",
        "agriKey": "watermelon",
        "agriUrl": "https://banggianongsan.com/bang-gia-dua-hau/"
      },
      {
        "label": "Dừa",
        "source": "https://banggianongsan.com/bang-gia-dua/",
        "agriKey": "coconut",
        "agriUrl": "https://banggianongsan.com/bang-gia-dua/"
      },
      {
        "label": "Măng cụt",
        "source": "https://banggianongsan.com/bang-gia-mang-cut/",
        "agriKey": "mangosteen",
        "agriUrl": "https://banggianongsan.com/bang-gia-mang-cut/"
      },
      {
        "label": "Mít",
        "source": "https://banggianongsan.com/gia-mit-hom-nay/",
        "agriKey": "jackfruit",
        "agriUrl": "https://banggianongsan.com/gia-mit-hom-nay/"
      },
      {
        "label": "Thanh long",
        "source": "https://banggianongsan.com/gia-thanh-long/",
        "agriKey": "dragonfruit",
        "agriUrl": "https://banggianongsan.com/gia-thanh-long/"
      },
      {
        "label": "Chuối",
        "source": "https://banggianongsan.com/gia-chuoi/",
        "agriKey": "banana",
        "agriUrl": "https://banggianongsan.com/gia-chuoi/"
      },
      {
        "label": "Xoài",
        "source": "https://thitruongnongsan.gov.vn/images/users/4/B%C3%A1o%20c%C3%A1o%20Rau%20qu%E1%BA%A3%20s%E1%BB%91%2047.2026.pdf#page=4",
        "officialKey": "mango"
      }
    ],
    "links": []
  }
];
  // END domestic commodity category registry
  // Food reference prices are clearly marked international; never treat them as Vietnam quotes.
  function renderDomesticFoodReference(){
    const host=$('#domesticFoodReference'),data=$('#domesticFoodReferenceData');
    if(!host||!data||host.hidden)return;
    const row=state.commodities.find(r=>r.id===host.dataset.referenceId&&r.scope==='global'&&r.priceType==='monthly_average'&&r.isRealtime===false);
    if(!row){data.textContent='Chưa có giá tham chiếu bình quân tháng đã xác minh.';return;}
    const obs=(row.observations||[]).filter(o=>/^\d{4}-\d{2}-\d{2}$/.test(o.date)&&o.value!==null&&Number.isFinite(Number(o.value))&&Number(o.value)>0).sort((a,b)=>b.date.localeCompare(a.date));
    const sourceUrl=String(row.sourceUrl||'').startsWith('https://thedocs.worldbank.org/')?row.sourceUrl:'https://www.worldbank.org/en/research/commodity-markets';
    data.innerHTML='<div class="table-scroll"><table><thead><tr><th scope="col">Kỳ bình quân</th><th scope="col">Giá thế giới</th><th scope="col">Đơn vị</th><th scope="col">Nguồn</th></tr></thead><tbody>'+obs.map(o=>'<tr><td>'+escapeHtml(o.date.slice(5,7)+'/'+o.date.slice(0,4))+'</td><td>'+fmt(Number(o.value),3)+'</td><td>'+escapeHtml(row.unit)+'</td><td><a href="'+escapeHtml(o.sourceUrl?.startsWith('https://thedocs.worldbank.org/')?o.sourceUrl:sourceUrl)+'" target="_blank" rel="noopener noreferrer">Bản công bố</a></td></tr>').join('')+'</tbody></table></div><p class="small muted">Nguồn: <a href="'+escapeHtml(sourceUrl)+'" target="_blank" rel="noopener noreferrer">World Bank – Pink Sheet</a> · Công bố '+escapeHtml(dateFmt(row.releaseDate))+'.</p>';
  }

  // Locally retained, reviewed reference quotes; preserve bounds and missing dates.
  // Draw straight connections between observations, without filling missing days.
  function commodityObservationLine(){
    return {showLine:true,spanGaps:true,tension:0,borderWidth:2,segment:{borderDash:ctx=>ctx.p0.skip||ctx.p1.skip||ctx.p1DataIndex-ctx.p0DataIndex>1?[5,4]:[]}};
  }
  function agriHistoryPoints(series,today,fullHistory=false){
    const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(Date.parse(d+'T00:00:00Z')).toISOString().slice(0,10)===d&&d<=today&&(!fullHistory||d>='2026-01-01');
    const rows=(Array.isArray(series?.observations)?series.observations:[]).filter(p=>validDate(p.date)&&Number.isFinite(p.low)&&Number.isFinite(p.high)&&p.low>0&&p.high>=p.low&&p.sourceUrl?.startsWith('https://banggianongsan.com/')).sort((a,b)=>a.date.localeCompare(b.date));
    const dates=new Map(rows.map(p=>[p.date,p])),first=rows[0]?.date,last=rows.at(-1)?.date;
    if(!last)return {rows,points:[]};
    const start=fullHistory?'2026-01-01':goldDayOffset(last,-89)>first?goldDayOffset(last,-89):first;
    const points=[];for(let d=start;d<=(fullHistory?today:last);d=goldDayOffset(d,1))points.push({date:d,row:dates.get(d)||null});
    return {rows,points};
  }
  function renderAgriPriceHistory(){
    const host=$('#domesticAgriHistory');if(!host)return;
    if(agriHistoryChart){agriHistoryChart.destroy();agriHistoryChart=null;}
    if(host.hidden)return;
    const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const series=agriPriceHistory.find(r=>r.productKey===host.dataset.agriKey&&r.scope==='domestic'&&r.isRealtime===false&&r.priceType==='reference_range');
    const {rows,points}=agriHistoryPoints(series,today,true),last=rows.at(-1);
    const href=host.dataset.agriUrl?.startsWith('https://banggianongsan.com/')?host.dataset.agriUrl:'https://banggianongsan.com/';
    const link='<a href="'+escapeHtml(href)+'" target="_blank" rel="noopener noreferrer">Bảng Giá Nông Sản – giá tại nguồn ↗</a>';
    if(!last){host.innerHTML='<h4>Giá tham khảo bổ sung</h4><p class="small muted">Chưa có quan sát nội địa đủ căn cứ để lưu. '+link+'</p>';return;}
    const price=p=>fmt(p.low,0)+(p.high===p.low?'':' – '+fmt(p.high,0));
    const age=Math.floor((Date.parse(today)-Date.parse(last.date))/86400000);
    host.innerHTML='<h4>'+escapeHtml(series.name)+'</h4><p><strong>'+escapeHtml(price(last))+' '+escapeHtml(series.unit)+'</strong> · '+escapeHtml(dateFmt(last.date))+(age>1?' · <strong>Giá lưu gần nhất, chưa có kỳ mới xác minh</strong>':'')+'</p><p class="small muted">Giá tham khảo của nguồn, không phải giá giao dịch trực tuyến. '+link+'</p><div class="gold-chart-canvas"><canvas aria-label="'+escapeHtml(series.name+' – giá thấp và cao theo ngày')+'" role="img"></canvas></div><p class="small muted">'+rows.length+' quan sát đã lưu; trục thời gian từ 01/01/2026 đến hôm nay. Nét liền nối các ngày liền kề có giá; nét đứt nối qua ngày thiếu, không phải giá của ngày thiếu. Không nội suy; giữ riêng từng quy cách và đơn vị.</p><details class="gold-sources"><summary>Bảng số liệu lịch sử</summary><div class="table-scroll"><table><thead><tr><th>Ngày</th><th>Giá ('+escapeHtml(series.unit)+')</th><th>Nguồn</th></tr></thead><tbody>'+rows.slice().reverse().map(p=>'<tr><td>'+escapeHtml(dateFmt(p.date))+'</td><td>'+escapeHtml(price(p))+'</td><td><a href="'+escapeHtml(p.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Nguồn gốc</a></td></tr>').join('')+'</tbody></table></div></details>';
    const canvas=host.querySelector('canvas');if(canvas&&typeof Chart!=='undefined')agriHistoryChart=new Chart(canvas,{type:'line',data:{labels:points.map(p=>dateFmt(p.date)),datasets:[{label:'Giá thấp',data:points.map(p=>p.row?.low??null),borderColor:'#2563a6',backgroundColor:'#2563a6',pointRadius:3,...commodityObservationLine()},{label:'Giá cao',data:points.map(p=>p.row?.high??null),borderColor:'#c62828',backgroundColor:'#c62828',pointRadius:3,...commodityObservationLine()}]},options:{responsive:true,maintainAspectRatio:false,scales:{x:{title:{display:true,text:'Ngày/tháng/năm'}},y:{title:{display:true,text:series.unit}}}}});
  }


  // Separate source-specific observations: point values and reported ranges are never mixed.
  function mergeDakLakBulletins(series,raw){
    let table;
    try{table=JSON.parse(raw);}catch{return series;}
    if(!Array.isArray(table?.columns)||!Array.isArray(table.rows))return series;
    const pending=new Map();
    for(const entry of table.rows){
      if(!Array.isArray(entry))continue;
      const [date,sourceUrl,prices]=entry;
      if(!/^2026-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
        new Date(date).toISOString().slice(0,10)!==date||
        !/^https:\/\/socongthuong\.daklak\.gov\.vn\/vi\/news\/thong-tin-gia-ca-thi-truong\/[a-z0-9-]+\.html$/.test(sourceUrl)||
        !Array.isArray(prices)||prices.length!==table.columns.length)continue;
      prices.forEach((p,i)=>{
        const col=table.columns[i];
        if(!Array.isArray(col)||!Array.isArray(p)||p.length!==col[2]||
          ![1,2].includes(p.length)||!p.every(v=>Number.isSafeInteger(v)&&v>0)||p[0]>p[1])return;
        const [name,unit,size]=col;
        const s=series.find(item=>item.name===name&&item.unit===unit&&item.scope==='domestic'&&
          item.frequency==='bulletin'&&(item.valueType==='range'?2:1)===size);
        if(!s||!Array.isArray(s.observations)||s.observations.some(o=>o.date===date))return;
        if(!pending.has(s))pending.set(s,new Map());
        const points=pending.get(s);
        if(points.has(date)){points.set(date,null);return;}
        const periodLabel='Bản tin '+date.split('-').reverse().join('/');
        points.set(date,{date,sourceUrl,periodLabel,...(size===2?{low:p[0],high:p[1]}:{value:p[0]})});
      });
    }
    return series.map(s=>pending.has(s)?{...s,observations:[...s.observations,...pending.get(s).values()]
      .filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date))}:s);
  }
  function vinhLongSeries(raw){
    if(!raw)return [];
    let data;
    try{data=JSON.parse(raw);}catch{return [];}
    if(!Array.isArray(data?.dates)||!Array.isArray(data.rows))return [];
    const {dates,rows}=data;
    if(dates.some((entry,i)=>!Array.isArray(entry)||!(entry.length===2||(entry.length===3&&entry[2]==='giaca'))||!/^2026-\d\d-\d\d$/.test(entry[0])||!/^\d{12,18}$/.test(entry[1])||(i&&entry[0]<=dates[i-1][0])))return [];
    return rows.filter(r=>Array.isArray(r)&&Array.isArray(r[3])&&r[3].length===dates.length).map(([productKey,title,unit,prices])=>{
      const range=prices.some(p=>Array.isArray(p)&&p.length===2);
      const observations=[];
      prices.forEach((p,i)=>{
        if(!Array.isArray(p)||![1,2].includes(p.length)||!p.every(n=>Number.isSafeInteger(n)&&n>0)||p[0]>p[1])return;
        const [date,id,portal]=dates[i];
        const sourceUrl='https://'+(portal==='giaca'?'giaca':'nongnghiep')+'.nsvl.com.vn/Info.aspx?id='+id;
        const quote=range?{low:p[0],high:p[1]??p[0]}:{value:p[0]};
        observations.push({date,sourceUrl,...quote});
      });
      return {productKey,name:title+' · Vĩnh Long · tại nông hộ',unit,frequency:'survey',scope:'domestic',
        sourceName:'Trung tâm Khuyến nông Vĩnh Long',valueType:range?'range':'point',observations};
    });
  }
  function withVinhLongPotatoHighs(series){
    const matches=s=>s.scope==='domestic'&&s.productKey==='sweetpotato';
    const kg=series.find(s=>matches(s)&&s.unit==='đồng/kg'&&s.valueType==='range'&&
      s.name==='Khoai lang tím Nhật (loại xô) (Mỹ Thuận, Tân Lược) · Vĩnh Long · tại nông hộ');
    const target=series.find(s=>matches(s)&&s.unit==='đồng/tạ'&&s.valueType==='point'&&
      s.name==='Khoai lang tím Nhật loại xô · Tân Lược và Mỹ Thuận · mức giá cao nhất');
    if(!kg||!target)return series;
    const byDay=new Map(target.observations.map(o=>[o.date,o]));
    for(const o of kg.observations){
      if(byDay.has(o.date)||!Number.isSafeInteger(o.high)||!(o.low>0&&o.low<=o.high)||
        !/^https:\/\/(?:nongnghiep|giaca)\.nsvl\.com\.vn\/Info\.aspx\?id=\d{12,18}$/.test(o.sourceUrl))continue;
      byDay.set(o.date,{date:o.date,value:o.high*60,sourceUrl:o.sourceUrl,
        periodLabel:o.date.split('-').reverse().join('/')+' · cận trên '+o.high.toLocaleString('vi-VN')+' đ/kg × 60'});
    }
    return series.map(s=>s!==target?s:{...s,unit:'đồng/tạ 60 kg',frequency:'survey',
      sourceName:'Báo Vĩnh Long và Trung tâm Khuyến nông Vĩnh Long',
      conversionNote:'Giá cao nhất loại xô. Các mốc theo kg dùng cận trên nhân 60 theo quy ước địa phương. Mốc 17/03 ghi trực tiếp theo tạ.',
      observations:[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date))});
  }
  function officialHistoryRows(series,today){
    const start='2026-01-01',range=series.valueType==='range';
    if(series.scope!=='domestic'||!Array.isArray(series.observations))return [];
    const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
    const approved=/^https:\/\/(thitruongnongsan\.gov\.vn|moit\.gov\.vn|stc\.dongnai\.gov\.vn|www\.nso\.gov\.vn|thongkecantho\.nso\.gov\.vn|dongthap\.gov\.vn|stc\.angiang\.gov\.vn|datafiles\.nghean\.gov\.vn|kinhtexaydung\.gov\.vn|khuyennonghanoi\.gov\.vn|socongthuong\.daklak\.gov\.vn|chicucclcbpttt\.lamdong\.gov\.vn|trungtamtuvanquyhoach\.gov\.vn|bauham\.dongnai\.gov\.vn|portal\.vinhlong\.gov\.vn|mauson\.langson\.gov\.vn|www\.qdnd\.vn\/kinh-te\/tin-tuc|baovinhlong\.com\.vn\/kinh-te|vov\.vn\/thi-truong)\/|^https:\/\/vov\.gov\.vn\/nong-dan-dong-thap-trong-ot-|^https:\/\/congthuong\.vn\/gia-nong-san-|^https:\/\/thuongmaibiengioimiennui\.gov\.vn\/gia-hang-hoa\/2026\/(?:1|2|3|4)\/tinh-hinh-gia(?:-ca)?-(?:nong-san|nong-thuy-san|thuy-san|hai-san)-tai-tinh-ca-mau$|^https:\/\/baocantho\.com\.vn\/dao-quanh-thi-truong-a\d+\.html$|^https:\/\/(?:nongnghiep|giaca)\.nsvl\.com\.vn\/Info\.aspx\?id=\d{12,18}$/;
    const verifiedArticles=new Set([
      'https://baocantho.com.vn/dao-quanh-thi-truong-ngay-29-5-a205791.html',
      'https://baocantho.com.vn/dao-quanh-thi-truong-ngay-24-6-a207938.html',
      'https://baocantho.com.vn/dao-quanh-thi-truong-17-07-2026--a209902.html',
      'https://baocantho.com.vn/dao-quanh-thi-truong-ngay-19-9-a215738.html',
      'https://baocantho.com.vn/dao-quanh-thi-truong-20-6-2026--a207619.html',
      'https://baocantho.com.vn/dao-quanh-thi-truong-ngay-5-9-a214407.html',
      'https://baodongthap.vn/gia-mit-giam-manh-a247041.html',
      'https://vov.vn/thuong-tru-nhap/dong-thap-trai-mit-tang-gia-ky-luc-nha-vuon-phan-khoi-post1339703.vov',
      'https://cdn.thuvienphapluat.vn/uploads/tvpldatanew/phap-luat/tramydangtran/2026-12-26/PL-CV-11799.pdf#page=1',
      'https://www.qdnd.vn/quoc-te/doi-song/ban-tin-nong-san-hom-nay-27-9-gia-ca-phe-tang-nhe-ho-tieu-on-dinh-1058502',
      'https://www.vietnam.vn/gia-nhieu-loai-nong-san-giam-manh',
      'https://vov.vn/kinh-te/gia-dua-kho-giam-manh-nong-dan-vinh-long-gap-kho-post1312593.vov',
      "https://viennongnghiepthanhhoa.gov.vn/2026/08/29/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-8-2026/",
      "https://www.vietnam.vn/nong-dan-trong-chuoi-ky-vong-vu-cuoi-nam",
      "https://baodongthap.vn/mit-rot-gia-keo-dai-can-nang-cao-tieu-chuan-san-xuat-va-mo-rong-thi-truong-tieu-thu-a241200.html",
      "https://vnanet.vn/vi/anh/anh-thoi-su-trong-nuoc-1014/gia-ot-tang-nong-dan-dong-thap-thu-lai-kha-8885845.html"
]);
    return series.observations.filter(o=>validDate(o.date)&&o.date>=start&&o.date<=today&&(!o.periodStart||(validDate(o.periodStart)&&o.periodStart<=o.date))&&(approved.test(o.sourceUrl||'')||verifiedArticles.has(o.sourceUrl))&&(range?(Number.isFinite(o.low)&&Number.isFinite(o.high)&&o.low>0&&o.low<=o.high&&o.value===undefined):(Number.isFinite(o.value)&&o.value>0&&o.low===undefined&&o.high===undefined))).sort((a,b)=>a.date.localeCompare(b.date));
  }
  function officialPeriodLabel(o,frequency){
    if(o.periodLabel)return o.periodLabel;
    if(frequency==='monthly')return 'Tháng '+o.date.slice(5,7)+'/'+o.date.slice(0,4);
    return (o.periodStart?dateFmt(o.periodStart)+' – ':'')+dateFmt(o.date);
  }
  function quoteChange(rows,range){
    const previous=rows.at(-2),last=rows.at(-1);
    if(!previous)return {tone:'flat',label:'Chưa có kỳ trước'};
    const prev=range?[previous.low,previous.high]:[previous.value];
    const next=range?[last.low,last.high]:[last.value];
    const delta=next.map((n,i)=>n-prev[i]);
    if(delta.every(n=>n===0))return {tone:'flat',label:'Không đổi'};
    if(range&&(prev[0]!==prev[1]||next[0]!==next[1])){
      return {tone:'flat',label:'Trước '+fmt(prev[0],2)+' – '+fmt(prev[1],2)};
    }
    const pct=delta[0]/prev[0]*100;
    return {tone:pct>0?'rise':'fall',label:(pct>0?'▲ +':'▼ −')+fmt(Math.abs(pct),2)+'%'};
  }

  function renderQuoteBoard(series,today){
    const board=$('#domesticQuoteBoard'),host=$('#domesticOfficialHistory'),agri=$('#domesticAgriHistory');
    if(!board)return;
    const cards=[...host.querySelectorAll('.gold-chart-card')];
    const entries=series.map((s,i)=>({s,rows:s.observations,card:cards[i],range:s.valueType==='range'}));
    if(agri&&!agri.hidden){
      const s=agriPriceHistory.find(r=>r.productKey===agri.dataset.agriKey&&r.scope==='domestic'&&r.isRealtime===false&&r.priceType==='reference_range');
      const {rows}=agriHistoryPoints(s,today,true);
      if(rows.length)entries.push({s:{...s,sourceName:'Bảng Giá Nông Sản'},rows,card:agri,range:true});
    }
    entries.sort((a,b)=>b.rows.at(-1).date.localeCompare(a.rows.at(-1).date)||b.rows.length-a.rows.length);
    board.hidden=!entries.length;
    board.replaceChildren();
    if(board.hidden)return;
    const shortDate=d=>d.split('-').reverse().join('/');
    const newest=entries[0].rows.at(-1).date;
    board.innerHTML='<div class="quote-head"><h4>Giá gần nhất theo nguồn</h4><span>'+entries.length+' chuỗi giá</span></div>'+
      '<div class="quote-columns" aria-hidden="true"><span>Mặt hàng và nguồn</span><span>Giá và đơn vị</span><span>So với kỳ trước</span><span>Mốc ghi nhận</span></div>';
    entries.forEach(({s,rows,card,range},index)=>{
      const last=rows.at(-1),prev=rows.at(-2),change=quoteChange(rows,range);
      const value=range?fmt(last.low,2)+(last.low===last.high?'':' – '+fmt(last.high,2)):fmt(last.value,2);
      const row=document.createElement('button');
      row.type='button';row.className='quote-row';
      row.dataset.latest=String(newest===last.date);
      const name=s.name.split(' · giá theo bản tin')[0];
      const period=s.frequency?officialPeriodLabel(last,s.frequency):shortDate(last.date);
      const stamp=last.datePrecision==='period_chart_anchor'||s.frequency==='monthly'||s.frequency==='weekly'?period:shortDate(last.date);
      row.innerHTML='<span class="quote-name"><b>'+escapeHtml(name)+'</b><small>'+escapeHtml(s.sourceName)+'</small></span>'+
        '<span class="quote-value"><b>'+escapeHtml(value)+'</b><small>'+escapeHtml(s.unit)+'</small></span>'+
        '<span class="quote-change"><b class="'+change.tone+'">'+escapeHtml(change.label)+'</b><small>'+(prev?'So với '+shortDate(prev.date):'Một kỳ ghi nhận')+'</small></span>'+
        '<span class="quote-stamp" title="'+escapeHtml(period)+'"><b>'+escapeHtml(stamp)+'</b><small>'+rows.length+' mốc · Xem ↘</small></span>';
      card.tabIndex=-1;
      card.id=card===agri?'domesticAgriHistory':'quoteSeries'+index;
      row.setAttribute('aria-controls',card.id);
      row.addEventListener('click',()=>{
        card.focus({preventScroll:true});card.scrollIntoView({block:'start'});
      });
      board.append(row);
      const canvas=card.querySelector('canvas');
      const chart=canvas&&window.Chart?.getChart?.(canvas);
      if(!chart||rows.length<2)return;
      const toolbar=document.createElement('div');
      toolbar.className='quote-range';toolbar.setAttribute('role','group');
      toolbar.setAttribute('aria-label','Khoảng thời gian · '+s.name);
      toolbar.innerHTML='<span>Đến '+shortDate(last.date)+'</span>';
      for(const [days,label] of [[30,'30 ngày'],[90,'90 ngày'],[0,'Tất cả']]){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        button.setAttribute('aria-pressed',String(!days));
        button.addEventListener('click',()=>{
          const axis=chart.options.scales.x;
          if(days){
            const end=chart.data.labels.length-1-Math.round((Date.parse(today)-Date.parse(last.date))/86400000);
            axis.min=Math.max(0,end-days+1);axis.max=end;
          }else{axis.min=0;axis.max=chart.data.labels.length-1;}
          chart.update('none');
          toolbar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(button===b)));
        });
        toolbar.append(button);
      }
      card.querySelector('.gold-chart-canvas').before(toolbar);
    });
  }

  // Each bulletin carries its own prices. Never derive a missing price from the stated change.
  function energySeries(items,bulletins,mode,today){
    const result=[];
    const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d>='2026-01-01'&&d<=today&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
    const source=/^https:\/\/(?:www\.dms\.gov\.vn\/web\/guest\/tin-chi-tiet\/-\/chi-tiet\/gia-xang-dau-ky-dieu-hanh-ngay-|moit\.gov\.vn\/(?:tin-tuc|quan-ly-thi-truong|van-ban-phap-luat\/van-ban-phap-quy)\/|(?:(?:www2\.en|cms)\.)?baochinhphu\.vn\/|www\.qdnd\.vn\/kinh-te\/tin-tuc\/)[a-z0-9./-]+$/i;
    const fuel=[
      ['e5','moit-e5ron92','Xăng E5RON92'],
      ['e10','moit-e10ron95','Xăng E10RON95-III'],
      ['diesel','moit-diesel005s','Dầu điêzen 0,05S'],
      ['mazut','moit-mazut180','Dầu madút 180CST 3,5S'],
      ['ron95',null,'Xăng khoáng RON95-III'],
      ['kerosene',null,'Dầu hỏa']
    ];
    if(mode==='oil')for(const [key,id,label] of fuel){
      const unit=key==='mazut'?'VND/kg':'VND/lít';
      const points=new Map();
      function add(date,value,url,time,opening){
        if(!valid(date)||!Number.isSafeInteger(value)||value<=0||!source.test(url)||!(/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(time)))return;
        const day=date.split('-').reverse().join('/');
        const periodLabel=opening?day+' · mức áp dụng từ 15:00 ngày 31/12/2025':day+' · '+time+' (giờ Việt Nam)'+(date==='2026-12-31'&&time==='15:00'?' · đến trước 00:00 ngày 01/01/2027':'');
        points.set(date,{date,value,sourceUrl:url,periodLabel});
      }
      for(const r of bulletins)add(r.date,r[key],r.url,r.time,r.effectiveDate==='2025-12-31');
      const current=id&&items.find(r=>r.id===id&&r.scope==='domestic'&&r.priceType==='regulated_ceiling'&&r.unit===unit);
      if(current)for(const o of current.observations||[])add(o.date,o.value,o.source_url,o.effective_at?.slice(11,16),false);
      const observations=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
      if(observations.length)result.push({name:label+' · Việt Nam',unit,scope:'domestic',frequency:'official_adjustment',sourceName:'Giá tối đa theo kỳ điều hành',observations});
    }
    const ids=mode==='oil'?['eia-brent-spot','eia-wti-spot']:mode==='gas'?['eia-henry-hub-spot']:[];
    for(const id of ids){
      const s=items.find(r=>r.id===id&&r.scope==='global'&&r.priceType==='spot_daily'&&r.isRealtime===false);
      if(!s||s.unit!==(mode==='oil'?'USD/bbl':'USD/MMBtu'))continue;
      const url=s.historySourceUrl||s.sourceUrl;
      if(!/^https:\/\/www\.eia\.gov\/dnav\/(?:pet\/hist\/(?:rbrted|rwtcd)|ng\/hist\/rngwhhdD)\.htm$/.test(url))continue;
      const observations=(s.observations||[]).filter(o=>valid(o.date)&&Number.isFinite(o.value)&&o.value>0)
        .map(o=>({...o,sourceUrl:url})).sort((a,b)=>a.date.localeCompare(b.date));
      if(observations.length)result.push({name:'Quốc tế · '+s.name,unit:s.unit,scope:'global',frequency:'daily_observation',sourceName:'EIA · giá giao ngay theo ngày',observations});
    }
    return result;
  }

  function renderOfficialAgriHistory(){
    const host=$('#domesticOfficialHistory');if(!host)return;
    officialAgriCharts.forEach(c=>c.destroy());officialAgriCharts=[];
    const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10),start='2026-01-01';
    const series=host.dataset.energy?energySeries(state.commodities||[],fuelBulletins,host.dataset.energy,today):officialAgriHistory.filter(r=>r.productKey===host.dataset.agriKey).map(r=>({...r,observations:officialHistoryRows(r,today)})).filter(r=>r.observations.length);
    if(host.dataset.agriKey==='rubber'){
      for(const r of state.commodities||[]){
        if(![33392,33408].includes(r.id)||r.scope!=='domestic'||r.unit!=='USD/tấn'||!r.sourceUrl?.startsWith('https://dulieukinhte.com/du-lieu-dong/'))continue;
        const observations=(r.observations||[]).filter(o=>/^\d{4}-\d\d-01$/.test(o.date)&&o.date>=start&&o.date<=today&&Number.isFinite(o.value)&&o.value>0)
          .map(o=>({...o,sourceUrl:r.sourceUrl})).sort((a,b)=>a.date.localeCompare(b.date));
        if(observations.length)series.push({...r,frequency:'monthly',sourceName:r.source,observations});
      }
    }
    host.hidden=!series.length;if(host.hidden){host.replaceChildren();renderQuoteBoard([],today);return;}
    const price=(r,o)=>r.valueType==='range'?(o.low===o.high?fmt(o.low,0):fmt(o.low,0)+' – '+fmt(o.high,0)):fmt(o.value,r.scope==='global'||r.unit==='USD/tấn'?2:0);
    host.innerHTML=series.map(r=>{
      const last=r.observations.at(-1);
      return '<div class="gold-chart-card"><h4>'+escapeHtml(r.name)+'</h4><p><strong>'+escapeHtml(price(r,last)+' '+r.unit)+'</strong> · '+escapeHtml(officialPeriodLabel(last,r.frequency))+'</p><p class="small muted">'+escapeHtml(r.sourceName)+' · '+r.observations.length+' kỳ xác minh; nét đứt chỉ nối các mốc qua ngày thiếu, không phải giá những ngày thiếu. Không nội suy. '+(r.valueType==='range'?'Khoảng giá công bố, không phải giá bình quân. ':'')+(r.observations.some(o=>o.datePrecision==='period_chart_anchor')?'Mốc trên trục là ngày cuối biểu đồ bản tin; kỳ giá theo nhãn, không phải ngày giao dịch chính xác. ':'')+(['steel','cement','sand','stone','brick'].includes(r.productKey)?'Giá tham khảo theo địa phương và kỳ công bố/khảo sát, không phải giá giao dịch toàn quốc. ':'')+(r.conversionNote?escapeHtml(r.conversionNote)+' <a href="https://baovinhlong.com.vn/kinh-te/202408/gia-khoai-lang-tim-nhat-giam-59c0d60/" target="_blank" rel="noopener noreferrer">Đơn vị địa phương</a>. ':'')+(r.frequency==='bulletin'?'Mốc ngày đăng bản tin, không phải ngày giao dịch. ':'')+(r.scope==='global'?'Giá tham chiếu quốc tế, tách riêng khỏi giá trong nước. ':r.frequency==='official_adjustment'?'Mức tối đa công bố, không phải giá tại từng cửa hàng. ':'')+'Chuỗi độc lập với bảng giá trực tuyến.</p><div class="gold-chart-canvas"><canvas role="img" aria-label="'+escapeHtml(r.name)+'"></canvas></div><details><summary>Bảng số liệu và nguồn</summary><div class="table-scroll"><table><thead><tr><th>Kỳ quan sát</th><th>Giá ('+escapeHtml(r.unit)+')</th><th>Nguồn</th></tr></thead><tbody>'+r.observations.slice().reverse().map(o=>'<tr><td>'+escapeHtml(officialPeriodLabel(o,r.frequency))+'</td><td>'+escapeHtml(price(r,o))+'</td><td><a href="'+escapeHtml(o.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Bản tin gốc</a></td></tr>').join('')+'</tbody></table></div></details></div>';
    }).join('');
    if(typeof Chart==='undefined'){renderQuoteBoard(series,today);return;}
    const dates=[];for(let day=start;day<=today;day=goldDayOffset(day,1))dates.push(day);
    [...host.querySelectorAll('canvas')].forEach((canvas,i)=>{
      const r=series[i],values=new Map(r.observations.map(o=>[o.date,o]));
      const ds=(key,label,color)=>({label,data:dates.map(d=>values.get(d)?.[key]??null),borderColor:color,backgroundColor:color,pointRadius:4,...commodityObservationLine()});
      const datasets=r.valueType==='range'?[ds('low','Biên dưới','#2563a6'),ds('high','Biên trên','#c62828')]:[ds('value',r.name,'#2563a6')];
      officialAgriCharts.push(new Chart(canvas,{type:'line',data:{labels:dates.map(dateFmt),datasets},options:{responsive:true,maintainAspectRatio:false,plugins:{tooltip:{callbacks:{title:items=>{const o=values.get(dates[items[0]?.dataIndex]);return o?officialPeriodLabel(o,r.frequency):'';}}}},scales:{x:{title:{display:true,text:'Ngày/tháng/năm (mốc kỳ)'}},y:{title:{display:true,text:r.unit}}}}}));
    });
    renderQuoteBoard(series,today);
  }

  function benchmarkGroup(row){
    const id=row.id.replace('wb-monthly-','');
    if(id==='gold')return 'gold';
    if(row.group!=='agriculture')return row.group;
    if(/^(banana-|orange$)/.test(id))return 'fruit';
    if(/^(maize$|wheat-|rice-|soy|palmoil$|palmkernel$|coconutoil$|groundnut|fishmeal$|sugar)/.test(id))return 'food';
    return 'agriculture';
  }
  function benchmarkTimeline(row,today){
    const obs=(row.observations||[]).filter(o=>o.date>='2026-01-01'&&o.date<=today&&Number.isFinite(o.value)&&o.value>0).sort((a,b)=>a.date.localeCompare(b.date));
    const count=(Number(today.slice(0,4))-2026)*12+Number(today.slice(5,7));
    const months=Array.from({length:count},(_,i)=>new Date(Date.UTC(2026,i,1)).toISOString().slice(0,7));
    return {obs,months};
  }
  function renderBenchmarkHistory(){
    const host=$('#domesticBenchmarkHistory'),select=$('#domesticBenchmarkSelect'),data=$('#domesticBenchmarkData');
    if(!host||!select||!data)return;
    const rows=state.commodities.filter(r=>typeof r.id==='string'&&r.id.startsWith('wb-monthly-')&&r.scope==='global'&&r.priceType==='monthly_average'&&r.isRealtime===false&&benchmarkGroup(r)===host.dataset.group);
    if(benchmarkHistoryChart){benchmarkHistoryChart.destroy();benchmarkHistoryChart=null;}
    host.hidden=!rows.length;if(host.hidden)return;
    const chosen=select.value;select.replaceChildren();rows.forEach(r=>{const op=document.createElement('option');op.value=r.id;op.textContent=r.name;select.append(op);});
    select.value=rows.some(r=>r.id===chosen)?chosen:rows[0].id;
    const row=rows.find(r=>r.id===select.value);
    const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const {obs,months}=benchmarkTimeline(row,today);
    const map=new Map(obs.map(o=>[o.date.slice(0,7),o.value]));
    data.innerHTML='<p class="small muted">'+obs.length+' kỳ bình quân tháng · World Bank Pink Sheet · không phải giá thu mua nội địa; tháng chưa công bố để trống.</p><div class="gold-chart-canvas"><canvas role="img" aria-label="'+escapeHtml(row.name)+'"></canvas></div><details><summary>Bảng số liệu và nguồn</summary><div class="table-scroll"><table><thead><tr><th>Tháng/năm</th><th>Giá ('+escapeHtml(row.unit)+')</th><th>Nguồn</th></tr></thead><tbody>'+obs.slice().reverse().map(o=>'<tr><td>'+escapeHtml(o.date.slice(5,7)+'/'+o.date.slice(0,4))+'</td><td>'+fmt(o.value,3)+'</td><td><a href="'+escapeHtml(o.sourceUrl?.startsWith('https://thedocs.worldbank.org/')?o.sourceUrl:row.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Bản công bố</a></td></tr>').join('')+'</tbody></table></div></details>';
    const canvas=data.querySelector('canvas');if(canvas&&typeof Chart!=='undefined')benchmarkHistoryChart=new Chart(canvas,{type:'line',data:{labels:months.map(m=>m.slice(5,7)+'/'+m.slice(0,4)),datasets:[{label:row.name,data:months.map(m=>map.get(m)??null),borderColor:'#2563a6',backgroundColor:'#2563a6',pointRadius:3,spanGaps:false}]},options:{responsive:true,maintainAspectRatio:false,scales:{x:{title:{display:true,text:'Tháng/năm'}},y:{title:{display:true,text:row.unit}}}}});
  }

  function setupDomesticCommodityCategories(){
    const host=document.querySelector('#hang-hoa .domestic-category-browser');
    if(!host)return;
    const buttons=[...host.querySelectorAll('[data-domestic-category]')],products=$('#domesticProductButtons'),frame=$('#domesticCommodityFrame'),title=$('#domesticCategoryTitle'),source=$('#domesticProductSource'),links=$('#domesticCategoryLinks'),note=$('#domesticCategoryNote'),ref=$('#domesticFoodReference'),retail=$('#domesticShrimpRetail'),retailFrame=$('#domesticShrimpRetailFrame'),sourceNote=$('#domesticProductScope');
    if(!products||!frame||!title||!source||!links||!note||!ref||!retail||!retailFrame||!sourceNote)return;
    let group=DOMESTIC_COMMODITY_GROUPS[0];
    function selectProduct(index){
      const item=group.items[index];if(!item)return;
      [...products.querySelectorAll('button')].forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      const agri=$('#domesticAgriHistory');
      if(agri){agri.hidden=!item.agriKey;agri.dataset.agriKey=item.agriKey||'';agri.dataset.agriUrl=item.agriUrl||'';renderAgriPriceHistory();}
      const official=$('#domesticOfficialHistory');if(official){official.dataset.energy=group.id==='energy'?(item.embed?'oil':item.retailMode==='lng'?'gas':''):'';official.dataset.agriKey=item.officialKey||item.agriKey||'';renderOfficialAgriHistory();}
      const market=$('#dailyRetailMarket');
      market.hidden=!item.retailMode;
      if(item.retailMode){market.dataset.mode=item.retailMode;renderDailyRetailMarket();}
      frame.hidden=!item.embed;
      ref.hidden=!item.referenceId;
      source.parentElement.hidden=Boolean(item.retailMode||(item.agriKey&&!item.embed&&!item.referenceId));
      if(item.embed){
        if(frame.getAttribute('src')!==item.embed)frame.src=item.embed;
        frame.title=item.label+' – bảng giá Việt Nam';
      }else{
        frame.removeAttribute('src');
        if(item.referenceId){ref.dataset.referenceId=item.referenceId;renderDomesticFoodReference();}
      }
      retail.hidden=!item.retailReference;
      if(item.retailReference&&!retailFrame.hasAttribute('src')){
        retailFrame.src=retailFrame.dataset.src;
      }
      source.href=item.source;
      source.textContent=item.label+(item.referenceId?' – giá thế giới trực tuyến tại nguồn':item.embed?' – Thị Trường Hàng Hóa':item.officialKey?' – nguồn công bố':' – Bảng Giá Nông Sản');
      sourceNote.textContent=item.referenceId?'Mở bảng giá thế giới gốc; không phải giá tại Việt Nam.':item.officialKey&&!item.embed?'Mở nguồn công bố; các kỳ đã xác minh nằm trong biểu đồ, không phải giá trực tuyến.':'Ngày và đơn vị theo bảng nguồn; không nội suy khi thiếu giá.';
    }
    function selectGroup(id){
      const next=DOMESTIC_COMMODITY_GROUPS.find(g=>g.id===id);if(!next)return;group=next;
      buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.domesticCategory===id)));
      title.textContent=group.name;products.replaceChildren();products.hidden=id==='gold';
      group.items.forEach((item,i)=>{
        const button=document.createElement('button');button.type='button';
        button.dataset.domesticProduct=String(i);button.textContent='Giá '+item.label;
        button.setAttribute('aria-pressed','false');button.setAttribute('aria-controls','domesticCommodityFrame domesticFoodReference domesticShrimpRetail dailyRetailMarket domesticAgriHistory domesticOfficialHistory');
        button.addEventListener('click',()=>selectProduct(i));products.append(button);
      });
      links.replaceChildren();
      group.links.forEach(([label,url])=>{const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label+' ↗';links.append(a);});
      links.hidden=!group.links.length;
      note.textContent=id==='metals'?'Thép hiển thị khi nguồn có giá; vàng, bạc và phế liệu mở bảng nguồn riêng. Không dùng giá thế giới thay giá Việt Nam.':id==='materials'?'Giá vật liệu có thể theo tháng hoặc địa phương. Hóa chất hiện có phân bón; không tự tạo giá hóa chất công nghiệp.':id==='energy'?'Giá bán theo địa phương và kỳ điều hành; xem thêm bảng giá điều hành chính thức bên dưới.':id==='meat-seafood'?'Tôm tại ao và tôm bán tại chợ là hai loại giá khác nhau.':id==='fruit'?'Trái cây bán lẻ và giá tham khảo theo từng sản phẩm; giá thu mua sầu riêng ở tab Nông sản.':id==='food'?'Lúa gạo, rau củ và khoai lang: bảng giá Việt Nam. Đậu nành và ngô: nguồn nội địa bổ sung và tham chiếu quốc tế được ghi nhãn riêng.':'Chọn mặt hàng để xem giá thu mua theo khu vực, quy cách và ngày công bố.';
      if(id==='gold')note.textContent='Giá mua, bán trong nước và giá vàng giao ngay quốc tế theo thời điểm nguồn công bố.';
      const benchmark=$('#domesticBenchmarkHistory');if(benchmark){benchmark.dataset.group=id;benchmark.open=false;renderBenchmarkHistory();}
      selectProduct(0);
    }
    buttons.forEach(button=>button.addEventListener('click',()=>selectGroup(button.dataset.domesticCategory)));
    const benchmarkSelect=$('#domesticBenchmarkSelect');if(benchmarkSelect)benchmarkSelect.addEventListener('change',renderBenchmarkHistory);
    selectGroup(group.id);
  }

  function setupOnlineQuotes(){
    for(const [id,symbolsGroups] of Object.entries(ONLINE_QUOTE_GROUPS)){
      const host=document.getElementById(id),status=document.getElementById(id+'Status');
      if(!host||!status)continue;
      let started=false;
      const mount=()=>{
        if(started)return;started=true;
        const root=document.createElement('div');root.className='tradingview-widget-container';root.style.height='100%';
        const body=document.createElement('div');body.className='tradingview-widget-container__widget';root.append(body);
        const branding=document.createElement('div');branding.className='tradingview-widget-copyright';
        const link=document.createElement('a');link.href='https://www.tradingview.com/markets/';link.target='_blank';link.rel='noopener nofollow';link.textContent='Market data by TradingView';branding.append(link);root.append(branding);
        const script=document.createElement('script');script.type='text/javascript';script.src='https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js';script.async=true;
        script.textContent=JSON.stringify({title:'Forex',width:'100%',height:'320',locale:'vi',showSymbolLogo:true,colorTheme:'light',symbolsGroups});
        script.onload=()=>{status.textContent='Đã tải mã nhúng · xem dữ liệu và độ trễ';status.className='status-pill neutral';};
        script.onerror=()=>{status.textContent='Nguồn tạm lỗi · mở nguồn gốc';status.className='status-pill warning';};
        status.textContent='Đang kết nối nguồn';
        root.append(script);host.append(root);
      };
      if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();mount();}},{rootMargin:'150px'});observer.observe(host);}
      else mount();
    }
  }
  // END online provider quotes



  function setupReportQueue() {
    const form = $('#reportQueueForm');
    const body = $('#reportQueueBody');
    const summary = $('#queueSummary');
    const notice = $('#queueNotice');
    const jobs = [];
    const existingSymbols = new Set(['MBB','ACB','FPT','SHB','TCX','HCM','VND','SHS','NLG','BSR','TCB','VHM']);
    const reportLabel = value => ({consolidated:'Hợp nhất',separate:'Riêng lẻ',both:'Cả hai'}[value] || value);
    const render = () => {
      if (summary) summary.textContent = jobs.length + ' yêu cầu mới trong phiên';
      if (!body) return;
      if (!jobs.length) { body.innerHTML = '<tr><td colspan="4">Chưa có yêu cầu mới trong phiên này. Danh sách chính thức nằm trong config/report-queue.json.</td></tr>'; return; }
      body.innerHTML = jobs.map(job => '<tr><td><strong>'+escapeHtml(job.symbol)+'</strong>'+(job.company?'<br><small>'+escapeHtml(job.company)+'</small>':'')+'</td><td>Từ '+job.startYear+' · '+escapeHtml(reportLabel(job.reportType))+'</td><td><span class="status-pill neutral">queued · chờ đưa vào repository</span></td><td>'+escapeHtml(dateFmt(job.createdAt))+'</td></tr>').join('');
    };
    form?.addEventListener('submit', event => {
      event.preventDefault();
      const symbol = ($('#queueSymbol')?.value || '').trim().toUpperCase();
      const company = ($('#queueCompany')?.value || '').trim();
      const startYear = Number($('#queueStartYear')?.value || 2025);
      const reportType = $('#queueReportType')?.value || 'consolidated';
      if (!/^[A-Z0-9]{3,10}$/.test(symbol)) { if(notice) notice.textContent = 'Mã không hợp lệ. Dùng 3–10 chữ cái hoặc chữ số.'; return; }
      if (jobs.some(job => job.symbol === symbol && job.startYear === startYear && job.reportType === reportType)) { if(notice) notice.textContent = 'Yêu cầu tương tự đã có trong danh sách phiên này.'; return; }
      const now = new Date().toISOString();
      jobs.push({id:'fin-'+symbol.toLowerCase()+'-'+Date.now(),symbol,company,startYear,reportType,status:'queued',createdAt:now,attempts:0,lastError:null,sourceCandidates:[],downloadedFiles:[],verifiedPeriods:[]});
      existingSymbols.add(symbol);
      render();
      if(notice) notice.textContent = 'Đã tạo yêu cầu trong trình duyệt. Tải JSON rồi ghép vào config/report-queue.json để đưa vào hàng chờ tự động.';
      form.reset();
      if ($('#queueStartYear')) $('#queueStartYear').value = '2025';
    });
    $('#downloadQueue')?.addEventListener('click', () => {
      if (!jobs.length) { if(notice) notice.textContent = 'Chưa có yêu cầu mới để xuất.'; return; }
      const payload = {schemaVersion:1,updatedAt:new Date().toISOString(),jobs};
      const blob = new Blob([JSON.stringify(payload,null,2)+'\\n'],{type:'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'report-queue-additions.json'; link.click();
      URL.revokeObjectURL(url);
      if(notice) notice.textContent = 'Đã xuất tệp JSON. Ghép các mục jobs vào config/report-queue.json rồi commit lên GitHub.';
    });
    render();
  }

  // BEGIN daily stock valuation — a separate verified session, never a quarterly row.
  function deriveDailyStockMetrics(symbol, quote, rows, event, today) {
    const result = { price:null, date:null, stale:false, cap:null, pb:null, eps:null, pe:null, period:null, event:null, scope:null, pbBasis:null };
    const positive = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
    const validDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
    if (!quote || quote.symbol!==symbol || !validDay(quote.date) || !validDay(today) || quote.date>today ||
      !Number.isInteger(quote.close_vnd) || !positive(quote.close_vnd) || quote.close_vnd>10000000 ||
      quote.unit!=='VND/cp' || quote.kind!=='unadjusted_close' || quote.verification!=='two_source_match' ||
      ![1,2,3,4,5].includes(new Date(quote.date).getUTCDay()) ||
      !Array.isArray(quote.sources) || !['vndirect','cafef'].every(p=>quote.sources.some(s=>s.provider===p && s.close_vnd===quote.close_vnd && /^[a-f0-9]{64}$/.test(s.sha256||'') &&
        (p==='vndirect'?/^https:\/\/api-finfo\.vndirect\.com\.vn\//:/^https:\/\/(www\.)?cafef\.vn\//).test(s.url||'')))) return result;
    result.price=quote.close_vnd; result.date=quote.date;
    result.stale=(Date.parse(today)-Date.parse(quote.date))/86400000>7;
    const numberPeriod = p => /^\d{4}-Q[1-4]$/.test(p||'') ? Number(p.slice(0,4))*4+Number(p.slice(-1))-1 : -1;
    const safeRows=rows.filter(r=>r && r.symbol===symbol && numberPeriod(r.period)>=0 &&
      r.source_validation?.source_scope_verified!==false && r.source_validation?.scope_validation_required!==true &&
      !/unverified|manual_review_required|auto_pending_extraction/i.test(r.verification_status||''));
    const latest=safeRows.slice().sort((a,b)=>numberPeriod(b.period)-numberPeriod(a.period)).find(r=>r.source_validation?.pb_basis && positive(r.pb));
    if (!latest) return result;
    result.period=latest.period;
    const basis=latest.source_validation?.pb_basis;
    result.scope=basis.scope || 'consolidated';
    result.pbBasis=basis.basis_type||'standard';
    const shares=basis?.ordinary_shares_outstanding;
    const sharesVerified=Number.isSafeInteger(shares) && shares>0 && shares===latest.shares_outstanding;
    if (sharesVerified && positive(latest.market_cap)) result.cap=result.price*shares/1e6;
    let bvps=latest.bvps;
    if (basis.basis_type==='ordinary_book_capital_less_reported_preferred_contribution') bvps=latest.bvps_common_book_vnd;
    if (basis.basis_type==='reported_accounting_shares_capital_recognition_pending') bvps=latest.bvps_accounting_capital_vnd ?? latest.bvps;
    if (sharesVerified && positive(bvps) && positive(latest.pb)) result.pb=result.price/bvps;
    if (sharesVerified && event?.symbol===symbol && event.report_period===latest.period &&
      validDay(event.event_date) && event.event_date<=quote.date &&
      event.verification==='issuer_confirmed_allocation_registration_unverified' &&
      event.before_shares===shares && Number.isSafeInteger(event.allocated_shares) && event.allocated_shares>0 &&
      Number.isSafeInteger(event.after_shares) && event.after_shares===shares+event.allocated_shares &&
      /^https:\/\/staticfile\.hsx\.vn\//.test(event.source_url||'')) {
      result.cap=result.price*event.after_shares/1e6;result.event=event;
    }
    // TTM reference, not statutory EPS: four discrete quarters / latest reported shares.
    if (sharesVerified && !basis.pending_capital_recognition && !positive(basis.preferred_shares)) {
      let sum=0,complete=true;
      for (let i=0;i<4;i++) {
        const candidates=safeRows.filter(r=>numberPeriod(r.period)===numberPeriod(latest.period)-i);
        const r=candidates[0];
        const units=String(r?.unit||'').toLowerCase().trim();
        const factor=/^(triệu vnd|million vnd|triệu đồng)$/.test(units)?1e6:/^(tỷ vnd|billion vnd|tỷ đồng)$/.test(units)?1e9:/^(vnd|đồng)$/.test(units)?1:null;
        const rb=r?.source_validation?.pb_basis;
        const allowNet=rb?.nci_applicable===false || rb?.nci_million_vnd===0;
        const parent=typeof r?.net_profit_attributable==='number';
        const key=parent?'net_profit_attributable':'net_profit';
        const profit=parent?r.net_profit_attributable:allowNet?r?.net_profit:null;
        if (candidates.length!==1 || !factor || typeof profit!=='number' || !Number.isFinite(profit) ||
          !/verified|reconciled|crosschecked|exact_vnd|issuer_signed/.test(r.verification_status||'') ||
          /pending|unverified|manual_review_required/.test(r.verification_status||'') ||
          r.financial_line_items_rejected_fields?.includes(key)) {complete=false;break;}
        sum+=profit*factor;
      }
      if (complete) {result.eps=sum/shares; if(result.eps>0)result.pe=result.price/result.eps;}
    }
    return result;
  }
  // END daily stock valuation

  function setupFinancials() {
    const symbolSelect = $('#stockSymbol');
    const yearSelect = $('#stockYear');
    const loadButton = $('#loadStock');
    const stateBox = $('#stockState');
    const tableWrap = $('#stockTableWrap');
    const tableBody = $('#stockTableBody');
    const status = $('#stockSourceStatus');
    const loadSummary = $('#stockSyncSummary');
    const symbols = ['MBB','ACB','FPT','SHB','TCX','HCM','VND','SHS','NLG','BSR','TCB','VHM','TPB','VPB','STB','VCB','CTG','BID','VCI','VCK','VIX','SSI','VDS','KDH','NVL','HHV','DPG','GAS','PLX','IDC','KBC','GEG'];
    const industryBySymbol = { MBB:'banking', ACB:'banking', SHB:'banking', TCB:'banking', TPB:'banking', VPB:'banking', STB:'banking', VCB:'banking', CTG:'banking', BID:'banking', FPT:'technology', HCM:'securities', VND:'securities', SHS:'securities', TCX:'securities', VCI:'securities', VCK:'securities', VIX:'securities', SSI:'securities', VDS:'securities', NLG:'real_estate', VHM:'real_estate', KDH:'real_estate', NVL:'real_estate', IDC:'real_estate', KBC:'real_estate', BSR:'oil_gas', GAS:'oil_gas', PLX:'oil_gas', GEG:'energy', HHV:'construction', DPG:'construction' };
    const industryLabels = { banking:'Ngân hàng', securities:'Chứng khoán', real_estate:'Bất động sản & khu công nghiệp', technology:'Công nghệ', oil_gas:'Dầu khí', energy:'Năng lượng', construction:'Xây dựng & hạ tầng' };
    const industryFor = ticker => industryBySymbol[ticker] || 'other';
    const revenueLabelFor = ticker => {
      const industry = industryFor(String(ticker || '').toUpperCase());
      return industry === 'banking' ? 'Tổng thu nhập hoạt động'
        : industry === 'securities' ? 'Doanh thu hoạt động'
        : 'Doanh thu thuần';
    };
    const snapshots = new Map();
    let dailyQuoteSnapshot = null;
    let dailyQuoteLoading = false;
    const charts = {};
    let isLoading = false;

    const numberOrDash = value => {
      if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return '—';
      return fmt(value, 2);
    };
    const validPeriod = value => /^\d{4}-Q[1-4]$/.test(String(value || ''));
    const validNumber = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
    const periodLabel = value => String(value || '').replace('-Q', ' · Quý ');
    const fieldMeta = {
      revenue: { label: 'Doanh thu', unit: 'theo snapshot' },
      pb: { label: 'P/B', unit: 'lần' },
      pretax_profit: { label: 'Lợi nhuận trước thuế', unit: 'theo snapshot' },
      net_profit: { label: 'Lợi nhuận sau thuế', unit: 'theo snapshot' },
      total_assets: { label: 'Tổng tài sản', unit: 'theo snapshot' },
      total_liabilities: { label: 'Nợ phải trả', unit: 'theo snapshot' },
      equity: { label: 'Vốn chủ sở hữu', unit: 'theo snapshot' },
      roa: { label: 'ROA', unit: '%' },
      roe: { label: 'ROE', unit: '%' }
    };
    const setEmpty = (title, message) => {
      if (tableWrap) tableWrap.classList.add('hidden');
      if (stateBox) {
        stateBox.classList.remove('hidden');
        const heading = $('h3', stateBox);
        const paragraph = $('p', stateBox);
        if (heading) heading.textContent = title;
        if (paragraph) paragraph.textContent = message;
      }
      if (tableBody) tableBody.innerHTML = '';
    };
    // Scope-blocked/unconfirmed reports may retain source OCR values for audit, but
    // never let those values enter public charts, comparisons, overview KPIs, or tables.
    const scopeUnverifiedMetricField = /^(?:revenue|cost_of_goods_sold|gross_profit|financial_income|financial_expense|interest_expense|share_of_profit_in_associates|selling_expense|admin_expense|operating_profit|other_income|other_expense|other_profit|income_tax(?:_current|_deferred)?|pretax_profit|net_profit(?:_attributable)?|total_assets|total_liabilities|equity|roa|roe|pb|pe|eps|price|market_cap|enterprise_value|ev_ebitda|current_assets|non_current_assets|short_term_.*|current_liabilities|long_term_liabilities|fixed_assets|inventory|cash(?:_.*)?|retained_earnings|capital_expenditure(?:_ytd)?|dividends_paid(?:_ytd)?|operating_cash_flow(?:_ytd)?|investing_cash_flow(?:_ytd)?|financing_cash_flow(?:_ytd)?|foreign_exchange_effect(?:_ytd)?|exchange_rate_effect_on_cash(?:_ytd)?|net_cash_change(?:_ytd)?|bank_.*|broker_.*|investment_property_disposal_gain|non_controlling_interest_profit)$/i;
    const hasUnverifiedReportScope = item => {
      const scopeNote = String(item?.source_validation?.report_scope_note || item?.source_validation?.scope_validation_note || '').toLowerCase();
      const reportLabel = String(item?.report_type || '').toLowerCase();
      const scopeNotEstablished =
        /no scope has been inferred|không ghi nhãn.{0,100}(hợp nhất|riêng lẻ)|chưa xác nhận.{0,100}(hợp nhất|riêng lẻ)/i.test(scopeNote) ||
        /phạm vi hợp nhất chưa xác nhận|chưa xác nhận là hợp nhất|không xác nhận được phạm vi/i.test(reportLabel);
      return item?.source_validation?.scope_validation_required === true ||
        item?.source_validation?.manual_review_blocking_automatic_extraction === true ||
        scopeNotEstablished;
    };
    const rowsFor = ticker => {
      const snapshot = snapshots.get(ticker);
      return (snapshot?.items || []).filter(item => item && validPeriod(item.period) && item.period >= '2025-Q1').map(item => {
        const rawVerification = String(item?.verification_status || '').toLowerCase();
        const rawCoreStatus = String(item?.core_financial_extraction_status || '').toLowerCase();
        const blockForManualExtraction = rawVerification === 'manual_review_required_pending_extraction' ||
          rawCoreStatus === 'manual_review_required_pending_extraction';
        const scopeBlocked = hasUnverifiedReportScope(item);
        const rejectedDetailFields = new Set(
          Array.isArray(item?.financial_line_items_rejected_fields)
            ? item.financial_line_items_rejected_fields.map(String)
            : []
        );

        // Rejected source fields must stay hidden even when the period is not
        // globally marked for manual extraction. Some older snapshots retain
        // the rejected OCR candidate as a numeric top-level value.
        if (!scopeBlocked && !blockForManualExtraction) {
          const hasRejectedNumericMetric = Object.keys(item).some(key =>
            scopeUnverifiedMetricField.test(key) &&
            rejectedDetailFields.has(key) &&
            validNumber(item[key])
          );
          if (!hasRejectedNumericMetric) return item;
          const safe = { ...item };
          Object.keys(safe).forEach(key => {
            if (scopeUnverifiedMetricField.test(key) &&
                rejectedDetailFields.has(key) &&
                validNumber(safe[key])) safe[key] = null;
          });
          return safe;
        }

        const safe = { ...item };
        const manuallyVerifiedFields = new Set(
          Array.isArray(item?.financial_line_items_manually_verified_fields)
            ? item.financial_line_items_manually_verified_fields.map(String)
            : []
        );
        const explicitCorrectionFields = new Set(
          Object.entries(item?.financial_line_items_value_corrections || {})
            .filter(([key, correction]) => {
              const currentValue = item?.[key];
              const correctedValue = correction?.new_value;
              return validNumber(currentValue) &&
                validNumber(correctedValue) &&
                Number(currentValue) === Number(correctedValue) &&
                Boolean(String(correction?.reason || '').trim());
            })
            .map(([key]) => key)
        );
        const extractedDetailFields = new Set(
          Array.isArray(item?.financial_line_items_extracted_fields)
            ? item.financial_line_items_extracted_fields.map(String)
            : []
        );
        // Core statement extraction and detailed line-item extraction are tracked
        // independently. Preserve explicitly extracted core fields when a row is
        // held for manual review; otherwise the detail allow-list can accidentally
        // blank assets, liabilities, equity, revenue, profit, EPS, etc. even though
        // those values were already extracted and reconciled from the source PDF.
        const extractedCoreFields = new Set(
          Array.isArray(item?.core_financial_extracted_fields)
            ? item.core_financial_extracted_fields.map(String)
            : []
        );
        Object.keys(safe).forEach(key => {
          if (!scopeUnverifiedMetricField.test(key) || !validNumber(safe[key])) return;
          if (rejectedDetailFields.has(key)) {
            safe[key] = null;
            return;
          }
          // An unconfirmed consolidation/reporting scope remains a hard block.
          // For a known-scope report awaiting visual review, retain values that
          // the VietstockFinance PDF extractor explicitly matched to statement
          // rows, except fields marked rejected. These candidates remain clearly
          // labelled for review; only manual verification/corrections are
          // described as verified in the notes. This lets the income/cash-flow
          // tabs show source-extracted data without inventing missing values.
          const sourceExtractedAndNotRejected =
            (extractedDetailFields.has(key) || extractedCoreFields.has(key)) &&
            !rejectedDetailFields.has(key);
          if (!scopeBlocked && (
            manuallyVerifiedFields.has(key) ||
            explicitCorrectionFields.has(key) ||
            sourceExtractedAndNotRejected
          )) return;
          safe[key] = null;
        });
        if (scopeBlocked) {
          safe.report_type = 'BCTC quý ' + ticker + ' ' + safe.period + ' (phạm vi hợp nhất chưa xác nhận; số liệu tạm ẩn)';
          safe.verification_status_note = String(item?.source_validation?.manual_review_reason || 'Phạm vi báo cáo chưa được VietstockFinance xác nhận là hợp nhất.') + ' Các số liệu chưa xác minh không hiển thị.';
        } else {
          safe.report_type = String(item.report_type || ('BCTC quý ' + ticker + ' ' + safe.period)) + ' (chờ trích xuất/xác minh; trường đã điều chỉnh vẫn hiển thị kèm cảnh báo rà soát)';
          safe.verification_status_note = String(item?.verification_status_note || 'Kỳ này cần rà soát thủ công. Chỉ trường được đánh dấu kiểm chứng hoặc có bản ghi điều chỉnh kèm lý do mới còn hiển thị; trường chưa xác minh khác được để trống.');
        }
        safe.verification_status = 'manual_review_required_pending_extraction';
        safe.core_financial_extraction_status = 'manual_review_required_pending_extraction';
        safe.financial_line_items_status = 'manual_review_required';
        return safe;
      }).slice().sort((a,b)=>a.period.localeCompare(b.period));
    };
    const hasNumericFinancialData = item => ['revenue','pretax_profit','net_profit','total_assets','total_liabilities','equity','roa','roe','pb'].some(field => validNumber(item?.[field]));
    const hasCoreFinancialData = item => ['pretax_profit','net_profit','total_assets','total_liabilities','equity','roa','roe','pb'].some(field => validNumber(item?.[field]));
    const verificationBadge = item => {
      const detailStatus = String(item?.financial_line_items_status || '').toLowerCase();
      if (detailStatus.includes('pending_visual_review')) return { label: 'Chờ rà soát chỉ tiêu chi tiết', kind: 'review' };
      const raw = String(item?.verification_status || '').toLowerCase();
      if (raw === 'auto_pending_extraction') return { label: 'Chờ trích xuất', kind: 'pending' };
      if (raw === 'manual_review_required_pending_extraction') return { label: 'Cần rà soát PDF thủ công', kind: 'review' };
      if (raw.includes('pending_visual_review') || raw === 'auto_extracted_pending_visual_review') return { label: 'Chờ rà soát PDF', kind: 'review' };
      if (raw.includes('manual_visual')) return { label: 'Đã kiểm tra PDF', kind: 'ready' };
      if (raw.includes('derived')) return { label: 'Đối chiếu từ lũy kế', kind: 'review' };
      if (raw.includes('ocr')) return { label: 'Đã đối chiếu OCR', kind: 'review' };
      if (raw.includes('verified') || raw.includes('reconciled')) return { label: 'Đã đối chiếu nguồn', kind: 'ready' };
      return hasNumericFinancialData(item)
        ? { label: 'Có số liệu · cần rà soát', kind: 'review' }
        : { label: 'Chờ dữ liệu', kind: 'pending' };
    };
    const allPeriods = () => [...new Set(symbols.flatMap(ticker => rowsForBasis(ticker).filter(hasNumericFinancialData).map(item => item.period)))].sort();

    function populateYearOptions() {
      if (!yearSelect) return;
      const knownYears = symbols.flatMap(ticker => rowsFor(ticker).filter(item => Number(item.period.slice(0, 4)) >= 2025).map(item => Number(item.period.slice(0, 4)))).filter(Number.isFinite);
      const currentYear = new Date().getFullYear();
      const priorYear = Number(yearSelect.value) || currentYear;
      const maxYear = Math.max(2025, currentYear, ...knownYears);
      const years = [];
      for (let year = 2025; year <= maxYear; year++) years.push(year);
      yearSelect.innerHTML = years.map(year => '<option value="' + year + '">' + year + '</option>').join('');
      const newestYear = knownYears.length ? Math.max(...knownYears) : currentYear;
      yearSelect.value = String(newestYear > priorYear ? newestYear : (years.includes(priorYear) ? priorYear : maxYear));
    }

    // Enriched snapshots can be processed after their original download time. Use
    // processing/reconciliation timestamps first so a newer extraction is not hidden
    // by an older or stale Hostinger copy with a later fetchedAt value.
    function snapshotProcessingTimestamp(snapshot) {
      const timestamps = [];
      const add = value => {
        if (!value) return;
        const parsed = Date.parse(String(value));
        if (Number.isFinite(parsed)) timestamps.push(parsed);
      };
      add(snapshot?.processedAt);
      add(snapshot?.dataUpdatedAt);
      for (const item of Array.isArray(snapshot?.items) ? snapshot.items : []) {
        if (!item || typeof item !== 'object') continue;
        add(item.financial_line_items_schema_updated_at);
        add(item.financial_line_items_updated_at);
        add(item.core_financial_extraction_updated_at);
        add(item.source_validation?.reviewed_at);
        add(item.visual_review?.checked_at);
      }
      return timestamps.length ? Math.max(...timestamps) : 0;
    }

    async function fetchLatestFinancialSnapshot(ticker) {
      const filename = 'financials-' + ticker + '.json';
      const cacheKey = Date.now().toString(36);
      const encoded = encodeURIComponent(filename);
      const candidates = [
        {
          label: 'website',
          url: 'data/' + encoded + '?v=' + cacheKey,
          timeoutMs: 8000
        },
        {
          label: 'GitHub Raw fallback',
          url: DATA_FALLBACK_BASE + encoded + '?v=' + cacheKey,
          timeoutMs: 8000
        },
        {
          label: 'GitHub CDN fallback',
          url: DATA_CDN_BASE + encoded + '?v=' + cacheKey,
          timeoutMs: 8000
        }
      ];

      // The website JSON is the Git-tracked deployment for this same commit.
      // Use GitHub Raw/CDN only if the website file cannot be loaded.
      const errors = [];
      for (const candidate of candidates) {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), candidate.timeoutMs);
        try {
          const response = await fetch(candidate.url, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' },
            signal: controller.signal
          });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const contentType = (response.headers.get('content-type') || '').toLowerCase();
          if (contentType.includes('text/html')) throw new Error('HTML thay vì JSON');
          const snapshot = await response.json();
          if (!snapshot || snapshot.symbol !== ticker || !Array.isArray(snapshot.items)) {
            throw new Error('Snapshot không đúng cấu trúc');
          }
          const rows = snapshot.items.filter(item => item && validPeriod(item.period) && item.period >= '2025-Q1');
          if (!rows.length) throw new Error('Không có kỳ báo cáo hợp lệ');
          return {
            ...snapshot,
            items: rows,
            _loadedFrom: candidate.label
          };
        } catch (error) {
          errors.push(candidate.label + ': ' + (error?.message || String(error)));
        } finally {
          window.clearTimeout(timeoutId);
        }
      }
      throw new Error(errors.join('; ') || 'Không tải được snapshot từ GitHub hoặc website');
    }

    function drawChart(key, canvasId, noteId, config) {
      const canvas = document.getElementById(canvasId);
      const note = document.getElementById(noteId);
      if (charts[key]) { charts[key].destroy(); charts[key] = null; }
      if (!canvas) return;
      const points = config.points || [];
      if (!points.length) {
        if (note) note.textContent = config.emptyMessage || 'Chưa có số liệu đã xác minh cho biểu đồ này. Không tạo hoặc nội suy số liệu.';
        return;
      }
      if (!window.Chart) {
        if (note) note.textContent = 'Không tải được thư viện Chart.js.';
        return;
      }
      charts[key] = new Chart(canvas, {
        type: config.type || 'line',
        data: { labels: config.labels, datasets: config.datasets },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: true, position: 'bottom' } },
          scales: {
            x: { title:{display:true,text:config.xUnit||'Quý/năm',font:{size:11},color:'#4b5563'}, ticks: { maxTicksLimit: 12, maxRotation: 0 }, grid: { display: false } },
            y: { title:{display:false,text:config.unit,font:{size:11},color:'#4b5563'}, beginAtZero: config.beginAtZero ?? false, ticks: { callback: value => fmt(value, 2) } }
          }
        }
      });
      if (note) note.textContent = config.note || 'Chỉ hiển thị các kỳ có dữ liệu trong snapshot. Khoảng trống không được nội suy.';
    }

    // Advanced chart builder: read the same scoped, gated presentation as the statement table.
    // Chart configuration is local-only; no financial JSON or source values are mutated.
    const advancedPalette=['#2563eb','#ea580c','#059669','#9333ea','#db2777','#0891b2','#ca8a04','#475569'];
    const advancedMetrics={
      revenue:['Doanh thu','money'],pretax_profit:['Lợi nhuận trước thuế','money'],net_profit:['Lợi nhuận sau thuế','money'],
      gross_profit:['Lợi nhuận gộp','money'],operating_profit:['Lợi nhuận hoạt động','money'],
      total_assets:['Tổng tài sản','money'],current_assets:['Tài sản ngắn hạn','money'],non_current_assets:['Tài sản dài hạn','money'],
      total_liabilities:['Nợ phải trả','money'],equity:['Vốn chủ sở hữu','money'],current_liabilities:['Nợ ngắn hạn','money'],
      inventory:['Hàng tồn kho','money'],cash_and_equivalents:['Tiền và tương đương tiền (B01)','money'],short_term_receivables:['Phải thu ngắn hạn','money'],
      operating_cash_flow:['CFO','money','cash'],investing_cash_flow:['CFI','money','cash'],financing_cash_flow:['CFF','money','cash'],
      net_cash_change:['Lưu chuyển tiền thuần','money','cash'],capital_expenditure:['CapEx','money','cash'],dividends_paid:['Cổ tức đã trả','money','cash'],
      bank_net_interest_income:['Thu nhập lãi thuần','money'],bank_net_service_income:['Lãi thuần dịch vụ','money'],
      roa:['ROA (%/năm)','percent'],roe:['ROE (%/năm)','percent'],pb:['P/B','multiple'],pe:['P/E','multiple'],eps:['EPS (đ/cp)','perShare']
    };
    const advancedPresets={
      performance:[['revenue','bar'],['net_profit','line'],['roe','line']],
      balance:[['total_assets','bar'],['total_liabilities','bar'],['equity','line']],
      cash:[['operating_cash_flow','bar'],['investing_cash_flow','bar'],['financing_cash_flow','bar']],
      valuation:[['pb','line'],['roa','line'],['roe','line']],
      profit:[['revenue','bar'],['gross_profit','line'],['net_profit','line']],
      capital:[['operating_cash_flow','bar'],['capital_expenditure','bar'],['dividends_paid','line']]
    };
    const advancedStorageKey='solieu-financial-chart-v1';
    const advancedDefault=(preset='performance')=>({
      preset,range:20,series:advancedPresets[preset].map(([metric,type],i)=>({ticker:'current',metric,type,color:advancedPalette[i],hidden:false}))
    });
    function cleanAdvancedConfig(raw) {
      const fallback=advancedDefault();
      if(!raw||!Array.isArray(raw.series))return fallback;
      const series=raw.series.slice(0,8).filter(s=>s&&Object.hasOwn(advancedMetrics,s.metric)&&['bar','line','area'].includes(s.type)&&(s.ticker==='current'||symbols.includes(s.ticker))).map((s,i)=>({
        ticker:s.ticker,metric:s.metric,type:s.type,color:/^#[0-9a-f]{6}$/i.test(s.color)?s.color:advancedPalette[i],hidden:s.hidden===true
      }));
      return {preset:Object.hasOwn(advancedPresets,raw.preset)?raw.preset:'performance',range:[4,8,12,20].includes(raw.range)?raw.range:20,series:series.length||raw.series.length===0?series:fallback.series};
    }
    let advancedConfig=advancedDefault();
    try{advancedConfig=cleanAdvancedConfig(JSON.parse(localStorage.getItem(advancedStorageKey)));}catch{}
    let advancedChart=null;
    const saveAdvanced=()=>{try{localStorage.setItem(advancedStorageKey,JSON.stringify(advancedConfig));}catch{}};
    function advancedSeriesControls(){
      const host=$('#advancedChartSeries');if(!host)return;
      const select=(key,options,value,label)=>'<select data-advanced-field="'+key+'" aria-label="'+label+'">'+options.map(([v,t])=>'<option value="'+escapeHtml(v)+'"'+(value===v?' selected':'')+'>'+escapeHtml(t)+'</option>').join('')+'</select>';
      host.innerHTML=advancedConfig.series.map((s,i)=>'<div class="advanced-chart-series-row" data-series-index="'+i+'">'+
        '<span class="advanced-series-order">'+(i+1)+'</span>'+
        select('ticker',[['current','Mã đang chọn'],...symbols.map(t=>[t,t])],s.ticker,'Mã cổ phiếu')+
        select('metric',Object.entries(advancedMetrics).map(([k,v])=>[k,v[0]]),s.metric,'Chỉ tiêu')+
        select('type',[['bar','Cột'],['line','Đường'],['area','Miền']],s.type,'Loại biểu đồ')+
        '<input type="color" data-advanced-field="color" aria-label="Màu chuỗi '+(i+1)+'" value="'+s.color+'">'+
        '<button type="button" data-series-action="up" aria-label="Đưa chuỗi lên" '+(i===0?'disabled':'')+'>↑</button>'+
        '<button type="button" data-series-action="down" aria-label="Đưa chuỗi xuống" '+(i===advancedConfig.series.length-1?'disabled':'')+'>↓</button>'+
        '<button type="button" data-series-action="remove" aria-label="Xóa chuỗi" '+(advancedConfig.series.length===1?'disabled':'')+'>×</button></div>').join('');
      if($('#advancedChartAdd'))$('#advancedChartAdd').disabled=advancedConfig.series.length>=8;
    }
    function drawAdvancedChart(ticker){
      const canvas=$('#advancedStockChart'),note=$('#advancedChartNote');if(!canvas||!note)return;
      if(advancedChart){advancedChart.destroy();advancedChart=null;}
      if($('#stockChartBuilder')?.hidden||$('#stockProfileCharts')?.hidden)return;
      if(!advancedConfig.series.length){note.textContent='Dashboard trống. Bấm + Thêm chỉ tiêu để bắt đầu.';return;}
      const cashMode=cashflowBasisSelect?.value==='ytd'?'ytd':'quarter';
      if($('#advancedChartCashBasis'))$('#advancedChartCashBasis').value=cashMode;
      const specs=advancedConfig.series.map(s=>({...s,symbol:s.ticker==='current'?ticker:s.ticker,meta:advancedMetrics[s.metric]}));
      const byTicker=new Map([...new Set(specs.map(s=>s.symbol))].map(t=>[t,rowsForBasis(t).filter(row=>!hasUnverifiedReportScope(row))]));
      const known=[...new Set([...byTicker.values()].flat().map(row=>row.period))].sort();
      if(!known.length||!window.Chart){note.textContent=known.length?'Không tải được Chart.js.':'Chưa có dữ liệu đúng phạm vi cho các mã đã chọn.';return;}
      // Include intervening quarters even when all series are absent, so lines do not bridge missing reports.
      const quarterIndex=p=>Number(p.slice(0,4))*4+Number(p.slice(-1))-1;
      const last=quarterIndex(known[known.length-1]), first=Math.max(quarterIndex(known[0]),last-advancedConfig.range+1);
      const periods=Array.from({length:last-first+1},(_,i)=>Math.floor((first+i)/4)+'-Q'+((first+i)%4+1));
      const moneyUnit=(unitSelect?.value||'billion')==='billion'?'tỷ đồng':'triệu đồng';
      const units={money:moneyUnit,percent:'%',multiple:'lần',perShare:'đ/cp'};
      const axes={x:{title:{display:true,text:"Quý/năm",font:{size:11},color:'#4b5563'},grid:{display:false},ticks:{maxRotation:0,autoSkip:true,maxTicksLimit:12}}};
      const axisKeys=[...new Set(specs.map(s=>s.meta[1]))];
      axisKeys.forEach((k,i)=>{axes['y_'+k]={type:'linear',axis:'y',position:i%2===0?'left':'right',display:'auto',beginAtZero:specs.some(s=>s.meta[1]===k&&s.type==='bar'),grid:{drawOnChartArea:i===0}, title:{display:false,text:units[k],font:{size:11},color:'#4b5563'}};});
      const datasets=specs.map((s,i)=>{
        const rows=byTicker.get(s.symbol),index=new Map(rows.map(row=>[row.period,row]));
        const details=periods.map(period=>{
          const row=index.get(period);if(!row)return {value:null,note:''};
          const isCash=s.meta[2]==='cash';
          const resolved=isCash?{value:cashflowValue(row,s.metric,rows,s.symbol),formula:''}:resolveStatementValue(row,s.metric,rows,s.symbol);
          if(s.meta[1]==='money'&&!/triệu|million|tỷ|billion|vnd|đồng/i.test(String(row.unit||'')))return {value:null,note:'Đơn vị nguồn chưa xác định'};
          const value=statementNumericValue(resolved.value,row,s.meta[1]!=='money');
          let provenance=resolved.formula||verificationBadge(row).label;
          if(isCash&&cashMode==='ytd'&&row.source_validation?.r16_as_printed_b03)provenance='Số in 9T công ty mẹ; CFF lệch cấu phần 87.654.015.000 VND';
          else if(isCash&&cashMode==='ytd'&&row.source_validation?.r16_reviewed_h1_b03)provenance='Bản bán niên soát xét (R16)';
          else if(isCash&&(plxAuditedCashPresentation(row,s.symbol)||vhmAuditedCashPresentation(row,s.symbol)))provenance='B03 kiểm toán; riêng quý là số tính toán';
          return {value,note:provenance};
        });
        const label=s.symbol+' · '+(s.metric==='revenue'?revenueLabelFor(s.symbol):s.meta[0])+(s.meta[2]==='cash'?(cashMode==='ytd'?' (lũy kế)':' (quý)'):'');
        return {type:s.type==='area'?'line':s.type,label,data:details.map(d=>d.value),_notes:details.map(d=>d.note),_unit:units[s.meta[1]],yAxisID:'y_'+s.meta[1],
          borderColor:s.color,backgroundColor:s.color+(s.type==='area'?'33':s.type==='bar'?'d9':'ff'),fill:s.type==='area'?'origin':false,borderWidth:2,tension:0,pointRadius:s.type==='bar'?0:3,spanGaps:false,order:i,hidden:s.hidden,maxBarThickness:42};
      });
      if(!datasets.some(d=>d.data.some(v=>v!==null))){note.textContent='Không có chỉ tiêu đủ căn cứ trong phạm vi và số kỳ đã chọn. Không điền 0 hoặc nội suy.';return;}
      advancedChart=new Chart(canvas,{type:'bar',data:{labels:periods.map(displayPeriod),datasets},options:{
        responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},scales:axes,
        plugins:{legend:{position:'bottom',labels:{usePointStyle:true,generateLabels:chart=>Chart.defaults.plugins.legend.labels.generateLabels(chart).map(l=>({...l,pointStyle:specs[l.datasetIndex]?.type==='bar'?'rect':specs[l.datasetIndex]?.type==='area'?'rectRounded':'line'}))},
          onClick:(e,item,legend)=>{const i=item.datasetIndex;advancedConfig.series[i].hidden=legend.chart.isDatasetVisible(i);legend.chart.setDatasetVisibility(i,!advancedConfig.series[i].hidden);legend.chart.update();saveAdvanced();}},
          tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+fmt(ctx.parsed.y,2)+' '+ctx.dataset._unit,afterLabel:ctx=>ctx.dataset._notes[ctx.dataIndex]||''}}}
      }});
      const absent=datasets.filter(d=>d.data.every(v=>v===null)).map(d=>d.label);
      const warning=specs.some(s=>s.meta[2]==='cash'&&cashMode==='ytd'&&byTicker.get(s.symbol).some(row=>row.source_validation?.r16_as_printed_b03));
      note.textContent=(basisSelect?.value==='separate'?'Riêng lẻ':'Hợp nhất')+' · '+periods.length+' quý · '+datasets.length+' chuỗi · B03 '+(cashMode==='ytd'?'lũy kế':'riêng quý')+'. '+(warning?'Cảnh báo PLX: số in CFF 9T công ty mẹ lệch cấu phần 87.654.015.000 đồng. ':'')+(absent.length?'Chưa có dữ liệu: '+absent.join('; ')+'. ':'')+'Ô thiếu giữ trống; không nội suy. ';
    }
    function setupAdvancedChart(){
      const host=$('#advancedChartSeries');if(!host)return;
      const redraw=()=>{saveAdvanced();drawAdvancedChart(String(symbolSelect?.value||symbols[0]).toUpperCase());};
      const reset=()=>{const preset=$('#advancedChartPreset').value;advancedConfig={...advancedDefault(preset),range:advancedConfig.range};advancedSeriesControls();redraw();};
      $('#advancedChartPreset').value=advancedConfig.preset;
      $('#advancedChartRange').value=String(advancedConfig.range);
      advancedSeriesControls();
      host.addEventListener('change',event=>{
        const input=event.target,key=input.dataset.advancedField,i=Number(input.closest('[data-series-index]')?.dataset.seriesIndex);
        if(!['ticker','metric','type','color'].includes(key)||!advancedConfig.series[i])return;
        advancedConfig.series[i][key]=input.value;advancedConfig=cleanAdvancedConfig(advancedConfig);redraw();
      });
      host.addEventListener('click',event=>{
        const button=event.target.closest('[data-series-action]');if(!button)return;
        const i=Number(button.closest('[data-series-index]').dataset.seriesIndex),action=button.dataset.seriesAction,s=advancedConfig.series;
        if(action==='remove'&&s.length>1)s.splice(i,1);
        else if(action==='up'&&i>0)[s[i-1],s[i]]=[s[i],s[i-1]];
        else if(action==='down'&&i<s.length-1)[s[i],s[i+1]]=[s[i+1],s[i]];
        advancedSeriesControls();redraw();
      });
      $('#advancedChartAdd').addEventListener('click',()=>{if(advancedConfig.series.length>=8)return;advancedConfig.series.push({ticker:'current',metric:advancedConfig.series.length?'pb':'revenue',type:advancedConfig.series.length?'line':'bar',color:advancedPalette[advancedConfig.series.length],hidden:false});advancedSeriesControls();redraw();});
      $('#advancedChartPreset').addEventListener('change',reset);
      $('#advancedChartReset').addEventListener('click',reset);
      $('#advancedChartRange').addEventListener('change',event=>{advancedConfig.range=Number(event.target.value);redraw();});
      $('#advancedChartCashBasis').addEventListener('change',event=>{if(cashflowBasisSelect){cashflowBasisSelect.value=event.target.value;cashflowBasisSelect.dispatchEvent(new Event('change'));}});
      $('#advancedChartExport').addEventListener('click',()=>{if(!advancedChart)return;const link=document.createElement('a');link.href=advancedChart.toBase64Image();link.download='BCTC-'+String(symbolSelect?.value||'chart')+'.png';link.click();});
    }


    // Company profile landing: the screenshot layout is the navigation contract.
    const profileCompanyNames={MBB:'Ngân hàng TMCP Quân đội',ACB:'Ngân hàng TMCP Á Châu',FPT:'CTCP FPT',SHB:'Ngân hàng TMCP Sài Gòn – Hà Nội',TCX:'Chứng khoán Techcombank',HCM:'Chứng khoán TP.HCM',VND:'Chứng khoán VNDirect',SHS:'Chứng khoán Sài Gòn – Hà Nội',NLG:'Đầu tư Nam Long',BSR:'Lọc hóa dầu Bình Sơn',TCB:'Ngân hàng TMCP Kỹ thương Việt Nam',VHM:'Vinhomes',TPB:'Ngân hàng TMCP Tiên Phong',VPB:'Ngân hàng TMCP Việt Nam Thịnh Vượng',STB:'Ngân hàng TMCP Sài Gòn Thương Tín',VCB:'Ngân hàng TMCP Ngoại thương Việt Nam',CTG:'Ngân hàng TMCP Công thương Việt Nam',BID:'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',VCI:'Chứng khoán Vietcap',VIX:'Chứng khoán VIX',SSI:'Chứng khoán SSI',VDS:'Chứng khoán Rồng Việt',KDH:'Nhà Khang Điền',NVL:'Tập đoàn Novaland',HHV:'Hạ tầng giao thông Đèo Cả',DPG:'Tập đoàn Đạt Phương',GAS:'Tổng công ty Khí Việt Nam',PLX:'Tập đoàn Xăng dầu Việt Nam',IDC:'Tổng công ty IDICO',KBC:'Phát triển Đô thị Kinh Bắc',GEG:'Điện Gia Lai'};
    let profileTab='charts';
    let profileWatch=[];
    try{const saved=JSON.parse(localStorage.getItem('solieu-watchlist-v1'));if(Array.isArray(saved))profileWatch=[...new Set(saved.filter(t=>symbols.includes(t)))];}catch{}
    const currentTicker=()=>String(symbolSelect?.value||symbols[0]).toUpperCase();
    const profilePeers=t=>[t,...symbols.filter(s=>s!==t&&industryFor(s)===industryFor(t))].slice(0,8);
    function syncTechnicalFrame(ticker){
      const frame=$('#stockTechnicalFrame');if(!frame)return;
      frame.hidden=profileTab!=='technical';frame.style.display=frame.hidden?'none':'block';
      if(!frame.hidden&&/^[A-Z0-9]{3,10}$/.test(ticker)&&frame.dataset.symbol!==ticker){frame.dataset.symbol=ticker;frame.src='assets/technical.html?symbol='+encodeURIComponent(ticker);}
    }
    function profilePickTab(tab){
      if(!['charts','finance','technical'].includes(tab))return;
      profileTab=tab;
      syncTechnicalFrame(currentTicker());
      $('#stockProfileTabs')?.querySelectorAll('[data-profile-tab]').forEach(b=>{const active=b.dataset.profileTab===tab;b.classList.toggle('is-active',active);b.setAttribute('aria-selected',String(active));});
      const chartsView=$('#stockProfileCharts'),finance=$('#financialTerminal'),documents=$('#stockResearchPanel'),empty=$('#stockProfileUnavailable');
      if(chartsView)chartsView.hidden=tab!=='charts';
      if(finance)finance.hidden=tab!=='finance';
      if(documents)documents.hidden=true;
      if(empty)empty.hidden=true;
      if(tab!=='charts'&&advancedChart){advancedChart.destroy();advancedChart=null;}
      if(tab!=='charts')clearActualFinancialCharts();
      if(tab==='charts'){renderProfile(currentTicker());drawAdvancedChart(currentTicker());}
    }
    function profileHome(){
      const gallery=$('#stockProfileGallery'),builder=$('#stockChartBuilder'),bar=$('#stockProfileEditorBar'),lib=$('#stockProfileLibrary');
      if(gallery)gallery.hidden=false;if(builder)builder.hidden=true;if(bar)bar.hidden=true;if(lib)lib.hidden=true;
      if(advancedChart){advancedChart.destroy();advancedChart=null;}
      profilePickTab('charts');
    }
    function profileOpenEditor(kind,preset='performance'){
      if(kind==='industry'){
        const t=currentTicker();advancedConfig={preset:'performance',range:advancedConfig.range,series:profilePeers(t).map((s,i)=>({ticker:s,metric:'net_profit',type:'line',color:advancedPalette[i],hidden:false}))};
      }else if(kind==='blank')advancedConfig={preset:'performance',range:20,series:[]};
      else if(kind!=='saved')advancedConfig={...advancedDefault(preset),range:advancedConfig.range};
      $('#advancedChartPreset').value=advancedConfig.preset;$('#advancedChartRange').value=String(advancedConfig.range);
      $('#stockProfileGallery').hidden=true;$('#stockProfileEditorBar').hidden=false;$('#stockChartBuilder').hidden=false;
      $('#stockProfileEditorTitle').textContent=kind==='industry'?'Ngành '+(industryLabels[industryFor(currentTicker())]||'Khác'):kind==='blank'?'Dashboard tùy chỉnh':kind==='saved'?'Dashboard đã lưu':'Phân tích '+currentTicker();
      advancedSeriesControls();saveAdvanced();profilePickTab('charts');requestAnimationFrame(()=>drawAdvancedChart(currentTicker()));
    }
    function profileWatchRender(ticker){
      const button=$('#stockProfileWatch'),host=$('#stockProfileWatchList');if(!button||!host)return;
      button.textContent=profileWatch.includes(ticker)?'✓ Đã theo dõi':'+ Thêm';
      button.setAttribute('aria-pressed',String(profileWatch.includes(ticker)));
      host.innerHTML=profileWatch.map(t=>'<button type="button" data-profile-watch="'+escapeHtml(t)+'">'+escapeHtml(t)+'</button>').join('');
    }
    function profileMiniChart(label,values,color,type){
      const valid=values.filter(v=>v!==null&&Number.isFinite(v));
      if(!valid.length)return '<div class="company-mini-chart"><span>'+escapeHtml(label)+'</span><small>Chưa có dữ liệu</small></div>';
      const w=144,h=59,pad=4,lo=Math.min(0,...valid),hi=Math.max(0,...valid),range=hi-lo||1;
      const y=v=>pad+(hi-v)/range*(h-pad*2),dx=(w-pad*2)/Math.max(1,values.length),x=i=>pad+(i+.5)*dx;
      const zero=y(0);
      let marks='<path d="M4 '+zero.toFixed(2)+' H140" stroke="#e4e8ef" stroke-width=".6"/>';
      if(type==='bar')marks+=values.map((v,i)=>v===null?'':'<rect x="'+(x(i)-dx*.32).toFixed(2)+'" y="'+Math.min(y(v),zero).toFixed(2)+'" width="'+Math.max(1,dx*.64).toFixed(2)+'" height="'+Math.max(.7,Math.abs(zero-y(v))).toFixed(2)+'" fill="'+color+'" opacity=".85"/>').join('');
      else{
        let path='',started=false;values.forEach((v,i)=>{if(v===null){started=false;return;}path+=(started?' L':' M')+x(i).toFixed(2)+' '+y(v).toFixed(2);started=true;});
        marks+='<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="1.5"/>';
        marks+=values.map((v,i)=>v===null?'':'<circle cx="'+x(i).toFixed(2)+'" cy="'+y(v).toFixed(2)+'" r="1.5" fill="'+color+'"/>').join('');
      }
      return '<div class="company-mini-chart"><span>'+escapeHtml(label)+'</span><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+escapeHtml(label)+': '+valid.length+' quan sát có dữ liệu">'+marks+'</svg></div>';
    }
    // BEGIN actual quarterly chart definitions
    function buildActualFinancialCharts(periods, read, industry, revenueName, allowParentProfit){
      const number=v=>typeof v==='number'&&Number.isFinite(v);
      const complete=a=>a.length>=2&&a.every(number);
      const series=k=>periods.map(p=>{const v=read(p,k);return number(v)?v:null;});
      const magnitude=a=>a.map(v=>number(v)?Math.abs(v):null);
      const pct=(a,b)=>number(a)&&number(b)&&b>0?100*a/b:null;
      const ratio=(a,b)=>number(a)&&number(b)&&b>0?a/b:null;
      const combine=(a,b,fn)=>a.map((x,i)=>number(x)&&number(b[i])?fn(x,b[i]):null);
      const sum=(a,b)=>combine(a,b,(x,y)=>x+y);
      const yoy=(key,values)=>periods.map((p,i)=>{
        const old=read((Number(p.slice(0,4))-1)+p.slice(4),key);
        return number(old)&&old>0&&number(values[i])?100*(values[i]-old)/old:null;
      });
      const palette=['#69c9e8','#50579d','#e8c23c','#338b80','#e77d75','#9b75bc','#b1977d','#d97435'];
      const bars=(label,data,color=palette[0],stack,key)=>({label,data,color,type:'bar',axis:'money',stack,key});
      const line=(label,data,color=palette[1],axis='percent',key)=>({label,data,color,type:'line',axis,key});
      const result=[];
      const add=(title,datasets,description,group='performance',optional=[])=>{
        if(!datasets.length||!datasets.every(d=>complete(d.data)))return false;
        const growth=optional.filter(d=>d.data.filter(number).length>=2);
        result.push({title,datasets:[...datasets,...growth],description,group});return true;
      };
      const one=(title,key,group='balance',label=title,color=palette[0])=>add(title,[bars(label,series(key),color,undefined,key)],'Số liệu BCTC cùng phạm vi, không nội suy.',group);
      const groupFields=(title,fields,group,description,min=2,stack=false)=>{
        const ds=fields.map(([key,label],i)=>bars(label,series(key),palette[i%palette.length],stack?'parts':undefined,key)).filter(d=>complete(d.data));
        if(ds.length>=min)return add(title,ds,description,group);
        // A single fully available component is still useful as a separate chart.
        if(ds.length===1&&min===2)return add(ds[0].label,ds,'Chỉ tiêu riêng có đủ số liệu; không đại diện toàn bộ cơ cấu.',group);
        return false;
      };
      if(periods.length<2)return result;
      const revenue=series('revenue');
      add(revenueName,[bars(revenueName,revenue,palette[0],undefined,'revenue')],'Tăng trưởng so cùng quý năm trước khi có cơ sở dương; kỳ chưa có số so sánh để trống.','performance',[line('Tăng trưởng cùng kỳ (%)',yoy('revenue',revenue),'#c45151')]);
      const parent=allowParentProfit&&complete(series('net_profit_attributable'));
      const profitKey=parent?'net_profit_attributable':'net_profit',profit=series(profitKey),profitTitle=parent?'Lợi nhuận sau thuế công ty mẹ':'Lợi nhuận sau thuế';
      add(profitTitle,[bars(profitTitle,profit,'#70b9a9',undefined,profitKey)],'LNST riêng quý; đường tăng trưởng chỉ hiện khi có ít nhất hai kỳ so sánh hợp lệ.','performance',[line('Tăng trưởng cùng kỳ (%)',yoy(profitKey,profit),palette[2])]);
      const pre=series('pretax_profit'),core=series(industry==='banking'?'bank_pre_provision_operating_profit':'operating_profit');
      const extra=industry==='banking'?magnitude(series('bank_provision_expense')).map(v=>number(v)?-v:null):series('other_profit');
      const coherent=complete(pre)&&complete(core)&&complete(extra)&&pre.every((v,i)=>Math.abs(core[i]+extra[i]-v)<=Math.max(1e-9,Math.abs(v)*0.001));
      if(coherent)add('Cơ cấu lợi nhuận trước thuế',[bars(industry==='banking'?'LN trước dự phòng':'LN hoạt động',core,palette[1],'parts'),bars(industry==='banking'?'Dự phòng (dấu trừ)':'LN khác',extra,palette[2],'parts')],'Các cấu phần đủ tất cả kỳ, khớp LNTT trong ngưỡng 0,1%; không tạo số bù.','performance',[line('Tăng trưởng LNTT (%)',yoy('pretax_profit',pre),palette[7])]);
      else add('Lợi nhuận trước thuế',[bars('Lợi nhuận trước thuế',pre,palette[1])],'Chỉ hiển thị tổng LNTT khi không đủ cấu phần khớp.','performance',[line('Tăng trưởng cùng kỳ (%)',yoy('pretax_profit',pre),palette[7])]);
      const costs=industry==='banking'?[['bank_operating_expenses','Chi phí hoạt động'],['bank_provision_expense','Chi phí dự phòng']]:industry==='securities'?[['broker_total_operating_expenses','Chi phí hoạt động'],['broker_admin_expenses','Chi phí quản lý']]:[['cost_of_goods_sold','Giá vốn'],['selling_expense','Chi phí bán hàng'],['admin_expense','Chi phí quản lý'],['financial_expense','Chi phí tài chính']];
      const costSeries=costs.map(([key,label],i)=>({key,label,color:[palette[4],palette[3],palette[1],palette[2]][i],data:magnitude(series(key))})).filter(x=>complete(x.data));
      if(costSeries.length)add(costSeries.length>1?'Bóc tách chi phí kinh doanh':costSeries[0].label,costSeries.map(x=>bars(x.label,x.data,x.color,undefined,x.key)),'Các khoản chi phí có đủ số liệu (độ lớn); không cộng các dòng bao hàm nhau.','performance');
      const ratios=costSeries.map(x=>line(x.label+' / '+revenueName,x.data.map((v,i)=>pct(v,revenue[i])),x.color)).filter(d=>complete(d.data));
      if(ratios.length)add('Tỷ trọng chi phí',ratios,'Chi phí / doanh thu hoặc thu nhập hoạt động cùng quý, chỉ tính khi mẫu số dương.','performance');
      if(!['banking','securities'].includes(industry)){
        const gross=series('gross_profit');
        add('Lợi nhuận gộp và biên gộp',[bars('Lợi nhuận gộp',gross,palette[3]),line('Biên lợi nhuận gộp',gross.map((v,i)=>pct(v,revenue[i])),palette[7])],'Biên gộp = lợi nhuận gộp / doanh thu thuần cùng quý.','performance')||one('Lợi nhuận gộp','gross_profit','performance');
      }
      const margin=profit.map((v,i)=>pct(v,revenue[i]));
      if(!['banking','securities'].includes(industry))add('Biên lợi nhuận sau thuế',[line(parent?'Biên LNST công ty mẹ':'Biên LNST',margin,palette[3])],'LNST tương ứng / doanh thu thuần cùng quý.','performance');
      const assets=series('total_assets'),liabs=series('total_liabilities'),equity=series('equity');
      one('Tổng tài sản','total_assets');
      if(complete(assets)&&complete(liabs)&&complete(equity)&&assets.every((v,i)=>Math.abs(liabs[i]+equity[i]-v)<=Math.max(1e-9,Math.abs(v)*0.001))){
        add('Nguồn vốn',[bars('Nợ phải trả',liabs,palette[2],'fund'),bars('Vốn chủ sở hữu',equity,palette[3],'fund')],'Nợ phải trả + VCSH khớp tổng tài sản theo B01; số dư cuối quý.','balance');
      }else groupFields('Nợ phải trả và vốn chủ sở hữu',[['total_liabilities','Nợ phải trả'],['equity','Vốn chủ sở hữu']],'balance','Các số dư cuối quý; không cộng thành tổng nếu chưa đối chiếu.');
      if(industry!=='banking'){
        groupFields('Tài sản ngắn hạn và dài hạn',[['current_assets','Tài sản ngắn hạn'],['non_current_assets','Tài sản dài hạn']],'balance','Số dư cuối quý, từng nhóm tài sản có đủ dữ liệu.');
        groupFields('Nợ vay theo kỳ hạn',[['short_term_borrowings','Vay ngắn hạn'],['long_term_borrowings','Vay dài hạn']],'balance','Số dư vay, không phải toàn bộ nợ phải trả.');
        const borrow=sum(series('short_term_borrowings'),series('long_term_borrowings'));
        add('Nợ vay / vốn chủ sở hữu',[line('Nợ vay / VCSH',borrow.map((v,i)=>ratio(v,equity[i])),palette[1],'multiple')],'Tổng vay ngắn + dài hạn chia VCSH cuối quý; VCSH phải dương.','balance');
        const liquid=series('current_assets'),shortLiabs=series('current_liabilities');
        add('Khả năng thanh toán hiện hành',[line('TSNH / Nợ ngắn hạn',liquid.map((v,i)=>ratio(v,shortLiabs[i])),palette[3],'multiple')],'Tài sản ngắn hạn / nợ ngắn hạn cuối quý.','balance');
      }
      if(industry==='banking'){
        const nii=series('bank_net_interest_income'),nsi=series('bank_net_service_income');
        groupFields('Thu nhập lãi thuần và dịch vụ',[['bank_net_interest_income','Lãi thuần'],['bank_net_service_income','Dịch vụ thuần']],'industry','Hai nguồn thu nhập được công bố; không đại diện toàn bộ thu nhập hoạt động.');
        groupFields('Thu nhập ngoài lãi',[['bank_net_service_income','Dịch vụ'],['bank_fx_net_income','Ngoại hối'],['bank_trading_securities_net','CK kinh doanh'],['bank_investment_securities_net','CK đầu tư'],['bank_other_operating_net','Hoạt động khác'],['bank_dividend_and_capital_income','Góp vốn / cổ tức']],'industry','Chỉ các cấu phần đủ dữ liệu; không tính tổng thu nhập ngoài lãi từ nhóm thiếu.');
        const cir=magnitude(series('bank_operating_expenses')).map((v,i)=>pct(v,revenue[i]));
        add('Tỷ lệ chi phí / thu nhập (CIR)',[line('CIR',cir,palette[7])],'Chi phí hoạt động / tổng thu nhập hoạt động riêng quý.','industry');
        groupFields('Các khoản tài sản ngân hàng',[['bank_customer_loans','Cho vay khách hàng (thuần)'],['bank_deposits_and_loans_to_credit_institutions','Tiền gửi và cho vay TCTD'],['bank_trading_securities','CK kinh doanh'],['bank_investment_securities','CK đầu tư'],['bank_deposits_at_state_bank','Tiền gửi NHNN']],'industry','Các khoản mục B01 có đủ số liệu; không gọi tổng là tài sản sinh lãi.');
        const loans=series('bank_customer_loans'),deposits=series('bank_customer_deposits');
        add('Cho vay và tiền gửi khách hàng',[bars('Cho vay khách hàng (thuần)',loans,palette[0]),bars('Tiền gửi khách hàng',deposits,palette[2]),line('Cho vay thuần / tiền gửi',loans.map((v,i)=>pct(v,deposits[i])),palette[7])],'Tỷ lệ đơn giản trên số dư B01, không phải LDR theo quy định NHNN.','industry')||groupFields('Cho vay và tiền gửi khách hàng',[['bank_customer_loans','Cho vay khách hàng'],['bank_customer_deposits','Tiền gửi khách hàng']],'industry','Số dư B01 cuối quý.');
        groupFields('Các nguồn huy động',[['bank_customer_deposits','Tiền gửi khách hàng'],['bank_deposits_and_borrowings_from_credit_institutions','Tiền gửi và vay TCTD'],['bank_valuable_papers','Giấy tờ có giá']],'industry','Các khoản huy động riêng biệt đủ dữ liệu, không phải toàn bộ nguồn vốn.');
        one('Phát hành giấy tờ có giá (số dư)','bank_valuable_papers','industry','Giấy tờ có giá cuối kỳ',palette[2]);
        const grossLoan=series('bank_customer_loans_gross'),allowance=magnitude(series('bank_customer_loan_loss_allowance'));
        add('Dự phòng cho vay khách hàng',[bars('Dự phòng cho vay',allowance,palette[1]),line('Dự phòng / dư nợ gốc',allowance.map((v,i)=>pct(v,grossLoan[i])),palette[2])],'Số dư dự phòng / dư nợ gốc cuối quý; không phải tỷ lệ bao phủ nợ xấu.','industry')||add('Dự phòng cho vay khách hàng',[bars('Dự phòng cho vay',allowance,palette[1])],'Số dư dự phòng đã công bố; không suy ra nợ xấu.','industry');
        one('Chi phí dự phòng tín dụng','bank_provision_expense','industry');
      }else if(industry==='securities'){
        groupFields('Doanh thu nghiệp vụ chứng khoán',[['broker_brokerage_revenue','Môi giới'],['broker_lending_income','Cho vay'],['broker_fvtpl_gain','Lãi FVTPL'],['broker_held_to_maturity_income','Thu nhập HTM'],['broker_afs_income','Thu nhập AFS'],['broker_custody_revenue','Lưu ký'],['broker_underwriting_revenue','Bảo lãnh'],['broker_financial_advisory_revenue','Tư vấn tài chính']],'industry','Các dòng doanh thu riêng đủ dữ liệu; lãi FVTPL không phải lãi tự doanh thuần.');
        groupFields('Danh mục tài sản tài chính',[['broker_fvtpl_assets','FVTPL'],['broker_held_to_maturity_assets','HTM'],['broker_afs_assets','AFS'],['broker_lending_assets','Các khoản cho vay']],'industry','Giá trị ghi sổ các khoản mục cuối quý, không suy ra toàn bộ tài sản tài chính.');
        one('Dư nợ cho vay chứng khoán','broker_lending_assets','industry','Các khoản cho vay (không đồng nhất margin)');
        one('Doanh thu môi giới','broker_brokerage_revenue','industry');
        const gains=series('broker_fvtpl_gain'),loss=magnitude(series('broker_fvtpl_loss'));
        add('Lãi / lỗ tài sản FVTPL',[bars('Lãi FVTPL',gains,palette[0]),bars('Lỗ FVTPL (dấu trừ)',loss.map(v=>number(v)?-v:null),palette[4])],'Lãi và lỗ FVTPL theo B02; chưa bao gồm mọi chi phí tự doanh.','industry');
        groupFields('Chi phí nghiệp vụ chứng khoán',[['broker_brokerage_expense','Chi phí môi giới'],['broker_trading_expense','Chi phí giao dịch'],['broker_custody_expense','Chi phí lưu ký']],'industry','Các khoản chi phí theo dấu lưu trong BCTC.');
      }else if(industry==='real_estate'){
        groupFields('Tồn kho và phải thu',[['inventory','Hàng tồn kho'],['short_term_receivables','Phải thu ngắn hạn'],['long_term_receivables','Phải thu dài hạn']],'industry','Số dư cuối quý; không suy ra doanh thu dự án.');
        one('Người mua trả tiền trước','customer_advances','industry');
        groupFields('Tài sản đầu tư dự án',[['investment_property','BĐS đầu tư'],['long_term_construction_in_progress','Xây dựng dở dang dài hạn']],'industry','Khoản mục B01, không phải giá trị toàn bộ quỹ đất.');
      }else if(['oil_gas','energy','construction','technology'].includes(industry)){
        groupFields(industry==='construction'?'Tài sản xây dựng và công trình dở dang':'Tài sản cố định và đầu tư dở dang',[['fixed_assets','Tài sản cố định'],['long_term_construction_in_progress','Xây dựng dở dang dài hạn']],'industry','Số dư ghi sổ B01 cuối quý.');
        if(industry==='oil_gas'||industry==='construction')groupFields('Tồn kho và phải thu',[['inventory','Hàng tồn kho'],['short_term_receivables','Phải thu ngắn hạn']],'industry','Các khoản mục vốn lưu động cuối quý.');
        else one('Phải thu ngắn hạn','short_term_receivables','industry');
        if(industry==='construction')one('Người mua trả tiền trước','customer_advances','industry');
      }
      const flows=[['operating_cash_flow','CFO'],['investing_cash_flow','CFI'],['financing_cash_flow','CFF']];
      const quarterly=flows.map(([k,l],i)=>bars(l,series(k),palette[i],undefined,k));
      if(!add('Lưu chuyển tiền tệ riêng quý',quarterly,'CFO, CFI, CFF riêng quý; giữ nguyên dấu nguồn.','cash')){
        const ytd=flows.map(([k,l],i)=>bars(l+' lũy kế',series(k+'_ytd'),palette[i],undefined,k+'_ytd'));
        add('Lưu chuyển tiền tệ lũy kế',ytd,'Lũy kế từ đầu năm theo B03; không thay thế số riêng quý.','cash');
        for(const d of quarterly)if(complete(d.data))add(d.label+' riêng quý',[d],'Chỉ dòng tiền riêng quý đủ dữ liệu; giữ dấu nguồn.','cash');
      }
      if(!['banking','securities'].includes(industry)){
        const cap=magnitude(series('capital_expenditure'));
        add('Chi đầu tư tài sản cố định (CapEx)',[bars('CapEx',cap,palette[4])],'Độ lớn chi đầu tư riêng quý; không suy ra CapEx từ biến động tài sản cố định.','cash')||add('Chi đầu tư tài sản cố định lũy kế',[bars('CapEx lũy kế',magnitude(series('capital_expenditure_ytd')),palette[4])],'Lũy kế từ đầu năm, không phải số riêng quý.','cash');
      }
      const returns=[line('ROA (%/năm)',series('roa'),palette[2],'percent','roa'),line('ROE (%/năm)',series('roe'),palette[0],'percent','roe')].filter(d=>complete(d.data));
      const ae=assets.map((v,i)=>ratio(v,equity[i]));
      if(returns.length===2&&complete(ae))add('ROA, ROE & A/E',[...returns.map(d=>({...d,type:'bar'})),line('A/E',ae,palette[4],'multiple')],'ROA/ROE đã chuẩn hóa; A/E = tổng tài sản / VCSH cuối quý.','valuation');
      else if(returns.length)add(returns.map(d=>d.key.toUpperCase()).join(' & '),returns,'Chỉ số thường niên hóa đã chuẩn hóa trong dự án.','valuation');
      const valuation=[line('P/B cuối kỳ',series('pb'),palette[1],'multiple','pb'),line('P/E cuối kỳ',series('pe'),palette[0],'multiple','pe')].filter(d=>complete(d.data));
      if(valuation.length)add('Định giá '+valuation.map(d=>d.key.toUpperCase().replace('PB','P/B').replace('PE','P/E')).join(' & '),valuation,'Định giá lịch sử cuối quý; xem tooltip cơ sở P/B đặc biệt từng kỳ. Không phải giá hiện tại.','valuation');
      add('Giá đóng cửa cuối quý',[line('Giá (đ/cp)',series('price'),palette[0],'perShare','price')],'Giá gốc cuối kỳ đã lưu, không phải giá realtime.','valuation');
      return result;
    }
    // END actual quarterly chart definitions
    let actualFinancialCharts=[];
    function clearActualFinancialCharts(){
      actualFinancialCharts.forEach(chart=>chart.destroy());
      actualFinancialCharts=[];
    }
    function drawActualFinancialCharts(ticker,rows){
      const host=$('#stockActualChartGrid'),note=$('#stockActualChartNote');
      if(!host||!note)return;
      clearActualFinancialCharts();
      host.replaceChildren();
      const byPeriod=new Map();
      for(const row of rows){
        if(!validPeriod(row.period)||row.period<'2025-Q1')continue;
        // Ambiguous duplicate reporting vintages must not be chosen arbitrarily.
        byPeriod.set(row.period,byPeriod.has(row.period)||hasUnverifiedReportScope(row)?null:row);
      }
      const known=[...byPeriod.keys()].sort();
      const qIndex=p=>Number(p.slice(0,4))*4+Number(p.slice(-1))-1;
      const range=Number($('#stockActualChartRange')?.value)||20;
      const last=known.length?qIndex(known.at(-1)):0,first=known.length?Math.max(qIndex(known[0]),last-Math.min(20,Math.max(2,range))+1):1;
      const periods=Array.from({length:Math.max(0,last-first+1)},(_,i)=>Math.floor((first+i)/4)+'-Q'+((first+i)%4+1));
      const read=(p,key)=>{
        const row=byPeriod.get(p);
        if(!row||!/triệu|million|tỷ|billion|vnd|đồng/i.test(String(row.unit||'')))return null;
        const selectedKey=industryFor(ticker)==='securities'&&key==='revenue'?'broker_total_operating_revenue':key;
        const resolved=resolveStatementValue(row,selectedKey,rows,ticker);
        // Use existing source values only; no residual-derived components or cross-vintage reconstruction.
        if(!validNumber(row[selectedKey])||!validNumber(resolved.value))return null;
        return statementNumericValue(resolved.value,row,['roa','roe','pb','pe','price','eps'].includes(key));
      };
      const consolidated=(basisSelect?.value||'consolidated')!=='separate';
      const allSpecs=buildActualFinancialCharts(periods,read,industryFor(ticker),revenueLabelFor(ticker),consolidated);
      const category=$('#stockActualChartGroup')?.value||'all';
      const specs=allSpecs.filter(spec=>category==='all'||spec.group===category);
      const count=$('#stockActualChartCount');if(count)count.textContent=specs.length+' / '+allSpecs.length+' biểu đồ';
      if(!specs.length){note.textContent='Không có biểu đồ đủ dữ liệu cho tất cả quý trong khoảng và nhóm đang chọn. Có thể chọn khoảng ngắn hơn.';return;}
      if(!window.Chart){note.textContent='Không tải được thư viện biểu đồ. Xem số liệu trong tab Tài chính.';return;}
      const unit=(unitSelect?.value||'billion')==='billion'?'tỷ đồng':'triệu đồng';
      const scope=consolidated?'Hợp nhất':'Riêng lẻ';
      for(const spec of specs){
        const card=document.createElement('article');card.className='stock-actual-chart-card';
        const title=document.createElement('h3');title.textContent=spec.title.toUpperCase();card.append(title);
        const plot=document.createElement('div');plot.className='stock-actual-chart-plot';const canvas=document.createElement('canvas');
        canvas.setAttribute('role','img');canvas.setAttribute('aria-label',ticker+' · '+spec.title);plot.append(canvas);card.append(plot);
        const caption=document.createElement('p');caption.className='stock-actual-chart-caption';caption.textContent=spec.description;card.append(caption);host.append(card);
        const hasMoney=spec.datasets.some(d=>d.axis==='money'),hasPercent=spec.datasets.some(d=>d.axis==='percent');
        const stacked=spec.datasets.some(d=>d.stack);
        const hasMultiple=spec.datasets.some(d=>d.axis==='multiple'),hasPerShare=spec.datasets.some(d=>d.axis==='perShare');
        const scales={x:{title:{display:true,text:'Quý/năm',font:{size:10},color:'#4b5563'},stacked,grid:{display:false},ticks:{maxRotation:0,maxTicksLimit:5,font:{size:10}}}};
        if(hasMoney)scales.money={title:{display:false,text:unit,font:{size:10},color:'#4b5563'},type:'linear',axis:'y',position:'left',stacked,ticks:{maxTicksLimit:5,font:{size:10}},grid:{color:'#eef0f2'}};
        if(hasPercent)scales.percent={title:{display:false,text:'%',font:{size:10},color:'#4b5563'},type:'linear',axis:'y',position:hasMoney?'right':'left',ticks:{maxTicksLimit:5,font:{size:10},callback:v=>fmt(v,1)+'%'},grid:{drawOnChartArea:!hasMoney}};
        if(hasMultiple)scales.multiple={title:{display:false,text:'lần',font:{size:10},color:'#4b5563'},type:'linear',axis:'y',position:hasMoney||hasPercent?'right':'left',ticks:{maxTicksLimit:5,font:{size:10},callback:v=>fmt(v,2)+'x'},grid:{drawOnChartArea:!hasMoney&&!hasPercent}};
        if(hasPerShare)scales.perShare={title:{display:false,text:'đ/cp',font:{size:10},color:'#4b5563'},type:'linear',axis:'y',position:'left',ticks:{maxTicksLimit:5,font:{size:10}}};
        const datasets=spec.datasets.map(d=>({type:d.type,label:d.label,data:d.data,sourceKey:d.key,yAxisID:d.axis,stack:d.stack,borderColor:d.color,backgroundColor:d.color,borderWidth:d.type==='line'?1.6:0,pointRadius:d.type==='line'?2:0,maxBarThickness:30,spanGaps:false,tension:0,order:d.type==='line'?0:1}));
        actualFinancialCharts.push(new Chart(canvas,{type:'bar',data:{labels:periods.map(displayPeriod),datasets},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},scales,plugins:{legend:{position:'bottom',labels:{boxWidth:10,boxHeight:7,font:{size:10},usePointStyle:true,padding:8}},tooltip:{callbacks:{label:ctx=>ticker+' · '+ctx.dataset.label+': '+fmt(ctx.parsed.y,2)+' '+({percent:'%',multiple:'lần',perShare:'đ/cp',money:unit}[ctx.dataset.yAxisID]||''),afterLabel:ctx=>ctx.dataset.sourceKey==='pb'?(resolveStatementValue(byPeriod.get(periods[ctx.dataIndex]),'pb',rows,ticker).formula||'P/B cuối kỳ đã xác minh'):''}}}}}));
      }
      note.textContent=ticker+' · '+scope+' · '+unit+' / % · '+periods.length+' quý (từ '+displayPeriod(periods[0])+' đến '+displayPeriod(periods.at(-1))+') · Nguồn BCTC trong dự án. Chỉ hiện các chuỗi đủ mọi quý đã chọn; tăng trưởng cùng kỳ có thể trống nếu thiếu kỳ so sánh. Không dự phóng.';
    }
    function applyDailyProfile(ticker) {
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      // Valuation always uses the consolidated issuer basis where available,
      // otherwise explicitly documented standalone/issuer-only basis.
      const available=rowsFor(ticker).filter(r=>!hasUnverifiedReportScope(r)&&hasCoreFinancialData(r));
      const declaredScope=r=>String(r.source_validation?.pb_basis?.scope||r.source_validation?.source_scope||'').toLowerCase();
      const own=r=>/issuer_standalone|^separate$|parent_company/.test(declaredScope(r));
      const group=r=>!own(r)&&(/consolidated|hợp nhất/.test(declaredScope(r))||/consolidated|hợp nhất/i.test(r.report_type||''));
      const consolidated=available.filter(group);
      const standalone=available.filter(r=>own(r)||(!group(r)&&/riêng|báo cáo doanh nghiệp/i.test(r.report_type||'')));
      const rows=consolidated.some(r=>r.source_validation?.pb_basis)?consolidated:standalone.length?standalone:rowsForBasis(ticker,'consolidated').filter(r=>!hasUnverifiedReportScope(r)&&hasCoreFinancialData(r));
      const m=deriveDailyStockMetrics(ticker,dailyQuoteSnapshot?.quotes?.[ticker],rows,dailyQuoteSnapshot?.capital_events?.[ticker],today);
      const set=(id,value,title='')=>{const e=document.getElementById(id);if(e){e.textContent=value;e.title=title;}};
      const dateText=d=>d.split('-').reverse().join('/');
      const labels=[['stockProfileMarketCap','Vốn hóa tham chiếu'],['stockProfilePe','P/E tham chiếu'],['stockProfileEps','EPS 4 quý (tham chiếu)'],['stockProfilePb','P/B theo BCTC'],['stockStatMarketCap','Vốn hóa tham chiếu'],['stockStatPe','P/E tham chiếu'],['stockStatEps','EPS 4 quý (tham chiếu)'],['stockStatPb','P/B theo BCTC']];
      for(const [id,label] of labels){const e=document.getElementById(id)?.parentElement?.querySelector('span');if(e)e.textContent=label;}
      const dailyMove=$('#stockProfileChange'),dailyRange=$('#stockProfileIntraday');
      if(dailyMove){dailyMove.textContent='—';dailyMove.className='stock-session-change';dailyMove.title='Chưa có giá đóng cửa phiên trước đã đối chiếu';}
      if(dailyRange)dailyRange.textContent='';
      set('stockStatChange1d','—','Chưa có đối chiếu phiên trước');
      if(m.price===null){
        set('stockProfileDailyBasis','Chưa có giá phiên được đối chiếu; số liệu định giá hiện có là cuối kỳ BCTC.');
        set('stockStatMarketPeriod','Cuối kỳ BCTC');
        return;
      }
      const when='Đóng cửa '+dateText(m.date)+(m.stale?' · Dữ liệu cũ':'')+' · VNDIRECT/CafeF';
      const period=m.period?displayPeriod(m.period):'chưa có BCTC đủ cơ sở';
      let note='Định giá tham chiếu theo BCTC '+period+(m.scope && /standalone|separate|parent_company/.test(m.scope)?' (riêng lẻ/doanh nghiệp)':'')+'; EPS 4 quý / số CP cuối kỳ, không phải EPS công bố.';
      if(m.pbBasis==='reported_accounting_shares_capital_recognition_pending')note+=' P/B theo vốn đã ghi nhận, chưa phản ánh toàn bộ CP tăng vốn; không suy ra vốn hóa.';
      if(m.pbBasis==='ordinary_book_capital_less_reported_preferred_contribution')note+=' P/B trên vốn kế toán cổ phần phổ thông; quyền ưu đãi ngoài vốn góp chưa định lượng.';
      if(m.event)note+=' Vốn hóa theo CP đã phân phối '+dateText(m.event.event_date)+' (chưa xác minh đăng ký); P/B và EPS theo BCTC trước phát hành.';
      else if(m.cap!==null)note+=' Vốn hóa theo số CP BCTC.';
      set('stockProfilePrice',fmt(m.price,0)+' đ');set('stockProfilePriceDate',when);
      const q=dailyQuoteSnapshot?.quotes?.[ticker];
      const prior=q?.previous_close_vnd,priorDay=q?.previous_date;
      if(Number.isInteger(prior)&&prior>0&&/^\d{4}-\d{2}-\d{2}$/.test(priorDay||'')&&priorDay<m.date&&
          q.change_basis==='unadjusted_previous_session_close'&&q.sources.every(e=>e.previous_date===priorDay&&e.previous_close_vnd===prior)){
        const delta=m.price-prior,pct=delta/prior*100;
        const signed=(n,d)=> (n>0?'+':n<0?'−':'')+fmt(Math.abs(n),d);
        const value=signed(delta,0)+' đ ('+signed(pct,2)+'%)';
        const basis='So với giá đóng cửa chưa điều chỉnh phiên '+dateText(priorDay)+'; có thể khác giá tham chiếu sàn ngày GDKHQ.';
        if(dailyMove){dailyMove.textContent=value;dailyMove.className='stock-session-change '+(delta>0?'up':delta<0?'down':'flat');dailyMove.title=basis;}
        set('stockStatChange1d',value,basis);
      }
      const parts=[['open_vnd','Mở'],['low_vnd','Thấp'],['high_vnd','Cao']].filter(([k])=>Number.isInteger(q?.[k])&&q[k]>0&&q.sources.every(e=>e[k]===q[k])).map(([k,label])=>label+' '+fmt(q[k],0));
      if(dailyRange)dailyRange.textContent=parts.length?parts.join(' · ')+' đ':'';
      set('stockProfileDailyBasis',note,m.event?.source_url||'');
      set('stockStatMarketPeriod',when);
      set('stockStatPrice',fmt(m.price,0)+' đ');
      const cap=m.cap===null?'—':fmt(m.cap/(unitSelect?.value==='million'?1:1000),1);
      const metrics=[['MarketCap',cap,unitSelect?.value==='million'?'triệu':'tỷ'],['Pb',m.pb===null?'—':fmt(m.pb,2),'lần'],['Pe',m.pe===null?'—':fmt(m.pe,2),'lần'],['Eps',m.eps===null?'—':fmt(m.eps,0),'đ/cp']];
      for(const [key,val,unit] of metrics){set('stockProfile'+key,val==='—'?val:val+' '+unit,note);set('stockStat'+key,val==='—'?val:val+(key==='MarketCap'?'':' '+unit),note);}
      // Never present old quarter market metrics as today's observations.
      for(const key of ['Volume15d','Change1w','Change1m','Change3m','Change1y','Range52w','EnterpriseValue','Peg','Ps','EvEbitda'])set('stockStat'+key,'—','Chưa có dữ liệu phiên đủ căn cứ');
      set('stockProfileEv','—',industryFor(ticker)==='banking'?'Không phù hợp để định giá ngân hàng':'Chưa có EV và EBITDA 4 quý được xác minh');
    }
    async function loadDailyQuotes() {
      if(dailyQuoteLoading)return;
      dailyQuoteLoading=true;
      try {
        const doc=await (await fetchDataFile('stock-quotes.json')).json();
        if(doc.schema_version!==1 || !doc.quotes || typeof doc.quotes!=='object')throw new Error('Invalid daily quote schema');
        if(dailyQuoteSnapshot && String(doc.fetched_at)<String(dailyQuoteSnapshot.fetched_at))return;
        dailyQuoteSnapshot=doc;
        applyDailyProfile(String(symbolSelect?.value||'MBB').toUpperCase());
      } catch(error){console.warn('[daily stock quote]',error);}
      finally{dailyQuoteLoading=false;}
    }
    function renderProfile(ticker){
      if(!$('#stockCompanyProfile'))return;
      const rows=rowsForBasis(ticker).filter(r=>!hasUnverifiedReportScope(r)),latest=rows.slice().reverse().find(hasCoreFinancialData);
      const label=industryLabels[industryFor(ticker)]||'Doanh nghiệp niêm yết';
      const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v==null||v===''?'—':String(v);};
      set('stockProfileTicker',ticker);set('stockProfileIndustry',label);set('stockProfileName',profileCompanyNames[ticker]||snapshots.get(ticker)?.companyName||ticker);
      set('stockProfileCompanyTitle','Phân tích '+ticker);set('stockProfileIndustryTitle','Ngành '+label);
      const get=(row,key,t=ticker,rr=rows)=>row?resolveStatementValue(row,key,rr,t).value:null;
      const fmtMoney=k=>latest&&validNumber(get(latest,k))?statementNumber(get(latest,k),latest)+' '+(unitSelect?.value==='million'?'triệu':'tỷ'):'—';
      const fmtRatio=(k,u)=>latest&&validNumber(get(latest,k))?fmt(get(latest,k),2)+' '+u:'—';
      set('stockProfileChange','—');set('stockProfileIntraday','');
      set('stockProfilePrice',fmtRatio('price','đ'));set('stockProfilePriceDate',latest?displayPeriod(latest.period)+' · Giá cuối kỳ lịch sử, không realtime':'Chưa có giá theo snapshot');
      set('stockProfilePeriod',latest?displayPeriod(latest.period):'—');
      for(const [id,k] of [['stockProfileAssets','total_assets'],['stockProfileEquity','equity'],['stockProfileDebt','total_liabilities'],['stockProfileMarketCap','market_cap'],['stockProfileProfit','net_profit'],['stockProfileRevenue','revenue']])set(id,fmtMoney(k));
      for(const [id,k,u] of [['stockProfilePb','pb','lần'],['stockProfilePe','pe','lần'],['stockProfileEv','ev_ebitda','lần'],['stockProfileEps','eps','đ/cp'],['stockProfileRoa','roa','%'],['stockProfileRoe','roe','%']])set(id,fmtRatio(k,u));
      const source=$('#stockProfileSource');if(source){const url=latest?.source_url;source.hidden=!(typeof url==='string'&&/^https?:\/\//i.test(url));if(!source.hidden)source.href=url;else source.removeAttribute('href');}
      profileWatchRender(ticker);
      syncTechnicalFrame(ticker);
      if(profileTab!=='charts'||$('#stockProfileGallery')?.hidden){clearActualFinancialCharts();return;}
      drawActualFinancialCharts(ticker,rowsForBasis(ticker));
      const defs=[['revenue',revenueLabelFor(ticker),'bar'],['net_profit','LNST','bar'],['roe','ROE','line'],['operating_cash_flow','CFO','bar'],['pb','P/B','line'],['equity','Vốn chủ sở hữu','bar']];
      const known=[...new Set(rows.map(r=>r.period))].sort(),index=new Map(rows.map(r=>[r.period,r]));
      const qIndex=p=>Number(p.slice(0,4))*4+Number(p.slice(-1))-1;
      const last=known.length?qIndex(known.at(-1)):0,first=known.length?Math.max(qIndex(known[0]),last-11):1;
      const periods=Array.from({length:Math.max(0,last-first+1)},(_,i)=>Math.floor((first+i)/4)+'-Q'+((first+i)%4+1));
      const value=(row,k,rr,t)=>{
        if(!row)return null;
        const v=k==='operating_cash_flow'?cashflowValue(row,k,rr,t):get(row,k,t,rr);
        const isRatio=['roe','pb'].includes(k);
        if(!isRatio&&!/triệu|million|tỷ|billion|vnd|đồng/i.test(String(row.unit||'')))return null;
        return statementNumericValue(v,row,isRatio);
      };
      $('#stockProfileCompanyPreviews').innerHTML=defs.map(([k,n,type],i)=>profileMiniChart(n,periods.map(p=>value(index.get(p),k,rows,ticker)),advancedPalette[i],type)).join('');
      const peers=profilePeers(ticker),samePeriod=latest?.period;
      const peerRows=peers.map(t=>({t,rows:rowsForBasis(t).filter(r=>!hasUnverifiedReportScope(r))}));
      $('#stockProfileIndustryPreviews').innerHTML=defs.map(([k,n],i)=>profileMiniChart(k==='revenue'?'Doanh thu / thu nhập':n,peerRows.map(({t,rows:rr})=>value(rr.find(r=>r.period===samePeriod),k,rr,t)),advancedPalette[(i+2)%advancedPalette.length],'bar')).join('');
    }
    function setupCompanyProfile(){
      if(!$('#stockCompanyProfile'))return;
      const datalist=$('#stockProfileSymbols');if(datalist)datalist.innerHTML=symbols.map(t=>'<option value="'+t+'">'+escapeHtml(profileCompanyNames[t]||t)+'</option>').join('');
      const choose=t=>{if(!symbols.includes(t)){$('#stockProfileSearchMessage').textContent='Mã '+t+' chưa có trong danh mục '+symbols.length+' mã của dự án.';return;}$('#stockProfileSearchMessage').textContent='';$('#stockProfileSearch').value=t;symbolSelect.value=t;symbolSelect.dispatchEvent(new Event('change'));};
      $('#stockProfileSearchForm').addEventListener('submit',e=>{e.preventDefault();const t=$('#stockProfileSearch').value.trim().toUpperCase();if(t)choose(t);});
      $('#stockProfileSearch').addEventListener('change',e=>{const t=e.target.value.trim().toUpperCase();if(symbols.includes(t)&&t!==currentTicker())choose(t);});
      $('#stockProfileTabs').addEventListener('click',e=>{const b=e.target.closest('[data-profile-tab]');if(b)profilePickTab(b.dataset.profileTab);});
      $('#stockProfileDetails').addEventListener('click',()=>{profilePickTab('finance');$('#stockStatementTabs [data-statement="notes"]')?.click();});
      $('#stockProfileCompanyDashboard').addEventListener('click',()=>profileOpenEditor('company'));
      $('#stockProfileIndustryDashboard').addEventListener('click',()=>profileOpenEditor('industry'));
      $('#stockProfileLibraryButton').addEventListener('click',()=>{$('#stockProfileLibrary').hidden=!$('#stockProfileLibrary').hidden;});
      $('#stockProfileLibraryTemplates').innerHTML=[...$('#advancedChartPreset').options].map(o=>'<button type="button" data-profile-preset="'+o.value+'">'+escapeHtml(o.textContent)+'</button>').join('');
      $('#stockProfileLibraryTemplates').addEventListener('click',e=>{const b=e.target.closest('[data-profile-preset]');if(b)profileOpenEditor('company',b.dataset.profilePreset);});
      $('#stockProfileSaved').addEventListener('click',()=>profileOpenEditor('saved'));
      $('#stockProfileBlank').addEventListener('click',()=>profileOpenEditor('blank'));
      $('#stockProfileBack').addEventListener('click',profileHome);
      $('#stockProfileWatch').addEventListener('click',()=>{const t=currentTicker();profileWatch=profileWatch.includes(t)?profileWatch.filter(x=>x!==t):[...profileWatch,t];try{localStorage.setItem('solieu-watchlist-v1',JSON.stringify(profileWatch));}catch{}profileWatchRender(t);});
      $('#stockProfileWatchList').addEventListener('click',e=>{const b=e.target.closest('[data-profile-watch]');if(b)choose(b.dataset.profileWatch);});
      profileHome();
    }

    function drawSelectedCharts(ticker) {
      // Charts must use the same report basis as the statement table and overview.
      const rows = rowsForBasis(ticker);
      const labels = rows.map(item => periodLabel(item.period));
      const numericSeries = (field, label, type='line') => {
        const values = rows.map(item => validNumber(item[field]) ? Number(item[field]) : null);
        const valid = values.some(value => value !== null);
        return { type, label, data: values, borderWidth: 2, tension: .18, pointRadius: rows.length > 32 ? 0 : 3, spanGaps: false, _valid: valid };
      };
      const financial = [
        {field:'revenue',label:revenueLabelFor(ticker)},
        {field:'pretax_profit',label:'Lợi nhuận trước thuế'},
        {field:'net_profit',label:'Lợi nhuận sau thuế'}
      ].map(item=>({ ...item, values:rows.map(row=>statementNumericValue(resolveStatementValue(row,item.field,rows,ticker).value,row)) }));
      const financialAvailable = financial.filter(series=>series.values.some(value=>value!==null));
      drawChart('profit','stockProfitChart','stockProfitNote',{
        unit:((unitSelect?.value||'billion')==='billion'?'tỷ đồng':'triệu đồng'),labels, points:financialAvailable.flatMap(s=>s.values.filter(v=>v!==null)),
        datasets:financialAvailable.map(s=>({label:s.label,data:s.values,borderWidth:2,tension:.18,pointRadius:rows.length>32?0:3,spanGaps:false})),
        note:financialAvailable.length ? 'Đơn vị: ' + ((unitSelect?.value || 'billion') === 'billion' ? 'tỷ đồng' : 'triệu đồng') + '. Nguồn: snapshot báo cáo tài chính; kỳ chưa trích xuất hoặc chưa xác minh được để trống, không nội suy.' : '',
        emptyMessage:'Chưa có trường doanh thu hoặc lợi nhuận hợp lệ trong snapshot. Hãy trích xuất từ báo cáo gốc; website không tự ước tính.'
      });
      const balance = [
        {field:'total_assets',label:'Tổng tài sản'},
        {field:'total_liabilities',label:'Nợ phải trả'},
        {field:'equity',label:'Vốn chủ sở hữu'}
      ].map(item=>({ ...item, values:rows.map(row=>statementNumericValue(row[item.field],row)) }));
      const balanceAvailable=balance.filter(series=>series.values.some(value=>value!==null));
      drawChart('balance','stockBalanceChart','stockBalanceNote',{
        unit:((unitSelect?.value||'billion')==='billion'?'tỷ đồng':'triệu đồng'),labels,points:balanceAvailable.flatMap(s=>s.values.filter(v=>v!==null)),
        datasets:balanceAvailable.map(s=>({label:s.label,data:s.values,borderWidth:2,tension:.18,pointRadius:rows.length>32?0:3,spanGaps:false})),
        note:balanceAvailable.length?'Đơn vị: ' + ((unitSelect?.value || 'billion') === 'billion' ? 'tỷ đồng' : 'triệu đồng') + '. Cơ sở báo cáo: ' + ((basisSelect?.value || 'consolidated') === 'separate' ? 'riêng lẻ' : 'hợp nhất') + '; trùng với bảng đang chọn.':'',
        emptyMessage:'Chưa có số liệu tài sản, nợ hoặc vốn chủ sở hữu hợp lệ.'
      });
      const ratios=[
        {field:'roa',label:'ROA (%)'},
        {field:'roe',label:'ROE (%)'}
      ].map(item=>({ ...item, values:rows.map(row=>statementNumericValue(resolveStatementValue(row,item.field,rows,ticker).value,row,true)) }));
      const ratiosAvailable=ratios.filter(series=>series.values.some(value=>value!==null));
      drawChart('ratios','stockRatiosChart','stockRatiosNote',{
        unit:'%',labels,points:ratiosAvailable.flatMap(s=>s.values.filter(v=>v!==null)),
        datasets:ratiosAvailable.map(s=>({label:s.label,data:s.values,borderWidth:2,tension:.18,pointRadius:rows.length>32?0:3,spanGaps:false})),
        note:ratiosAvailable.length?'ROA/ROE lấy từ snapshot có nguồn. Các kỳ cần rà soát vẫn được đánh dấu ở bảng; không tự tính khi thiếu đầu vào.':'',
        emptyMessage:'Chưa có ROA/ROE được xác minh. Không tính tỷ số nếu thiếu dữ liệu đầu vào hoặc công thức nguồn.'
      });
    }

    function drawComparison() {
      const metric = $('#stockCompareMetric')?.value || 'net_profit';
      const period = $('#stockComparePeriod')?.value || '';
      const baseMeta = fieldMeta[metric] || fieldMeta.net_profit;
      const meta = metric === 'revenue'
        ? { ...baseMeta, label: revenueLabelFor(String(symbolSelect?.value || 'MBB').toUpperCase()) }
        : baseMeta;
      const compareIndustry = $('#stockCompareIndustry')?.value || 'all';
      const selectedIndustry = industryFor(String(symbolSelect?.value || 'MBB').toUpperCase());
      const compareSymbols = symbols.filter(ticker => compareIndustry === 'all' || industryFor(ticker) === selectedIndustry);
      const values = compareSymbols.map(ticker => {
        const tickerRows = rowsForBasis(ticker);
        const row = tickerRows.find(item=>item.period===period);
        const isRatio = ['roa','roe','pb'].includes(metric);
        const resolved = row ? resolveStatementValue(row,metric,tickerRows,ticker).value : null;
        return {ticker, value:row ? statementNumericValue(resolved,row,isRatio) : null, row};
      }).filter(item=>item.value!==null);
      drawChart('compare','stockCompareChart','stockCompareNote',{
        unit:meta.unit==='theo snapshot'?((unitSelect?.value||'billion')==='billion'?'tỷ đồng':'triệu đồng'):meta.unit,xUnit:'Mã cổ phiếu',type:'bar', labels:values.map(item=>item.ticker + (metric==='pb' && item.row?.source_validation?.pb_basis?.basis_type==='reported_accounting_shares_capital_recognition_pending' ? ' (theo vốn đã ghi nhận)' : (metric==='pb' && item.row?.source_validation?.pb_basis?.basis_type==='ordinary_book_capital_less_reported_preferred_contribution' ? ' (vốn góp ưu đãi)' : ''))), points:values.map(item=>item.value),
        datasets:values.length?[{label:meta.label+((meta.unit==='%'?' (%)':meta.unit==='lần'?' (lần)':'')),data:values.map(item=>item.value),borderWidth:1}]:[],
        beginAtZero:true,
        note:values.length?'Kỳ '+periodLabel(period)+' · '+meta.label+' · cơ sở '+((basisSelect?.value || 'consolidated') === 'separate' ? 'riêng lẻ' : 'hợp nhất')+'. Giá trị tiền tệ đã quy đổi sang cùng đơn vị hiển thị; doanh thu có thể khác định nghĩa tùy ngành.':'',
        emptyMessage:'Chưa có dữ liệu đã xác minh cho chỉ tiêu và kỳ so sánh đã chọn.'
      });
      const table = $('#stockCompareTable');
      if (table) {
        table.innerHTML = values.length
          ? '<table><thead><tr><th>Mã</th><th>Kỳ</th><th>'+escapeHtml(meta.label)+'</th><th>Đơn vị</th></tr></thead><tbody>'+values.map(item=>'<tr><td><strong>'+item.ticker+'</strong></td><td>'+escapeHtml(periodLabel(period))+'</td><td>'+numberOrDash(item.value)+(metric==='pb' && item.row?.source_validation?.pb_basis?.basis_type==='reported_accounting_shares_capital_recognition_pending' ? ' (theo vốn đã ghi nhận)' : (metric==='pb' && item.row?.source_validation?.pb_basis?.basis_type==='ordinary_book_capital_less_reported_preferred_contribution' ? ' (theo vốn góp ưu đãi)' : ''))+'</td><td>'+escapeHtml(['roa','roe'].includes(metric)?'%' : ['pb','pe','ev_ebitda'].includes(metric)?'lần':(unitSelect?.value || 'billion')==='billion'?'tỷ đồng':'triệu đồng')+'</td></tr>').join('')+'</tbody></table>'
          : '<div class="empty-state"><h3>Chưa có dữ liệu để so sánh</h3><p>Chỉ những giá trị có nguồn kiểm chứng mới được hiển thị.</p></div>';
      }
    }

    let activeStatement = 'balance';
    let periodOffset = 0;
    const statementPageSize = 12;
    const statementHead = $('#stockStatementHead');
    const statementHint = $('#stockStatementHint');
    const peerOptions = $('#stockPeerOptions');
    const unitSelect = $('#stockUnit');
    const basisSelect = $('#stockReportBasis');
    const cashflowBasisSelect = $('#stockCashflowBasis');
    const cashflowBasisLabel = $('#stockCashflowBasisLabel');
    const tableCompareMetric = $('#stockTableCompareMetric');

    const rowsForBasis = (ticker, basis = basisSelect?.value || 'consolidated') => {
      return rowsFor(ticker).filter(item => {
        // Keep scope-blocked source rows visible in consolidated mode for audit,
        // but their financial values are blanked by rowsFor until the scope is verified.
        if (hasUnverifiedReportScope(item)) return basis !== 'separate';
        const description = String(item.report_type || '').toLowerCase();
        // "KQKD riêng quý" describes the period, not the reporting entity.
        // Explicit consolidated scope takes precedence over incidental wording.
        const declared = String(item?.source_validation?.source_scope || item?.source_validation?.scope || '').toLowerCase();
        // Issuer standalone scope is explicit, including reports saying 'không phải hợp nhất'.
        if (declared === 'issuer_standalone') return basis === 'separate';
        if (declared === 'consolidated' || /hợp nhất/.test(description)) return basis !== 'separate';
        if (declared === 'parent_company' || /riêng lẻ|công ty mẹ|^bctc riêng\b/.test(description)) return basis === 'separate';
        return basis === 'separate' ? /riêng/.test(description) : !/riêng/.test(description);
      });
    };
    const plxAuditedCashPresentation = (item, ticker) => {
      const view = item?.source_validation?.audited_cashflow_presentation;
      return ticker === 'PLX' && item?.period === '2025-Q4' &&
        item?.source_validation?.source_scope === 'consolidated' &&
        !hasUnverifiedReportScope(item) &&
        view?.scope === 'consolidated' && view?.unit === 'VND' &&
        view?.status === 'corroborated_derived_presentation_pending_acceptance_tests' ? view : null;
    };
    const vhmAuditedCashPresentation = (item, ticker) => {
      const view = item?.source_validation?.audited_cashflow_presentation;
      return ticker === 'VHM' && item?.period === '2025-Q4' &&
        item?.source_validation?.source_scope === 'consolidated' &&
        item.source_validation.source_scope_verified === true &&
        !hasUnverifiedReportScope(item) &&
        view?.scope === 'consolidated' && view?.unit === 'million VND' &&
        view?.status === 'source_verified_audited_derived_presentation' &&
        view?.source_audit === 'reports/source-audits/VHM-2025Q4-audited-B03-two-signed-sources.json'
        ? view : null;
    };
    // Explicit quarter holds are authoritative, even when both YTD inputs exist.
    // Compatibility for the already recorded GEG/IDC/PLX source-evidence gates.
    // New recovery records should set quarter_cashflow_blocked_fields directly.
    const quarterCashflowBlocked = (item, field) => {
      const v = item?.source_validation;
      if (Array.isArray(v?.quarter_cashflow_blocked_fields) && v.quarter_cashflow_blocked_fields.includes(field)) return true;
      const unresolvedBridge =
        (item?.period === '2026-Q2' &&
          (v?.q2_standalone_cashflow_awaits_march31_restricted_cash_amount === true ||
           v?.accepted_issuer_comparison_basis?.B03_quarter_standalone_not_published_or_verified === true)) ||
        (item?.period === '2026-Q3' && v?.q3_parent_cashflow_quarter_still_blocked_by_signed_original_cff_discrepancy === true);
      return unresolvedBridge && [
        'operating_cash_flow','investing_cash_flow','financing_cash_flow','net_cash_change',
        'cash_beginning','cash_opening_basis_adjustment','capital_expenditure','dividends_paid',
        'foreign_exchange_effect','exchange_rate_effect_on_cash','asset_disposal_proceeds',
        'investment_disbursements','investment_recoveries','equity_investment_disbursements',
        'equity_investment_recoveries','investment_income_received','new_borrowings',
        'borrowing_repayments','share_issue_proceeds','capital_return_and_share_repurchase'
      ].includes(field);
    };
    const kbcOriginalCashComparison = (item, ticker, field) => {
      const v = item?.source_validation;
      const comparison = v?.original_cashflow_comparison;
      if (ticker !== 'KBC' || item?.period !== '2026-Q3' ||
          cashflowBasisSelect?.value === 'ytd' || hasUnverifiedReportScope(item) ||
          v?.source_scope !== 'consolidated' || v?.source_scope_verified !== true ||
          comparison?.scope !== 'consolidated' || comparison?.unit !== 'VND' ||
          comparison?.status !== 'source_verified_original_comparison' ||
          comparison?.source_audit !== 'reports/source-audits/KBC-2026Q3-original-comparison-R14.json') return null;
      const value = comparison.quarter_vnd?.[field];
      return Number.isSafeInteger(value) ? value / 1000000 : null;
    };
    // Source-approved VHM detail, with the same audited view as section totals.
    const vhmVerifiedCashDetail = (item, ticker, field) => {
      const allowed = ['asset_disposal_proceeds','investment_disbursements','investment_recoveries',
        'equity_investment_disbursements','equity_investment_recoveries','investment_income_received',
        'share_issue_proceeds','new_borrowings','borrowing_repayments'];
      const outflows = ['investment_disbursements','equity_investment_disbursements','borrowing_repayments'];
      const ytd = cashflowBasisSelect?.value === 'ytd';
      const key = ytd ? field + '_ytd' : field;
      if (ticker !== 'VHM' || !allowed.includes(field) || hasUnverifiedReportScope(item) ||
          item?.source_validation?.source_scope !== 'consolidated' ||
          item.source_validation.source_scope_verified !== true) return null;
      const audit = vhmAuditedCashPresentation(item,ticker);
      let value;
      if (audit) {
        if (!ytd && audit.withheld_quarter_fields?.includes(field)) return null;
        value = (ytd ? audit.annual_million_vnd : audit.quarter_million_vnd)?.[field];
      } else {
        if (!item.financial_line_items_manually_verified_fields?.includes(key) ||
            item.financial_line_items_rejected_fields?.includes(key) ||
            (!ytd && quarterCashflowBlocked(item,field))) return null;
        value = item[key];
      }
      return Number.isSafeInteger(value) && (outflows.includes(field) ? value <= 0 : value >= 0) ? value : null;
    };
    const cashflowValue = (item, field, rows, ticker) => {
      const mode = cashflowBasisSelect?.value || 'quarter';
      // R16 HHV: use saved reviewed H1 totals; financing detail has an independent identical-source gate below.
      if (mode==='ytd' && ticker==='HHV' && item?.symbol==='HHV' && item?.period==='2026-Q2' && !field.startsWith('hhv_financing_detail_')) {
        const s=item.source_validation, p=s?.r16_reviewed_h1_b03, x=p?.values_vnd, h=s?.reviewed_h1;
        const mapping={"operating_cash_flow":"operating_cash_flow_ytd","investing_cash_flow":"investing_cash_flow_ytd","financing_cash_flow":"financing_cash_flow_ytd","net_cash_change":"net_cash_change_ytd","cash_beginning":"cash_beginning","cash_ending":"cash_ending","foreign_exchange_effect":"foreign_exchange_effect_ytd","capital_expenditure":"capital_expenditure_ytd","dividends_paid":"dividends_paid_ytd"}, keys=Object.keys(mapping);
        if (hasUnverifiedReportScope(item) || s?.source_scope!=='consolidated' || s.source_scope_verified!==true || item.unit!=='triệu VND' || p?.status!=='canonical_reviewed_ytd' || p.scope!=='consolidated' || p.period!=='2026-H1' || p.unit!=='VND' || p.quarter_release!==false || p.source_pdf_sha256!=='306ffee5fefbe622999437bae77202ac597e349b21a6baa9bbeabf980ac78301' || h?.sha256!==p.source_pdf_sha256 || p.source_url!==h.source_url || !x || !keys.every(k=>Number.isSafeInteger(x[k])&&x[k]===h.values_vnd_except_eps?.[mapping[k]]) || x.operating_cash_flow+x.investing_cash_flow+x.financing_cash_flow!==x.net_cash_change || x.cash_beginning+x.net_cash_change+x.foreign_exchange_effect!==x.cash_ending) return null;
        const key=field==='exchange_rate_effect_on_cash'?'foreign_exchange_effect':field;
        return keys.includes(key)?x[key]/1e6:null;
      }
      // R16 PLX: official reviewed H1 and as-printed parent 9M; never infer a corrected CFF.
      if (mode === 'ytd' && ticker === 'PLX' && item?.symbol === 'PLX') {
        const s=item.source_validation, scope=s?.source_scope||s?.scope;
        if (item.period==='2026-Q2' && scope==='consolidated') {
          const p=s.r16_reviewed_h1_b03, x=p?.values_vnd, keys=["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","cash_beginning","foreign_exchange_effect","cash_ending"];
          if (hasUnverifiedReportScope(item) || item.unit!=='triệu VND' || s.source_scope_verified!==true || p?.status!=='canonical_reviewed_ytd' || p.scope!=='consolidated' || p.unit!=='VND' || p.period!=='2026-H1' || p.quarter_release!==false || p.source_pdf_sha256!=='e26c0d58e991895d3704c6b2417953b2fd962255af5197a33e24ed944bf3ccd6' || p.source_pages?.join(',')!=='12,13' || !x || !keys.every(k=>Number.isSafeInteger(x[k])) || x.operating_cash_flow+x.investing_cash_flow+x.financing_cash_flow!==x.net_cash_change || x.cash_beginning+x.net_cash_change+x.foreign_exchange_effect!==x.cash_ending) return null;
          return keys.includes(field)?x[field]/1e6:null;
        }
        if (item.period==='2026-Q3' && scope==='parent_company') {
          const p=s.r16_as_printed_b03, x=p?.values_vnd, keys=["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","dividends_paid"];
          if (hasUnverifiedReportScope(item) || item.unit!=='triệu VND' || s.source_scope_verified!==true || s.b03_original_visual_reviewed!==true || p?.status!=='official_as_printed_unreconciled_ytd' || p.scope!=='parent_company' || p.unit!=='VND' || p.period!=='2026-9M' || p.quarter_release!==false || p.source_pdf_sha256!=='a8073e73803664a01601be8b4e416cb33ec90bfd3eca05560bbed454edcbefef' || p.source_pages?.join(',')!=='7,8' || !x || !keys.every(k=>Number.isSafeInteger(x[k])) || x.financing_cash_flow!==Number(s.b03_cff_printed_vnd) || x.net_cash_change!==Number(s.b03_net_cashflow_reported_vnd) || x.dividends_paid!==Number(s.b03_financing_detail_lines_vnd?.['36']) || x.operating_cash_flow+x.investing_cash_flow+x.financing_cash_flow-x.net_cash_change!==-87654015000 || p.section_residual_vnd!==-87654015000) return null;
          return keys.includes(field)?x[field]/1e6:null;
        }
      }
      // R16 GEG: coherent signed reviewed H1, including the exact printed detail.
      // Retain original Q2 raw data, separate-quarter and parent scope unchanged.
      if (mode === 'ytd' && ticker === 'GEG' && item?.symbol === 'GEG' && item?.period === '2026-Q2' && /^BCTC hợp nhất(?:\s|$)/i.test(String(item.report_type||''))) {
        const p=item.source_validation?.r16_reviewed_h1_b03, x=p?.values_by_code_vnd;
        const v=item.source_validation;
        const required=["01","02","03","04","05","06","08","09","10","11","12","14","15","17","20","21","22","23","24","25","26","27","30","31","33","34","35","36","40","50","60","61","70"];
        const sum=ks=>ks.reduce((s,k)=>s+x[k],0);
        if (hasUnverifiedReportScope(item) || v?.source_scope_verified===false || (v?.source_scope && !/^consolidated(?:\s|$)/i.test(v.source_scope)) || v?.company_parent_or_consolidated==='parent' || item.unit!=='triệu VND' || v?.manually_visual_reviewed!==true ||
            p?.status!=='canonical_reviewed_ytd' || p.scope!=='consolidated' || p.unit!=='VND' || p.period!=='2026-H1' || p.quarter_release!==false || p.visual_verified!==true || p.pdf_pages?.join(',')!=='16,17' || p.uploaded_pdf_sha256!=='c5fcba1374cea2e2fc6e82eb66ccd4cf49320bd4a412c4c3f834d60c16ba700e' || p.source_audit!=='reports/source-audits/GEG-2026H1-user-uploaded-reviewed-note37-current-cashflow-version.json' || !x || !required.every(k=>Number.isSafeInteger(x[k]))) return null;
        const checks=[sum(['01','02','03','04','05','06'])-x['08'],sum(['08','09','10','11','12','14','15','17'])-x['20'],sum(['21','22','23','24','25','26','27'])-x['30'],sum(['31','33','34','35','36'])-x['40'],sum(['20','30','40'])-x['50'],sum(['50','60','61'])-x['70']];
        if (checks.join(',')!=='1,-1,0,0,0,0') return null;
        const concepts={"pretax":"01","depreciation":"02","provisions":"03","fx_revaluation":"04","investment_gains":"05","interest_expense":"06","before_wc":"08","receivables":"09","inventory":"10","payables":"11","prepaid":"12","interest_paid":"14","taxes_paid":"15","other_operating_paid":"17","capex":"21","disposal":"22","loans_out":"23","loans_in":"24","equity_investment":"25","equity_divestment":"26","interest_dividends_received":"27","share_issue":"31","borrowings":"33","repayments":"34","lease_repayments":"35","dividends":"36"};
        const totals={"operating_cash_flow":"20","investing_cash_flow":"30","financing_cash_flow":"40","net_cash_change":"50","cash_beginning":"60","foreign_exchange_effect":"61","cash_ending":"70","capital_expenditure":"21","dividends_paid":"36"};
        const code=field.startsWith('signed_ytd_detail_')?concepts[field.slice('signed_ytd_detail_'.length)]:totals[field];
        return code && Object.hasOwn(x,code)?x[code]/1e6:null;
      }
      // DPG reviewed H1 is a separate comparison, never a replacement of original
      // B03 or a standalone Q2. The verified archived source is already stored.
      if (field.startsWith('dpg_verified_h1_')) {
        const k=field.slice('dpg_verified_h1_'.length);
        const p=item?.source_validation?.reviewed_h1_verified_detail, x=item?.source_validation?.reviewed_h1?.values_vnd_except_eps;
        if (cashflowValue(item,'dpg_canonical_h1_total_assets',rows,ticker)===null ||
            p?.status!=='source_verified' || p.scope!=='consolidated' || p.period!=='2026-H1' ||
            p.version!=='reviewed' || p.unit!=='VND' || p.quarter_release!==false ||
            p.visual_proof?.pdf_sha256!=='8230f3a86b9035206f543cda448c7121d6ea449a6cd5595362eecb2fbf7990c1' ||
            p.visual_proof?.pages_1_based?.join(',')!=='8,9,11,12,42' ||
            p.visual_proof?.all_28_fields_match!==true || p.visual_proof?.opening_balance_and_ownership_verified!==true) return null;
        const b=p.b01_vnd, i=p.b02_ytd_vnd, v=p.valuation, h=p.half_year_ratios;
        const B=['short_term_investments','short_term_receivables','inventory','other_current_assets','long_term_receivables','fixed_assets','long_term_construction_in_progress','long_term_investments','other_non_current_assets','retained_earnings','nci_equity','ordinary_share_capital','share_premium','development_reserve'];
        const I=['cost_of_goods_sold','gross_profit','financial_income','financial_expense','interest_expense','selling_expense','admin_expense','share_of_profit_in_associates','operating_profit','other_income','other_expense','other_profit','income_tax_current','income_tax_deferred'];
        if (!b||!i||!B.every(z=>Number.isSafeInteger(b[z]))||!I.every(z=>Number.isSafeInteger(i[z]))||
            !['current_assets','non_current_assets','equity','gross','operating_profit','other_profit','pretax','pat'].every(z=>p.checks_vnd?.[z]===0)||
            x.cash_ending+b.short_term_investments+b.short_term_receivables+b.inventory+b.other_current_assets!==x.current_assets ||
            b.long_term_receivables+b.fixed_assets+b.long_term_construction_in_progress+b.long_term_investments+b.other_non_current_assets!==x.non_current_assets ||
            b.ordinary_share_capital+b.share_premium+b.development_reserve+b.retained_earnings+b.nci_equity!==x.equity ||
            x.revenue_ytd-i.cost_of_goods_sold!==i.gross_profit ||
            i.gross_profit+i.financial_income-i.financial_expense-i.selling_expense-i.admin_expense+i.share_of_profit_in_associates!==i.operating_profit ||
            i.other_income-i.other_expense!==i.other_profit || i.operating_profit+i.other_profit!==x.pretax_profit_ytd ||
            x.pretax_profit_ytd-i.income_tax_current-i.income_tax_deferred!==x.net_profit_ytd ||
            i.interest_expense<0 || i.interest_expense>i.financial_expense) return null;
        if(B.includes(k)) return b[k]/1000000;
        if(I.includes(k)) return i[k]/1000000;
        if(k==='pb'||k==='bvps'){
          if(v?.total_equity_vnd!==x.equity || v.nci_vnd!==b.nci_equity || v.parent_equity_vnd!==x.equity-b.nci_equity ||
             v.shares_outstanding!==118587096 || b.ordinary_share_capital!==v.shares_outstanding*10000 ||
             v.price_vnd!==38100 || v.price_date!=='2026-06-30' || Number(item.price)!==v.price_vnd ||
             v.parent_equity_vnd<=0) return null;
          return k==='pb'?v.price_vnd*v.shares_outstanding/v.parent_equity_vnd:v.parent_equity_vnd/v.shares_outstanding;
        }
        if(k==='roa'||k==='roe'){
          if(h?.opening_assets_vnd!==8127916614037 || h.opening_equity_vnd!==2924532806540 ||
             h.closing_assets_vnd!==x.total_assets || h.closing_equity_vnd!==x.equity || h.pat_vnd!==x.net_profit_ytd ||
             h.annualization_factor!==2) return null;
          return h.pat_vnd*400/(k==='roa'?h.opening_assets_vnd+h.closing_assets_vnd:h.opening_equity_vnd+h.closing_equity_vnd);
        }
        return null;
      }
      if (field.startsWith('dpg_reviewed_h1_') || field.startsWith('dpg_canonical_h1_')) {
        const canonical = field.startsWith('dpg_canonical_h1_');
        const key = field.slice(canonical ? 'dpg_canonical_h1_'.length : 'dpg_reviewed_h1_'.length);
        const v = item?.source_validation;
        const p = v?.reviewed_h1;
        const x = p?.values_vnd_except_eps;
        const fields = ['operating_cash_flow_ytd','investing_cash_flow_ytd','financing_cash_flow_ytd',
          'net_cash_change_ytd','cash_beginning','cash_ending','foreign_exchange_effect_ytd',
          'capital_expenditure_ytd','dividends_paid_ytd'];
        const canonicalFields = ['total_assets','current_assets','non_current_assets','total_liabilities',
          'current_liabilities','long_term_liabilities','equity','cash_ending','revenue_ytd','pretax_profit_ytd',
          'net_profit_ytd','net_profit_attributable_ytd','net_profit_non_controlling_interests_ytd','eps_ytd','diluted_eps_ytd'];
        if ((!canonical && mode !== 'ytd') || ticker !== 'DPG' || item?.symbol !== 'DPG' ||
            item?.period !== '2026-Q2' || !/^BCTC hợp nhất(?:\s|$)/i.test(String(item?.report_type || '')) ||
            v?.scope_validation_required === true || v?.source_scope_verified === false ||
            (v?.source_scope && !/^consolidated(?:\s|$)/i.test(v.source_scope)) ||
            v?.manually_visual_reviewed !== true || item?.unit !== 'triệu VND' ||
            p?.source_url !== 'https://www.datphuong.com.vn/storage/bctc/2026/bctc-hop-nhat-6t-dau-nam-2026-n.pdf' ||
            p?.sha256 !== '28fbe9c0bd398cc1f450c28351b37c47fcc49eb71d573d55a4ba8e6c709629fc' ||
            p?.signed_date !== '2026-08-25' || !(canonical ? canonicalFields : fields).includes(key) ||
            !x || !fields.every(k => Number.isSafeInteger(x[k])) ||
            !['cfo','cfi','cff','net','cash'].every(k => p?.exact_checks_vnd?.[k] === 0) ||
            x.operating_cash_flow_ytd + x.investing_cash_flow_ytd + x.financing_cash_flow_ytd !== x.net_cash_change_ytd ||
            x.cash_beginning + x.net_cash_change_ytd + x.foreign_exchange_effect_ytd !== x.cash_ending ||
            x.capital_expenditure_ytd > 0 || x.dividends_paid_ytd > 0) return null;
        // Also require the previously verified Q3 reviewed-H1 bridge; protects
        // against silently changing the comparator or its signed cash closing.
        const q3 = rows.find(r => r.period === '2026-Q3' && /^BCTC hợp nhất(?:\s|$)/i.test(String(r.report_type || '')));
        if (!q3 || !validNumber(q3.cash_beginning) || Math.round(q3.cash_beginning*1000000) !== x.cash_ending) return null;
        for (const k of ['operating_cash_flow','investing_cash_flow','financing_cash_flow']) {
          if (!validNumber(q3[k]) || !validNumber(q3[k+'_ytd']) ||
              Math.round(q3[k+'_ytd']*1000000)-Math.round(q3[k]*1000000) !== x[k+'_ytd']) return null;
        }
        if (canonical) {
          if (!canonicalFields.every(k=>Number.isSafeInteger(x[k])) ||
              !['assets','balance','debt','pat'].every(k=>p.exact_checks_vnd[k]===0) ||
              x.current_assets+x.non_current_assets!==x.total_assets ||
              x.total_liabilities+x.equity!==x.total_assets ||
              x.current_liabilities+x.long_term_liabilities!==x.total_liabilities ||
              x.net_profit_attributable_ytd+x.net_profit_non_controlling_interests_ytd!==x.net_profit_ytd) return null;
          return key.endsWith('eps_ytd') ? x[key] : x[key]/1000000;
        }
        return x[key]/1000000;
      }
      if (field.startsWith('hhv_financing_detail_')) {
        const k = field.slice('hhv_financing_detail_'.length);
        const proof = item?.source_validation?.hhv_financing_detail;
        const allowed = ['share_issue_proceeds','new_borrowings','borrowing_repayments','finance_lease_principal_repayments'];
        if (ticker !== 'HHV' || item?.period !== '2026-Q2' || !allowed.includes(k) ||
            hasUnverifiedReportScope(item) || item?.source_validation?.source_scope !== 'consolidated' ||
            item.source_validation.source_scope_verified !== true ||
            proof?.status !== 'source_verified_partial_financing' || proof?.scope !== 'consolidated' ||
            proof?.unit !== 'VND' || proof?.source_audit !== 'reports/source-audits/HHV-2026Q2-financing-three-signed-sources.json') return null;
        const values = mode === 'ytd' ? proof.ytd_vnd : proof.quarter_vnd;
        const total = mode === 'ytd' ? item.financing_cash_flow_ytd : item.financing_cash_flow;
        if (!values || !allowed.every(key => Number.isSafeInteger(values[key])) || !validNumber(total) ||
            allowed.reduce((sum,key)=>sum+values[key],0) !== Math.round(Number(total)*1000000) ||
            values.share_issue_proceeds < 0 || values.new_borrowings < 0 ||
            values.borrowing_repayments > 0 || values.finance_lease_principal_repayments > 0) return null;
        return values[k] / 1000000;
      }
      // R14: common signed-original YTD detail renderer. A verified YTD field
      // never authorizes a quarter subtraction, even when a subtotal is known.
      if (field.startsWith('signed_ytd_detail_')) {
        const concept = field.slice('signed_ytd_detail_'.length);
        const v = item?.source_validation;
        // Parent-only proof is separate from the shared consolidated proof; never fall through.
        if (v?.company_parent_or_consolidated === 'parent') {
          const p = v?.geg_q3_parent_b03_visual_recovery;
          const src = p?.source;
          if (mode !== 'ytd' || ticker !== 'GEG' || item?.symbol !== 'GEG' || item?.period !== '2026-Q3' ||
              hasUnverifiedReportScope(item) || !/^BCTC riêng lẻ(?:\s|$)/i.test(String(item?.report_type || '')) ||
              v?.manually_visual_reviewed !== true || v?.source_scope_verified === false ||
              (v?.source_scope && !/^parent\b/i.test(v.source_scope)) ||
              p?.scope !== 'parent' || p?.basis !== 'original_9m_ytd' || v?.source_unit !== 'VND' ||
              src?.visual_verified !== true || src?.full_pdf_hash_verified !== false ||
              !/^https:\/\/staticfile\.hsx\.vn\/Uploads\/UploadDocuments\//.test(String(item?.source_url || '')) ||
              src?.url !== item.source_url || src?.pdf_pages_1_based?.join(',') !== '6,7,8,9' ||
              src?.signed_date !== '2026-10-27') return null;
          const exact = (key, amount) => typeof key === 'string' && key.endsWith('_ytd') &&
            Number.isSafeInteger(amount) && p.exact_vnd?.[key] === amount &&
            item.financial_line_items_manually_verified_fields?.includes(key) &&
            !item.financial_line_items_rejected_fields?.includes(key) &&
            validNumber(item[key]) && Math.round(Number(item[key])*1000000) === amount;
          const group = Object.values(p.groups || {}).find(g => Object.hasOwn(g?.fields || {},concept));
          if (!group || !exact(group.total_key,group.total_vnd)) return null;
          const entries = Object.values(group.fields);
          if (!entries.length || !entries.every(e => exact(e.key,e.vnd)) ||
              entries.reduce((sum,e)=>sum+e.vnd,0) !== group.total_vnd) return null;
          const amount = group.fields[concept].vnd;
          const out = ['capex','loans_out','equity_investment','repayments','dividends','interest_paid','taxes_paid','other_operating_paid'];
          const into = ['disposal','loans_in','equity_divestment','interest_dividends_received','borrowings'];
          if ((out.includes(concept)&&amount>0)||(into.includes(concept)&&amount<0)) return null;
          return amount / 1000000;
        }
        const proof = v?.signed_b03_ytd_detail;
        const hash = v?.original_pdf_sha256 || v?.issuer_pdf_sha256;
        const hashVerified = /^[a-f0-9]{64}$/.test(String(hash || '')) && proof?.source_pdf_sha256 === hash;
        const visual = v?.geg_q3_b03_visual_recovery?.source;
        const visualVerified = proof?.source_identity_kind === 'official_visual_pages' &&
          ticker === 'GEG' && item?.period === '2026-Q3' &&
          v?.company_parent_or_consolidated === 'consolidated' &&
          visual?.visual_verified === true && visual?.full_pdf_hash_verified === false &&
          /^https:\/\/staticfile\.hsx\.vn\/Uploads\/UploadDocuments\//.test(String(item?.source_url || '')) &&
          proof?.source_document_url === item.source_url && visual.url === item.source_url &&
          Array.isArray(visual.pdf_pages_1_based) && visual.pdf_pages_1_based.join(',') === '9,10';

        if (mode !== 'ytd' || !['GEG','IDC'].includes(ticker) ||
            hasUnverifiedReportScope(item) || !/^BCTC hợp nhất\b/i.test(String(item?.report_type || '')) ||
            v?.manually_visual_reviewed !== true || v?.source_scope_verified === false ||
            (v?.source_scope && !/^consolidated\b/i.test(v.source_scope)) ||
            proof?.status !== 'source_verified_original_ytd_detail' || proof?.scope !== 'consolidated' ||
            proof?.unit !== 'VND' || proof?.ticker !== ticker || proof?.period !== item?.period ||
            proof?.source_audit !== 'reports/source-audits/GEG-IDC-2026-signed-ytd-detail-R14.json' ||
            !(hashVerified || visualVerified)) return null;
        const exact = (key,amount) => typeof key === 'string' && key.endsWith('_ytd') &&
          Number.isSafeInteger(amount) && item.financial_line_items_manually_verified_fields?.includes(key) &&
          !item.financial_line_items_rejected_fields?.includes(key) &&
          validNumber(item[key]) && Math.round(Number(item[key])*1000000) === amount;
        const group = Object.values(proof.groups || {}).find(g => Object.hasOwn(g?.fields || {},concept));
        if (!group || !exact(group.total_key,group.total_vnd)) return null;
        const entries = Object.values(group.fields);
        if (!entries.length || !entries.every(e => exact(e.key,e.vnd)) ||
            entries.reduce((sum,e)=>sum+e.vnd,0) !== group.total_vnd) return null;
        const amount = group.fields[concept].vnd;
        if (visualVerified && !entries.every(e => v.geg_q3_b03_visual_recovery.values_vnd?.[e.key] === e.vnd)) return null;
        const out = ['capex','loans_out','placements_out','equity_investment','repayments','lease_repayments','dividends','interest_paid','taxes_paid','other_operating_paid'];
        const into = ['disposal','loans_in','placements_in','interest_dividends_received','share_issue','borrowings'];
        if ((out.includes(concept)&&amount>0)||(into.includes(concept)&&amount<0)) return null;
        return amount / 1000000;
      }
      // TCX detail is shown only from explicitly verified fields, never from
      // cumulative fallback. Code 71 is as printed, not pure cash issuance.
      if (field.startsWith('tcx_detail_')) {
        const k = field.slice('tcx_detail_'.length);
        const key = mode === 'ytd' ? k + '_ytd' : k;
        const v = item?.source_validation;
        const proof = v?.tcx_cash_detail_evidence;
        const allowed = ['asset_disposal_proceeds','investment_disbursements','investment_recoveries',
          'share_issue_proceeds','new_borrowings','borrowing_repayments'];
        if (ticker !== 'TCX' || !allowed.includes(k) || hasUnverifiedReportScope(item) ||
            v?.source_scope !== 'issuer_standalone' || v?.source_scope_verified !== true ||
            !item.financial_line_items_manually_verified_fields?.includes(key) ||
            item.financial_line_items_rejected_fields?.includes(key) ||
            (mode !== 'ytd' && quarterCashflowBlocked(item,k)) || !validNumber(item[key])) return null;
        const amount = Number(item[key]);
        if (['investment_disbursements','borrowing_repayments'].includes(k) ? amount > 0 : amount < 0) return null;
        if (/^2026-/.test(item.period)) {
          const exact = proof?.verified_fields_vnd?.[key];
          if (proof?.status !== 'source_verified_detail' || proof?.scope !== 'issuer_standalone' ||
              proof?.unit !== 'VND' || proof?.source_audit !== 'reports/source-audits/TCX-2026-B03-detail-R14.json' ||
              !Number.isSafeInteger(exact) || Math.round(amount * 1000000) !== exact) return null;
        }
        return amount;
      }
      // NLG: derived net bank loan movement, corroborated by bank debt notes.
      // Keep distinct from BSR's reported net basis and never infer gross flows.
      if (field === 'nlg_net_bank_loan_movement') {
        const v = item?.source_validation;
        const proof = v?.net_bank_loan_comparison;
        const key = mode === 'ytd' ? 'net_borrowing_proceeds_reported_ytd' : 'net_borrowing_proceeds_reported';
        const amount = mode === 'ytd' ? proof?.ytd_vnd : proof?.quarter_vnd;
        const approved = ticker === 'NLG' && item?.period === '2026-Q3' &&
          !hasUnverifiedReportScope(item) && v?.source_scope === 'consolidated' &&
          v?.source_scope_verified === true && proof?.scope === 'consolidated' &&
          proof?.unit === 'VND' && proof?.status === 'source_verified_derived_net' &&
          proof?.source_audit === 'reports/source-audits/NLG-2026Q3-net-bank-loan-movement-R14.json' &&
          !item?.financial_line_items_rejected_fields?.includes(key);
        return approved && Number.isSafeInteger(amount) && validNumber(item[key]) &&
          Math.round(Number(item[key]) * 1000000) === amount ? amount / 1000000 : null;
      }
      // BSR's net borrowing is a source-reported net item, not gross receipts.
      if (field === 'net_borrowing_proceeds_reported') {
        const v = item?.source_validation;
        const key = mode === 'ytd' ? field + '_ytd' : field;
        const approved = ticker === 'BSR' && !hasUnverifiedReportScope(item) &&
          (v?.source_scope_verified === true || v?.q1_b03_verified === true) &&
          /consolidated|hợp nhất/i.test(String(v?.source_scope || '')) &&
          /net/i.test(String(v?.borrowing_basis || '')) &&
          !item?.financial_line_items_rejected_fields?.includes(key);
        return approved && validNumber(item[key]) ? Number(item[key]) : null;
      }
      // R16 HCM: exact signed reviewed H1 totals, not a cross-vintage standalone quarter.
      if (mode === 'ytd' && ticker === 'HCM' && item?.symbol === 'HCM' && item?.period === '2026-Q2') {
        const p=item.source_validation?.r16_reviewed_h1_b03, x=p?.values_vnd;
        const required=["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","cash_beginning","cash_ending"];
        if (hasUnverifiedReportScope(item) || item.source_validation?.source_scope!=='issuer_standalone' || item.source_validation?.source_scope_verified!==true || item.unit!=='triệu VND' || !/^BCTC riêng(?:\s|$)/i.test(String(item.report_type||'')) ||
            p?.status!=='canonical_reviewed_ytd' || p.scope!=='issuer_standalone' || p.unit!=='VND' || p.period!=='2026-H1' || p.quarter_release!==false || p.source_audit!=='reports/source-audits/HCM-2026Q3-visual-exact-vnd-cash-vintage.json' || p.source_pdf_sha256!=='b15b4a7c48009c332acc7806e3e5863e5164acc74c33a9514dd5a7c9566ac75f' || p.source_pages?.join(',')!=='15,16' || !x || !required.every(k=>Number.isSafeInteger(x[k])) ||
            x.operating_cash_flow+x.investing_cash_flow+x.financing_cash_flow!==x.net_cash_change || x.cash_beginning+x.net_cash_change!==x.cash_ending) return null;
        return required.includes(field)?x[field]/1e6:null;
      }
      // R16: present previously verified EY H1 B03 for NLG in YTD mode only.
      // Raw first-issued figures and verified separate-quarter amounts remain immutable.
      if (mode === 'ytd' && ticker === 'NLG' && item?.symbol === 'NLG' && item?.period === '2026-Q2') {
        const proof = item?.source_validation?.r16_reviewed_h1_b03;
        const x = proof?.values_vnd;
        const required = ["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","cash_beginning_reported_ytd","cash_ending","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received","noncontrolling_capital_contributions","new_borrowings","borrowing_repayments","dividends_paid"];
        const sum = names => names.reduce((s,k) => s+x[k],0);
        if (hasUnverifiedReportScope(item) || item?.source_validation?.source_scope !== 'consolidated' ||
            item?.source_validation?.source_scope_verified !== true || item?.unit !== 'triệu VND' ||
            proof?.status !== 'canonical_reviewed_ytd' || proof?.scope !== 'consolidated' || proof?.unit !== 'VND' ||
            proof?.source_audit !== 'reports/source-audits/NLG-2026Q3-visual-vnd-reviewed-H1.json' ||
            proof?.verified_mirror_sha256 !== 'a97844569ffb3727f23d2adcb5ac121684c021a057e5ecab85db617679857274' ||
            !x || !required.every(k=>Number.isSafeInteger(x[k])) ||
            sum(required.slice(0,3)) !== x.net_cash_change || x.cash_beginning_reported_ytd+x.net_cash_change !== x.cash_ending ||
            sum(required.slice(6,12)) !== x.investing_cash_flow || sum(required.slice(12)) !== x.financing_cash_flow) return null;
        const key = field === 'cash_beginning' ? 'cash_beginning_reported_ytd' : field;
        return required.includes(key) ? x[key]/1000000 : null;
      }
      // The first-issued statement remains immutable. Never mix its detail
      // rows with the audited cash-flow presentation.
      const audited = plxAuditedCashPresentation(item, ticker);
      if (audited) {
        const values = mode === 'ytd' ? audited.annual_vnd : audited.quarter_vnd;
        const value = values?.[field];
        return Number.isSafeInteger(value) ? value / 1000000 : null;
      }
      // VHM: use a coherent audited FY presentation, not an isolated code22
      // correction pasted into the first-issued CFI. Values already use million VND.
      const vhmAudited = vhmAuditedCashPresentation(item, ticker);
      if (vhmAudited) {
        if (mode !== 'ytd' && vhmAudited.withheld_quarter_fields?.includes(field)) return null;
        const values = mode === 'ytd' ? vhmAudited.annual_million_vnd : vhmAudited.quarter_million_vnd;
        const value = values?.[field];
        return Number.isSafeInteger(value) ? value : null;
      }
      // Do not resurrect an explicitly rejected quarter cell from YTD, aliases,
      // prior cash balances, or resolveStatementValue. YTD remains independent.
      if (mode !== 'ytd' && (quarterCashflowBlocked(item, field) ||
          item?.financial_line_items_rejected_fields?.includes(field))) return null;
      // A source-verified YTD row may still have an unresolved quarter basis.
      // Do not resurrect rejected quarterly amounts through aliases or fallback formulas.
      if (mode !== 'ytd' && item?.source_validation?.quarter_cashflow_status === 'pending_comparable_basis_and_reviewed_h1' &&
          ['cash_beginning','cash_opening_basis_adjustment','operating_cash_flow','investing_cash_flow','financing_cash_flow','capital_expenditure','dividends_paid','net_cash_change','foreign_exchange_effect'].includes(field)) {
        // HCM: only independently reconciled CFI/CFF section totals may pass.
        // Require the explicit exact-VND proof, matching top-level number and known scope.
        const proof = item?.source_validation?.quarter_cashflow_verified_partial_vnd?.[field];
        const supportedPartial = (ticker === 'HCM' && item.period === '2026-Q3' && ['investing_cash_flow','financing_cash_flow'].includes(field) && item.source_validation.source_scope === 'issuer_standalone') ||
          (ticker === 'HHV' && item.period === '2026-Q2' && field === 'financing_cash_flow' && item.source_validation.source_scope === 'consolidated');
        if (supportedPartial && item.source_validation.source_scope_verified === true &&
            !hasUnverifiedReportScope(item) && !item.financial_line_items_rejected_fields?.includes(field) &&
            Number.isSafeInteger(proof) && validNumber(item[field]) &&
            Math.round(Number(item[field]) * 1000000) === proof) return proof / 1000000;
        return null;
      }
      if (field === 'cash_opening_basis_adjustment') {
        return mode !== 'ytd' && item?.cashflow_period_basis === 'quarter_derived_mixed_vintage_explicit_adjustment' && validNumber(item?.[field]) ? Number(item[field]) : null;
      }
      if (field === 'foreign_exchange_effect') {
        const alias = mode === 'ytd' ? 'exchange_rate_effect_on_cash_ytd' : 'exchange_rate_effect_on_cash';
        const canonical = mode === 'ytd' ? 'foreign_exchange_effect_ytd' : field;
        if (!validNumber(item?.[canonical]) && validNumber(item?.[alias])) return Number(item[alias]);
      }
      if (mode !== 'ytd') {
        // Prefer a source-matched quarterly figure already present in the row.
        // rowsForBasis has already removed values that are not source-approved.
        if (validNumber(item?.[field])) return Number(item[field]);

        // A manually reviewed/pending row may still contain explicitly extracted
        // YTD cash-flow fields. Do not let its general review badge suppress a
        // valid Q1 amount or a Q2-Q4 difference when both source rows are present.
        // The allow-list/rejected-field filter in rowsFor remains the authority.
        if (String(item?.cashflow_period_basis || '').toLowerCase() === 'year_to_date') {
          const ytdKey = field + '_ytd';
          const currentYtd = validNumber(item?.[ytdKey]) ? Number(item[ytdKey]) : null;
          const match = String(item?.period || '').match(/^(\d{4})-Q([1-4])$/);
          if (currentYtd !== null && match) {
            const year = Number(match[1]), quarter = Number(match[2]);
            if (quarter === 1) return currentYtd;
            const prior = rows.find(row => row.period === year + '-Q' + (quarter - 1));
            const priorBasis = String(prior?.cashflow_period_basis || '').toLowerCase();
            const priorYtd = priorBasis === 'year_to_date' && validNumber(prior?.[ytdKey])
              ? Number(prior[ytdKey])
              : null;
            const priorQ1Quarter = quarter === 2 && prior?.period === year + '-Q1' &&
              priorBasis === 'quarterly_reported' && validNumber(prior?.[field])
              ? Number(prior[field])
              : null;
            if (priorYtd !== null) return currentYtd - priorYtd;
            if (priorQ1Quarter !== null) return currentYtd - priorQ1Quarter;
          }
        }
        return resolveStatementValue(item, field, rows, ticker).value;
      }
      if (field === 'cash_beginning') {
        for (const key of ['cash_beginning_reported_ytd','cash_beginning_ytd']) {
          if (validNumber(item?.[key])) return Number(item[key]);
        }
        const quarterOne = /^\d{4}-Q1$/.test(String(item?.period || ''));
        return quarterOne && validNumber(item?.cash_beginning) ? Number(item.cash_beginning) : null;
      }
      if (field === 'cash_ending') {
        for (const key of ['cash_ending_reported_ytd','cash_ending_ytd','cash_ending']) {
          if (validNumber(item?.[key])) return Number(item[key]);
        }
        return null;
      }
      const ytdKey = field + '_ytd';
      if (validNumber(item?.[ytdKey])) return Number(item[ytdKey]);
      const quarterOne = /^\d{4}-Q1$/.test(String(item?.period || ''));
      return quarterOne && validNumber(item?.[field]) ? Number(item[field]) : null;
    };
    const displayPeriod = value => String(value || '').replace(/^(\d{4})-Q([1-4])$/, (_, year, quarter) => 'Q' + quarter + '/' + year);
    const overviewNumber = (value, item, suffix = '') => {
      if (!validNumber(value)) return '—';
      const base = statementNumber(value, item, true);
      return base === '—' ? base : base + suffix;
    };
    const overviewMoney = (value, item) => {
      if (!validNumber(value)) return '—';
      const unit = (unitSelect?.value || 'billion') === 'billion' ? ' tỷ' : ' triệu';
      return statementNumber(value, item, false) + unit;
    };
    const firstNumber = (item, names) => {
      for (const name of names) if (validNumber(item?.[name])) return item[name];
      return null;
    };
    const firstValue = (item, names) => {
      for (const name of names) if (item?.[name] !== null && item?.[name] !== undefined && String(item[name]).trim() !== '') return item[name];
      return null;
    };
    const formatPct = value => validNumber(value)
      ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2, minimumFractionDigits: 1 }).format(Number(value)) + '%'
      : '—';
    const formatPlain = value => validNumber(value)
      ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(value))
      : '—';
    const styleChange = (id, value) => {
      const element = document.getElementById(id);
      if (!element) return;
      const textValue = String(value ?? '').trim();
      element.classList.toggle('is-negative', textValue.startsWith('-'));
      element.classList.toggle('is-positive', textValue !== '—' && textValue !== '' && !textValue.startsWith('-') && !/^0([,.]0+)?%$/.test(textValue));
    };
    const percentageChange = (field, current, rows, ticker = String(symbolSelect?.value || 'MBB').toUpperCase()) => {
      if (!current) return '—';
      const currentValue = resolveStatementValue(current, field, rows, ticker).value;
      if (!validNumber(currentValue)) return '—';
      const match = String(current.period || '').match(/^(\d{4})-Q([1-4])$/);
      if (!match) return '—';
      const previousPeriod = (Number(match[1]) - 1) + '-Q' + match[2];
      const previous = rows.find(row => row.period === previousPeriod);
      if (!previous) return '—';
      const previousValue = resolveStatementValue(previous, field, rows, ticker).value;
      if (!validNumber(previousValue) || Number(previousValue) === 0) return '—';
      const change = (Number(currentValue) - Number(previousValue)) / Math.abs(Number(previousValue)) * 100;
      if (!Number.isFinite(change)) return '—';
      const formatted = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(change);
      return (change > 0 ? '+' : '') + formatted + '%';
    };
    function renderFinancialOverview(ticker) {
      const allRows = rowsForBasis(ticker);
      const latest = allRows.slice().reverse().find(hasCoreFinancialData);
      const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value == null || value === '' ? '—' : String(value);
      };
      const allSummaryIds = [
        'stockStatsSymbol','stockStatsMeta','stockStatsUnit','stockStatMarketPeriod','stockStatPeriod','stockStatRevenue','stockStatRevenueYoY',
        'stockStatPretax','stockStatPretaxYoY','stockStatNet','stockStatNetYoY','stockStatPrice','stockStatVolume15d','stockStatChange1d',
        'stockStatChange1w','stockStatChange1m','stockStatChange3m','stockStatChange1y','stockStatRange52w','stockStatMarketCap',
        'stockStatEnterpriseValue','stockStatEps','stockStatPe','stockStatPeg','stockStatPb','stockStatEvEbitda','stockStatPs','stockStatBasis',
        'stockStatAssets','stockStatCurrentAssets','stockStatCash','stockStatShortInvestments','stockStatInventory','stockStatCurrentLiabilities',
        'stockStatLiabilities','stockStatEquity','stockStatOperatingCash','stockStatInvestingCash','stockStatFinancingCash','stockStatCapex',
        'stockStatFcf','stockStatGrossMargin','stockStatNetMargin','stockStatDebtAssets','stockStatDebtEquity','stockStatEquityAssets',
        'stockStatRoa','stockStatRoe','stockStatCurrentRatio'
      ];
      setText('stockStatsSymbol', ticker);
      setText('stockStatsUnit', 'Đơn vị: ' + ((unitSelect?.value || 'billion') === 'billion' ? 'tỷ đồng' : 'triệu đồng'));
      if (!latest) {
        setText('stockStatsMeta', 'Chưa có kỳ báo cáo đủ dữ liệu cho mã và phạm vi đang chọn.');
        allSummaryIds.filter(id => id !== 'stockStatsSymbol' && id !== 'stockStatsMeta' && id !== 'stockStatsUnit').forEach(id => setText(id, '—'));
        setText('stockStatsSourceNote', 'Chưa có snapshot tài chính để hiển thị nguồn và trạng thái kiểm chứng.');
        const sourceLink = document.getElementById('stockStatsSource');
        if (sourceLink) sourceLink.hidden = true;
        const statusBadge = document.getElementById('stockStatStatus');
        if (statusBadge) { statusBadge.textContent = 'Chưa có dữ liệu'; statusBadge.className = 'financial-status financial-status-pending'; }
        return;
      }
      const period = displayPeriod(latest.period);
      const rows = allRows;
      const statusBadgeData = verificationBadge(latest);
      const statusBadge = document.getElementById('stockStatStatus');
      setText('stockStatsMeta', period + ' · ' + (basisSelect?.value === 'separate' ? 'Báo cáo riêng lẻ' : 'Báo cáo hợp nhất') + ' · Nguồn: ' + (snapshots.get(ticker)?.sourceName || 'snapshot tài chính'));
      setText('stockStatPeriod', period);
      const latestRevenue = resolveStatementValue(latest, 'revenue', rows, ticker).value;
      setText('stockStatRevenue', overviewMoney(latestRevenue, latest));
      setText('stockStatRevenueLabel', revenueLabelFor(ticker) + ' kỳ gần nhất');
      setText('stockStatRevenueYoYLabel', revenueLabelFor(ticker) + ' (YoY)');
      const revenueYoY = percentageChange('revenue', latest, rows, ticker);
      const pretaxYoY = percentageChange('pretax_profit', latest, rows, ticker);
      const netYoY = percentageChange('net_profit', latest, rows, ticker);
      setText('stockStatRevenueYoY', revenueYoY);
      setText('stockStatPretax', overviewMoney(latest.pretax_profit, latest));
      setText('stockStatPretaxYoY', pretaxYoY);
      setText('stockStatNet', overviewMoney(latest.net_profit, latest));
      setText('stockStatNetYoY', netYoY);
      [['stockStatRevenueYoY',revenueYoY],['stockStatPretaxYoY',pretaxYoY],['stockStatNetYoY',netYoY]].forEach(([id,value]) => styleChange(id,value));

      const price = firstNumber(latest, ['price','last_price','current_price','close','market_price']);
      const high52 = firstNumber(latest, ['high_52w','high_52_week','fifty_two_week_high','week52_high']);
      const low52 = firstNumber(latest, ['low_52w','low_52_week','fifty_two_week_low','week52_low']);
      setText('stockStatPrice', price === null ? '—' : formatPlain(price) + ' đ');
      setText('stockStatVolume15d', formatPlain(firstNumber(latest, ['avg_volume_15d','average_volume_15d','volume_avg_15d','avg_volume_15_days'])));
      const change1d = formatPct(firstNumber(latest, ['change_1d_pct','pct_change_1d','change_day_pct','daily_change_pct']));
      const change1w = formatPct(firstNumber(latest, ['change_1w_pct','pct_change_1w','change_week_pct','weekly_change_pct']));
      const change1m = formatPct(firstNumber(latest, ['change_1m_pct','pct_change_1m','change_month_pct','monthly_change_pct']));
      const change3m = formatPct(firstNumber(latest, ['change_3m_pct','pct_change_3m','quarter_change_pct']));
      const change1y = formatPct(firstNumber(latest, ['change_1y_pct','pct_change_1y','year_change_pct','yearly_change_pct']));
      setText('stockStatChange1d', change1d);
      setText('stockStatChange1w', change1w);
      setText('stockStatChange1m', change1m);
      setText('stockStatChange3m', change3m);
      setText('stockStatChange1y', change1y);
      [['stockStatChange1d',change1d],['stockStatChange1w',change1w],['stockStatChange1m',change1m],['stockStatChange3m',change3m],['stockStatChange1y',change1y]].forEach(([id,value]) => styleChange(id,value));
      setText('stockStatRange52w', high52 !== null || low52 !== null ? (high52 === null ? '—' : formatPlain(high52)) + ' / ' + (low52 === null ? '—' : formatPlain(low52)) + ' đ' : '—');
      setText('stockStatMarketCap', overviewNumber(firstNumber(latest, ['market_cap','market_cap_vnd']), latest));
      setText('stockStatEnterpriseValue', overviewNumber(firstNumber(latest, ['enterprise_value','ev']), latest));
      setText('stockStatEps', overviewNumber(latest.eps, latest, ' đ/cp'));
      setText('stockStatPe', overviewNumber(latest.pe, latest, ' lần'));
      setText('stockStatPeg', overviewNumber(latest.peg, latest, ' lần'));
      setText('stockStatPb', overviewNumber(latest.pb, latest, ' lần'));
      setText('stockStatEvEbitda', overviewNumber(firstNumber(latest, ['ev_ebitda','evToEbitda']), latest, ' lần'));
      setText('stockStatPs', overviewNumber(firstNumber(latest, ['ps','p_s']), latest, ' lần'));
      setText('stockStatBasis', basisSelect?.value === 'separate' ? 'Riêng lẻ' : 'Hợp nhất');
      for (const [id, key] of [
        ['stockStatAssets','total_assets'],['stockStatCurrentAssets','current_assets'],['stockStatCash','cash_and_equivalents'],
        ['stockStatShortInvestments','short_term_investments'],['stockStatInventory','inventory'],
        ['stockStatCurrentLiabilities','current_liabilities'],['stockStatLiabilities','total_liabilities'],['stockStatEquity','equity'],
        ['stockStatOperatingCash','operating_cash_flow'],['stockStatInvestingCash','investing_cash_flow'],['stockStatFinancingCash','financing_cash_flow'],
        ['stockStatCapex','capital_expenditure']
      ]) setText(id, overviewMoney(resolveStatementValue(latest, key, rows, ticker).value, latest));

      const operatingCashValue = resolveStatementValue(latest, 'operating_cash_flow', rows, ticker).value;
      const capexValue = resolveStatementValue(latest, 'capital_expenditure', rows, ticker).value;
      const operatingCash = validNumber(operatingCashValue) ? Number(operatingCashValue) : null;
      const capex = validNumber(capexValue) ? Number(capexValue) : null;
      const fcf = operatingCash !== null && capex !== null ? operatingCash - Math.abs(capex) : null;
      setText('stockStatFcf', fcf === null ? '—' : overviewMoney(fcf, latest));
      const grossValue = resolveStatementValue(latest, 'gross_profit', rows, ticker).value;
      const revenueValueForMargin = resolveStatementValue(latest, 'revenue', rows, ticker).value;
      const grossProfit = validNumber(grossValue) ? Number(grossValue) : null;
      const revenue = validNumber(revenueValueForMargin) ? Number(revenueValueForMargin) : null;
      const netProfit = firstNumber(latest, ['net_profit']);
      setText('stockStatGrossMargin', grossProfit !== null && revenue !== null && revenue !== 0 ? formatPct(grossProfit/revenue*100) : '—');
      setText('stockStatNetMargin', netProfit !== null && revenue !== null && revenue !== 0 ? formatPct(netProfit/revenue*100) : '—');

      const assets = firstNumber(latest, ['total_assets']);
      const liabilities = firstNumber(latest, ['total_liabilities']);
      const equity = firstNumber(latest, ['equity']);
      const debtAssets = assets !== null && assets !== 0 && liabilities !== null ? liabilities / assets * 100 : null;
      const debtEquity = equity !== null && equity !== 0 && liabilities !== null ? liabilities / equity : null;
      const equityAssets = assets !== null && assets !== 0 && equity !== null ? equity / assets * 100 : null;
      const currentAssets = firstNumber(latest, ['current_assets']);
      const currentLiabilities = firstNumber(latest, ['current_liabilities']);
      const currentRatio = currentAssets !== null && currentLiabilities !== null && currentLiabilities !== 0 ? currentAssets / currentLiabilities : null;
      setText('stockStatDebtAssets', formatPct(debtAssets));
      setText('stockStatDebtEquity', debtEquity === null ? '—' : formatPlain(debtEquity) + ' lần');
      setText('stockStatEquityAssets', formatPct(equityAssets));
      setText('stockStatCurrentRatio', currentRatio === null ? '—' : formatPlain(currentRatio) + ' lần');
      setText('stockStatRoa', overviewNumber(resolveStatementValue(latest, 'roa', rows, ticker).value, latest, '%'));
      setText('stockStatRoe', overviewNumber(resolveStatementValue(latest, 'roe', rows, ticker).value, latest, '%'));
      if (statusBadge) { statusBadge.textContent = statusBadgeData.label; statusBadge.className = 'financial-status financial-status-' + statusBadgeData.kind; }
      const detailReview = latest.financial_line_items_status === 'auto_extracted_pending_visual_review'
        ? ' · Chỉ tiêu chi tiết: trích xuất tự động, chờ đối chiếu PDF'
        : latest.financial_line_items_status === 'manual_review_required'
          ? ' · Chỉ tiêu chi tiết: thiếu số đáng tin cậy, cần rà soát PDF thủ công'
          : '';
      setText('stockStatsSourceNote', (latest.report_type || 'Báo cáo tài chính') + (latest.published_at ? ' · Công bố: ' + dateFmt(latest.published_at) : '') + (latest.source_pages ? ' · ' + latest.source_pages : '') + detailReview);
      const sourceLink = document.getElementById('stockStatsSource');
      if (sourceLink) {
        const url = typeof latest.source_url === 'string' && /^https?:\/\//i.test(latest.source_url) ? latest.source_url : '';
        if (url) { sourceLink.href = url; sourceLink.hidden = false; }
        else sourceLink.hidden = true;
      }
    }
    // Convert source monetary units consistently for tables, KPI cards and all charts.
    // Ratio fields (ROA/ROE, multiples) are passed with isRatio=true and are not scaled.
    const statementNumericValue = (value, item, isRatio = false) => {
      if (!validNumber(value)) return null;
      let numeric = Number(value);
      if (!isRatio) {
        const sourceUnit = String(item?.unit || '').toLowerCase();
        const sourceIsMillion = /triệu|million/.test(sourceUnit);
        const sourceIsBillion = /tỷ|billion/.test(sourceUnit);
        if ((unitSelect?.value || 'billion') === 'billion') {
          if (sourceIsMillion) numeric /= 1000;
          else if (!sourceIsBillion && /vnd|đồng/.test(sourceUnit)) numeric /= 1e9;
        } else {
          if (sourceIsBillion) numeric *= 1000;
          else if (!sourceIsMillion && /vnd|đồng/.test(sourceUnit)) numeric /= 1e6;
        }
      }
      return Number.isFinite(numeric) ? numeric : null;
    };
    const statementNumber = (value, item, isRatio = false) => {
      const numeric = statementNumericValue(value, item, isRatio);
      if (numeric === null) return '—';
      return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(numeric);
    };

    // Resolve a statement cell from a source field first, then apply only
    // accounting identities whose required source inputs are present. Derived
    // values remain presentation-only and carry a tooltip explaining the formula.
    const resolveStatementValue = (item, key, rows = [], ticker = String(symbolSelect?.value || 'MBB').toUpperCase()) => {
      if (!item) return { value: null, formula: '' };
      const rejectedDetailFields = new Set(
        Array.isArray(item?.financial_line_items_rejected_fields)
          ? item.financial_line_items_rejected_fields.map(String)
          : []
      );
      if (rejectedDetailFields.has(key) || quarterCashflowBlocked(item, key)) return { value: null, formula: '' };
      if (key === 'pb' && validNumber(item.pb) && item.source_validation?.pb_basis) {
        if (item.source_validation.pb_basis.basis_type === 'reported_accounting_shares_capital_recognition_pending') {
          const basis = item.source_validation.pb_basis;
          const reported = Number(basis.reported_ordinary_shares_outstanding);
          const issued = Number(basis.issuer_notice_outstanding_shares);
          const fmt = n => Number.isSafeInteger(n) && n > 0 ? n.toLocaleString('vi-VN') : 'chưa xác minh';
          return { value: Number(item.pb), formula: 'P/B theo vốn đã ghi nhận: dùng VCSH thuộc cổ đông công ty mẹ theo BCTC và ' + fmt(reported) + ' CP ghi nhận; số CP theo công bố phát hành là ' + fmt(issued) + '. Hai cơ sở khác nhau về thời điểm ghi nhận. Không phải P/B sau tăng vốn hoặc vốn hóa thực tế; không tự cộng tiền phát hành vào VCSH.' };
        }
        if (item.source_validation.pb_basis.basis_type === 'ordinary_book_capital_less_reported_preferred_contribution') {
          return { value: Number(item.pb), formula: 'P/B theo vốn góp ưu đãi: giá đóng cửa gốc × CP phổ thông lưu hành / (VCSH hợp nhất − NCI − vốn cổ phần ưu đãi mã 411b). Cổ tức và mua lại đã ghi sổ không trừ lần nữa. Không phải giá trị thanh lý, quyền ưu tiên theo hợp đồng hoặc sau pha loãng.' };
        }
        if (item.source_validation.pb_basis.basis_type === 'reported_shares_paid_rights_subscription_open') {
          return { value: Number(item.pb), formula: 'P/B theo BCTC cuối kỳ: giá đóng cửa sau ngày không hưởng quyền, đợt chào bán thu tiền chưa kết thúc; dùng số CP và VCSH đã ghi nhận, không cộng vốn hoặc cổ phiếu phát hành sau kỳ. Không phải P/B quy đổi sau hoàn tất chào bán.' };
        }
        if (item.source_validation.pb_basis.basis_type === 'post_entitlement_issuer_confirmed_allocation') {
          const pbBasis = item.source_validation.pb_basis;
          const formatShares = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value).toLocaleString('vi-VN') : 'chưa xác minh';
          return { value: Number(item.pb), formula: 'P/B sau quyền (quy đổi): BCTC ghi ' + formatShares(pbBasis.reported_ordinary_shares_outstanding) + ' CP; số định giá sau phân phối ' + formatShares(pbBasis.valuation_shares_outstanding) + ' CP. Giá đóng cửa sau quyền / BVPS quy đổi; không phải vốn hóa theo số CP đăng ký tại cuối quý.' };
        }
        return { value: Number(item.pb), formula: 'P/B cuối kỳ = giá đóng cửa chưa điều chỉnh / BVPS thuộc cổ đông công ty mẹ; số cổ phiếu lưu hành cùng kỳ.' };
      }
      const industry = industryFor(String(ticker || 'MBB').toUpperCase());

      // For securities companies the official statement's operating-revenue
      // subtotal is the comparable top-line measure; the generic "revenue"
      // field may refer to a different extracted line.
      if (key === 'revenue' && industry === 'securities' &&
          !rejectedDetailFields.has('broker_total_operating_revenue') &&
          validNumber(item.broker_total_operating_revenue)) {
        return { value: item.broker_total_operating_revenue, formula: 'Lấy trực tiếp từ trường Tổng doanh thu hoạt động của BCTC công ty chứng khoán.' };
      }
      if (validNumber(item[key])) return { value: item[key], formula: '' };

      // Normalize source-field aliases used by different statement extractors.
      // Keep the report-specific source field authoritative; only fall back when
      // the display key is absent and an equivalent source field is numeric.
      const statementFieldAliases = {
        share_of_profit_in_associates: ['share_of_profit_associates'],
        non_controlling_interest_profit: ['bank_non_controlling_profit']
      };
      const sourceAlias = (statementFieldAliases[key] || []).find(alias =>
        !rejectedDetailFields.has(alias) && validNumber(item[alias])
      );
      if (sourceAlias) {
        return {
          value: item[sourceAlias],
          formula: 'Ánh xạ từ trường nguồn ' + sourceAlias + ' của cùng kỳ báo cáo.'
        };
      }

      // rowsForBasis has already removed every value that is not manually
      // verified, explicitly corrected, or matched to an accepted source row.
      // A row-level manual-review badge must not suppress formulas whose every
      // input survived that allow-list (for example gross profit, tax, or bank
      // subtotals). An unconfirmed report scope remains a hard block.
      if (hasUnverifiedReportScope(item)) {
        return { value: item[key] ?? null, formula: '' };
      }

      const num = field => !rejectedDetailFields.has(field) && validNumber(item[field]) ? Number(item[field]) : null;
      if (key === 'revenue') {
        if (industry === 'banking' &&
            /lợi nhuận trước dự phòng/i.test(String(item.revenue_calculation || '')) &&
            num('bank_pre_provision_operating_profit') !== null &&
            num('bank_operating_expenses') !== null) {
          return {
            value: num('bank_pre_provision_operating_profit') + Math.abs(num('bank_operating_expenses')),
            formula: 'Tính theo ghi chú nguồn: lợi nhuận trước dự phòng + chi phí hoạt động.'
          };
        }
        if (industry !== 'banking' && industry !== 'securities' &&
            num('gross_profit') !== null && num('cost_of_goods_sold') !== null) {
          return {
            // Vietstock extractors may encode cost of goods sold as either a
            // positive expense or a negative deduction. The signed source value
            // is authoritative: revenue = gross profit + signed COGS.
            value: num('gross_profit') + num('cost_of_goods_sold'),
            formula: 'Doanh thu tái lập = lợi nhuận gộp + giá vốn hàng bán theo dấu ghi nhận trong cùng kỳ báo cáo.'
          };
        }
      }

      if (key === 'gross_profit' && industry !== 'banking' && industry !== 'securities' &&
          num('revenue') !== null && num('cost_of_goods_sold') !== null) {
        return {
          // Preserve the source sign convention; do not force COGS positive.
          value: num('revenue') - num('cost_of_goods_sold'),
          formula: 'Lợi nhuận gộp = doanh thu thuần − giá vốn hàng bán theo dấu ghi nhận trong cùng kỳ.'
        };
      }

      if (key === 'bank_net_interest_income' &&
          num('bank_interest_income') !== null && num('bank_interest_expense') !== null) {
        return {
          value: num('bank_interest_income') - Math.abs(num('bank_interest_expense')),
          formula: 'Thu nhập lãi thuần = thu nhập lãi − giá trị tuyệt đối của chi phí lãi.'
        };
      }
      if (key === 'bank_net_service_income' &&
          num('bank_service_income') !== null && num('bank_service_expense') !== null) {
        return {
          value: num('bank_service_income') - Math.abs(num('bank_service_expense')),
          formula: 'Lãi thuần dịch vụ = thu nhập dịch vụ − giá trị tuyệt đối của chi phí dịch vụ.'
        };
      }

      // Reverse-map a bank's interest/service income or expense only when the
      // corresponding net subtotal is also present in the same source row.
      // Expenses are displayed as negative values by the table's expense style.
      if (industry === 'banking' && key === 'bank_interest_expense' &&
          num('bank_interest_income') !== null && num('bank_net_interest_income') !== null) {
        return {
          value: num('bank_interest_income') - num('bank_net_interest_income'),
          formula: 'Chi phí lãi = thu nhập lãi − thu nhập lãi thuần; ba dòng lấy từ cùng kỳ BCTC ngân hàng.'
        };
      }
      if (industry === 'banking' && key === 'bank_interest_income' &&
          num('bank_net_interest_income') !== null && num('bank_interest_expense') !== null) {
        return {
          value: num('bank_net_interest_income') + Math.abs(num('bank_interest_expense')),
          formula: 'Thu nhập lãi = thu nhập lãi thuần + giá trị tuyệt đối của chi phí lãi.'
        };
      }
      if (industry === 'banking' && key === 'bank_service_expense' &&
          num('bank_service_income') !== null && num('bank_net_service_income') !== null) {
        return {
          value: num('bank_service_income') - num('bank_net_service_income'),
          formula: 'Chi phí dịch vụ = thu nhập dịch vụ − lãi thuần dịch vụ; ba dòng lấy từ cùng kỳ BCTC ngân hàng.'
        };
      }
      if (industry === 'banking' && key === 'bank_service_income' &&
          num('bank_net_service_income') !== null && num('bank_service_expense') !== null) {
        return {
          value: num('bank_net_service_income') + Math.abs(num('bank_service_expense')),
          formula: 'Thu nhập dịch vụ = lãi thuần dịch vụ + giá trị tuyệt đối của chi phí dịch vụ.'
        };
      }

      // The bank income statement subtotal equals the sum of net interest,
      // net service, FX, trading/investment securities, other operating income,
      // and dividend/capital income. Reconstruct one missing component only
      // when every other component from the same source row is numeric.
      const bankIncomeComponents = [
        'bank_net_interest_income','bank_net_service_income','bank_fx_net_income',
        'bank_trading_securities_net','bank_investment_securities_net',
        'bank_other_operating_net','bank_dividend_and_capital_income'
      ];
      if (industry === 'banking' && bankIncomeComponents.includes(key) && num('revenue') !== null) {
        const missingComponents = bankIncomeComponents.filter(field => !validNumber(item[field]));
        if (missingComponents.length === 1 && missingComponents[0] === key) {
          const otherComponents = bankIncomeComponents.filter(field => field !== key)
            .map(field => resolveStatementValue(item, field, rows, ticker).value);
          if (otherComponents.every(validNumber)) {
            return {
              value: num('revenue') - otherComponents.reduce((sum, value) => sum + Number(value), 0),
              formula: 'Chỉ tiêu được tái lập từ tổng thu nhập hoạt động trừ toàn bộ sáu thành phần thu nhập ngân hàng còn lại; mọi thành phần còn lại đều phải có trong cùng kỳ.'
            };
          }
        }
      }

      if (key === 'bank_pre_provision_operating_profit' &&
          num('revenue') !== null && num('bank_operating_expenses') !== null) {
        return {
          value: num('revenue') - Math.abs(num('bank_operating_expenses')),
          formula: 'Lợi nhuận trước dự phòng = tổng thu nhập hoạt động − chi phí hoạt động.'
        };
      }

      if (key === 'bank_non_controlling_profit' && industry === 'banking' &&
          num('net_profit') !== null && num('net_profit_attributable') !== null) {
        return {
          value: num('net_profit') - num('net_profit_attributable'),
          formula: 'Lợi ích cổ đông không kiểm soát = lợi nhuận sau thuế hợp nhất − lợi nhuận sau thuế thuộc cổ đông công ty mẹ.'
        };
      }

      // For non-bank, non-broker consolidated statements, derive NCI only when
      // the same-period parent/NCI bridge is explicitly reconciled or the raw
      // source NCI line independently matches the two displayed profit values.
      // This avoids exposing a residual when an OCR parent-profit candidate is
      // present but has not passed a source reconciliation.
      if (key === 'non_controlling_interest_profit' &&
          industry !== 'banking' && industry !== 'securities' &&
          /hợp nhất|consolidated/i.test(String(item.report_type || '')) &&
          num('net_profit') !== null && num('net_profit_attributable') !== null) {
        const nciDifference = num('net_profit') - num('net_profit_attributable');
        const nciCheck = item.income_statement_source_checks?.parent_nci_residual_vnd ??
          item.core_source_checks?.parent_nci_residual_vnd;
        const rawNciVnd = item.income_statement_source_raw_vnd?.nci_profit ??
          item.core_source_raw_vnd?.nci_profit;
        const rawNciMillion = validNumber(rawNciVnd) ? Number(rawNciVnd) / 1000000 : null;
        const rawNciMatches = rawNciMillion !== null &&
          Math.abs(nciDifference - rawNciMillion) <= Math.max(0.000001, Math.abs(rawNciMillion) * 0.0001);
        if (nciCheck === 0 || rawNciMatches) {
          return {
            value: nciDifference,
            formula: 'Lợi ích cổ đông không kiểm soát = lợi nhuận sau thuế hợp nhất − lợi nhuận sau thuế thuộc cổ đông công ty mẹ; cầu nối NCI phải được xác nhận bằng kiểm tra nguồn hoặc dòng NCI raw cùng kỳ.'
          };
        }
      }

      if (key === 'broker_net_operating_profit' && industry === 'securities' &&
          ['broker_total_operating_revenue','broker_total_operating_expenses','broker_financial_income','broker_financial_expense','broker_admin_expenses'].every(field => num(field) !== null)) {
        return {
          value: num('broker_total_operating_revenue') - Math.abs(num('broker_total_operating_expenses')) +
            num('broker_financial_income') - Math.abs(num('broker_financial_expense')) - Math.abs(num('broker_admin_expenses')),
          formula: 'Lợi nhuận thuần hoạt động CTCK = doanh thu hoạt động − chi phí hoạt động + doanh thu tài chính − chi phí tài chính − chi phí quản lý CTCK.'
        };
      }

      if (key === 'operating_profit' && industry !== 'banking' && industry !== 'securities' &&
          ['gross_profit','financial_income','financial_expense','selling_expense','admin_expense'].every(field => num(field) !== null)) {
        const associateProfit = num('share_of_profit_in_associates') ?? 0;
        return {
          value: num('gross_profit') + num('financial_income') - Math.abs(num('financial_expense')) +
            associateProfit - Math.abs(num('selling_expense')) - Math.abs(num('admin_expense')),
          formula: 'Lợi nhuận hoạt động = lợi nhuận gộp + doanh thu tài chính − chi phí tài chính + lãi/lỗ công ty liên kết − chi phí bán hàng − chi phí quản lý doanh nghiệp.'
        };
      }

      if (key === 'income_tax' && num('pretax_profit') !== null && num('net_profit') !== null) {
        return {
          value: num('pretax_profit') - num('net_profit'),
          formula: 'Thuế thu nhập doanh nghiệp tổng = lợi nhuận trước thuế − lợi nhuận sau thuế; chỉ tái lập khi cả hai dòng cùng kỳ đều có.'
        };
      }

      const ytdFields = new Set([
        'operating_cash_flow','capital_expenditure','investing_cash_flow','financing_cash_flow',
        'foreign_exchange_effect','dividends_paid','net_cash_change'
      ]);
      if (ytdFields.has(key) && String(item.cashflow_period_basis || '').toLowerCase() === 'year_to_date') {
        const ytdKey = key + '_ytd';
        const currentYtd = num(ytdKey);
        const periodMatch = String(item.period || '').match(/^(\d{4})-Q([1-4])$/);
        if (currentYtd !== null && periodMatch) {
          const year = Number(periodMatch[1]), quarter = Number(periodMatch[2]);
          if (quarter === 1) {
            return { value: currentYtd, formula: 'Số phát sinh quý I bằng số lũy kế quý I theo BCTC VietstockFinance.' };
          }
          const priorPeriod = year + '-Q' + (quarter - 1);
          const prior = rows.find(row => row.period === priorPeriod);
          const priorCashflowBasis = String(prior?.cashflow_period_basis || '').toLowerCase();
          // A Q1 statement may be stored as quarterly_reported rather than YTD.
          // Since Q1 quarter flow equals Jan–Mar YTD, it is a valid baseline for
          // deriving Q2 from the H1 statement, provided the Q1 source field exists.
          const priorQ1IsEquivalentToYtd = quarter === 2 &&
            prior?.period === year + '-Q1' &&
            priorCashflowBasis === 'quarterly_reported';
          if (prior &&
              (priorCashflowBasis === 'year_to_date' || priorQ1IsEquivalentToYtd) &&
              !hasUnverifiedReportScope(prior) &&
              String(prior.verification_status || '').toLowerCase() !== 'manual_review_required_pending_extraction' &&
              String(prior.core_financial_extraction_status || '').toLowerCase() !== 'manual_review_required_pending_extraction' &&
              validNumber(prior[ytdKey])) {
            return {
              value: currentYtd - Number(prior[ytdKey]),
              formula: 'Số phát sinh quý = số lũy kế kỳ hiện tại − số lũy kế quý liền trước cùng năm.'
            };
          }
        }
      }

      if (key === 'cash_beginning') {
        const periodMatch = String(item.period || '').match(/^(\d{4})-Q([1-4])$/);
        if (periodMatch) {
          const year = Number(periodMatch[1]), quarter = Number(periodMatch[2]);
          if (quarter === 1 &&
              String(item.cashflow_period_basis || '').toLowerCase() === 'year_to_date' &&
              num('cash_beginning_reported_ytd') !== null) {
            return {
              value: num('cash_beginning_reported_ytd'),
              formula: 'Tiền đầu kỳ quý I lấy từ số dư đầu kỳ được ghi trong BCTC lũy kế.'
            };
          }
          if (quarter > 1) {
            const prior = rows.find(row => row.period === year + '-Q' + (quarter - 1));
            if (prior && !hasUnverifiedReportScope(prior) &&
                String(prior.verification_status || '').toLowerCase() !== 'manual_review_required_pending_extraction' &&
                String(prior.core_financial_extraction_status || '').toLowerCase() !== 'manual_review_required_pending_extraction' &&
                validNumber(prior.cash_ending)) {
              return {
                value: Number(prior.cash_ending),
                formula: 'Tiền đầu quý được đối chiếu bằng tiền và tương đương tiền cuối quý liền trước trong cùng phạm vi báo cáo.'
              };
            }
          }
        }
      }

      if (key === 'net_cash_change') {
        const flowKeys = ['operating_cash_flow','investing_cash_flow','financing_cash_flow','foreign_exchange_effect'];
        const flows = flowKeys.map(field => resolveStatementValue(item, field, rows, ticker));
        if (flows.every(result => validNumber(result.value))) {
          return {
            value: flows.reduce((sum, result) => sum + Number(result.value), 0),
            formula: 'Lưu chuyển tiền thuần = lưu chuyển kinh doanh + đầu tư + tài chính + ảnh hưởng tỷ giá.'
          };
        }
      }

      if (key === 'cash_ending') {
        const beginning = resolveStatementValue(item, 'cash_beginning', rows, ticker);
        const change = resolveStatementValue(item, 'net_cash_change', rows, ticker);
        if (validNumber(beginning.value) && validNumber(change.value)) {
          return {
            value: Number(beginning.value) + Number(change.value),
            formula: 'Tiền cuối kỳ = tiền đầu kỳ + lưu chuyển tiền thuần trong kỳ; chỉ tính khi cả hai đầu vào cùng kỳ có.'
          };
        }
      }

      if ((key === 'roa' || key === 'roe')) {
        const basisText = (String(item.quarter_profit_basis || '') + ' ' + String(item.report_type || '')).toLowerCase();
        const quarterSpecific = /cột phát sinh(?: riêng)? (?:trong )?quý|phát sinh riêng của quý|quý được trích xuất|cột phát sinh riêng/.test(basisText);
        const averageKey = key === 'roa' ? 'average_total_assets' : 'average_equity';
        if (quarterSpecific && num('net_profit') !== null && num(averageKey) !== null && num(averageKey) !== 0) {
          return {
            value: num('net_profit') / num(averageKey) * 400,
            formula: (key.toUpperCase() + ' = lợi nhuận sau thuế riêng quý / số dư bình quân đầu-cuối quý × 4 × 100.')
          };
        }
      }

      return { value: item[key] ?? null, formula: '' };
    };

    const getStatementRows = () => {
      const activeTicker = String(symbolSelect?.value || 'MBB').toUpperCase();
      const activeIndustry = industryFor(activeTicker);
      const revenueRowLabel = activeIndustry === 'banking'
        ? 'Tổng thu nhập hoạt động'
        : activeIndustry === 'securities'
          ? 'Doanh thu hoạt động'
          : 'Doanh thu thuần';
      if (activeStatement === 'balance') {
        if (activeIndustry === 'banking') return [
          { label: 'A. TÀI SẢN NGÂN HÀNG', type: 'section' },
          { label: 'Tiền mặt, vàng bạc, đá quý', key: 'bank_cash_on_hand', level: 1 },
          { label: 'Tiền gửi tại Ngân hàng Nhà nước', key: 'bank_deposits_at_state_bank', level: 1 },
          { label: 'Tiền gửi và cho vay các tổ chức tín dụng khác', key: 'bank_deposits_and_loans_to_credit_institutions', level: 1 },
          { label: 'Cho vay khách hàng (số dư thuần)', key: 'bank_customer_loans', level: 1 },
          { label: 'Trong đó: dư nợ cho vay gộp', key: 'bank_customer_loans_gross', level: 2 },
          { label: 'Trong đó: dự phòng rủi ro cho vay', key: 'bank_customer_loan_loss_allowance', level: 2 },
          { label: 'Chứng khoán kinh doanh', key: 'bank_trading_securities', level: 1 },
          { label: 'Công cụ tài chính phái sinh và tài sản tài chính khác', key: 'bank_derivatives_and_other_financial_assets', level: 1 },
          { label: 'Chứng khoán đầu tư', key: 'bank_investment_securities', level: 1 },
          { label: 'Trong đó: chứng khoán sẵn sàng để bán', key: 'bank_available_for_sale_securities', level: 2 },
          { label: 'Trong đó: chứng khoán giữ đến ngày đáo hạn', key: 'bank_held_to_maturity_securities', level: 2 },
          { label: 'Trong đó: dự phòng giảm giá chứng khoán', key: 'bank_investment_securities_allowance', level: 2 },
          { label: 'Góp vốn, đầu tư dài hạn', key: 'bank_contributions_and_long_term_investments', level: 1 },
          { label: 'Bất động sản đầu tư', key: 'bank_investment_property', level: 1 },
          { label: 'Tài sản cố định', key: 'fixed_assets', level: 1 },
          { label: 'Tài sản có khác', key: 'bank_other_assets', level: 1 },
          { label: 'TỔNG CỘNG TÀI SẢN', key: 'total_assets', strong: true },
          { label: 'B. NỢ PHẢI TRẢ NGÂN HÀNG', type: 'section' },
          { label: 'Nợ Chính phủ và Ngân hàng Nhà nước', key: 'bank_government_and_state_bank_liabilities', level: 1 },
          { label: 'Tiền gửi và vay từ các tổ chức tín dụng khác', key: 'bank_deposits_and_borrowings_from_credit_institutions', level: 1 },
          { label: 'Công cụ tài chính phái sinh và các khoản nợ tài chính khác', key: 'bank_derivatives_and_other_financial_liabilities', level: 1 },
          { label: 'Tiền gửi khách hàng', key: 'bank_customer_deposits', level: 1 },
          { label: 'Phát hành giấy tờ có giá', key: 'bank_valuable_papers', level: 1 },
          { label: 'Vốn tài trợ, ủy thác đầu tư', key: 'bank_funding_and_trust_liabilities', level: 1 },
          { label: 'Nợ khác', key: 'bank_other_liabilities', level: 1 },
          { label: 'Trong đó: lãi, phí phải trả', key: 'bank_interest_payable', level: 2 },
          { label: 'Trong đó: thuế TNDN hoãn lại phải trả', key: 'bank_deferred_tax_liability', level: 2 },
          { label: 'Trong đó: khoản phải trả và công nợ khác', key: 'bank_other_payables_and_liabilities', level: 2 },
          { label: 'Trong đó: dự phòng rủi ro phải trả khác', key: 'bank_other_provisions', level: 2 },
          { label: 'TỔNG NỢ PHẢI TRẢ', key: 'total_liabilities', strong: true },
          { label: 'Vốn chủ sở hữu', key: 'equity', level: 1 },
          { label: 'Vốn và các quỹ của tổ chức tín dụng', key: 'bank_capital_and_funds', level: 2 },
          { label: 'Quỹ của tổ chức tín dụng', key: 'bank_reserves', level: 2 },
          { label: 'Chênh lệch tỷ giá hối đoái', key: 'bank_fx_difference', level: 2 },
          { label: 'Lợi nhuận sau thuế chưa phân phối', key: 'retained_earnings', level: 1 },
          { label: 'TỔNG NỢ VÀ VỐN CHỦ SỞ HỮU', formula: 'total_sources', strong: true }
        ];
        if (activeIndustry === 'securities') return [
          { label: 'A. TÀI SẢN CÔNG TY CHỨNG KHOÁN', type: 'section' },
          { label: 'Tiền và tương đương tiền', key: 'cash_and_equivalents', level: 1 },
          { label: 'Tài sản tài chính FVTPL', key: 'broker_fvtpl_assets', level: 1 },
          { label: 'Đầu tư nắm giữ đến ngày đáo hạn', key: 'broker_held_to_maturity_assets', level: 1 },
          { label: 'Các khoản cho vay', key: 'broker_lending_assets', level: 1 },
          { label: 'Tài sản tài chính sẵn sàng để bán', key: 'broker_afs_assets', level: 1 },
          { label: 'Các khoản phải thu', key: 'broker_receivables', level: 1 },
          { label: 'Tài sản dài hạn', key: 'non_current_assets', level: 1 },
          { label: 'Tài sản cố định', key: 'fixed_assets', level: 1 },
          { label: 'TỔNG CỘNG TÀI SẢN', key: 'total_assets', strong: true },
          { label: 'B. NỢ PHẢI TRẢ CÔNG TY CHỨNG KHOÁN', type: 'section' },
          { label: 'Vay ngắn hạn', key: 'broker_short_term_borrowings', level: 1 },
          { label: 'Trái phiếu phát hành ngắn hạn', key: 'broker_short_term_bonds', level: 1 },
          { label: 'Trái phiếu phát hành dài hạn', key: 'broker_long_term_bonds', level: 1 },
          { label: 'Tiền gửi của khách hàng', key: 'broker_customer_deposits', level: 1 },
          { label: 'TỔNG NỢ PHẢI TRẢ', key: 'total_liabilities', strong: true },
          { label: 'Vốn chủ sở hữu', key: 'equity', level: 1 },
          { label: 'Lợi nhuận sau thuế chưa phân phối', key: 'retained_earnings', level: 1 },
          { label: 'TỔNG NỢ VÀ VỐN CHỦ SỞ HỮU', formula: 'total_sources', strong: true }
        ];
        return [
        { label: 'A. TÀI SẢN', type: 'section' },
        { label: 'I. Tài sản ngắn hạn', key: 'current_assets', level: 1 },
        { label: 'Tiền và tương đương tiền', key: 'cash_and_equivalents', level: 1 },
        { label: 'Đầu tư tài chính ngắn hạn', key: 'short_term_investments', level: 1 },
        { label: 'Các khoản phải thu ngắn hạn', key: 'short_term_receivables', level: 1 },
        { label: 'Hàng tồn kho', key: 'inventory', level: 1 },
        { label: 'II. Tài sản dài hạn', key: 'non_current_assets', level: 1 },
        { label: 'Tài sản cố định', key: 'fixed_assets', level: 1 },
        { label: 'TỔNG CỘNG TÀI SẢN', key: 'total_assets', strong: true },
        { label: 'B. NỢ PHẢI TRẢ VÀ VỐN CHỦ SỞ HỮU', type: 'section' },
        { label: 'I. Nợ ngắn hạn', key: 'current_liabilities', level: 1 },
        { label: 'II. Nợ dài hạn', key: 'long_term_liabilities', level: 1 },
        { label: 'Tổng nợ phải trả', key: 'total_liabilities', strong: true },
        { label: 'III. Vốn chủ sở hữu', key: 'equity', level: 1 },
        { label: 'Lợi nhuận sau thuế chưa phân phối', key: 'retained_earnings', level: 1 },
        { label: 'TỔNG NỢ VÀ VỐN CHỦ SỞ HỮU', formula: 'total_sources', strong: true },
        ...(activeTicker === 'DPG' ? [
          {label:'B01 — BẢN CHUẨN SOÁT XÉT 30/06/2026 (CHỈ TIÊU ĐÃ XÁC MINH)',type:'section'},
          ...[['Đầu tư tài chính ngắn hạn','short_term_investments'],['Phải thu ngắn hạn','short_term_receivables'],['Hàng tồn kho','inventory'],['Tài sản ngắn hạn khác','other_current_assets'],['Phải thu dài hạn','long_term_receivables'],['Tài sản cố định','fixed_assets'],['Xây dựng cơ bản dở dang','long_term_construction_in_progress'],['Đầu tư tài chính dài hạn','long_term_investments'],['Tài sản dài hạn khác','other_non_current_assets'],['LNST chưa phân phối','retained_earnings'],['Lợi ích CĐ không kiểm soát','nci_equity'],['Vốn cổ phần phổ thông','ordinary_share_capital'],['Thặng dư vốn','share_premium'],['Quỹ đầu tư phát triển','development_reserve']].map(([label,key])=>({label:label+' — soát xét',key:'dpg_verified_h1_'+key,level:1})),
          ...[['Tài sản ngắn hạn','current_assets'],['Tài sản dài hạn','non_current_assets'],
            ['Tổng tài sản','total_assets'],['Tiền và tương đương tiền','cash_ending'],
            ['Nợ ngắn hạn','current_liabilities'],['Nợ dài hạn','long_term_liabilities'],
            ['Tổng nợ phải trả','total_liabilities'],['Vốn chủ sở hữu','equity']].map(([label,key])=>({label:label+' — soát xét',key:'dpg_canonical_h1_'+key,level:1}))
        ] : [])
        ];
      }
      if (activeStatement === 'income') {
        if (activeIndustry === 'banking') return [
          { label: 'KẾT QUẢ HOẠT ĐỘNG KINH DOANH NGÂN HÀNG', type: 'section' },
          { label: 'Tổng thu nhập hoạt động', key: 'revenue', strong: true },
          { label: 'Thu nhập lãi và các khoản thu nhập tương tự', key: 'bank_interest_income', level: 1 },
          { label: 'Chi phí lãi và các khoản chi phí tương tự', key: 'bank_interest_expense', level: 1 },
          { label: 'Thu nhập lãi thuần', key: 'bank_net_interest_income', strong: true },
          { label: 'Thu nhập từ hoạt động dịch vụ', key: 'bank_service_income', level: 1 },
          { label: 'Chi phí hoạt động dịch vụ', key: 'bank_service_expense', level: 1 },
          { label: 'Lãi thuần từ hoạt động dịch vụ', key: 'bank_net_service_income', level: 1 },
          { label: 'Lãi thuần kinh doanh ngoại hối', key: 'bank_fx_net_income', level: 1 },
          { label: 'Lãi thuần từ chứng khoán kinh doanh', key: 'bank_trading_securities_net', level: 1 },
          { label: 'Lãi thuần từ chứng khoán đầu tư', key: 'bank_investment_securities_net', level: 1 },
          { label: 'Lãi thuần từ hoạt động kinh doanh khác', key: 'bank_other_operating_net', level: 1 },
          { label: 'Thu nhập góp vốn, mua cổ phần', key: 'bank_dividend_and_capital_income', level: 1 },
          { label: 'Tổng chi phí hoạt động', key: 'bank_operating_expenses', level: 1, negativeExpense: true },
          { label: 'Lợi nhuận trước dự phòng rủi ro', key: 'bank_pre_provision_operating_profit', strong: true },
          { label: 'Chi phí dự phòng rủi ro', key: 'bank_provision_expense', level: 1, negativeExpense: true },
          { label: 'Lợi nhuận trước thuế', key: 'pretax_profit', strong: true },
          { label: 'Thuế thu nhập doanh nghiệp (tổng)', key: 'income_tax', level: 1, negativeExpense: true },
          { label: 'Thuế TNDN hiện hành', key: 'income_tax_current', level: 1, negativeExpense: true },
          { label: 'Thuế TNDN hoãn lại', key: 'income_tax_deferred', level: 1 },
          { label: 'Lợi nhuận sau thuế', key: 'net_profit', strong: true },
          { label: 'Lợi ích cổ đông không kiểm soát', key: 'bank_non_controlling_profit', level: 1 },
          { label: 'Lợi nhuận sau thuế thuộc ngân hàng', key: 'net_profit_attributable', level: 1 }
        ];
        if (activeIndustry === 'securities') return [
          { label: 'KẾT QUẢ HOẠT ĐỘNG KINH DOANH CÔNG TY CHỨNG KHOÁN', type: 'section' },
          { label: 'Tổng doanh thu hoạt động theo BCTC CTCK', key: 'broker_total_operating_revenue', strong: true },
          { label: 'Lãi/(lỗ) từ tài sản tài chính FVTPL', key: 'broker_fvtpl_gain', level: 1 },
          { label: 'Lãi từ đầu tư nắm giữ đến ngày đáo hạn', key: 'broker_held_to_maturity_income', level: 1 },
          { label: 'Lãi từ các khoản cho vay và phải thu', key: 'broker_lending_income', level: 1 },
          { label: 'Lãi từ tài sản tài chính sẵn sàng để bán', key: 'broker_afs_income', level: 1 },
          { label: 'Doanh thu môi giới chứng khoán', key: 'broker_brokerage_revenue', level: 1 },
          { label: 'Doanh thu bảo lãnh, đại lý phát hành', key: 'broker_underwriting_revenue', level: 1 },
          { label: 'Doanh thu tư vấn đầu tư chứng khoán', key: 'broker_advisory_revenue', level: 1 },
          { label: 'Doanh thu lưu ký chứng khoán', key: 'broker_custody_revenue', level: 1 },
          { label: 'Doanh thu tư vấn tài chính', key: 'broker_financial_advisory_revenue', level: 1 },
          { label: 'Thu nhập hoạt động khác', key: 'broker_other_operating_income', level: 1 },
          { label: 'Tổng chi phí hoạt động theo BCTC CTCK', key: 'broker_total_operating_expenses', level: 1, negativeExpense: true },
          { label: 'Lỗ từ tài sản tài chính FVTPL', key: 'broker_fvtpl_loss', level: 1, negativeExpense: true },
          { label: 'Lỗ đánh giá lại tài sản tài chính AFS khi phân loại lại', key: 'broker_afs_revaluation_loss', level: 1, negativeExpense: true },
          { label: 'Chi phí dự phòng/tổn thất tài sản tài chính, khoản phải thu và chi phí đi vay', key: 'broker_lending_cost', level: 1, negativeExpense: true },
          { label: 'Chi phí hoạt động tự doanh', key: 'broker_trading_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí môi giới chứng khoán', key: 'broker_brokerage_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí bảo lãnh, đại lý phát hành', key: 'broker_underwriting_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí tư vấn đầu tư chứng khoán', key: 'broker_securities_advisory_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí lưu ký chứng khoán', key: 'broker_custody_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí tư vấn tài chính', key: 'broker_advisory_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí hoạt động khác', key: 'broker_other_operating_expense', level: 1, negativeExpense: true },
          { label: 'Tổng chi phí hoạt động (dòng 40)', key: 'broker_operating_expenses', level: 1, negativeExpense: true },
          { label: 'Doanh thu cổ tức, lãi tiền gửi không cố định', key: 'broker_deposit_interest_income', level: 1 },
          { label: 'Tổng doanh thu hoạt động tài chính', key: 'broker_financial_income', level: 1 },
          { label: 'Chi phí lãi vay', key: 'broker_interest_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí tài chính khác', key: 'broker_other_financial_expense', level: 1, negativeExpense: true },
          { label: 'Tổng chi phí tài chính', key: 'broker_financial_expense', level: 1, negativeExpense: true },
          { label: 'Chi phí bán hàng', key: 'broker_selling_expenses', level: 1, negativeExpense: true },
          { label: 'Chi phí quản lý công ty chứng khoán', key: 'broker_admin_expenses', level: 1, negativeExpense: true },
          { label: 'Lợi nhuận thuần từ hoạt động kinh doanh (dòng 70)', key: 'broker_net_operating_profit', strong: true },
          { label: 'Thu nhập khác', key: 'other_income', level: 1 },
          { label: 'Chi phí khác', key: 'other_expense', level: 1, negativeExpense: true },
          { label: 'Lợi nhuận khác', key: 'other_profit', level: 1 },
          { label: 'Lợi nhuận trước thuế', key: 'pretax_profit', strong: true },
          { label: 'Thuế thu nhập doanh nghiệp', key: 'income_tax', level: 1, negativeExpense: true },
          { label: 'Lợi nhuận sau thuế', key: 'net_profit', strong: true },
          { label: 'LNST thuộc cổ đông công ty mẹ', key: 'net_profit_attributable', level: 1 },
          { label: 'EPS cơ bản (đồng/cp)', key: 'eps', ratio: true, level: 1 }
        ];
        const genericIncomeRows = [
        { label: 'KẾT QUẢ HOẠT ĐỘNG KINH DOANH', type: 'section' },
        { label: revenueRowLabel, key: 'revenue', level: 1 },
        { label: 'Giá vốn hàng bán', key: 'cost_of_goods_sold', level: 1, negativeExpense: true },
        { label: 'Lợi nhuận gộp', key: 'gross_profit', strong: true },
        { label: 'Doanh thu hoạt động tài chính', key: 'financial_income', level: 1 },
        { label: 'Chi phí tài chính', key: 'financial_expense', level: 1, negativeExpense: true },
        { label: 'Trong đó: Chi phí lãi vay', key: 'interest_expense', level: 1, negativeExpense: true },
        { label: 'Lãi/lỗ từ công ty liên kết', key: 'share_of_profit_in_associates', level: 1 },
        { label: 'Chi phí bán hàng', key: 'selling_expense', level: 1, negativeExpense: true },
        { label: 'Chi phí quản lý doanh nghiệp', key: 'admin_expense', level: 1, negativeExpense: true },
        { label: 'Lợi nhuận từ hoạt động kinh doanh', key: 'operating_profit', strong: true },
        { label: 'Thu nhập khác', key: 'other_income', level: 1 },
        { label: 'Chi phí khác', key: 'other_expense', level: 1, negativeExpense: true },
        { label: 'Lợi nhuận khác', key: 'other_profit', level: 1 },
        { label: 'Lợi nhuận trước thuế', key: 'pretax_profit', strong: true },
        { label: 'Thuế thu nhập doanh nghiệp (tổng)', key: 'income_tax', level: 1, negativeExpense: true },
        { label: 'Thuế TNDN hiện hành', key: 'income_tax_current', level: 1, negativeExpense: true },
        { label: 'Thuế TNDN hoãn lại', key: 'income_tax_deferred', level: 1 },
        { label: 'Lãi cơ bản trên cổ phiếu (EPS)', key: 'eps', ratio: true, level: 1 },
        { label: 'Lợi nhuận sau thuế', key: 'net_profit', strong: true },
        { label: 'Trong đó: LNST thuộc cổ đông công ty mẹ', key: 'net_profit_attributable', level: 1 },
        { label: 'Lợi ích cổ đông không kiểm soát (NCI)', key: 'non_controlling_interest_profit', level: 1 }
        ];
        if (activeIndustry === 'real_estate') {
          genericIncomeRows.splice(4, 0, {
            label: 'Lãi/(lỗ) từ bán, thanh lý bất động sản đầu tư (dòng riêng)',
            key: 'investment_property_disposal_gain', level: 1
          });
        }
        if (activeTicker === 'DPG') genericIncomeRows.push(
          {label:'B02 — BẢN CHUẨN SOÁT XÉT LŨY KẾ 6T/2026 (KHÔNG PHẢI RIÊNG QUÝ II)',type:'section'},
          ...[['Giá vốn hàng bán','cost_of_goods_sold'],['Lợi nhuận gộp','gross_profit'],['Doanh thu tài chính','financial_income'],['Chi phí tài chính','financial_expense'],['Chi phí lãi vay','interest_expense'],['Chi phí bán hàng','selling_expense'],['Chi phí quản lý','admin_expense'],['Lãi công ty liên kết','share_of_profit_in_associates'],['Lợi nhuận hoạt động','operating_profit'],['Thu nhập khác','other_income'],['Chi phí khác','other_expense'],['Lợi nhuận khác','other_profit'],['Thuế hiện hành','income_tax_current'],['Thuế hoãn lại','income_tax_deferred']].map(([label,key])=>({label:label+' — 6T soát xét',key:'dpg_verified_h1_'+key,level:1})),
          ...[['Doanh thu','revenue_ytd'],['Lợi nhuận trước thuế','pretax_profit_ytd'],
            ['Lợi nhuận sau thuế','net_profit_ytd'],['LNST cổ đông mẹ','net_profit_attributable_ytd'],
            ['LNST cổ đông không kiểm soát','net_profit_non_controlling_interests_ytd'],
            ['EPS cơ bản (đồng/cp)','eps_ytd'],['EPS suy giảm (đồng/cp)','diluted_eps_ytd']].map(([label,key])=>({label:label+' — 6T soát xét',key:'dpg_canonical_h1_'+key,ratio:key.endsWith('eps_ytd'),level:1}))
        );
        return genericIncomeRows;
      }
      if (activeStatement === 'cashflow') return [
        { label: 'LƯU CHUYỂN TIỀN TỆ', type: 'section' },
        ...(activeTicker === 'NVL' ? [
          { label: 'Lợi nhuận kế toán trước thuế', key: 'cf_pretax', level: 1, verifiedCashDetail: true },
          { label: 'Khấu hao và phân bổ lợi thế thương mại', key: 'cf_depreciation', level: 1, verifiedCashDetail: true },
          { label: 'Các khoản dự phòng', key: 'cf_provisions', level: 1, verifiedCashDetail: true },
          { label: 'Lãi/lỗ chênh lệch tỷ giá', key: 'cf_fx_revaluation', level: 1, verifiedCashDetail: true },
          { label: 'Lãi/lỗ từ đầu tư, tài chính', key: 'cf_investment_gains', level: 1, verifiedCashDetail: true },
          { label: 'Chi phí đi vay', key: 'cf_interest_expense', level: 1, verifiedCashDetail: true },
          { label: 'Lợi nhuận trước thay đổi vốn lưu động', key: 'cash_operating_before_wc', level: 1, verifiedCashDetail: true },
          { label: 'Thay đổi các khoản phải thu', key: 'cf_receivables', level: 1, verifiedCashDetail: true },
          { label: 'Thay đổi hàng tồn kho', key: 'cf_inventory', level: 1, verifiedCashDetail: true },
          { label: 'Thay đổi các khoản phải trả', key: 'cf_payables', level: 1, verifiedCashDetail: true },
          { label: 'Thay đổi chi phí chờ phân bổ', key: 'cf_prepaid', level: 1, verifiedCashDetail: true },
          { label: 'Chi phí đi vay đã trả', key: 'cf_interest_paid', level: 1, verifiedCashDetail: true },
          { label: 'Thuế TNDN đã nộp', key: 'cf_taxes_paid', level: 1, verifiedCashDetail: true }
        ] : []),
        ...(['GEG','IDC'].includes(activeTicker) && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'Lợi nhuận kế toán trước thuế', key: 'signed_ytd_detail_pretax', level: 1 },
          { label: 'Khấu hao TSCĐ và phân bổ', key: 'signed_ytd_detail_depreciation', level: 1 },
          { label: 'Các khoản dự phòng', key: 'signed_ytd_detail_provisions', level: 1 },
          { label: 'Lãi/lỗ chênh lệch tỷ giá', key: 'signed_ytd_detail_fx_revaluation', level: 1 },
          { label: 'Lãi/lỗ từ hoạt động đầu tư', key: 'signed_ytd_detail_investment_gains', level: 1 },
          { label: 'Chi phí lãi vay', key: 'signed_ytd_detail_interest_expense', level: 1 },
          { label: 'Điều chỉnh khác', key: 'signed_ytd_detail_other_adjustments', level: 1 },
          { label: 'Lợi nhuận trước thay đổi vốn lưu động', key: 'signed_ytd_detail_before_wc', level: 1 },
          { label: 'Thay đổi các khoản phải thu', key: 'signed_ytd_detail_receivables', level: 1 },
          { label: 'Thay đổi hàng tồn kho', key: 'signed_ytd_detail_inventory', level: 1 },
          { label: 'Thay đổi các khoản phải trả', key: 'signed_ytd_detail_payables', level: 1 },
          { label: 'Thay đổi chi phí trả trước', key: 'signed_ytd_detail_prepaid', level: 1 },
          { label: 'Tiền lãi vay đã trả', key: 'signed_ytd_detail_interest_paid', level: 1 },
          { label: 'Thuế TNDN đã nộp', key: 'signed_ytd_detail_taxes_paid', level: 1 },
          { label: 'Tiền chi khác từ hoạt động kinh doanh', key: 'signed_ytd_detail_other_operating_paid', level: 1 },
        ] : []),
        { label: 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', key: 'operating_cash_flow', strong: true },
        { label: 'Chi đầu tư tài sản cố định', key: 'capital_expenditure', level: 1 },
        ...(activeTicker === 'VHM' ? [
          { label: 'Thu thanh lý, nhượng bán tài sản dài hạn', key: 'asset_disposal_proceeds', level: 1, vhmCashDetail: true },
          { label: 'Chi cho vay, mua công cụ nợ', key: 'investment_disbursements', level: 1, vhmCashDetail: true },
          { label: 'Thu hồi cho vay, công cụ nợ', key: 'investment_recoveries', level: 1, vhmCashDetail: true },
          { label: 'Chi đầu tư góp vốn', key: 'equity_investment_disbursements', level: 1, vhmCashDetail: true },
          { label: 'Thu hồi vốn đầu tư', key: 'equity_investment_recoveries', level: 1, vhmCashDetail: true },
          { label: 'Thu lãi, cổ tức và lợi nhuận được chia', key: 'investment_income_received', level: 1, vhmCashDetail: true }
        ] : []),
        ...(activeTicker === 'NVL' ? [
          { label: 'Thu thanh lý, nhượng bán tài sản dài hạn', key: 'asset_disposal_proceeds', level: 1, verifiedCashDetail: true },
          { label: 'Chi cho vay, mua công cụ nợ', key: 'investment_disbursements', level: 1, verifiedCashDetail: true },
          { label: 'Thu hồi cho vay, công cụ nợ', key: 'investment_recoveries', level: 1, verifiedCashDetail: true },
          { label: 'Chi đầu tư góp vốn', key: 'equity_investment_disbursements', level: 1, verifiedCashDetail: true },
          { label: 'Thu hồi vốn đầu tư', key: 'equity_investment_recoveries', level: 1, verifiedCashDetail: true },
          { label: 'Thu lãi, cổ tức và lợi nhuận được chia', key: 'investment_income_received', level: 1, verifiedCashDetail: true }
        ] : []),
        ...(activeTicker === 'TCX' ? [
          { label: 'Mã 62: Thu thanh lý tài sản', key: 'tcx_detail_asset_disposal_proceeds', level: 1 },
          { label: 'Chi đầu tư công cụ nợ', key: 'tcx_detail_investment_disbursements', level: 1 },
          { label: 'Thu hồi đầu tư công cụ nợ', key: 'tcx_detail_investment_recoveries', level: 1 }
        ] : []),
        ...(['GEG','IDC'].includes(activeTicker) && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'Thu thanh lý, nhượng bán TSCĐ', key: 'signed_ytd_detail_disposal', level: 1 },
          { label: 'Thu lãi, cổ tức và lợi nhuận được chia', key: 'signed_ytd_detail_interest_dividends_received', level: 1 },
        ] : []),
        ...(activeTicker === 'GEG' && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'Chi cho vay, mua công cụ nợ', key: 'signed_ytd_detail_loans_out', level: 1 },
          { label: 'Thu hồi cho vay, công cụ nợ', key: 'signed_ytd_detail_loans_in', level: 1 },
          { label: 'Chi đầu tư góp vốn', key: 'signed_ytd_detail_equity_investment', level: 1 },
          ...(basisSelect?.value === 'separate' ? [{ label: 'Thu hồi đầu tư góp vốn', key: 'signed_ytd_detail_equity_divestment', level: 1 }] : []),
        ] : []),
        ...(activeTicker === 'IDC' && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'Chi tiền gửi có kỳ hạn', key: 'signed_ytd_detail_placements_out', level: 1 },
          { label: 'Thu hồi tiền gửi có kỳ hạn', key: 'signed_ytd_detail_placements_in', level: 1 },
        ] : []),
        { label: 'Lưu chuyển tiền thuần từ hoạt động đầu tư', key: 'investing_cash_flow', strong: true },
        ...(activeTicker === 'NVL' ? [
          { label: 'Thu từ phát hành cổ phiếu, nhận vốn góp', key: 'share_issue_proceeds', level: 1, verifiedCashDetail: true },
          { label: 'Trả vốn góp, mua lại cổ phiếu', key: 'capital_return_and_share_repurchase', level: 1, verifiedCashDetail: true },
          { label: 'Thu từ đi vay', key: 'new_borrowings', level: 1, verifiedCashDetail: true },
          { label: 'Trả nợ gốc vay', key: 'borrowing_repayments', level: 1, verifiedCashDetail: true }
        ] : []),
        ...(activeTicker === 'TCX' ? [
          { label: 'Mã 71 theo BCTC (gồm quyền chuyển đổi nếu có)', key: 'tcx_detail_share_issue_proceeds', level: 1 },
          { label: 'Thu từ đi vay', key: 'tcx_detail_new_borrowings', level: 1 },
          { label: 'Trả nợ gốc vay', key: 'tcx_detail_borrowing_repayments', level: 1 }
        ] : []),
        ...(activeTicker === 'VHM' ? [
          { label: 'Thu từ phát hành cổ phiếu, nhận vốn góp', key: 'share_issue_proceeds', level: 1, vhmCashDetail: true },
          { label: 'Thu từ đi vay', key: 'new_borrowings', level: 1, vhmCashDetail: true },
          { label: 'Trả nợ gốc vay', key: 'borrowing_repayments', level: 1, vhmCashDetail: true }
        ] : []),
        ...(activeTicker === 'HHV' ? [
          { label: 'Thu phát hành cổ phiếu, nhận vốn góp (mã 31)', key: 'hhv_financing_detail_share_issue_proceeds', level: 1 },
          { label: 'Thu đi vay (mã 33)', key: 'hhv_financing_detail_new_borrowings', level: 1 },
          { label: 'Trả nợ gốc vay (mã 34)', key: 'hhv_financing_detail_borrowing_repayments', level: 1 },
          { label: 'Trả nợ gốc thuê tài chính (mã 35)', key: 'hhv_financing_detail_finance_lease_principal_repayments', level: 1 }
        ] : []),
        ...(activeTicker === 'BSR' ? [{ label: 'Tiền vay ròng (thu trừ trả nợ gốc)', key: 'net_borrowing_proceeds_reported', level: 1 }] : []),
        ...(activeTicker === 'NLG' ? [{ label: 'Vay ngân hàng ròng (đối chiếu mã 33/34)', key: 'nlg_net_bank_loan_movement', level: 1 }] : []),
        ...(['GEG','IDC'].includes(activeTicker) && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'Thu phát hành cổ phiếu, nhận vốn góp', key: 'signed_ytd_detail_share_issue', level: 1 },
          { label: 'Thu từ đi vay', key: 'signed_ytd_detail_borrowings', level: 1 },
          { label: 'Trả nợ gốc vay', key: 'signed_ytd_detail_repayments', level: 1 },
        ] : []),
        ...(activeTicker === 'GEG' && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'Trả nợ gốc thuê tài chính', key: 'signed_ytd_detail_lease_repayments', level: 1 },
        ] : []),
        { label: 'Lưu chuyển tiền thuần từ hoạt động tài chính', key: 'financing_cash_flow', strong: true },
        { label: 'Ảnh hưởng thay đổi tỷ giá ngoại tệ', key: 'foreign_exchange_effect', level: 1 },
        { label: 'Cổ tức, lợi nhuận đã trả cho chủ sở hữu', key: 'dividends_paid', level: 1 },
        { label: 'Lưu chuyển tiền thuần trong kỳ', key: 'net_cash_change', strong: true },
        { label: 'Tiền và tương đương tiền đầu kỳ', key: 'cash_beginning', level: 1 },
        { label: 'Điều chỉnh cơ sở trình bày (không phải dòng tiền)', key: 'cash_opening_basis_adjustment', level: 1 },
        { label: 'Tiền và tương đương tiền cuối kỳ', key: 'cash_ending', strong: true },
        ...(activeTicker === 'DPG' && cashflowBasisSelect?.value === 'ytd' ? [
          { label: 'B03 — BẢN CHUẨN SOÁT XÉT LŨY KẾ 6T/2026 (KHÔNG CỘNG VÀO BẢNG CHÍNH)', type: 'section' },
          { label: 'CFO — 6T soát xét', key: 'dpg_reviewed_h1_operating_cash_flow_ytd', level: 1 },
          { label: 'CFI — 6T soát xét', key: 'dpg_reviewed_h1_investing_cash_flow_ytd', level: 1 },
          { label: 'CFF — 6T soát xét', key: 'dpg_reviewed_h1_financing_cash_flow_ytd', level: 1 },
          { label: 'Chi đầu tư TSCĐ — 6T soát xét', key: 'dpg_reviewed_h1_capital_expenditure_ytd', level: 1 },
          { label: 'Cổ tức đã trả — 6T soát xét', key: 'dpg_reviewed_h1_dividends_paid_ytd', level: 1 },
          { label: 'Tiền đầu năm — 6T soát xét', key: 'dpg_reviewed_h1_cash_beginning', level: 1 },
          { label: 'Lưu chuyển tiền thuần — 6T soát xét', key: 'dpg_reviewed_h1_net_cash_change_ytd', level: 1 },
          { label: 'Ảnh hưởng tỷ giá — 6T soát xét', key: 'dpg_reviewed_h1_foreign_exchange_effect_ytd', level: 1 },
          { label: 'Tiền cuối kỳ — 6T soát xét', key: 'dpg_reviewed_h1_cash_ending', level: 1 }
        ] : []),
        ...(activeTicker === 'KBC' && cashflowBasisSelect?.value !== 'ytd' ? [
          { label: 'ĐỐI CHIẾU RIÊNG Q3/2026: 9T TỰ LẬP − H1 TỰ LẬP (KHÔNG THAY B03 CHÍNH)', type: 'section' },
          { label: 'CFO — tự lập', key: 'kbc_original_operating_cash_flow', kbcOriginalField: 'operating_cash_flow', level: 1 },
          { label: 'Chi đầu tư TSCĐ — tự lập', key: 'kbc_original_capital_expenditure', kbcOriginalField: 'capital_expenditure', level: 1 },
          { label: 'Mã 22: Thu thanh lý tài sản — tự lập', key: 'kbc_original_asset_disposal_proceeds', kbcOriginalField: 'asset_disposal_proceeds', level: 1 },
          { label: 'Chi cho vay, mua công cụ nợ — tự lập', key: 'kbc_original_investment_disbursements', kbcOriginalField: 'investment_disbursements', level: 1 },
          { label: 'Thu hồi cho vay, công cụ nợ — tự lập', key: 'kbc_original_investment_recoveries', kbcOriginalField: 'investment_recoveries', level: 1 },
          { label: 'Mã 25: Chi đầu tư góp vốn — tự lập', key: 'kbc_original_equity_investment_disbursements', kbcOriginalField: 'equity_investment_disbursements', level: 1 },
          { label: 'Thu hồi vốn đầu tư — tự lập', key: 'kbc_original_equity_investment_recoveries', kbcOriginalField: 'equity_investment_recoveries', level: 1 },
          { label: 'Thu lãi, cổ tức và lợi nhuận — tự lập', key: 'kbc_original_investment_income_received', kbcOriginalField: 'investment_income_received', level: 1 },
          { label: 'CFI — tự lập', key: 'kbc_original_investing_cash_flow', kbcOriginalField: 'investing_cash_flow', level: 1 },
          { label: 'Thu phát hành cổ phiếu — tự lập', key: 'kbc_original_share_issue_proceeds', kbcOriginalField: 'share_issue_proceeds', level: 1 },
          { label: 'Thu đi vay — tự lập', key: 'kbc_original_new_borrowings', kbcOriginalField: 'new_borrowings', level: 1 },
          { label: 'Trả nợ gốc vay — tự lập', key: 'kbc_original_borrowing_repayments', kbcOriginalField: 'borrowing_repayments', level: 1 },
          { label: 'CFF — tự lập', key: 'kbc_original_financing_cash_flow', kbcOriginalField: 'financing_cash_flow', level: 1 },
          { label: 'Tiền đầu quý — tự lập', key: 'kbc_original_cash_beginning', kbcOriginalField: 'cash_beginning', level: 1 },
          { label: 'Lưu chuyển tiền thuần — tự lập', key: 'kbc_original_net_cash_change', kbcOriginalField: 'net_cash_change', level: 1 },
          { label: 'Tiền cuối quý — tự lập', key: 'kbc_original_cash_ending', kbcOriginalField: 'cash_ending', level: 1 },
        ] : [])
      ];
      if (activeStatement === 'ratios') return [
        { label: 'KHẢ NĂNG SINH LỜI', type: 'section' },
        { label: 'ROA (%)', key: 'roa', ratio: true, level: 1 },
        { label: 'ROE (%)', key: 'roe', ratio: true, level: 1 },
        { label: 'Biên lợi nhuận gộp (%)', formula: 'gross_margin', ratio: true, level: 1 },
        { label: 'Biên lợi nhuận ròng (%)', formula: 'net_margin', ratio: true, level: 1 },
        { label: 'CƠ CẤU NGUỒN VỐN', type: 'section' },
        { label: 'Nợ phải trả / Tổng tài sản (%)', formula: 'liabilities_to_assets', ratio: true, level: 1 },
        { label: 'Vốn chủ sở hữu / Tổng tài sản (%)', formula: 'equity_to_assets', ratio: true, level: 1 },
        { label: 'Nợ phải trả / Vốn chủ sở hữu (lần)', formula: 'liabilities_to_equity', ratio: true, level: 1 },
        { label: 'KHẢ NĂNG THANH TOÁN', type: 'section' },
        { label: 'Hệ số thanh toán hiện hành (lần)', formula: 'current_ratio', ratio: true, level: 1 },
        { label: 'Hệ số thanh toán nhanh (lần)', formula: 'quick_ratio', ratio: true, level: 1 },
        { label: 'Cơ sở tính ROA', key: 'roa_formula', text: true },
        { label: 'Cơ sở tính ROE', key: 'roe_formula', text: true },
        { label: 'Đơn vị tỷ số', key: 'ratio_unit', text: true },
        { label: 'ĐỊNH GIÁ THEO GIÁ CUỐI KỲ', type: 'section' },
        { label: 'P/B (lần)', key: 'pb', ratio: true, level: 1 },
        ...(activeTicker==='DPG'?[
          {label:'CHỈ SỐ BẢN CHUẨN SOÁT XÉT 6T/2026 (KHÔNG PHẢI RIÊNG QUÝ II)',type:'section'},
          ...[['P/B (lần) — soát xét','pb'],['BVPS (đồng/cp) — soát xét','bvps'],['ROA bán niên thường niên hóa (%)','roa'],['ROE bán niên thường niên hóa (%)','roe']].map(([label,key])=>({label,key:'dpg_verified_h1_'+key,ratio:true,level:1}))
        ]:[])
      ];
      if (activeStatement === 'valuation') return [
        { label: 'CHỈ SỐ ĐỊNH GIÁ', type: 'section' },
        { label: 'Giá cổ phiếu (đồng/cp)', key: 'price', ratio: true, level: 1 },
        { label: 'EPS — lợi nhuận trên mỗi cổ phiếu (đồng/cp)', key: 'eps', ratio: true, level: 1 },
        { label: 'P/E (lần)', key: 'pe', ratio: true, level: 1 },
        { label: 'P/B (lần)', key: 'pb', ratio: true, level: 1 },
        { label: 'EV/EBITDA (lần)', key: 'ev_ebitda', ratio: true, level: 1 },
        { label: 'Vốn hóa thị trường', key: 'market_cap', level: 1 },
        { label: 'Giá trị doanh nghiệp (EV)', key: 'enterprise_value', level: 1 },
        { label: 'GIẢI THÍCH', type: 'section' },
        { label: 'Trường dữ liệu định giá được cung cấp', key: 'valuation_source', text: true },
        { label: 'Đơn vị định giá', key: 'valuation_unit', text: true }
      ];
      if (activeStatement === 'notes') return [
        { label: 'THÔNG TIN NGUỒN BÁO CÁO', type: 'section' },
        { label: 'Trạng thái kiểm chứng', key: 'verification_status', text: true, status: true },
        { label: 'Loại báo cáo', key: 'report_type', text: true },
        { label: 'Ngày công bố', key: 'published_at', text: true },
        { label: 'Phạm vi trang PDF', key: 'source_pages', text: true },
        { label: 'Cơ sở số liệu lợi nhuận theo quý', key: 'quarter_profit_basis', text: true },
        { label: 'Trạng thái trích xuất chỉ tiêu chi tiết', key: 'financial_line_items_status', text: true },
        { label: 'Cơ sở dòng tiền theo báo cáo', key: 'cashflow_period_basis', text: true },
        { label: 'Ghi chú kiểm chứng và cơ sở so sánh', key: 'verification_status_note', text: true },
        { label: 'Các trường chi tiết đã trích xuất', key: 'financial_line_items_extracted_fields', text: true },
        { label: 'Ghi chú rà soát chỉ tiêu chi tiết', key: 'financial_line_items_note', text: true },
        { label: 'Chỉ tiêu bị ẩn do không khớp', key: 'financial_line_items_rejected_fields', text: true },
        { label: 'Công thức doanh thu tái lập', key: 'revenue_calculation', text: true },
        { label: 'Nguồn báo cáo gốc', key: 'source_url', link: true },
        { label: 'Trang tài liệu VietstockFinance', key: 'source_index_url', link: true }
      ];
      return [];
    };

    function renderStatementTable(ticker) {
      // Resolve the selected ticker's industry in this scope. The tab hint builder
      // below uses it to choose industry-specific guidance; leaving it undefined
      // throws before the table body is rendered and leaves stale values from the
      // previously selected tab on screen.
      const activeIndustry = industryFor(String(ticker || symbolSelect?.value || 'MBB').toUpperCase());
      const sourceRows = rowsForBasis(ticker);
      const allTablePeriods = activeStatement === 'peers'
        ? allPeriods().slice().reverse()
        : [...new Set(sourceRows.map(item => item.period))].sort().reverse();
      const maxOffset = Math.max(0, Math.floor(Math.max(0, allTablePeriods.length - 1) / statementPageSize) * statementPageSize);
      periodOffset = Math.min(periodOffset, maxOffset);
      const periods = allTablePeriods.slice(periodOffset, periodOffset + statementPageSize);
      const periodRange = $('#stockPeriodRange');
      if (periodRange) periodRange.textContent = periods.length
        ? displayPeriod(periods[0]) + ' - ' + displayPeriod(periods[periods.length - 1])
        : 'Chưa có kỳ báo cáo';
      const first = $('#stockPeriodFirst'), prev = $('#stockPeriodPrev'), next = $('#stockPeriodNext'), last = $('#stockPeriodLast');
      if (first) first.disabled = periodOffset === 0 || !allTablePeriods.length;
      if (prev) prev.disabled = periodOffset === 0 || !allTablePeriods.length;
      if (next) next.disabled = periodOffset + statementPageSize >= allTablePeriods.length;
      if (last) last.disabled = periodOffset + statementPageSize >= allTablePeriods.length;
      if (peerOptions) peerOptions.hidden = activeStatement !== 'peers';
      if (cashflowBasisLabel) cashflowBasisLabel.hidden = activeStatement !== 'cashflow';
      if (statementHint) {
        const unitName = (unitSelect?.value || 'billion') === 'billion' ? 'tỷ đồng' : 'triệu đồng';
        const cashflowMode = (cashflowBasisSelect?.value || 'quarter') === 'ytd' ? 'lũy kế từ đầu năm' : 'phát sinh riêng trong quý';
        const hints = {
          balance: 'Bảng cân đối kế toán: các khoản mục chi tiết được điền từ dòng báo cáo có thể nhận diện và giữ trống nếu không khớp tổng tài sản/nợ.',
          income: activeIndustry === 'banking'
            ? 'Báo cáo ngân hàng: thu nhập lãi, thu nhập dịch vụ, chi phí hoạt động và dự phòng được lấy theo mẫu BCTC ngân hàng; chỉ tiêu không nhận diện chắc chắn sẽ để trống.'
            : activeIndustry === 'securities'
              ? 'Báo cáo công ty chứng khoán: doanh thu môi giới, cho vay, tự doanh, bảo lãnh và lưu ký được tách theo mẫu báo cáo CTCK; trường thiếu hoặc chưa khớp sẽ để trống.'
              : 'Kết quả kinh doanh: chỉ tiêu chi tiết lấy từ BCTC quý; doanh thu có thể được tái lập từ lợi nhuận gộp và giá vốn khi OCR sai chữ số, có ghi công thức trong ghi chú.',
          cashflow: 'Bảng lưu chuyển tiền tệ đang hiển thị số ' + cashflowMode + '. Chỉ tiêu lũy kế không bị gán nhầm thành phát sinh quý; ô thiếu hoặc chưa thể đối chiếu vẫn để trống.',
          notes: 'Thông tin nguồn, kỳ công bố và trạng thái kiểm chứng lấy từ bản ghi báo cáo; mở PDF để xem chi tiết gốc.',
          ratios: 'ROA/ROE và P/B chỉ lấy từ trường dữ liệu đã có trong snapshot; không tự tính P/B khi thiếu giá thị trường và giá trị sổ sách trên mỗi cổ phiếu.',
          peers: 'So sánh các mã cùng nhóm ngành đã cấu hình, cùng kỳ và cùng chỉ tiêu. P/B chỉ hiển thị khi snapshot có dữ liệu được cung cấp; không tự suy đoán giá thị trường.'
        };
        const detailReviewNeeded = sourceRows.some(row => {
          const detailStatus = String(row?.financial_line_items_status || '').toLowerCase();
          return detailStatus.includes('pending_visual_review') || detailStatus === 'manual_review_required';
        });
        const reviewNote = activeStatement !== 'balance' && detailReviewNeeded
          ? ' Lưu ý: một số dòng đã trích xuất từ báo cáo PDF nhưng vẫn chờ rà soát trực quan; trạng thái và nguồn từng kỳ nằm trong tab Ghi chú.'
          : '';
        statementHint.textContent = hints[activeStatement] + ' Đơn vị tiền tệ đang chọn: ' + unitName + '. Ô trống/— là chưa có số liệu nguồn được xác nhận, không đồng nghĩa bằng 0.' + reviewNote;
      }
      if (!periods.length) {
        if (tableWrap) tableWrap.classList.add('hidden');
        if (stateBox) {
          stateBox.classList.remove('hidden');
          const heading = $('h3', stateBox), paragraph = $('p', stateBox);
          if (heading) heading.textContent = activeStatement === 'cashflow' ? 'Chưa có dữ liệu lưu chuyển tiền tệ' : 'Chưa có báo cáo phù hợp';
          if (paragraph) paragraph.textContent = activeStatement === 'cashflow'
            ? 'Snapshot hiện tại chưa có trường lưu chuyển tiền tệ được trích xuất từ VietstockFinance.'
            : 'Không tìm thấy kỳ báo cáo phù hợp với mã và loại báo cáo đang chọn.';
        }
        if (tableBody) tableBody.innerHTML = '';
        if (statementHead) statementHead.innerHTML = '<tr><th>Chỉ tiêu</th></tr>';
        return { periods, rows: sourceRows };
      }

      if (activeStatement !== 'peers' && ['balance','income','cashflow','ratios'].includes(activeStatement) && statementHint) {
        const coverageDefs = getStatementRows().filter(def => def && def.key);
        const coverageTotal = coverageDefs.length * periods.length;
        let coverageFilled = 0;
        for (const period of periods) {
          const item = sourceRows.find(row => row.period === period);
          if (!item) continue;
          for (const def of coverageDefs) {
            const value = activeStatement === 'cashflow'
              ? cashflowValue(item, def.key, sourceRows, ticker)
              : resolveStatementValue(item, def.key, sourceRows, ticker).value;
            if (validNumber(value)) coverageFilled += 1;
          }
        }
        if (coverageTotal) {
          const percent = Math.round(coverageFilled / coverageTotal * 100);
          statementHint.textContent += ' Độ phủ dữ liệu: ' + coverageFilled + '/' + coverageTotal + ' ô (' + percent + '%) trên ' + periods.length + ' kỳ.';
        }
      }

      if (stateBox) stateBox.classList.add('hidden');
      if (tableWrap) tableWrap.classList.remove('hidden');
      if (statementHead) statementHead.innerHTML = '<tr><th class="statement-first-col">' + (activeStatement === 'peers' ? 'Mã chứng khoán' : 'Chỉ tiêu') + '</th>' +
        periods.map(period => {
          const report = sourceRows.find(item => item.period === period);
          const vhmAuditedReport = activeStatement === 'cashflow' && vhmAuditedCashPresentation(report, ticker);
          const plxReview = activeStatement==='cashflow' && cashflowBasisSelect?.value==='ytd' && ['PLX','HHV','NLG','GEG','HCM'].includes(ticker) && report?.source_validation?.r16_reviewed_h1_b03;
          const plxPrinted = activeStatement==='cashflow' && cashflowBasisSelect?.value==='ytd' && ticker==='PLX' && report?.source_validation?.r16_as_printed_b03;
          const documentUrl = plxReview ? (plxReview.source_url || (ticker==='GEG' ? report?.source_validation?.r16_reviewed_h1_b03?.source_url : null)) : vhmAuditedReport ? vhmAuditedReport.source_url : report?.source_url;
          const sourceDocumentUrl = typeof documentUrl === 'string' && /\.(?:pdf|zip)(?:$|[?#])/i.test(documentUrl)
            ? documentUrl
            : '';
          const pdfLink = sourceDocumentUrl
            ? '<a class="statement-source-link statement-period-pdf" href="' + escapeHtml(sourceDocumentUrl) + '" target="_blank" rel="noopener noreferrer" title="Mở tài liệu báo cáo gốc" aria-label="Mở tài liệu báo cáo ' + escapeHtml(displayPeriod(period)) + '">▧</a>'
            : '';
          const auditedLabel = activeStatement === 'cashflow' && (plxAuditedCashPresentation(report, ticker) || vhmAuditedReport)
            ? ' <small title="B03 năm kiểm toán; riêng quý là số suy ra; B01/B02 giữ bản gốc">Kiểm toán*</small>' : '';
          const plxLabel = plxReview ? ' <small>Soát xét 6T</small>' : plxPrinted ? ' <small title="Số in chính thức 9T, CFF không khớp cấu phần 87.654.015.000 VND; không dùng tính riêng quý">Số in 9T — lệch CFF</small>' : '';
          return '<th class="statement-period">' + pdfLink + escapeHtml(displayPeriod(period)) + auditedLabel + plxLabel + '</th>';
        }).join('') + '</tr>';

      let body = '';
      const cashflowFields = ['operating_cash_flow','capital_expenditure','investing_cash_flow','financing_cash_flow','foreign_exchange_effect','dividends_paid','net_cash_change','cash_beginning','cash_ending'];
      const cashflowAvailable = activeStatement === 'cashflow' && sourceRows.some(row =>
        cashflowFields.some(field => validNumber(cashflowValue(row, field, sourceRows, ticker))));
      if (activeStatement === 'cashflow' && !cashflowAvailable) {
        body = '<tr><td colspan="' + (periods.length + 1) + '" class="statement-no-data">Chưa có trường lưu chuyển tiền tệ đã trích xuất trong snapshot hiện tại. Danh mục chuẩn đã sẵn sàng; các ô chỉ được điền khi bộ trích xuất xác minh được dữ liệu từ báo cáo gốc.</td></tr>';
      } else if (activeStatement === 'peers') {
        const metric = tableCompareMetric?.value || 'net_profit';
        const meta = fieldMeta[metric] || fieldMeta.net_profit;
        const industryMode = $('#stockPeerIndustry')?.value || 'same';
        const selectedIndustry = industryFor(String(symbolSelect?.value || 'MBB').toUpperCase());
        const peerSymbols = symbols.filter(symbol => industryMode === 'all' || industryFor(symbol) === selectedIndustry);
        body = peerSymbols.map(symbol => {
          const items = rowsForBasis(symbol);
          return '<tr><td class="statement-row-label"><strong>' + escapeHtml(symbol) + '</strong><small>' + escapeHtml(meta.label) + '</small></td>' +
            periods.map(period => {
              const item = items.find(row => row.period === period);
              const resolved = item ? resolveStatementValue(item, metric, items, symbol).value : null;
              const value = item && validNumber(resolved) ? statementNumber(resolved, item, ['roa','roe','pb'].includes(metric)) + ((metric === 'roa' || metric === 'roe') ? '%' : '') : '—';
              return '<td>' + value + (value !== '—' && metric === 'pb' && item?.source_validation?.pb_basis?.basis_type === 'reported_accounting_shares_capital_recognition_pending' ? ' (theo vốn đã ghi nhận)' : (value !== '—' && metric === 'pb' && item?.source_validation?.pb_basis?.basis_type === 'ordinary_book_capital_less_reported_preferred_contribution' ? ' (theo vốn góp ưu đãi)' : '')) + '</td>';
            }).join('') + '</tr>';
        }).join('');
      } else {
        const defs = getStatementRows().filter(def => def.key !== 'cash_opening_basis_adjustment' || (cashflowBasisSelect?.value !== 'ytd' && sourceRows.some(row => row.cashflow_period_basis === 'quarter_derived_mixed_vintage_explicit_adjustment' && validNumber(row.cash_opening_basis_adjustment))));
        body = defs.map(def => {
          const rowClass = [def.type === 'section' ? 'statement-section' : '', def.strong ? 'statement-strong' : '', def.level ? 'statement-level-' + def.level : ''].filter(Boolean).join(' ');
          const label = '<td class="statement-row-label">' + escapeHtml(def.label) + '</td>';
          const cells = periods.map(period => {
            const item = sourceRows.find(row => row.period === period);
            if (!item || def.type === 'section' && !def.key) return '<td' + (def.type === 'section' ? ' class="statement-section-empty"' : '') + '></td>';
            if (def.formula === 'total_sources') {
              return '<td>' + (validNumber(item.total_liabilities) && validNumber(item.equity)
                ? statementNumber(Number(item.total_liabilities) + Number(item.equity), item)
                : '—') + '</td>';
            }
            if (def.formula && def.formula !== 'total_sources') {
              const numeric = key => {
                const resolved = resolveStatementValue(item, key, sourceRows, ticker).value;
                return validNumber(resolved) ? Number(resolved) : null;
              };
              const assets = numeric('total_assets'), liabilities = numeric('total_liabilities'), equity = numeric('equity');
              const revenue = numeric('revenue'), grossProfit = numeric('gross_profit'), netProfit = numeric('net_profit');
              const currentAssets = numeric('current_assets'), currentLiabilities = numeric('current_liabilities');
              let computed = null;
              if (def.formula === 'liabilities_to_assets' && assets !== null && assets !== 0 && liabilities !== null) computed = liabilities / assets * 100;
              if (def.formula === 'equity_to_assets' && assets !== null && assets !== 0 && equity !== null) computed = equity / assets * 100;
              if (def.formula === 'liabilities_to_equity' && equity !== null && equity !== 0 && liabilities !== null) computed = liabilities / equity;
              if (def.formula === 'gross_margin' && revenue !== null && revenue !== 0 && grossProfit !== null) computed = grossProfit / revenue * 100;
              if (def.formula === 'net_margin' && revenue !== null && revenue !== 0 && netProfit !== null) computed = netProfit / revenue * 100;
              if (def.formula === 'current_ratio' && currentLiabilities !== null && currentLiabilities !== 0 && currentAssets !== null) computed = currentAssets / currentLiabilities;
              if (def.formula === 'quick_ratio' && currentLiabilities !== null && currentLiabilities !== 0) {
                const quickAssets = ['cash_and_equivalents','short_term_investments','short_term_receivables'].map(numeric);
                if (quickAssets.every(value => value !== null)) computed = quickAssets.reduce((sum, value) => sum + value, 0) / currentLiabilities;
              }
              const validComputed = computed !== null && Number.isFinite(computed);
              const rendered = validComputed ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(computed) : '—';
              const suffix = ['liabilities_to_equity','current_ratio','quick_ratio'].includes(def.formula) ? ' lần' : '%';
              return '<td>' + rendered + (validComputed ? suffix : '') + '</td>';
            }
            if (def.key?.startsWith('dpg_verified_h1_')) {
              const amount=cashflowValue(item,def.key,sourceRows,ticker);
              const note='Nguồn HOSE BCTC hợp nhất bán niên soát xét ký 25/08/2026; 5 trang đã xác minh trực quan. Chi phí giữ dấu theo nguồn. Chỉ tiêu 6T, không thay riêng quý.';
              return '<td title="'+escapeHtml(note)+'">'+(validNumber(amount)?statementNumber(amount,item,def.ratio===true):'—')+'</td>';
            }
            if (def.key?.startsWith('dpg_canonical_h1_')) {
              const amount = cashflowValue(item,def.key,sourceRows,ticker);
              const note = 'Bản chuẩn ưu tiên R15: BCTC hợp nhất bán niên ký 25/08/2026, công bố HOSE 27/08/2026. B01 tại 30/06; B02 lũy kế 6 tháng. Chỉ các trường đã xác minh, không cộng vào số riêng quý.';
              return '<td title="'+escapeHtml(note)+'">'+(validNumber(amount)?statementNumber(amount,item,def.ratio===true):'—')+'</td>';
            }
            if (def.key?.startsWith('dpg_reviewed_h1_')) {
              const amount = cashflowValue(item, def.key, sourceRows, ticker);
              const note = 'BCTC hợp nhất bán niên 2026 đã soát xét, ký 25/08/2026. Số lũy kế 6 tháng đối chiếu riêng; không phải số riêng quý II và không cộng vào bảng chính. B01/B02 có phần bản chuẩn soát xét riêng; bảng quý giữ nguyên bản tự lập.';
              return '<td title="' + escapeHtml(note) + '">' + (validNumber(amount) ? statementNumber(amount,item) : '—') + '</td>';
            }
            if (def.kbcOriginalField) {
              const amount = kbcOriginalCashComparison(item, ticker, def.kbcOriginalField);
              const note = 'B03 riêng quý III tính từ hai báo cáo tự lập có chữ ký; không phải bản đính chính hoặc số trên cơ sở bán niên soát xét. Không cộng vào bảng chính.';
              return '<td title="' + escapeHtml(note) + '">' + (validNumber(amount) ? statementNumber(amount, item) : '—') + '</td>';
            }
            if (def.vhmCashDetail) {
              const audit = vhmAuditedCashPresentation(item,ticker);
              const amount = vhmVerifiedCashDetail(item,ticker,def.key);
              const note = audit ? 'B03 năm kiểm toán; riêng quý là chênh lệch năm kiểm toán và 9 tháng công bố ban đầu. Giữ trống chi tiết tài chính riêng quý khác cơ sở.' : 'Giữ số đã xác minh đúng kỳ và phạm vi; không suy diễn dòng thu/chi trái dấu.';
              return '<td title="' + escapeHtml(note) + '">' + (validNumber(amount) ? statementNumber(amount,item) : '—') + '</td>';
            }
            if (def.verifiedCashDetail) {
              const field = cashflowBasisSelect?.value === 'ytd' ? def.key + '_ytd' : def.key;
              const approved = !hasUnverifiedReportScope(item) && item?.source_validation?.source_scope_verified === true &&
                Array.isArray(item.financial_line_items_manually_verified_fields) &&
                item.financial_line_items_manually_verified_fields.includes(field) &&
                !item.financial_line_items_rejected_fields?.includes(field);
              return '<td>' + (approved && validNumber(item[field]) ? statementNumber(item[field], item) : '—') + '</td>';
            }
            const value = item[def.key];
            if (def.link) {
              return '<td>' + (typeof value === 'string' && /^https?:\/\//i.test(value)
                ? '<a class="statement-source-link" href="' + escapeHtml(value) + '" target="_blank" rel="noopener noreferrer">Mở nguồn ↗</a>'
                : '—') + '</td>';
            }
            if (def.status) {
              const badge = verificationBadge(item);
              return '<td><span class="financial-status financial-status-' + badge.kind + '">' + escapeHtml(badge.label) + '</span></td>';
            }
            if (def.text) return '<td class="statement-text-cell">' + escapeHtml(value || '—') + '</td>';
            const resolved = activeStatement === 'cashflow'
              ? { value: cashflowValue(item, def.key, sourceRows, ticker), formula: ticker==='HHV' && item.period==='2026-Q2' && cashflowBasisSelect?.value==='ytd' ? 'B03 hợp nhất 6 tháng soát xét; bốn cấu phần CFF khớp cả bản tự lập và soát xét. Không suy ra CFO/CFI riêng quý.' : ticker==='PLX' && cashflowBasisSelect?.value==='ytd' && item.source_validation?.r16_as_printed_b03 ? 'Số in B03 công ty mẹ 9 tháng: tổng CFF lệch cấu phần 87.654.015.000 VND. Không tự sửa số in, không suy ra riêng quý.' : ticker==='PLX' && cashflowBasisSelect?.value==='ytd' && item.source_validation?.r16_reviewed_h1_b03 ? 'B03 hợp nhất 6 tháng soát xét KPMG; dùng số công bố nguyên đồng. Chi tiết chưa có trong hồ sơ soát xét để trống.' : ticker === 'HCM' && item.period === '2026-Q2' && cashflowBasisSelect?.value === 'ytd' ? 'B03 bán niên soát xét, số nguyên đồng từ hồ sơ đã lưu; không phải số riêng quý. Bản gốc giữ nguyên.' : ticker === 'GEG' && item.period === '2026-Q2' && cashflowBasisSelect?.value === 'ytd' && item.source_validation?.r16_reviewed_h1_b03 ? 'B03 hợp nhất 6T/2026 đã soát xét EY, công bố HOSE. Giữ nguyên số in, kể cả chênh 1 đồng ở cấu phần; không suy ra riêng quý.' : def.key.startsWith('signed_ytd_detail_') ? 'Chi tiết lũy kế B03 tự lập đã xác minh đúng phạm vi riêng lẻ hoặc hợp nhất; khớp nguồn và tổng nhóm. Không suy ra số riêng quý, không trộn báo cáo soát xét.' : def.key.startsWith('hhv_financing_detail_') ? 'HHV Q2/2026: từng cấu phần B03 đã đối chiếu ba báo cáo ký; chỉ xác minh nhóm tài chính, không giải phóng CFO/CFI.' : def.key === 'tcx_detail_share_issue_proceeds' ? 'Mã 71 theo BCTC đã công bố; năm 2026 có cấu phần quyền chuyển đổi. Không đồng nhất với tiền phát hành cổ phiếu thực nhận. Riêng Q2/Q3 chưa xác minh nên để trống.' : def.key.startsWith('tcx_detail_') ? 'Chỉ hiển thị giá trị đã xác minh đúng cơ sở quý/lũy kế; không suy ra khoản thu âm từ khác biệt phiên bản.' : def.key === 'nlg_net_bank_loan_movement' ? 'NLG Q3/2026: chênh lệch ròng mã 33/34 giữa 9 tháng và H1 soát xét, khớp thuyết minh dư nợ ngân hàng 22.4/23.4. Không phải dòng thu hoặc trả gộp; không cộng thêm vào CFF.' : def.key === 'net_borrowing_proceeds_reported' ? 'BSR trình bày vay và trả nợ trên cơ sở ròng; không phải tổng tiền thu đi vay. Q3/2026 = 9 tháng trừ bán niên soát xét; thuyết minh 14 khớp biến động dư nợ.' : ticker === 'NLG' && item.period === '2026-Q2' && cashflowBasisSelect?.value === 'ytd' ? 'B03 hợp nhất bán niên 2026 đã soát xét bởi EY, nguồn HOSE. Số lũy kế chính thức theo R16; bản tự lập được giữ nguyên trong dữ liệu gốc.' : vhmAuditedCashPresentation(item, ticker) ? 'VHM Q4/2025: B03 năm EY kiểm toán; riêng quý = năm kiểm toán trừ 9 tháng công bố ban đầu, không phải số riêng quý được kiểm toán. B01/B02 giữ bản gốc. Tiền cuối năm chênh +13.381 triệu VND; chi tiết dòng tài chính riêng quý không cùng cơ sở được để trống.' : plxAuditedCashPresentation(item, ticker) ? 'PLX Q4/2025: B03 năm đã kiểm toán; riêng quý = năm kiểm toán trừ 9 tháng đã công bố. B01/B02 giữ bản công bố ban đầu; chênh tiền cuối năm -127.355.301.578 VND. Chi tiết chưa xác minh để trống.' : cashflowBasisSelect?.value === 'ytd' ? '' : item.cashflow_period_basis === 'quarter_derived_mixed_vintage_explicit_adjustment' ? 'Số riêng quý tính từ hai phiên bản báo cáo; không hoàn toàn cùng cơ sở so sánh. Khoản điều chỉnh cơ sở được trình bày riêng, không phải dòng tiền.' : item.source_validation?.quarter_cashflow_status === 'pending_comparable_basis_and_reviewed_h1' ? (['investing_cash_flow','financing_cash_flow'].includes(def.key) && validNumber(cashflowValue(item, def.key, sourceRows, ticker)) ? (ticker === 'HHV' ? 'CFF riêng quý = H1 trừ Q1; bốn dòng B03 tài chính khớp giữa H1 tự lập và soát xét. CFO/CFI chưa xác minh.' : 'CFI/CFF riêng quý = số 9 tháng trừ số bán niên đã soát xét; CFO và tiền đầu quý chưa cùng cơ sở so sánh.') : 'Chưa xác minh chỉ tiêu riêng quý do số dư đầu năm khác cơ sở; xem số lũy kế.') : item.source_validation?.quarter_opening_basis && validNumber(item.source_validation?.opening_cash_delta_vs_original_q2_vnd) ? 'Cơ sở: ' + item.source_validation.quarter_opening_basis + '. Chênh tiền đầu quý so với bản Q2 tự lập: ' + new Intl.NumberFormat('vi-VN').format(item.source_validation.opening_cash_delta_vs_original_q2_vnd) + ' VND. Không cộng chênh phiên bản vào dòng tiền.' : '' }
              : resolveStatementValue(item, def.key, sourceRows, ticker);
            const resolvedValue = resolved.value;
            // An explicitly verified source credit is not a positive expense magnitude.
            const preserveSourceCredit = def.key === 'cost_of_goods_sold' &&
              Boolean(item.source_validation?.q4_source_review?.positive_cogs_note) &&
              validNumber(item.revenue) && validNumber(item.gross_profit) &&
              validNumber(resolvedValue) && Number(resolvedValue) > 0 &&
              Math.round((Number(item.revenue) + Number(resolvedValue) - Number(item.gross_profit)) * 1000000) === 0;
            const displayValue = def.negativeExpense && !preserveSourceCredit && validNumber(resolvedValue) ? -Math.abs(Number(resolvedValue)) : resolvedValue;
            const displayed = def.key === 'pb' && validNumber(displayValue)
              ? new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(displayValue))
              : statementNumber(displayValue, item, Boolean(def.ratio));
            const derivedTitle = resolved.formula ? ' title="' + escapeHtml(resolved.formula) + '"' : '';
            const ratioSuffix = ['pb','pe','ev_ebitda'].includes(def.key) ? ' lần'
              : def.key === 'eps' ? ' đ/cp'
              : ['price'].includes(def.key) ? ' đ'
              : def.ratio ? '%' : '';
            const basisType = item.source_validation?.pb_basis?.basis_type;
            const basisLabel = def.key === 'pb' && displayed !== '—' ? (basisType === 'post_entitlement_issuer_confirmed_allocation' ? ' (sau quyền)' : basisType === 'reported_shares_paid_rights_subscription_open' ? ' (đang chào bán)' : basisType === 'reported_accounting_shares_capital_recognition_pending' ? ' (theo vốn đã ghi nhận)' : basisType === 'ordinary_book_capital_less_reported_preferred_contribution' ? ' (theo vốn góp ưu đãi)' : '') : '';
            return '<td' + derivedTitle + '>' + (displayed !== '—' && def.ratio ? displayed + ratioSuffix + basisLabel : displayed) + '</td>';
          }).join('');
          return '<tr class="' + rowClass + '">' + label + cells + '</tr>';
        }).join('');
      }
      // Separately labeled analytical bridge. Never feed these values into official
      // statement resolution, coverage, ratio calculations or peer comparisons.
      if (activeStatement === 'cashflow' && (cashflowBasisSelect?.value || 'quarter') === 'quarter') {
        const bridgeFor = item => {
          const b = item?.source_validation?.analytical_cash_bridge;
          if (hasUnverifiedReportScope(item) || item?.source_validation?.source_scope_verified !== true ||
              b?.basis !== 'prior_presentation_term_deposit_bridge' ||
              b?.classification !== 'analytical_only_not_reported_cashflow' ||
              b?.unit !== 'VND' || b?.official_cfo_resolved !== false) return null;
          const fields = ['opening_vnd','closing_vnd','cfo_vnd','cfi_vnd','cff_vnd','net_vnd'];
          if (!fields.every(k => Number.isSafeInteger(b[k])) ||
              b.cfo_vnd + b.cfi_vnd + b.cff_vnd !== b.net_vnd ||
              b.opening_vnd + b.net_vnd !== b.closing_vnd) return null;
          return b;
        };
        const bridgeRows = periods.map(p => sourceRows.find(r => r.period === p)).map(bridgeFor);
        if (bridgeRows.some(Boolean)) {
          body += '<tr class="statement-section"><td class="statement-row-label" colspan="' + (periods.length + 1) + '">Dòng tiền quy đổi theo cơ sở trình bày H1/2026 — phân tích, không phải CFO theo BCTC Q3</td></tr>';
          const defs = [['cfo_vnd','CFO quy đổi (phân tích)'],['cfi_vnd','CFI cùng cơ sở (phân tích)'],['cff_vnd','CFF cùng cơ sở (phân tích)'],['net_vnd','Biến động số dư quy đổi (phân tích)'],['opening_vnd','Số dư đầu quý quy đổi (phân tích)'],['closing_vnd','Số dư cuối quý quy đổi (không phải tiền và tương đương tiền chính thức)']];
          for (const [key,label] of defs) {
            body += '<tr class="statement-analytical-bridge"><td class="statement-row-label">' + escapeHtml(label) + '</td>' +
              bridgeRows.map(b => '<td>' + (b ? statementNumber(b[key]/1000000, {unit:'triệu VND'}) : '—') + '</td>').join('') + '</tr>';
          }
          if (statementHint) statementHint.textContent += ' Phần quy đổi phân tích được trình bày riêng, không thay thế B03 chính thức, không sử dụng làm CFO mặc định. Số dư quy đổi bao gồm tiền gửi được phân loại sang HTM, không phải tiền và tương đương tiền theo VAS 24.';
        }
      }
      if (tableBody) tableBody.innerHTML = body;
      return { periods, rows: sourceRows };
    }

    function renderSelected() {
      const ticker = String(symbolSelect?.value || 'MBB').toUpperCase();
      const snapshot = snapshots.get(ticker);
      const sourceRows = rowsForBasis(ticker);

      // Render overview and charts first. A malformed detail row/table must not
      // suppress numeric summaries or time-series charts that can already be shown.
      try {
        renderFinancialOverview(ticker);
        renderProfile(ticker);
        applyDailyProfile(ticker);
      } catch (error) {
        console.error('[financial-dashboard] overview render failed for ' + ticker, error);
        setTextIfPresent('stockStatsMeta', 'Đã tải snapshot nhưng gặp lỗi khi dựng thống kê: ' + (error?.message || error));
      }
      try {
        drawSelectedCharts(ticker);
        drawAdvancedChart(ticker);
      } catch (error) {
        console.error('[financial-dashboard] chart render failed for ' + ticker, error);
        ['stockProfitNote','stockBalanceNote','stockRatiosNote'].forEach(id => {
          const note = document.getElementById(id);
          if (note) note.textContent = 'Không dựng được biểu đồ: ' + (error?.message || error);
        });
      }

      let tableResult = { periods: [], rows: sourceRows };
      let tableError = null;
      try {
        tableResult = renderStatementTable(ticker);
      } catch (error) {
        tableError = error;
        console.error('[financial-dashboard] statement table render failed for ' + ticker, error);

        // Never leave the previous tab's table visible after a render exception.
        // The balance-sheet fallback below may still recover verified core values;
        // other tabs must show an explicit error state instead of stale figures.
        if (tableBody) tableBody.innerHTML = '';
        if (statementHead) statementHead.innerHTML = '<tr><th>Chỉ tiêu</th></tr>';
        if (tableWrap) tableWrap.classList.add('hidden');
        if (stateBox) {
          stateBox.classList.remove('hidden');
          const heading = $('h3', stateBox), paragraph = $('p', stateBox);
          if (heading) heading.textContent = 'Không thể dựng bảng báo cáo này';
          if (paragraph) paragraph.textContent = 'Đã phát hiện lỗi khi dựng tab ' + activeStatement + '. Bảng cũ đã được xóa để tránh hiển thị nhầm số liệu; xem nhật ký trình duyệt để biết chi tiết.';
        }
      }

      // Last-resort numeric table: if a specialized statement renderer fails or
      // produces an empty body despite loaded numeric rows, keep verified core
      // figures visible instead of leaving only the column headings.
      const hasVisibleBodyRows = Boolean(tableBody && tableBody.querySelector('tr'));
      const hasVisibleNumericCells = Boolean(tableBody && [...tableBody.querySelectorAll('tr td:not(:first-child)')]
        .some(cell => {
          const text = String(cell.textContent || '').trim();
          return text !== '' && text !== '—' && text !== '-';
        }));
      const hasRenderablePeriods = Array.isArray(tableResult?.periods) && tableResult.periods.length > 0;
      // The compact core-metric fallback belongs only to the balance-sheet
      // tab. Previously, any tab with legitimately blank detailed fields (most
      // commonly cash flow or industry-specific rows) was overwritten by the
      // same seven core metrics, making every tab look identical.
      const shouldUseCoreFallback = activeStatement === 'balance' &&
        (!hasVisibleBodyRows || !hasVisibleNumericCells || !hasRenderablePeriods || Boolean(tableError));
      if (shouldUseCoreFallback && sourceRows.some(hasNumericFinancialData)) {
        const fallbackRows = sourceRows.slice().sort((a, b) => b.period.localeCompare(a.period)).slice(0, statementPageSize);
        if (tableWrap) tableWrap.classList.remove('hidden');
        if (stateBox) stateBox.classList.add('hidden');
        if (statementHead) statementHead.innerHTML = '<tr><th class="statement-first-col">Chỉ tiêu</th>' +
          fallbackRows.map(item => '<th class="statement-period">' + escapeHtml(displayPeriod(item.period)) + '</th>').join('') + '</tr>';
        const fallbackFields = [
          ['Tổng tài sản', 'total_assets'], ['Nợ phải trả', 'total_liabilities'], ['Vốn chủ sở hữu', 'equity'],
          ['Lợi nhuận trước thuế', 'pretax_profit'], ['Lợi nhuận sau thuế', 'net_profit'], ['ROA (%)', 'roa'], ['ROE (%)', 'roe']
        ];
        if (tableBody) tableBody.innerHTML = fallbackFields.map(([label, key]) =>
          '<tr><td class="statement-row-label">' + escapeHtml(label) + '</td>' +
          fallbackRows.map(item => {
            const value = item[key];
            if (!validNumber(value)) return '<td>—</td>';
            const ratio = key === 'roa' || key === 'roe';
            const shown = statementNumber(value, item, ratio);
            return '<td>' + shown + (ratio && shown !== '—' ? '%' : '') + '</td>';
          }).join('') + '</tr>'
        ).join('');
        tableResult = { periods: fallbackRows.map(item => item.period), rows: sourceRows };
        console.warn('[financial-dashboard] rendered core-metric fallback table for ' + ticker);
      }

      const populated = sourceRows.filter(hasNumericFinancialData).length;
      const waiting = sourceRows.filter(item => !hasNumericFinancialData(item)).length;
      const review = sourceRows.filter(item => hasNumericFinancialData(item) && verificationBadge(item).kind !== 'ready').length;
      const sourceLabel = String(snapshot?._loadedFrom || '').startsWith('GitHub') ? snapshot._loadedFrom : 'website dự phòng';
      if (status) {
        status.textContent = (snapshot?.sourceName || 'VietstockFinance snapshot') +
          ' · ' + populated + '/' + sourceRows.length + ' kỳ có số liệu · ' + waiting + ' kỳ đang chờ trích xuất · ' +
          review + ' kỳ có số liệu cần rà soát · Nạp từ: ' + sourceLabel +
          ' · Đồng bộ: ' + (snapshot?.processedAt ? dateFmt(snapshot.processedAt) : snapshot?.fetchedAt ? dateFmt(snapshot.fetchedAt) : 'chưa ghi nhận') +
          (tableError ? ' · Bảng chi tiết gặp lỗi; thống kê/biểu đồ vẫn được hiển thị.' : '') + '.';
      }
      if (loadSummary) loadSummary.textContent = 'Mã ' + ticker + ' · ' + sourceRows.length + ' kỳ có liên kết nguồn · Chế độ ' +
        (basisSelect?.value === 'separate' ? 'riêng lẻ' : 'hợp nhất') + ' · các kỳ mới sẽ tự xuất hiện sau lần đồng bộ tiếp theo.';
      return tableResult;
    }

    function setTextIfPresent(id, value) {
      const element = document.getElementById(id);
      if (element) element.textContent = value == null || value === '' ? '—' : String(value);
    }

    function populateComparePeriods() {
      const select = $('#stockComparePeriod');
      if (!select) return;
      const periods = allPeriods();
      const previous = select.value;
      select.innerHTML = periods.slice().reverse().map(period => '<option value="' + escapeHtml(period) + '">' + escapeHtml(periodLabel(period)) + '</option>').join('');
      const metric = $('#stockCompareMetric')?.value || 'net_profit';
      const hasComparisonValue = period => symbols.some(ticker => {
        const tickerRows = rowsForBasis(ticker);
        const row = tickerRows.find(item => item.period === period);
        return row && validNumber(resolveStatementValue(row, metric, tickerRows, ticker).value);
      });
      if (periods.includes(previous) && hasComparisonValue(previous)) select.value = previous;
      else {
        const preferred = periods.slice().reverse().find(hasComparisonValue) || periods[periods.length - 1];
        if (preferred) select.value = preferred;
      }
    }

    const tickerLoadPromises = new Map();

    async function loadTickerSnapshot(ticker) {
      if (tickerLoadPromises.has(ticker)) return tickerLoadPromises.get(ticker);
      const task = (async () => {
        try {
          const snapshot = await fetchLatestFinancialSnapshot(ticker);
          const items = snapshot.items.filter(record => Boolean(record && validPeriod(record.period)));
          snapshots.set(ticker, { ...snapshot, items });
          return { ticker, ok: true, count: items.length, loadedFrom: snapshot._loadedFrom };
        } catch (error) {
          snapshots.set(ticker, { symbol: ticker, items: [], sourceName: 'Không tải được snapshot', fetchedAt: null });
          console.warn('[financial-dashboard]', ticker, error);
          return { ticker, ok: false, count: 0, loadedFrom: '' };
        } finally {
          tickerLoadPromises.delete(ticker);
        }
      })();
      tickerLoadPromises.set(ticker, task);
      return task;
    }

    async function loadAll() {
      if (isLoading) return;
      isLoading = true;
      void loadDailyQuotes();
      if (loadButton) { loadButton.disabled = true; loadButton.textContent = 'Đang tải…'; }
      if (loadSummary) loadSummary.textContent = 'Đang tải mã đang chọn trước; các mã so sánh sẽ nạp tiếp theo từng nhóm…';
      const resultByTicker = new Map();
      try {
        const selectedTicker = symbols.includes(String(symbolSelect?.value || '').toUpperCase())
          ? String(symbolSelect.value).toUpperCase()
          : symbols[0];

        // Render the selected stock as soon as its two candidate snapshots resolve.
        // Do not block visible statistics/charts on 30+ peer-ticker network requests.
        const first = await loadTickerSnapshot(selectedTicker);
        resultByTicker.set(selectedTicker, first);
        populateYearOptions();
        populateComparePeriods();
        renderSelected();
        drawComparison();
        if (loadSummary) {
          loadSummary.textContent = first.ok
            ? 'Đã tải ' + selectedTicker + ' (' + first.count + ' kỳ có nguồn); đang nạp dần các mã dùng cho so sánh…'
            : 'Chưa tải được snapshot ' + selectedTicker + '; đang thử các mã còn lại. Kiểm tra kết nối nguồn nếu lỗi tiếp diễn.';
        }

        const peers = symbols.filter(ticker => ticker !== selectedTicker);
        const batchSize = 8;
        for (let start = 0; start < peers.length; start += batchSize) {
          const batch = peers.slice(start, start + batchSize);
          const results = await Promise.all(batch.map(loadTickerSnapshot));
          results.forEach(result => resultByTicker.set(result.ticker, result));

          // Keep comparison options fresh while peer data arrives, but never clear
          // the selected ticker's already-rendered figures in the meantime.
          populateYearOptions();
          populateComparePeriods();
          if (resultByTicker.has(String(symbolSelect?.value || '').toUpperCase())) renderSelected();
          drawComparison();

          if (loadSummary) {
            const completed = resultByTicker.size;
            const totalPeriods = [...resultByTicker.values()].reduce((sum, result) => sum + result.count, 0);
            loadSummary.textContent = 'Đã nạp ' + completed + '/' + symbols.length + ' mã · ' +
              totalPeriods + ' kỳ có liên kết nguồn · tiếp tục cập nhật bảng so sánh…';
          }
        }

        populateYearOptions();
        populateComparePeriods();
        renderSelected();
        drawComparison();
        const results = [...resultByTicker.values()];
        const total = results.reduce((sum, item) => sum + item.count, 0);
        const failed = results.filter(item => !item.ok).length;
        if (loadSummary) loadSummary.textContent = 'Đã kiểm tra ' + results.length + ' mã · ' + total +
          ' kỳ có liên kết nguồn · ' + failed + ' mã không tải được snapshot. Mã đang chọn và biểu đồ được hiển thị trước khi nạp xong toàn bộ danh sách.';
      } catch (error) {
        console.error('[financial-dashboard] loadAll failed', error);
        if (loadSummary) loadSummary.textContent = 'Lỗi khi nạp dữ liệu chứng khoán: ' + String(error?.message || error);
        renderSelected();
      } finally {
        isLoading = false;
        if (loadButton) { loadButton.disabled = false; loadButton.textContent = 'Tải lại dữ liệu'; }
      }
    }

    loadButton?.addEventListener('click',loadAll);
    symbolSelect?.addEventListener('change', async () => {
      periodOffset = 0;
      if($('#stockProfileSearch'))$('#stockProfileSearch').value=currentTicker();
      profileHome();
      const ticker = String(symbolSelect?.value || symbols[0]).toUpperCase();
      if (snapshots.has(ticker)) {
        renderSelected();
        return;
      }
      if (loadSummary && !isLoading) loadSummary.textContent = 'Đang tải dữ liệu ' + ticker + ' và các biểu đồ liên quan…';
      await loadTickerSnapshot(ticker);
      if (String(symbolSelect?.value || '').toUpperCase() !== ticker) return;
      populateYearOptions();
      populateComparePeriods();
      renderSelected();
      drawComparison();
      if (loadSummary && !isLoading) {
        const snapshot = snapshots.get(ticker);
        loadSummary.textContent = snapshot?.items?.length
          ? 'Đã tải ' + ticker + ' · ' + snapshot.items.length + ' kỳ có liên kết nguồn.'
          : 'Chưa tải được dữ liệu ' + ticker + ' từ website hoặc GitHub. Bấm “Tải lại dữ liệu” để thử lại.';
      }
    });
    yearSelect?.addEventListener('change',renderSelected);
    basisSelect?.addEventListener('change', () => { periodOffset = 0; renderSelected(); drawComparison(); populateComparePeriods(); });
    cashflowBasisSelect?.addEventListener('change', renderSelected);
    unitSelect?.addEventListener('change', () => { renderSelected(); drawComparison(); });
    $('#stockActualChartRange')?.addEventListener('change',()=>renderProfile(currentTicker()));
    $('#stockActualChartGroup')?.addEventListener('change',()=>renderProfile(currentTicker()));
    tableCompareMetric?.addEventListener('change',renderSelected);
    $('#stockPeerIndustry')?.addEventListener('change',renderSelected);
    $('#stockCompareIndustry')?.addEventListener('change',drawComparison);
    $('#stockPeriodFirst')?.addEventListener('click', () => { periodOffset = 0; renderSelected(); });
    $('#stockPeriodPrev')?.addEventListener('click', () => { periodOffset = Math.max(0, periodOffset - statementPageSize); renderSelected(); });
    $('#stockPeriodNext')?.addEventListener('click', () => { periodOffset += statementPageSize; renderSelected(); });
    $('#stockPeriodLast')?.addEventListener('click', () => {
      const allTablePeriods = activeStatement === 'peers' ? allPeriods().slice().reverse() : [...new Set(rowsForBasis(String(symbolSelect?.value || 'MBB').toUpperCase()).map(item => item.period))].sort().reverse();
      periodOffset = allTablePeriods.length ? Math.floor((allTablePeriods.length - 1) / statementPageSize) * statementPageSize : 0;
      renderSelected();
    });
    $('#stockStatementTabs')?.querySelectorAll('[data-statement]').forEach(button => button.addEventListener('click', () => {
      activeStatement = button.dataset.statement || 'balance';
      periodOffset = 0;
      $('#stockStatementTabs').querySelectorAll('[data-statement]').forEach(tab => {
        const active = tab === button;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderSelected();
    }));
    $('#stockExportExcel')?.addEventListener('click', () => {
      const table = $('#stockTableWrap table');
      if (!table || table.closest('.hidden')) return;
      const csv = [...table.querySelectorAll('tr')].map(row => [...row.querySelectorAll('th,td')].map(cell => {
        const value = (cell.innerText || cell.textContent || '').replace(/\s+/g, ' ').trim();
        return '"' + value.replace(/"/g, '""') + '"';
      }).map(value => value).join(',')).join('\r\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = (symbolSelect?.value || 'stock') + '-' + activeStatement + '-financials.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });
    $('#stockCompareMetric')?.addEventListener('change', () => { populateComparePeriods(); drawComparison(); });
    $('#stockComparePeriod')?.addEventListener('change',drawComparison);
    // Keep the chart comparison metric aligned with the statement-table comparison view.
    $('#stockCompareMetric')?.addEventListener('change', () => {
      if (tableCompareMetric) tableCompareMetric.value = $('#stockCompareMetric').value;
      if (activeStatement === 'peers') renderSelected();
    });
    setupAdvancedChart();
    setupCompanyProfile();
    loadAll();
    window.setInterval(()=>{if(document.visibilityState==='visible')void loadDailyQuotes();},300000);
  }

  // BEGIN verified cross-category summaries
  const localDataDay = () => new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const validDataDay = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  function verifiedSeriesPoints(item,today=localDataDay()) {
    if(!item||!validDataDay(today)||!Array.isArray(item.observations))return [];
    const byDate=new Map(), conflicts=new Set();
    for(const p of item.observations){
      if(!p||!validDataDay(p.date)||p.date>today||typeof p.value!=='number'||!Number.isFinite(p.value)||
        (p.published_at&&(!validDataDay(p.published_at)||p.published_at>today))||
        (p.source_updated_at&&(!validDataDay(p.source_updated_at)||p.source_updated_at>today)))continue;
      const prev=byDate.get(p.date);
      if(prev&&prev.value!==p.value)conflicts.add(p.date);
      else byDate.set(p.date,p);
    }
    return [...byDate.values()].filter(p=>!conflicts.has(p.date)).sort((x,y)=>x.date.localeCompare(y.date));
  }
  // A fixed start, with explicit calendar slots so missing periods never get connected.
  const MACRO_START='2025-01-01';
  function macroHistoryPoints(item,today=localDataDay()) {
    return verifiedSeriesPoints(item,today).filter(p=>p.date>=MACRO_START);
  }
  function macroHistoryTimeline(points,frequency='month') {
    if(!points.length)return [];
    const step=frequency==='quarter'?3:1;
    const periodKey=day=>Number(day.slice(0,4))*12+Math.floor((Number(day.slice(5,7))-1)/step)*step;
    const map=new Map(),conflicts=new Set();
    for(const p of points){
      const key=periodKey(p.date),previous=map.get(key);
      if(previous&&previous.value!==p.value)conflicts.add(key);
      else map.set(key,p);
    }
    const start=periodKey(MACRO_START),end=Math.max(...map.keys()),timeline=[];
    for(let key=start;key<=end;key+=step){
      const day=String(Math.floor(key/12))+'-'+String(key%12+1).padStart(2,'0')+'-01';
      const point=conflicts.has(key)?null:map.get(key);
      timeline.push({date:day,value:point?.value??null});
    }
    return timeline;
  }
  function axisPeriodTitle(frequency='day') {
    return ({quarter:'Quý/năm',month:'Tháng/năm',ytd:'Kỳ lũy kế (tháng/năm)'})[frequency]||'Ngày/tháng/năm';
  }
  function periodText(day,frequency='day') {
    if(!validDataDay(day))return '—';
    const y=day.slice(0,4),m=Number(day.slice(5,7));
    if(frequency==='quarter')return 'Q'+Math.ceil(m/3)+'/'+y;
    if(frequency==='month')return 'T'+m+'/'+y;
    if(frequency==='ytd')return 'Lũy kế '+m+'T/'+y;
    return day.split('-').reverse().join('/');
  }
  function seriesMetric(item,frequency='day',today=localDataDay(),staleDays) {
    const points=verifiedSeriesPoints(item,today),p=points.at(-1);
    if(!p||!item?.unit||!(p.source||item.source||item.sourceName))return null;
    const age=(Date.parse(today)-Date.parse(p.date))/86400000;
    const limit=staleDays??({day:7,month:75,quarter:150,ytd:75}[frequency]||75);
    return {value:p.value,unit:item.unit,date:p.date,period:periodText(p.date,frequency),source:p.source||item.source||item.sourceName,
      url:p.url||p.source_url||item.url||item.sourceUrl||'',status:p.status||'',stale:age>limit,points,frequency,note:p.note||item.note||''};
  }
  function samePeriodTrade(ex,im,today=localDataDay()) {
    const a=seriesMetric(ex,'month',today),b=seriesMetric(im,'month',today);
    if(!a||!b||a.date!==b.date||a.unit!=='Triệu USD'||b.unit!=='Triệu USD'||a.value<0||b.value<0||
       !a.url||a.url!==b.url||a.source!==b.source||a.status!==b.status)return null;
    return {...a,value:(a.value+b.value)/1000,unit:'tỷ USD',exports:a.value/1000,imports:b.value/1000,balance:(a.value-b.value)/1000,points:[]};
  }
  function usdMetric(doc,today=localDataDay(),central=true) {
    if(!doc)return null;
    const p=central?doc.centralRate:doc.data?.find(r=>r.code==='USD');
    const date=central?p?.date:p?.effectiveDate||doc.effectiveDate;
    const value=central?p?.value:p?.vndPerUnit;
    if(typeof value!=='number'||!Number.isFinite(value)||value<=0||!validDataDay(date)||date>today)return null;
    const source=central?p.source:doc.sourceName,url=central?p.url:doc.sourceUrl;
    return source?{value,unit:'VND/USD',date,period:periodText(date),source,url,status:'',stale:(Date.parse(today)-Date.parse(date))/86400000>7,points:[]}:null;
  }
  function valueText(metric,digits=2) {
    if(!metric)return 'Chưa có dữ liệu';
    return fmt(metric.value,digits)+(metric.unit==='%'?'%':' '+metric.unit);
  }
  // END verified cross-category summaries

  const sourceLink=(source,url)=>{
    const label=escapeHtml(source||'Nguồn dữ liệu');
    return typeof url==='string'&&/^https:\/\//i.test(url)?'<a href="'+escapeHtml(url)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':label;
  };
  function metaText(m,linked=true){
    if(!m)return 'Chưa có quan sát hợp lệ';
    return escapeHtml(m.period)+(m.status?' · '+escapeHtml(m.status):'')+(m.stale?' · <b class="summary-stale">Dữ liệu cũ</b>':'')+
      (m.source?' · '+(linked?sourceLink(m.source,m.url):escapeHtml(m.source)):'');
  }
  function summaryCard(title,m,extra='',id=''){
    return '<article class="macro-card summary-card"'+(id?' data-summary-key="'+id+'"':'')+'><span>'+escapeHtml(title)+'</span><strong>'+escapeHtml(valueText(m))+'</strong>'+
      (extra?'<div class="summary-sub">'+extra+'</div>':'')+'<small>'+metaText(m)+'</small></article>';
  }
  function setSummaryGrid(id,html){const el=document.getElementById(id);if(el)el.innerHTML=html;}
  function renderCategorySummaries(doc,fin,fx){
    const get=key=>doc?.data?.find(r=>r.category===key);
    const metric=(key,period,days)=>seriesMetric(get(key),period,localDataDay(),days);
    const gdp=metric('gdp','quarter'),growth=metric('gdp-real-yoy','quarter'),cpi=metric('cpi','month');
    const retail=metric('retail','month'),iip=metric('iip-yoy','month');
    const trade=samePeriodTrade(get('exports'),get('imports'));
    const rate=seriesMetric(fin?.data?.find(r=>r.category==='interest'&&r.id===1),'day');
    const usd=usdMetric(fx),ncb=usdMetric(fx,localDataDay(),false);
    const sub=(title,m)=>m?'<div>'+escapeHtml(title)+': <b>'+escapeHtml(valueText(m))+'</b> <small>'+metaText(m)+'</small></div>':'<div>'+escapeHtml(title)+': chưa có dữ liệu</div>';
    const tradeDetail=trade?'<div>Xuất: <b>'+fmt(trade.exports,2)+'</b> · Nhập: <b>'+fmt(trade.imports,2)+'</b> tỷ USD</div><div>'+ (trade.balance>=0?'Xuất siêu: ':'Nhập siêu: ')+'<b>'+fmt(Math.abs(trade.balance),2)+' tỷ USD</b></div>':sub('Xuất khẩu',metric('exports','month'))+sub('Nhập khẩu',metric('imports','month'));
    setSummaryGrid('macroGrid',[
      summaryCard('GDP (giá hiện hành)',gdp,sub('Tăng trưởng thực YoY',growth),'macro-gdp'),
      summaryCard('CPI so cùng kỳ',cpi,'','macro-cpi'),
      summaryCard('Xuất nhập khẩu hàng hóa',trade,tradeDetail,'macro-trade'),
      summaryCard('Lãi suất liên ngân hàng qua đêm',rate,sub('Tỷ giá trung tâm NHNN',usd),'macro-rates'),
      summaryCard('Bán lẻ hàng hóa & dịch vụ',retail,'','macro-retail'),
      summaryCard('Sản xuất công nghiệp (IIP YoY)',iip,'','macro-iip')
    ].join(''));
    setSummaryGrid('moneySummaryGrid',[
      summaryCard('Lãi suất LNH qua đêm',rate,'','money-on'),
      summaryCard('Tỷ giá trung tâm NHNN',usd,sub('NCB bán chuyển khoản',ncb),'money-fx'),
      summaryCard('Tăng trưởng tín dụng từ đầu năm',metric('credit-growth','day',60),'','money-credit'),
      summaryCard('Tổng mua OMO trong ngày',metric('omo-buy-total','day',5),sub('Chênh lệch lưu hành OMO − tín phiếu',metric('omo-net-outstanding','day',5)),'money-omo')
    ].join(''));
    setSummaryGrid('propertySummaryGrid',summaryCard('Tồn kho bất động sản toàn quốc',metric('property','quarter',180),'','property-inventory'));
    const dlkt10=seriesMetric({unit:'%/năm',source:'Dữ Liệu Kinh Tế (nguồn HNX)',url:'https://dulieukinhte.com/du-lieu/duong-cong-loi-suat-trai-phieu-chinh-phu-417',
      observations:(Array.isArray(doc?.bond_yield_history)?doc.bond_yield_history:[]).filter(r=>r?.source_id==='dulieukinhte'&&r.method==='dulieukinhte_secondary_daily'&&r.tenor_months===120&&r.reuse_status==='approved'&&r.permission_reference&&r.unit==='percent_per_year'&&r.source_url==='https://dulieukinhte.com/du-lieu/duong-cong-loi-suat-trai-phieu-chinh-phu-417').map(r=>({date:r.date,value:r.yield_pct,status:'Bảng công khai đã lưu'}))},'day',localDataDay(),7);
    setSummaryGrid('bondSummaryGrid',[
      summaryCard('TPCP: lãi suất trúng thầu bình quân',metric('bond-auction-average','month'),'','bond-auction'),
      summaryCard('Phát hành TPDN trong tháng',metric('corporate-bonds-month','month'),'','bond-month'),
      summaryCard('Phát hành TPDN lũy kế',metric('corporate-bonds-total','ytd'),'','bond-ytd'),
      summaryCard('Lợi suất TPCP thứ cấp 10 năm',dlkt10||metric('bond-yield-10y','day',7),'','bond-secondary')
    ].join(''));
    const defs=[['GDP (giá hiện hành)',gdp,'#macro-gdp-detail'],['Lạm phát (CPI YoY)',cpi,'#macro-cpi-detail'],['Bán lẻ HH & DV',retail,'#macro-retail-detail']];
    setSummaryGrid('overviewKpis',defs.map(([title,m,target],i)=>{
      let spark='<div class="kpi-spark empty-spark">Chưa đủ chuỗi xu hướng</div>';
      if(m&&m.points.length>1){
        const vals=m.points.slice(-12).map(p=>p.value),min=Math.min(...vals),spread=Math.max(...vals)-min||1;
        const coords=vals.map((v,j)=>(j/(vals.length-1)*100).toFixed(2)+','+(25-((v-min)/spread*21)).toFixed(2)).join(' ');
        spark='<div class="kpi-spark"><svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-label="Xu hướng quan sát gần nhất"><polyline points="'+coords+'" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><span>'+m.points.length+' kỳ dữ liệu</span></div>';
      }
      return '<a class="overview-kpi '+(i===0?'kpi-gdp':'')+'" href="'+target+'"><span>'+escapeHtml(title)+'</span><strong>'+escapeHtml(valueText(m))+'</strong><small>'+metaText(m,false)+'</small>'+spark+'</a>';
    }).join(''));
    for(const [key,m] of [['gdp',gdp],['cpi',cpi],['trade',trade]]){
      const el=document.querySelector('[data-highlight="'+key+'"]');
      if(el){el.querySelector('strong').textContent=valueText(m);el.querySelector('em').innerHTML=metaText(m);}
    }
  }
  function renderDomesticFuelSummary(){
    const cards=[['Xăng E5RON92','moit-e5ron92'],['Xăng E10RON95-III','moit-e10ron95'],['Dầu diesel 0,05S','moit-diesel005s'],['Dầu madút 180CST','moit-mazut180']];
    const day=localDataDay();
    setSummaryGrid('commoditySummaryGrid',cards.map(([title,id])=>{
      const r=state.commodities.find(x=>x.id===id&&x.scope==='domestic');
      const m=r&&typeof r.value==='number'&&Number.isFinite(r.value)&&validDataDay(r.date)&&r.date<=day?{value:r.value,unit:r.unit,date:r.date,period:periodText(r.date),source:r.sourceName||r.source,url:r.sourceUrl||r.url,status:'Giá tối đa công bố',stale:(Date.parse(day)-Date.parse(r.date))/86400000>14,points:[]}:null;
      return summaryCard(title,m,'',id);
    }).join(''));
  }

  function setupEmptyEconomicChart() {
    const select=$('#economicSeriesSelect'),empty=$('#economicChartEmpty'),source=$('#economicChartSource'),chart=$('#economicChart');
    if(!select||!chart)return;
    let request=0;
    const choices={
      gdp_quarterly:{category:'gdp',frequency:'quarter'},
      gdp_growth:{category:'gdp-real-yoy',frequency:'quarter'},
      iip:{category:'iip-yoy',frequency:'month'},
      cpi:{category:'cpi',frequency:'month'},retail:{category:'retail',frequency:'month'},
      trade_balance:{category:'trade-balance',frequency:'month'},
      exports:{category:'exports',frequency:'month'},imports:{category:'imports',frequency:'month'},
      exchange_rate:{category:'macro-usd-monthly',frequency:'month'},
      interest_rate:{category:'macro-interbank-on-monthly',frequency:'month'}
    };
    async function drawSelected(){
      const mine=++request,choice=choices[select.value]||choices.gdp_quarterly;
      if(window.economicChartInstance){window.economicChartInstance.destroy();window.economicChartInstance=null;}
      if(empty){empty.style.display='grid';empty.textContent='Đang tải chuỗi dữ liệu…';}
      try{
        const snapshot=await (await fetchDataFile('category-data.json')).json();
        if(mine!==request)return;
        const item=snapshot.data?.find(r=>r.category===choice.category);
        const m=item?seriesMetric({...item,observations:macroHistoryPoints(item)},choice.frequency):null;
        if(!m||!window.Chart){if(empty)empty.textContent=m?'Không tải được thư viện biểu đồ. Xem bảng số liệu trong danh mục tương ứng.':'Chưa có chuỗi dữ liệu đã xác minh.';if(source)source.textContent=m?m.source:'Nguồn chưa có quan sát phù hợp';return;}
        if(empty)empty.style.display='none';
        const timeline=macroHistoryTimeline(m.points,choice.frequency);
        window.economicChartInstance=new Chart(chart,{type:'line',data:{labels:timeline.map(p=>periodText(p.date,choice.frequency)),datasets:[{label:item.name,data:timeline.map(p=>p.value),spanGaps:false,borderWidth:2,tension:.15,pointRadius:timeline.length>48?0:3}]},
          options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>fmt(c.parsed.y,3)+' '+m.unit}}},scales:{x:{title:{display:true,text:axisPeriodTitle(choice.frequency),font:{size:11},color:'#4b5563'},ticks:{maxTicksLimit:8}},y:{title:{display:false,text:m.unit,font:{size:11},color:'#4b5563'},beginAtZero:false}}}});
        if(source)source.innerHTML=escapeHtml(item.name)+' · '+sourceLink(m.source,m.url)+' · '+escapeHtml(m.unit)+' · Giai đoạn: '+periodText(MACRO_START,choice.frequency)+' – '+escapeHtml(m.period)+' · Kỳ mới nhất: '+escapeHtml(m.period)+' · '+timeline.filter(p=>p.value===null).length+' kỳ thiếu (để trống)'+(m.stale?' · Dữ liệu cũ':'')+(['exchange_rate','interest_rate'].includes(select.value)?' · Dữ liệu ngày xem tại mục Tiền tệ.':'');
      }catch(e){if(mine!==request)return;if(empty)empty.textContent='Không tải được snapshot kinh tế.';if(source)source.textContent='Không sử dụng dữ liệu thay thế.';}
    }
    select.addEventListener('change',drawSelected);drawSelected();
  }

  async function loadOverviewKpis() {
    const reads=['category-data.json','financial-rates.json','currency-rates.json'];
    const results=await Promise.allSettled(reads.map(async name=>(await fetchDataFile(name)).json()));
    const docs=results.map(r=>r.status==='fulfilled'?r.value:null);
    renderCategorySummaries(...docs);
  }

  function setupSearchShortcut() {
    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        $('#siteSearch')?.focus();
      }
      if (event.key === 'Escape') {
        $('#siteSidebar')?.classList.remove('sidebar-open');
        if (document.activeElement === $('#siteSearch')) $('#siteSearch').blur();
      }
    });
  }


  async function loadAdditionalMoneySeries() {
    const definitions = [
      { category: 'lending-rate', panel: '#lai-suat-cho-vay', title: 'Lãi suất cho vay bình quân', unit: '%/năm', staleDays: 100 },
      { category: 'black-market-usd-buy', panel: '#ty-gia-cho-den', title: 'Tỷ giá USD thị trường tự do mua vào', unit: 'VND/USD', staleDays: 5 },
      { category: 'black-market-usd-sell', panel: '#ty-gia-cho-den', title: 'Tỷ giá USD thị trường tự do bán ra', unit: 'VND/USD', staleDays: 5 },
      { category: 'remittance-hcm', panel: '#kieu-hoi', title: 'Tổng kiều hối về TP. Hồ Chí Minh', unit: 'Triệu USD', staleDays: 150 }
    ];
    for (const def of definitions) {
      const panel = $(def.panel);
      if (!panel) continue;
      try {
        const response = await fetchDataFile('category-data.json');
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const snapshot = await response.json();
        const item = (snapshot.data || []).find(row => row.category === def.category);
        const points = verifiedSeriesPoints(item);
        const heading = panel.querySelector('.currency-panel-heading');
        let status = heading?.querySelector('.status-pill');
        if (!status && heading) { status = document.createElement('span'); status.className = 'status-pill neutral'; heading.appendChild(status); }
        if (!item || !points.length) {
          if (status && !panel.querySelector('[data-extra-series]')) status.textContent = 'Chưa có dữ liệu';
          const old = panel.querySelector('.empty-state');
          if (old) old.innerHTML = '<h3>Chưa có dữ liệu đồng bộ</h3><p>Workflow cần chạy thành công và nguồn phải trả về quan sát hợp lệ. Không tự tạo số liệu.</p>';
          continue;
        }
        const latest = points[points.length - 1];
        const tableId = 'extra-' + def.category + '-table';
        const chartId = 'extra-' + def.category + '-chart';
        const old = panel.querySelector('.empty-state');
        if (old) old.remove();
        let area = panel.querySelector('[data-extra-series="'+def.category+'"]');
        if (!area) { area = document.createElement('div'); area.className = 'extra-money-series'; area.dataset.extraSeries=def.category; panel.appendChild(area); }
        area.innerHTML = '<p class="extra-series-summary"><b>'+escapeHtml(item.name)+'</b> · '+escapeHtml(fmt(latest.value,3)+' '+item.unit)+' · '+escapeHtml(periodText(latest.date,def.category==='remittance-hcm'?'quarter':def.category==='lending-rate'?'month':'day'))+' · '+sourceLink(latest.source||item.source,latest.url||latest.source_url||item.url)+'</p><div class="data-view-toolbar"><div class="view-switch" role="group" aria-label="Cách hiển thị dữ liệu"><button type="button" data-view="chart" class="is-active">Biểu đồ</button><button type="button" data-view="table">Bảng số liệu</button></div><label class="chart-type-label">Kiểu biểu đồ <select class="extra-chart-type"><option value="line">Đường</option><option value="bar">Cột</option></select></label></div><div class="chart-canvas-wrap"><canvas id="' + chartId + '" role="img" aria-label="' + escapeHtml(def.title) + '"></canvas></div><p class="muted extra-chart-note"></p><div id="' + tableId + '" class="table-scroll" hidden><table><thead><tr><th>Ngày/kỳ</th><th>Chỉ tiêu</th><th>Giá trị</th><th>Đơn vị</th><th>Nguồn</th></tr></thead><tbody>' + points.slice().reverse().map(p=>'<tr><td>'+escapeHtml(dateFmt(p.date))+'</td><td>'+escapeHtml(item.name)+'</td><td>'+fmt(p.value,3)+'</td><td>'+escapeHtml(item.unit||def.unit)+'</td><td>'+sourceLink(p.source||item.source,p.url||p.source_url||item.url)+'</td></tr>').join('') + '</tbody></table></div>';
        if (status) { const stale=(Date.now()-Date.parse(latest.date))/86400000>def.staleDays; status.textContent = (stale?'Dữ liệu cũ · ':'Kỳ mới nhất: ') + dateFmt(latest.date); status.className = 'status-pill ' + (stale ? 'warning' : 'positive'); }
        const canvas = area.querySelector('canvas'), note = area.querySelector('.extra-chart-note'), table = area.querySelector('#'+tableId), chartWrap = area.querySelector('.chart-canvas-wrap'), toolbar = area.querySelector('.data-view-toolbar');
        let chart = null;
        const frequency=def.category==='remittance-hcm'?'quarter':def.category==='lending-rate'?'month':'day';
        const draw = () => {
          if (chart) chart.destroy();
          if (!window.Chart) { note.textContent = 'Không tải được Chart.js; bảng số liệu vẫn dùng được.'; chartWrap.hidden=true;table.hidden=false;return; }
          chart = new Chart(canvas, { type: area.querySelector('.extra-chart-type').value, data: { labels: points.map(p=>periodText(p.date,frequency)), datasets: [{ label: item.name, data: points.map(p=>Number(p.value)), borderWidth:2, tension:.18, pointRadius: points.length>40?0:2 }] }, options: { responsive:true, maintainAspectRatio:false, interaction:{mode:'index',intersect:false}, plugins:{legend:{display:true,position:'bottom'}}, scales:{x:{title:{display:true,text:axisPeriodTitle(frequency),font:{size:11},color:'#4b5563'},ticks:{maxTicksLimit:8,maxRotation:0},grid:{display:false}},y:{title:{display:false,text:item.unit||def.unit,font:{size:11},color:'#4b5563'},beginAtZero:false}} } });
          note.textContent = 'Nguồn kỳ mới nhất: ' + (latest.source || item.source || 'Dữ Liệu Kinh Tế') + ' · ' + points.length + ' kỳ dữ liệu · đơn vị ' + (item.unit || def.unit) + '. Khoảng trống không được nội suy.';
        };
        toolbar.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{
          toolbar.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('is-active',b===button));
          const showChart=button.dataset.view==='chart'; chartWrap.hidden=!showChart; table.hidden=showChart;
        }));
        area.querySelector('.extra-chart-type').addEventListener('change',draw);
        draw();
      } catch (error) {
        console.error('[money-series '+def.category+']',error);
      }
    }
  }


  // BEGIN bond yield history (separate methodologies, existing observations only)
  const BOND_YIELD_START='2025-01-01';
  const BOND_YIELD_GROUPS={
    dulieukinhte_secondary_daily:{label:'Dữ Liệu Kinh Tế (nguồn HNX) — thứ cấp (%/năm)',tenors:[3,6,9,12,24,36,60,84,120,180,240],gap:7},
    hnx_annual_spot_daily:{label:'HNX — lợi suất giao ngay (%/năm)',tenors:[3,6,9,12,24,36,60,84,120,180,240],gap:7},
    vbma_outright_weekly:{label:'VBMA — lợi suất outright theo tuần (%/năm)',tenors:[12,24,36,60,84,120,180,240,360],gap:10},
    vira_secondary_weekly:{label:'VIRA — lợi suất tham chiếu cuối tuần (%/năm)',tenors:[12,24,36,60,84,120,180,240,360],gap:10},
    legacy_wgb:{label:'World Government Bonds — tham chiếu đã lưu (%/năm)',tenors:[12,24,36,60,84,120,180,240,360],gap:7}
  };
  const BOND_YIELD_COLORS={3:'#0e7490',6:'#0891b2',9:'#14b8a6',12:'#2563eb',24:'#059669',36:'#d97706',60:'#dc2626',84:'#9333ea',120:'#111827',180:'#db2777',240:'#0f766e',360:'#64748b'};
  const bondTenorLabel=m=>m<12?m+' tháng':m/12+' năm';
  function groupBondYieldHistory(snapshot,today=localDataDay()){
    const groups=Object.fromEntries(Object.entries(BOND_YIELD_GROUPS).map(([id,def])=>[id,{...def,rows:[]}]));
    const add=(id,months,date,value,source,url)=>{
      const g=groups[id];
      if(!g||!g.tenors.includes(months)||!validDataDay(date)||date<BOND_YIELD_START||date>today||
          typeof value!=='number'||!Number.isFinite(value)||value< -10||value>100||
          typeof url!=='string'||!url.startsWith('https://')||!source)return;
      g.rows.push({months,date,value,source,url});
    };
    for(const item of snapshot?.data||[]){
      const m=/^bond-yield-(\d+)y$/.exec(item.category);
      if(!m||item.unit!=='%/năm'||item.source!=='World Government Bonds'||
          item.url!=='https://www.worldgovernmentbonds.com/country/vietnam/')continue;
      for(const p of verifiedSeriesPoints(item,today))add('legacy_wgb',Number(m[1])*12,p.date,p.value,item.source,item.url);
    }
    for(const r of Array.isArray(snapshot?.bond_yield_history)?snapshot.bond_yield_history:[]){
      if(r?.reuse_status!=='approved'||!r.permission_reference||r.unit!=='percent_per_year')continue;
      const expected=({hnx_annual_spot_daily:'HNX',vbma_outright_weekly:'VBMA',vira_secondary_weekly:'VIRA',dulieukinhte_secondary_daily:'Dữ Liệu Kinh Tế (nguồn HNX)'})[r.method];
      if(!expected)continue;
      const isDlkt=r.method==='dulieukinhte_secondary_daily';
      if(r.source_id!==(isDlkt?'dulieukinhte':expected.toLowerCase())||
        (isDlkt&&r.source_url!=='https://dulieukinhte.com/du-lieu/duong-cong-loi-suat-trai-phieu-chinh-phu-417'))continue;
      add(r.method,r.tenor_months,r.date,r.yield_pct,expected,r.source_url);
    }
    for(const g of Object.values(groups)){
      const seen=new Map(),conflicts=new Set();
      for(const r of g.rows){
        const key=r.date+'|'+r.months,prev=seen.get(key);
        if(prev&&prev.value!==r.value)conflicts.add(key);
        else seen.set(key,r);
      }
      g.rows=[...seen.entries()].filter(([k])=>!conflicts.has(k)).map(([,r])=>r).sort((a,b)=>a.date.localeCompare(b.date)||a.months-b.months);
      g.conflicts=conflicts.size;
      g.available=g.tenors.filter(m=>g.rows.some(r=>r.months===m));
      g.missing=g.tenors.filter(m=>!g.available.includes(m));
    }
    return groups;
  }
  function bondYieldDatasets(group,selected=()=>true){
    return group.available.filter(selected).map(m=>{
      const rows=group.rows.filter(r=>r.months===m),data=[];
      for(const r of rows){
        const x=Date.parse(r.date),prev=data.at(-1);
        if(prev&&x-prev.x>group.gap*86400000)data.push({x:prev.x+86400000,y:null});
        data.push({x,y:r.value,source:r.source});
      }
      return {label:bondTenorLabel(m),data,borderColor:BOND_YIELD_COLORS[m],backgroundColor:BOND_YIELD_COLORS[m],
        borderWidth:2,pointRadius:rows.length>80?1:3,pointHoverRadius:5,spanGaps:false,tension:0};
    });
  }
  function renderCombinedBondYields(snapshot){
    const panel=$('#bondCombinedPanel'),select=$('#bondYieldMethod'),range=$('#bondYieldRange'),canvas=$('#bondCombinedChart'),
      wrap=$('#bondCombinedWrap'),note=$('#bondCombinedNote'),table=$('#bondCombinedTable'),status=$('#bondCombinedStatus'),pickerRoot=$('#bondYieldTenorPicker');
    if(!panel||!select||!range||!canvas||!wrap||!note||!table||!status||!pickerRoot)return;
    const today=localDataDay(),groups=groupBondYieldHistory(snapshot,today);
    select.innerHTML=Object.entries(groups).filter(([id,g])=>id!=='vira_secondary_weekly'||g.rows.length).map(([id,g])=>'<option value="'+id+'">'+escapeHtml(g.label)+(g.rows.length?' · '+g.rows.length+' điểm':' · chưa có dữ liệu')+'</option>').join('');
    select.value=Object.keys(groups).find(id=>groups[id].rows.length)||'hnx_annual_spot_daily';
    const chooseRange=()=>{range.value=select.value==='dulieukinhte_secondary_daily'?'available':'full';};
    let chart=null;
    const draw=()=>{
      if(chart){chart.destroy();chart=null;}
      const g=groups[select.value];
      const latest=g.rows.at(-1)?.date,first=g.rows[0]?.date;
      const count=g.rows.length, observed=range.value==='available'&&count;
      const minDay=observed?first:BOND_YIELD_START,maxDay=observed&&first!==latest?latest:today;
      const short=Date.parse(maxDay)-Date.parse(minDay)<100*86400000;
      status.textContent=count?'Kỳ cuối: '+dateFmt(latest):'Chưa có dữ liệu';
      status.className='status-pill '+(count&&Date.parse(today)-Date.parse(latest)<=7*86400000?'positive':'warning');
      note.textContent=(count?'Có '+count+' quan sát thực tế đã lưu, từ '+dateFmt(first)+' đến '+dateFmt(latest)+'. ':'Chưa có chuỗi được phép công bố. ')+
        'Phạm vi yêu cầu: 01/01/2025 đến nay. Kỳ hạn có dữ liệu: '+(g.available.map(bondTenorLabel).join(', ')||'không có')+
        '. Kỳ hạn thiếu: '+(g.missing.map(bondTenorLabel).join(', ')||'không có')+
        '. Không nội suy khoảng thiếu hoặc ghép nguồn khác phương pháp.'+
        (g.conflicts?' Đã loại '+g.conflicts+' điểm mâu thuẫn.':'')+
        (select.value==='legacy_wgb'?' Đây là dữ liệu tham chiếu cũ, chưa phải chuỗi cập nhật tự động.':'')+
        (select.value==='dulieukinhte_secondary_daily'?' Trích bảng công khai của Dữ Liệu Kinh Tế (nguồn HNX), CC BY 4.0 phần tổng hợp. '+new Set(g.rows.map(r=>r.date)).size+' phiên quan sát; chưa đủ lịch sử từ 01/2025, chưa tự đồng bộ. Chưa xác nhận trực tiếp công thức HNX.':'');
      table.innerHTML=count?'<table><thead><tr><th>Ngày quan sát</th><th>Kỳ hạn</th><th>Lợi suất (%/năm)</th><th>Nguồn</th></tr></thead><tbody>'+
        g.rows.slice().reverse().map(r=>'<tr><td>'+escapeHtml(dateFmt(r.date))+'</td><td>'+bondTenorLabel(r.months)+'</td><td>'+fmt(r.value,4)+'</td><td>'+sourceLink(r.source,r.url)+'</td></tr>').join('')+'</tbody></table>':
        '<div class="empty-state"><p>Chưa có quan sát đã duyệt cho phương pháp này.</p></div>';
      const datasets=bondYieldDatasets(g,m=>picker.has(m));
      wrap.hidden=!datasets.length||typeof Chart==='undefined';
      table.hidden=false;
      if(wrap.hidden)return;
      chart=new Chart(canvas,{type:'line',data:{datasets},options:{
        responsive:true,maintainAspectRatio:false,parsing:false,interaction:{mode:'nearest',intersect:false},
        plugins:{legend:{display:true,position:'bottom',onClick:()=>{}},tooltip:{callbacks:{title:items=>items.length?dateFmt(new Date(items[0].parsed.x).toISOString().slice(0,10)):'',label:ctx=>ctx.dataset.label+': '+fmt(ctx.parsed.y,4)+' %/năm'}}},
        scales:{x:{type:'linear',min:Date.parse(minDay),max:Date.parse(maxDay),
          title:{display:true,text:short?'Ngày/tháng/năm':'Tháng/năm',font:{size:11},color:'#4b5563'},
          ticks:{maxTicksLimit:8,callback:v=>new Date(v).toISOString().slice(0,short?10:7).split('-').reverse().join('/'),maxRotation:0}},
          y:{title:{display:true,text:'%/năm',font:{size:11},color:'#4b5563'},beginAtZero:false}}
      }});
    };
    const picker=createBondTenorPicker(pickerRoot,draw);
    const chooseMethod=()=>{
      const g=groups[select.value];
      picker.setOptions(select.value,g.available.map(m=>({key:m,label:bondTenorLabel(m)})),[24,60,120]);
      chooseRange();draw();
    };
    select.addEventListener('change',chooseMethod);
    range.addEventListener('change',draw);
    chooseMethod();
  }
  // END bond yield history

  async function loadBondMarketSeries() {
    const section = $('#trai-phieu');
    if (!section) return;
    try {
      const response = await fetchDataFile('category-data.json');
      if (!response.ok) throw new Error('HTTP '+response.status);
      const snapshot = await response.json();
      renderCombinedBondYields(snapshot);
    } catch(error) { const note=$('#bondCombinedNote');if(note)note.textContent='Không tải được dữ liệu trái phiếu; dữ liệu chưa được xác nhận.';console.error('[bond-series]',error); }
  }


  async function setupResearchLibrary() {
    const panel = $('#stockResearchPanel');
    if (!panel) return;
    const status = $('#researchStatus');
    const list = $('#researchReportList');
    const symbol = $('#researchSymbol');
    const category = $('#researchCategory');
    const search = $('#researchSearch');
    let reports = [];
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const labels = {
      stock_analysis: 'Báo cáo phân tích cổ phiếu',
      forecast_earnings: 'Dự phóng kết quả kinh doanh',
      recommendation_valuation: 'Khuyến nghị và định giá',
      industry_report: 'Báo cáo phân tích ngành',
      market_strategy: 'Chiến lược thị trường và vĩ mô',
      brokerage_research: 'Báo cáo nghiên cứu khác'
    };
    const render = () => {
      const q = (search.value || '').trim().toLocaleLowerCase('vi');
      const filtered = reports.filter(item =>
        (!symbol.value || item.symbol === symbol.value) &&
        (!category.value || item.category === category.value) &&
        (!q || [item.title, item.symbol, item.source, item.broker, item.company, item.url].some(v => String(v || '').toLocaleLowerCase('vi').includes(q)))
      );
      if (!filtered.length) {
        list.innerHTML = '<div class="empty-state"><h3>Chưa tìm thấy báo cáo phù hợp</h3><p>Thử đổi mã chứng khoán, danh mục hoặc từ khóa. Danh sách không tự tạo báo cáo khi nguồn chưa có kết quả.</p></div>';
        return;
      }
      list.innerHTML = filtered.map(item => { const summary = item.summary ? '<p class="research-summary">'+esc(item.summary)+'</p>' : ''; const metrics = Array.isArray(item.metrics) ? item.metrics.filter(m => m && m.review_status === 'approved' && m.value !== null && m.value !== undefined).map(m => '<span class="status-pill neutral">'+esc(m.name)+': '+esc(m.value)+(m.unit ? ' '+esc(m.unit) : '')+'</span>').join(' ') : ''; return '<article class="research-report-card"><div class="research-report-meta"><span class="status-pill neutral">'+esc(item.symbol || 'Nhiều mã')+'</span><span>'+esc(labels[item.category] || labels.brokerage_research)+'</span></div><h4><a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">'+esc(item.title || 'Báo cáo phân tích')+'</a></h4><p>'+esc(item.broker || item.source || item.source_name || item.host || 'Nguồn công khai')+'</p>'+summary+(metrics ? '<div class="research-report-metrics">'+metrics+'</div>' : '')+'<div class="research-report-foot"><span>'+esc(item.publishedAt || item.report_date || item.publication_date || 'Chưa xác định ngày phát hành')+'</span><a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">Mở tài liệu ↗</a></div><p class="small muted">Báo cáo phân tích / nghiên cứu; không phải số liệu BCTC thực tế.</p></article>'; }).join('');
    };
    [symbol, category, search].forEach(el => el?.addEventListener('input', render));
    try {
      // Prefer the website database when configured; keep the existing JSON snapshot as a safe fallback.
      let payload = null;
      try {
        const dbResponse = await fetch('/api/analysis-reports.php?limit=100', { cache: 'no-store', headers: { 'Accept': 'application/json' } });
        if (dbResponse.ok) {
          const dbPayload = await dbResponse.json();
          if (dbPayload && dbPayload.ok && Array.isArray(dbPayload.reports)) {
            payload = {
              reports: dbPayload.reports.map(item => ({
                ...item,
                url: item.source_url || item.url,
                source: item.publisher || item.source_name || item.source,
                publishedAt: item.report_date || item.publishedAt,
                summary: item.summary || '',
                metrics: Array.isArray(item.metrics) ? item.metrics : []
              }))
            };
          }
        }
      } catch (dbError) {
        console.info('[research-library] Database API unavailable; using static snapshot.');
      }
      if (!payload) {
        const res = await fetchDataFile('analysis-reports.json');
        payload = await res.json();
      }
      reports = Array.isArray(payload.reports) ? payload.reports : [];
      status.textContent = reports.length ? reports.length + ' tài liệu trong danh mục' : 'Chưa có tài liệu';
      render();
    } catch (error) {
      console.warn('[research-library]', error);
      status.textContent = 'Chưa đồng bộ được';
      list.innerHTML = '<div class="empty-state"><h3>Chưa tải được danh mục báo cáo</h3><p>Worker chưa tạo snapshot công khai hoặc nguồn tạm thời không truy cập được.</p></div>';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    loadOverviewKpis();
    setupOnlineQuotes();
    setupDomesticCommodityCategories();
    setupFinancials();
    setupReportQueue();
    setupResearchLibrary();
    setupEmptyEconomicChart();
    setupSearchShortcut();
    loadMarketSnapshot();
    loadCurrencyRates();
    setupReferenceFx();
    window.setInterval(pollMoneySnapshot, 60000);
    loadUsdVndReference();
    loadCreditGrowth();
    loadCreditGrowthHistoryChart();
    loadBalanceOfPayments();
    loadOmoData();
  loadPolicyRates();
    renderHnxMonthlySecondaryReference();
    renderHnxDailyRangeReference();
    renderHnxMonthlyPrimaryReference();
    renderKbnnAuctionReference();
    loadFinancialRates();
    loadBondMarketSeries();
    loadCategoryData();
    loadDLKTEconomicPanels();
    loadAdditionalMoneySeries();
  });
})();
