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
await page.locator('#stockSymbol').selectOption('VCI');
await page.locator('#stockProfileTabFinance').click();
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
await page.locator('#stockReportBasis').selectOption('consolidated');
const number=s=>{assert.match(s,/^-?[\d,]+(?:\.\d+)?%$/,'Expected percentage cell: '+s); return Number(s.slice(0,-1).replace(/,/g,''));};
await page.locator('[data-statement="ratios"]').click();
for(const [period,pb] of Object.entries({'Q1/2025':2.19,'Q2/2025':2.06,'Q3/2025':2.48,'Q4/2025':1.67,'Q1/2026':1.77,'Q2/2026':1.63,'Q3/2026':1.32})){
 const raw=await cell(/^P\/B \(lần\)$/i,period);
 assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period+': '+raw);
}
const pbHeaders=await page.locator('#stockStatementHead th').allTextContents();
const pbCol=pbHeaders.findIndex(h=>h.includes('Q1/2026'));assert(pbCol>0);
const pbRow=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:/^P\/B \(lần\)$/i})}).first();
const pbCell=pbRow.locator('td').nth(pbCol);
assert.match(await pbCell.innerText(),/sau quyền/);
assert.match(await pbCell.getAttribute('title'),/850\.100\.000.*1\.147\.631\.925/);
const expectedRatios={'Q1/2025':[4.69,9.24],'Q2/2025':[3.22,5.88],'Q3/2025':[6.51,13.39],'Q4/2025':[5.39,11.55],'Q1/2026':[3.73,7.72],'Q2/2026':[2.61,5.82],'Q3/2026':[3.67,8.62]};
for(const unit of ['billion','million']){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [period,ratios] of Object.entries(expectedRatios)){
  for(const [i,label] of [/^ROA \(%\)$/i,/^ROE \(%\)$/i].entries()){
   const raw=await cell(label,period);
   assert.notEqual(raw,'—',period+' '+label);
   assert.ok(Math.abs(number(raw)-ratios[i])<=0.0500001,period+' '+label+': '+raw);
  }
 }
}
console.log('VCI seven quarterly ROA/ROE rendered in both monetary units');
await page.screenshot({path:'vci-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('VCI browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'vci-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
