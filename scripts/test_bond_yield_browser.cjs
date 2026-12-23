const fs=require('node:fs'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd(), chartScript=path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js');
const server=http.createServer((req,res)=>{
  const target=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/^\/$/,'/index.html'));
  if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404);res.end();return;}
  const type=target.endsWith('.js')?'text/javascript':target.endsWith('.json')?'application/json':target.endsWith('.html')?'text/html':target.endsWith('.css')?'text/css':'application/octet-stream';
  res.writeHead(200,{'Content-Type':type});fs.createReadStream(target).pipe(res);
});
(async()=>{
  let b;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    b=await chromium.launch({headless:true});
    const page=await b.newPage({viewport:{width:1280,height:900}});
    const registry=JSON.parse(fs.readFileSync('config/bond-yield-sources.json','utf8'));
    const embed=registry.display_only.dulieukinhte;
    const reviewedDays=[...registry.sources.dulieukinhte.permitted_dates].sort();
    const reviewedCount=reviewedDays.length*registry.sources.dulieukinhte.tenor_months.length;
    await page.route('**/*',async route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      if(url==='https://cdn.jsdelivr.net/npm/chart.js@4.4.8/dist/chart.umd.min.js')return route.fulfill({path:chartScript,contentType:'application/javascript'});
      return route.abort();
    });
    await page.goto(origin+'/#trai-phieu',{waitUntil:'domcontentloaded'});
    await page.locator('#bondYieldMethod option').first().waitFor({state:'attached',timeout:20000});

    assert.equal(await page.locator('#bondProviderFrame').count(),0);
    assert.equal(await page.locator('#bondProviderAttribution a').first().getAttribute('href'),embed.source_url);
    assert.equal(await page.locator('#bondProviderAttribution a').last().getAttribute('href'),embed.embed_url);
    assert.equal(await page.locator('#bondYieldMethod').inputValue(),'dulieukinhte_secondary_daily');
    await page.locator('#bondCombinedNote').filter({hasText:reviewedCount+' quan sát'}).waitFor({timeout:20000});
    const nativeGraph=()=>page.evaluate(()=>{
      const chart=window.Chart.getChart(document.getElementById('bondCombinedChart'));
      return {labels:chart.data.datasets.map(s=>s.label),count:chart.data.datasets.length,points:chart.data.datasets.reduce((n,s)=>n+s.data.filter(p=>p.y!==null).length,0),min:chart.options.scales.x.min,max:chart.options.scales.x.max,percent:chart.options.scales.y.title.text};
    });
    const openPicker=async root=>{
      if(await root.locator('details').getAttribute('open')===null)await root.locator('summary').click();
    };
    const clickAction=(root,action)=>root.locator('[data-tenor-action="'+action+'"]').click();
    const dailyPicker=page.locator('#bondYieldTenorPicker');
    const native=await nativeGraph();
    assert.deepEqual(native.labels,['2 năm','5 năm','10 năm']);
    assert.equal(native.count,3);assert.equal(native.points,reviewedDays.length*3);
    assert.equal(native.min,Date.parse(reviewedDays[0]));assert.equal(native.max,Date.parse(reviewedDays.at(-1)));assert.equal(native.percent,'%/năm');
    assert.equal(await dailyPicker.locator('details').getAttribute('open'),null);
    assert.match(await dailyPicker.locator('summary').innerText(),/3\/11/);
    await openPicker(dailyPicker);
    assert.equal(await dailyPicker.locator('input').count(),11);
    assert.equal(await dailyPicker.locator('input:checked').count(),3);
    await dailyPicker.locator('input[value="6"]').check();
    await dailyPicker.locator('input[value="120"]').uncheck();
    assert.deepEqual((await nativeGraph()).labels,['6 tháng','2 năm','5 năm']);
    await page.locator('#bondYieldRange').selectOption('full');
    assert.deepEqual((await nativeGraph()).labels,['6 tháng','2 năm','5 năm']);
    assert.equal((await nativeGraph()).min,Date.parse('2025-01-01'));
    assert.equal(await page.locator('#bondCombinedTable tbody tr').count(),reviewedCount);
    await clickAction(dailyPicker,'none');
    assert.equal(await dailyPicker.locator('input:checked').count(),0);
    assert.ok(await page.locator('#bondCombinedWrap').isHidden());
    assert.ok(await dailyPicker.locator('.bond-tenor-empty').isVisible());
    assert.equal(await page.locator('#bondCombinedTable tbody tr').count(),reviewedCount);
    await clickAction(dailyPicker,'default');
    assert.deepEqual((await nativeGraph()).labels,['2 năm','5 năm','10 năm']);
    await clickAction(dailyPicker,'all');
    const allDaily=await nativeGraph();
    assert.equal(allDaily.count,11);assert.equal(allDaily.points,reviewedCount);
    assert.equal(await dailyPicker.locator('input:checked').count(),11);
    assert.equal(await page.locator('#bondCombinedTable tbody tr').count(),reviewedCount);
    await dailyPicker.locator('summary').click();
    console.log('PASS: daily tenor picker defaults to 3, custom selection and date range, empty/reset/all; complete table preserved');
    // The three duplicate market cards were removed from the interface only.
    assert.equal(await page.locator('#bondSeriesCharts, [id^="bond-extra-"]').count(),0);
    const bondSummary=page.locator('#bondSummaryGrid');
    for(const label of ['TPCP: lãi suất trúng thầu bình quân','Phát hành TPDN trong tháng','Phát hành TPDN lũy kế']){
      await bondSummary.getByText(label,{exact:true}).waitFor({state:'visible',timeout:20000});
    }
    console.log('PASS: no extra market chart cards; latest indicator summaries and combined yield chart preserved');
    await page.locator('#bondYieldRange').selectOption('full');
    assert.equal(await page.evaluate(()=>window.Chart.getChart(document.getElementById('bondCombinedChart')).options.scales.x.min),Date.parse('2025-01-01'));
    console.log(`PASS: native chart ${reviewedCount} real stored observations, 11 lines, date ranges, no external iframe and direct fallback`);
    await page.locator('#bondYieldMethod').selectOption('legacy_wgb');
    await page.locator('#bondCombinedNote').filter({hasText:'quan sát thực tế'}).waitFor({timeout:20000});
    assert.deepEqual((await nativeGraph()).labels,['2 năm','10 năm']);
    await openPicker(dailyPicker);
    assert.equal(await dailyPicker.locator('input').count(),4);
    await clickAction(dailyPicker,'all');
    await dailyPicker.locator('summary').click();
    const legacy=await page.evaluate(()=>{
      const chart=window.Chart.getChart(document.getElementById('bondCombinedChart'));
      return {series:chart.data.datasets.map(s=>({label:s.label,points:s.data.filter(p=>p.y!==null)})),min:chart.options.scales.x.min,
        percent:chart.options.scales.y.title.text,method:document.getElementById('bondYieldMethod').value};
    });
    assert.equal(legacy.method,'legacy_wgb');assert.ok(legacy.series.length>=4);
    assert.ok(legacy.series.flatMap(d=>d.points).length>=4);
    assert.equal(legacy.min,Date.parse('2025-01-01'));assert.equal(legacy.percent,'%/năm');
    assert.ok(await page.locator('#bondCombinedTable tbody tr').count()>=4);
    assert.ok(await page.locator('#bondYieldsTable').count()===1);
    const monthly=await page.evaluate(()=>{
      const c=window.Chart.getChart(document.getElementById('hnxMonthlyPrimaryChart'));
      return {labels:c.data.labels,unit:c.options.scales.y.title.text,series:c.data.datasets.map(s=>({name:s.label,data:s.data,spanGaps:s.spanGaps}))};
    });
    const ref=JSON.parse(fs.readFileSync('config/bond-yield-sources.json','utf8')).primary_monthly_reference;
    assert.equal(monthly.labels.length,23);
    assert.equal(monthly.labels[0],'01/2025');assert.equal(monthly.labels.at(-1),'11/2026');
    assert.equal(monthly.unit,'%/năm');assert.equal(monthly.series.length,6);
    assert.equal(monthly.series.flatMap(s=>s.data).filter(v=>v!==null).length,82);
    for(const t of ref.tenor_years){
      const series=monthly.series.find(s=>s.name===t+' năm');
      assert.equal(series.spanGaps,false);
      assert.deepEqual(series.data,ref.observations.map(r=>r.rates_bps[String(t)]===undefined?null:r.rates_bps[String(t)]/100));
    }
    assert.equal(monthly.series.find(s=>s.name==='30 năm').data[3],null);
    assert.equal(monthly.series.find(s=>s.name==='10 năm').data.at(-1),4.38);
    assert.equal(await page.locator('#bondYieldsTable tbody tr').count(),23);
    assert.equal(await page.locator('#bondYieldsTable td[data-rate-bps]').count(),82);
    assert.equal(await page.locator('#bondYieldMethod option[value="hnx_primary_report_monthly"]').count(),0);
    assert.equal(await page.locator('#bondYieldsChart').count(),0);
    console.log('PASS: 23 official monthly reference periods, 82 rates, 6 tenors, real chart, axis unit, missing gaps, no legacy blank chart or secondary mixing');
    const selectedRef=JSON.parse(fs.readFileSync('config/bond-yield-sources.json','utf8')).secondary_monthly_reference;
    const selectedGraph=()=>page.evaluate(()=>{
      const chart=window.Chart.getChart(document.getElementById('hnxMonthlySecondaryChart'));
      return {labels:chart.data.labels,unit:chart.options.scales.y.title.text,series:chart.data.datasets.map((d,i)=>{
        const meta=chart.getDatasetMeta(i);
        return {group:d.group,data:d.data,line:d.showLine,gap:d.spanGaps,tension:d.tension,width:d.borderWidth,
          segments:meta.dataset.segments.map(({start,end})=>({start,end})),skipped:meta.data.map(p=>p.skip)};
      })};
    });
    const monthlyPicker=page.locator('#hnxSecondaryTenorPicker');
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['2','5','10']);
    assert.equal(await monthlyPicker.locator('details').getAttribute('open'),null);
    await openPicker(monthlyPicker);
    await monthlyPicker.locator('input[value="10"]').uncheck();
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['2','5']);
    await page.locator('#hnxSecondaryGroup').selectOption('range');
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['3-5','7-10','10-15']);
    await clickAction(monthlyPicker,'none');
    assert.ok(await page.locator('#hnxMonthlySecondaryWrap').isHidden());
    assert.ok(await monthlyPicker.locator('.bond-tenor-empty').isVisible());
    assert.equal(await page.locator('#hnxMonthlySecondaryTable [data-yield-percent]').count(),84);
    await clickAction(monthlyPicker,'default');
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['3-5','7-10','10-15']);
    await page.locator('#hnxSecondaryGroup').selectOption('exact');
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['2','5']);
    await page.locator('#hnxSecondaryGroup').selectOption('all');
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['2','5','10']);
    // All tenors remain available on demand; verify all original observations as before.
    for(const [kind,expected] of [['exact',43],['range',41],['all',84]]){
      await page.locator('#hnxSecondaryGroup').selectOption(kind);
      await clickAction(monthlyPicker,'all');
      const graph=await selectedGraph();
      assert.equal(graph.labels.length,23);assert.equal(graph.labels[0],'01/2025');assert.equal(graph.labels.at(-1),'11/2026');
      assert.equal(graph.unit,'%/năm');assert.equal(graph.series.flatMap(s=>s.data).filter(v=>v!==null).length,expected);
      for(const ds of graph.series){
        assert.ok(kind==='all'||(kind==='range')===ds.group.includes('-'));
        assert.equal(ds.line,true);assert.equal(ds.gap,true);
        assert.equal(ds.tension,0);assert.equal(ds.width,2);
        assert.deepEqual(ds.data,selectedRef.observations.map(r=>Object.hasOwn(r.yields_percent,ds.group)?Number(r.yields_percent[ds.group]):null));
        assert.equal(ds.data[2],null);assert.equal(ds.data[8],null);
        assert.deepEqual(ds.skipped,ds.data.map(v=>v===null));
        // A real line segment joins the earliest and latest verified values only.
        const indices=ds.data.flatMap((v,i)=>v===null?[]:[i]);
        if(indices.length>1) assert.ok(ds.segments.some(s=>s.start===indices[0]&&s.end===indices.at(-1)),ds.group+' continuous line');
      }
    }
    const allSelected=await selectedGraph();
    assert.equal(allSelected.series.find(d=>d.group==='10').data.at(-1),4.2276);
    assert.equal(allSelected.series.find(d=>d.group==='10-15').data.at(-1),4.4218);
    assert.ok(allSelected.series.filter(d=>d.group.includes('-')).some(d=>d.segments.some(s=>s.end-s.start>1)));
    const secondaryNote=await page.locator('#hnxMonthlySecondaryNote').textContent();
    assert.match(secondaryNote,/Đường liền nối/);
    assert.match(secondaryNote,/Tháng thiếu vẫn để trống/);
    assert.match(secondaryNote,/không phải số liệu nội suy/);
    assert.equal(allSelected.series.find(d=>d.group==='15').data[3],null);
    assert.equal(await page.locator('#hnxMonthlySecondaryTable tbody tr').count(),23);
    assert.equal(await page.locator('#hnxMonthlySecondaryTable [data-yield-percent]').count(),84);
    assert.equal(await page.locator('#bondYieldMethod option[value="hnx_secondary_report_selected_monthly"]').count(),0);
    assert.equal(await page.locator('#hnxMonthlySecondaryTable a[href]').count(),23);
    await clickAction(monthlyPicker,'default');
    assert.deepEqual((await selectedGraph()).series.map(s=>s.group),['2','5','10']);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await monthlyPicker.locator('.bond-tenor-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.setViewportSize({width:1280,height:900});
    await monthlyPicker.locator('summary').click();
    console.log('PASS: HNX compact independent multi-select, mobile layout, defaults, empty/reset/all, all 84 original values, continuous lines and unchanged nulls');
    const rangesRef=JSON.parse(fs.readFileSync('config/bond-yield-sources.json','utf8')).daily_transaction_range_reference;
    const rangeGraph=()=>page.evaluate(()=>{
      const c=window.Chart.getChart(document.getElementById('hnxDailyRangeChart'));
      return {type:c.config.type,labels:c.data.labels,unit:c.options.scales.y.title.text,x:c.options.scales.x.title.text,
        datasets:c.data.datasets.map(d=>({tenor:d.tenor,data:d.data,color:d.borderColor}))};
    });
    const rangePicker=page.locator('#hnxDailyRangeTenorPicker'), kbnnPicker=page.locator('#kbnnAuctionTenorPicker');
    const rangeDefault=await rangeGraph();
    assert.deepEqual(rangeDefault.datasets.map(d=>d.tenor),['5','10']);
    assert.equal(await rangePicker.locator('details').getAttribute('open'),null);
    assert.match(await rangePicker.locator('summary').innerText(),/2\/3/);
    assert.match(await kbnnPicker.locator('summary').innerText(),/1\/2/);
    await openPicker(rangePicker);
    assert.deepEqual(await rangePicker.locator('input').evaluateAll(inputs=>inputs.map(i=>i.value)),['5','10','20']);
    await clickAction(rangePicker,'none');
    assert.ok(await page.locator('#hnxDailyRangeWrap').isHidden());
    assert.ok(await rangePicker.locator('.bond-tenor-empty').isVisible());
    assert.equal(await page.locator('#hnxDailyRangeTable [data-low-percent][data-high-percent]').count(),16);
    await rangePicker.locator('input[value="20"]').check();
    const oneRange=await rangeGraph();
    assert.deepEqual(oneRange.datasets.map(d=>d.tenor),['20']);
    assert.deepEqual(oneRange.datasets[0].data,rangesRef.observations.map(o=>o.ranges_percent['20']?.map(Number)??null));
    assert.match(await kbnnPicker.locator('summary').innerText(),/1\/2/);
    await clickAction(rangePicker,'all');
    const rangesChart=await rangeGraph();
    assert.equal(rangesChart.datasets.find(d=>d.tenor==='20').color,oneRange.datasets[0].color);
    assert.equal(rangesChart.type,'bar');assert.equal(rangesChart.unit,'Vùng lợi suất (%/năm)');
    assert.equal(rangesChart.x,'Phiên được trích dẫn (không cách đều)');
    assert.equal(rangesChart.labels.length,rangesRef.observations.length);assert.equal(rangesChart.labels.length,6);assert.equal(rangesChart.datasets.length,3);
    for(const ds of rangesChart.datasets){
      assert.deepEqual(ds.data,rangesRef.observations.map(o=>o.ranges_percent[ds.tenor]?.map(Number)??null));
    }
    const rangeIndex=date=>rangesRef.observations.findIndex(o=>o.date===date);
    assert.equal(rangesChart.datasets.find(s=>s.tenor==='20').data[rangeIndex('2025-09-30')],null);
    assert.equal(rangesChart.datasets.find(s=>s.tenor==='20').data[rangeIndex('2025-01-03')],null);
    assert.deepEqual(rangesChart.datasets.find(s=>s.tenor==='10').data[rangeIndex('2025-09-30')],[1.3443,3.6979]);
    assert.deepEqual(rangesChart.datasets.find(s=>s.tenor==='10').data[rangeIndex('2025-01-03')],[2.41,2.94]);
    assert.deepEqual(rangesChart.datasets.find(s=>s.tenor==='20').data[rangeIndex('2025-04-01')],[3.375,3.4925]);
    assert.equal(await page.locator('#hnxDailyRangeTable tbody tr').count(),6);
    assert.equal(await page.locator('#hnxDailyRangeTable [data-low-percent][data-high-percent]').count(),16);
    assert.ok((await page.locator('#hnxDailyRangeNote').textContent()).includes('03/01/2025–03/12/2026'));
    assert.equal(await page.locator('#bondYieldMethod option[value="hnx_secondary_daily_report_domestic_range"]').count(),0);
    const rangeSummary=page.locator('#hnxDailyRangePanel > details > summary');
    await rangeSummary.click();
    assert.ok(await page.locator('#hnxDailyRangeTable').isVisible());
    for(const record of rangesRef.observations){
      const row=page.locator('#hnxDailyRangeTable tr[data-range-report-date="'+record.date+'"]');
      assert.equal(await row.locator('a').getAttribute('href'),record.source_url);
      for(const tenor of ['5','10','20']){
        const range=record.ranges_percent[tenor];
        const cell=row.locator('[data-range-tenor="'+tenor+'"]');
        assert.equal(await cell.getAttribute('data-low-percent'),range?.[0]??null);
        assert.equal(await cell.getAttribute('data-high-percent'),range?.[1]??null);
        if(!range) assert.equal(await cell.innerText(),'—');
      }
    }
    await rangeSummary.click();
    await clickAction(rangePicker,'default');
    assert.deepEqual(await rangeGraph(),rangeDefault);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await rangePicker.locator('.bond-tenor-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.setViewportSize({width:1280,height:900});
    await rangePicker.locator('summary').click();
    console.log('PASS: HNX session-range tenor picker, default/single/empty/all/reset, stable color, mobile, original floating bars, dates, missing values and all 16 verified bounds; no point-series mixing');
    // MOF annual spot-rate research text: explicitly labelled reference facts, not chart history.
    const mofRef=JSON.parse(fs.readFileSync('config/bond-yield-sources.json','utf8')).official_spot_research_reference;
    const mofDetails=page.locator('#mofSpotReference');
    assert.ok((await mofDetails.locator('summary').textContent()).includes('24/11/2025 (5/11 kỳ hạn)'));
    assert.equal(await mofDetails.locator('a').getAttribute('href'),mofRef.source_url);
    assert.equal(await mofDetails.locator('a').getAttribute('rel'),'noopener noreferrer');
    assert.equal(await mofDetails.locator('a').getAttribute('target'),'_blank');
    await mofDetails.locator('summary').click();
    assert.ok(await mofDetails.locator('table').isVisible());
    assert.equal(await mofDetails.locator('tbody tr').count(),11);
    for(const t of mofRef.tenor_months){
      const row=mofDetails.locator('tr[data-mof-spot-tenor="'+t+'"]');
      const ref=mofRef.rates_percent[String(t)];
      assert.equal(await row.getAttribute('data-yield-percent'),ref?.value??null);
      assert.equal(await row.getAttribute('data-qualifier'),ref?.qualifier??null);
      assert.equal(await row.locator('td').nth(1).innerText(),ref?((ref.qualifier==='approximate'?'≈ ':'')+ref.value.replace('.',',')+'%'):'—');
    }
    assert.equal(await mofDetails.locator('[data-qualifier="approximate"]').count(),4);
    assert.equal(await page.locator('#bondYieldMethod option[value="'+mofRef.method+'"]').count(),0);
    await mofDetails.locator('summary').click();
    console.log('PASS: MOF Spot Rate research reference, five printed values and six missing tenors; qualifiers and source link; no time-series mixing');

    const kbnnGraph=()=>page.evaluate(()=>{
      const c=window.Chart.getChart(document.getElementById('kbnnAuctionChart'));
      return {type:c.config.type,min:c.options.scales.x.min,unit:c.options.scales.y.title.text,
        datasets:c.data.datasets.map(d=>({label:d.label,showLine:d.showLine,spanGaps:d.spanGaps,data:d.data}))};
    });
    const kbnnDefault=await kbnnGraph();
    const dailyBefore=await nativeGraph(), monthlyBefore=await selectedGraph();
    assert.deepEqual(kbnnDefault.datasets.map(d=>d.label),['10 năm']);
    assert.equal(await kbnnPicker.locator('details').getAttribute('open'),null);
    await openPicker(kbnnPicker);
    assert.deepEqual(await kbnnPicker.locator('input').evaluateAll(inputs=>inputs.map(i=>i.value)),['10','15']);
    await clickAction(kbnnPicker,'none');
    assert.ok(await page.locator('#kbnnAuctionWrap').isHidden());
    assert.ok(await kbnnPicker.locator('.bond-tenor-empty').isVisible());
    assert.equal(await page.locator('#kbnnAuctionReferenceTable tbody tr').count(),4);
    await kbnnPicker.locator('input[value="15"]').check();
    assert.deepEqual((await kbnnGraph()).datasets,[{label:'15 năm',showLine:false,spanGaps:false,data:[{x:Date.parse('2026-12-09'),y:4.52}]}]);
    assert.deepEqual(await rangeGraph(),rangeDefault);
    assert.deepEqual(await nativeGraph(),dailyBefore);
    assert.deepEqual(await selectedGraph(),monthlyBefore);
    await clickAction(kbnnPicker,'all');
    const kbnn=await kbnnGraph();
    assert.equal(kbnn.type,'scatter');assert.equal(kbnn.min,Date.parse('2025-01-01'));assert.equal(kbnn.unit,'%/năm');
    assert.deepEqual(kbnn.datasets,[{label:'10 năm',showLine:false,spanGaps:false,data:[
      {x:Date.parse('2025-11-26'),y:3.86},{x:Date.parse('2026-12-09'),y:4.33},{x:Date.parse('2026-12-16'),y:4.33}]},
      {label:'15 năm',showLine:false,spanGaps:false,data:[{x:Date.parse('2026-12-09'),y:4.52}]}]);
    assert.equal(await page.locator('#kbnnAuctionReferenceTable tbody tr').count(),4);
    assert.equal(await page.locator('#kbnnAuctionReferenceTable a[href*="KBNN226600"]').count(),2);
    assert.equal(await page.locator('#bondYieldMethod option[value="kbnn_primary_auction_winning"]').count(),0);
    await clickAction(kbnnPicker,'default');
    assert.deepEqual(await kbnnGraph(),kbnnDefault);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await kbnnPicker.locator('.bond-tenor-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.setViewportSize({width:1280,height:900});
    await kbnnPicker.locator('summary').click();
    console.log('PASS: KBNN independent tenor picker, default/single/empty/all/reset, mobile, four official scatter points and source links preserved, no connecting line or secondary mixing');
    const empty=await page.locator('#bondYieldMethod option').filter({hasText:'chưa có dữ liệu'}).first().getAttribute('value').catch(()=>null);
    if(empty){await page.locator('#bondYieldMethod').selectOption(empty);assert.ok((await page.locator('#bondCombinedNote').innerText()).includes('Chưa có chuỗi'));assert.equal(await page.locator('#bondCombinedWrap').getAttribute('hidden'),'');assert.ok(await dailyPicker.isHidden());}
    await page.locator('#bondYieldMethod').selectOption('legacy_wgb');
    assert.ok(await page.locator('#bondCombinedWrap').isVisible());
    assert.equal((await nativeGraph()).count,4);
    await page.locator('#bondYieldMethod').selectOption('dulieukinhte_secondary_daily');
    assert.equal((await nativeGraph()).count,11);
    await openPicker(dailyPicker);
    await clickAction(dailyPicker,'default');
    await dailyPicker.locator('summary').click();
    assert.deepEqual((await nativeGraph()).labels,['2 năm','5 năm','10 năm']);
    console.log('PASS: Chromium rendered four real stored tenor points on one chart, unit, table, empty source state and switching');
    assert.equal(await page.locator('a[href="assets/bond-viewer.html"]').getAttribute('download'),'');
    const sourceChart=page.locator('#bondSourceChart');
    assert.equal(await sourceChart.getAttribute('href'),'https://www.investing.com/rates-bonds/vietnam-10-year-bond-yield-streaming-chart');
    assert.equal(await sourceChart.getAttribute('target'),'_blank');
    assert.equal(await sourceChart.getAttribute('rel'),'noopener noreferrer');
    // Isolated offline viewer: no remote calls, no public snapshot updates.
    const local=await b.newPage({viewport:{width:1000,height:800}});
    const requests=[];local.on('request',r=>requests.push(r.url()));
    await local.goto(origin+'/assets/bond-viewer.html',{waitUntil:'domcontentloaded'});
    assert.ok(await local.locator('#file').isDisabled());
    assert.ok(await local.locator('#results').isHidden());
    await local.locator('#eligible').check();
    const csv='date,tenor_months,yield_pct,unit,method,source_id,source_url\n'+
      '2025-01-02,12,3.1,percent_per_year,secondary_benchmark,synthetic,https://sample.invalid/a\n'+
      '2025-01-03,12,3.2,percent_per_year,secondary_benchmark,synthetic,https://sample.invalid/a\n'+
      '2025-01-03,120,4.1,percent_per_year,secondary_benchmark,synthetic,https://sample.invalid/a';
    await local.locator('#file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await local.locator('#coverage').filter({hasText:'3 quan sát'}).waitFor();
    assert.equal(await local.locator('#chart circle').count(),3);
    assert.equal(await local.locator('#summary tr').count(),2);
    assert.ok(await local.locator('#coverage').textContent().then(t=>t.includes('20 năm')));
    await local.locator('#legend input').first().uncheck();
    assert.equal(await local.locator('#chart g[display="none"]').count(),1);
    // Rejected replacement must clear the previous plot.
    await local.locator('#file').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from(csv.replaceAll('percent_per_year','bps'))});
    await local.locator('#status').filter({hasText:'Không nhận tệp'}).waitFor();
    assert.ok(await local.locator('#results').isHidden());
    assert.equal(await local.locator('#chart circle').count(),0);
    await local.locator('#file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await local.locator('#coverage').filter({hasText:'3 quan sát'}).waitFor();
    await local.locator('#clear').click();
    assert.ok(await local.locator('#results').isHidden());
    assert.equal(await local.locator('#chart circle').count(),0);
    assert.deepEqual(requests,[origin+'/assets/bond-viewer.html']);
    console.log('PASS: isolated CSV view, explicit rights confirmation, actual DOM chart, missing tenors, clear/reject, zero network after page load (synthetic fixtures)');
  }finally{if(b)await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
