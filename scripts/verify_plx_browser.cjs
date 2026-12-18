const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
try {
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://**/*',async route=>{
 if(route.request().url().includes('chart.js@4.4.8')) return route.fulfill({path:require('node:path').join(require('node:path').dirname(require.resolve('chart.js')),'chart.umd.js'),contentType:'application/javascript'});
 return route.abort();
});
await page.goto('http://127.0.0.1:8765/#co-phieu',{waitUntil:'domcontentloaded'});
await page.locator('#stockSymbol').selectOption('PLX');
await page.waitForFunction(()=>document.querySelector('#stockProfileTicker')?.textContent==='PLX'&&document.querySelectorAll('#stockProfileCompanyPreviews svg').length>=3);
assert.ok(await page.locator('#stockProfileGallery').isVisible());
assert.equal(await page.locator('#stockProfileTabCharts').getAttribute('aria-selected'),'true');
assert.equal(await page.locator('#financialTerminal').isVisible(),false);
await page.locator('#stockProfileSearch').fill('HPG');
await page.locator('#stockProfileSearch').press('Enter');
assert.match(await page.locator('#stockProfileSearchMessage').innerText(),/chưa có trong danh mục/);
assert.equal(await page.locator('#stockSymbol').inputValue(),'PLX');
await page.locator('#stockProfileSearch').fill('FPT');
await page.locator('#stockProfileSearch').press('Enter');
await page.waitForFunction(()=>document.querySelector('#stockProfileTicker')?.textContent==='FPT');
assert.ok(await page.locator('#stockProfileGallery').isVisible());
await page.locator('#stockProfileSearch').fill('PLX');
await page.locator('#stockProfileSearch').press('Enter');
await page.waitForFunction(()=>document.querySelector('#stockProfileTicker')?.textContent==='PLX'&&document.querySelectorAll('#stockProfileCompanyPreviews svg').length>=3);
await page.locator('#stockProfileWatch').click();
assert.equal(await page.locator('#stockProfileWatch').getAttribute('aria-pressed'),'true');
await page.locator('#stockProfileWatch').click();
assert.ok(await page.locator('#stockActualChartGrid canvas').count()>0);
assert.equal(await page.locator('#stockProfileTabs [data-profile-tab]').count(),3);
await page.locator('.stock-advanced-options > summary').click();
await page.locator('#stockProfileLibraryButton').click();
assert.ok(await page.locator('#stockProfileLibrary').isVisible());
await page.locator('#stockProfileLibraryButton').click();
await page.locator('#stockCompanyProfile').screenshot({path:'plx-company-profile.png'});
await page.locator('#stockProfileBlank').click();
assert.ok(await page.locator('#stockChartBuilder').isVisible());
assert.equal(await page.locator('#advancedChartSeries [data-series-index]').count(),0);
await page.locator('#advancedChartAdd').click();
assert.equal(await page.locator('#advancedChartSeries [data-series-index]').count(),1);
await page.locator('#stockProfileBack').click();
assert.ok(await page.locator('#stockProfileGallery').isVisible());
await page.locator('#stockProfileTabFinance').click();
assert.ok(await page.locator('#financialTerminal').isVisible());

await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
await page.locator('#stockReportBasis').selectOption('consolidated');
const number=s=>Number(s.replace(/,/g,''));
await page.locator('[data-statement="balance"]').click();
assert.equal(number(await cell(/^Tổng cộng tài sản$/i,'Q4/2025')),86116.5);
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
for(const [i,n] of [5146.9,-362.2,-6696.7].entries())assert.equal(number(await cell(labels[i],'Q4/2025')),n);
assert.match(await page.locator('#stockStatementHead').innerText(),/Kiểm toán/);
await page.screenshot({path:'plx-quarter-browser.png',fullPage:true});
await page.locator('#stockCashflowBasis').selectOption('ytd');
for(const [i,n] of [3990.4,-7319,-928.9].entries())assert.equal(number(await cell(labels[i],'Q4/2025')),n);
for(const [i,n] of [944.5,5978.8,-8177.7].entries())assert.equal(number(await cell(labels[i],'Q2/2026')),n);
assert.match(await page.locator('#stockStatementHead').innerText(),/Soát xét 6T/);
await page.locator('#stockReportBasis').selectOption('separate');
for(const [i,n] of [-3435.5,-2575.7,5966.1].entries())assert.equal(number(await cell(labels[i],'Q3/2026')),n);
assert.match(await page.locator('#stockStatementHead').innerText(),/lệch CFF/);
await page.locator('#stockCashflowBasis').selectOption('quarter');
// Parent Q3 has no verified standalone cashflow, so the existing renderer
// intentionally uses its no-data row rather than constructing empty cells.
assert.equal(await page.locator('#stockTableBody .statement-no-data').count(),1);
assert.equal(await page.locator('#stockTableBody td.statement-row-label').count(),0);
assert.doesNotMatch(await page.locator('#stockStatementHead').innerText(),/lệch CFF/);
await page.locator('#stockCashflowBasis').selectOption('ytd');
assert.doesNotMatch(await page.locator('#stockStatementHead').innerText(),/Kiểm toán/);
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.locator('[data-statement="ratios"]').click();
const expectedPB={'Q1/2025':1.92,'Q2/2025':1.89,'Q3/2025':1.69,'Q4/2025':1.72,'Q1/2026':2.02,'Q2/2026':1.82,'Q3/2026':1.65};
for(const unit of ['billion','million']){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [period,pb] of Object.entries(expectedPB)) assert.equal(parseFloat((await cell(/^P\/B \(lần\)$/i,period)).replace(/,/g,'')),pb,period);
}

