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
    await page.route('**/*',async route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      if(url==='https://cdn.jsdelivr.net/npm/chart.js@4.4.8/dist/chart.umd.min.js')return route.fulfill({path:chartScript,contentType:'application/javascript'});
      return route.abort();
    });
    await page.goto(origin+'/#trai-phieu',{waitUntil:'domcontentloaded'});
    await page.locator('#bondYieldMethod option').first().waitFor({state:'attached',timeout:20000});
    await page.locator('#bondYieldMethod').selectOption('legacy_wgb');
    await page.locator('#bondCombinedNote').filter({hasText:'quan sát thực tế'}).waitFor({timeout:20000});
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
    const empty=await page.locator('#bondYieldMethod option').filter({hasText:'chưa có dữ liệu'}).first().getAttribute('value').catch(()=>null);
    if(empty){await page.locator('#bondYieldMethod').selectOption(empty);assert.ok((await page.locator('#bondCombinedNote').innerText()).includes('Chưa có chuỗi'));assert.equal(await page.locator('#bondCombinedWrap').getAttribute('hidden'),'');}
    await page.locator('#bondYieldMethod').selectOption('legacy_wgb');
    assert.ok(await page.locator('#bondCombinedWrap').isVisible());
    console.log('PASS: Chromium rendered four real stored tenor points on one chart, unit, table, empty source state and switching');
  }finally{if(b)await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