const percent=s=>{assert.match(s,/^-?[\d,]+(?:\.\d+)?%$/);return Number(s.slice(0,-1).replace(/,/g,''));};
for(const unit of ['billion','million']){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [label,expected] of [[/^ROA \(%\)$/i,5.54],[/^ROE \(%\)$/i,18.02]]){
  const raw=await cell(label,'Q3/2026');
  assert.ok(Math.abs(percent(raw)-expected)<=0.0500001,raw);
 }
}
await page.locator('#stockReportBasis').selectOption('separate');
assert.ok(Math.abs(percent(await cell(/^ROA \(%\)$/i,'Q3/2026'))-8.27)<=0.0500001);
assert.ok(Math.abs(percent(await cell(/^ROE \(%\)$/i,'Q3/2026'))-22.85)<=0.0500001);
assert.equal(await cell(/^P\/B \(lần\)$/i,'Q3/2026'),'—');
console.log('PLX Q3 consolidated ratios in both units; parent isolated');
// Advanced chart: verify actual Chart.js instance, R16 values, units and persistent preferences.
await page.locator('#stockProfileTabCharts').click();
if(!await page.locator('.stock-advanced-options').evaluate(el=>el.open))await page.locator('.stock-advanced-options > summary').click();
await page.locator('#stockProfileCompanyDashboard').click();
assert.ok(await page.locator('#stockChartBuilder').isVisible());

await page.locator('#stockReportBasis').selectOption('consolidated');
await page.locator('#stockUnit').selectOption('billion');
await page.locator('#advancedChartPreset').selectOption('cash');
await page.locator('#advancedChartCashBasis').selectOption('ytd');
await page.waitForFunction(()=>window.Chart?.getChart(document.getElementById('advancedStockChart'))?.data.datasets.length===3);
const chartData=()=>page.evaluate(()=>{const c=Chart.getChart(document.getElementById('advancedStockChart'));return {labels:c.data.labels,datasets:c.data.datasets.map(d=>({type:d.type,label:d.label,data:d.data,axis:d.yAxisID,color:d.borderColor,order:d.order,spanGaps:d.spanGaps,fill:d.fill}))};});
let adv=await chartData(),q2index=adv.labels.indexOf('Q2/2026');assert.ok(q2index>=0);
assert.ok(Math.abs(adv.datasets[0].data[q2index]-944.543255439)<1e-9);
assert.ok(Math.abs(adv.datasets[2].data[q2index]+8177.652997261)<1e-9);
await page.locator('#advancedChartAdd').click();
await page.locator('#advancedChartSeries [data-series-index="3"] [data-advanced-field="type"]').selectOption('area');
await page.locator('#advancedChartSeries [data-series-index="3"] [data-advanced-field="color"]').fill('#cc3366');
adv=await chartData();assert.equal(adv.datasets.length,4);assert.equal(adv.datasets[3].axis,'y_multiple');assert.equal(adv.datasets[3].type,'line');assert.equal(adv.datasets[3].fill,'origin');assert.equal(adv.datasets[3].color,'#cc3366');assert.equal(adv.datasets[3].spanGaps,false);
await page.locator('#advancedChartSeries [data-series-index="3"] [data-series-action="up"]').click();
adv=await chartData();assert.equal(adv.datasets[2].color,'#cc3366');
await page.locator('#advancedChartRange').selectOption('4');assert.equal((await chartData()).labels.length,4);
assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('solieu-financial-chart-v1')).series[2].color),'#cc3366');
await page.locator('#advancedChartPreset').selectOption('cash');
await page.locator('#stockReportBasis').selectOption('separate');
await page.locator('#advancedChartCashBasis').selectOption('ytd');
adv=await chartData();assert.ok(Math.abs(adv.datasets[2].data[0]-5966.101543718)<1e-9);
assert.match(await page.locator('#advancedChartNote').innerText(),/87\.654\.015\.000/);
await page.locator('#advancedChartCashBasis').selectOption('quarter');
assert.equal(await page.evaluate(()=>!!Chart.getChart(document.getElementById('advancedStockChart'))),false);
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.locator('#advancedChartPreset').selectOption('performance');
await page.locator('#advancedChartSeries [data-series-index="1"] [data-advanced-field="ticker"]').selectOption('PLX');
adv=await chartData();assert.equal(adv.datasets[2].axis,'y_percent');assert.equal(adv.datasets[0].type,'bar');assert.equal(adv.datasets[1].type,'line');
await page.locator('#stockChartBuilder').screenshot({path:'plx-advanced-chart.png'});
console.log('PASS advanced chart mixed series, source-aware cashflow, color, order, axes, range, local preferences and missing-data gate');
assert.deepEqual(errors,[]);
console.log('PLX browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'plx-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
