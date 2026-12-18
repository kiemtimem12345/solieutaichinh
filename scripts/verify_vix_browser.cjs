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
await page.locator('#stockSymbol').selectOption('VIX');
await page.locator('#stockProfileTabFinance').click();
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};

const number=s=>{assert.match(s,/^-?[\d,]+(?:\.\d+)?%$/,'Expected percentage cell: '+s); return Number(s.slice(0,-1).replace(/,/g,''));};
await page.locator('[data-statement="ratios"]').click();
for(const [period,pb] of Object.entries({'Q1/2025':1.09,'Q2/2025':1.1,'Q3/2025':2.74,'Q4/2025':1.61,'Q1/2026':1.18,'Q2/2026':1.27,'Q3/2026':0.96})){
 const raw=await cell(/^P\/B \(lần\)$/i,period);
 assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period+': '+raw);
}
const pbHeaders=await page.locator('#stockStatementHead th').allTextContents();
const pbCol=pbHeaders.findIndex(h=>h.includes('Q1/2026'));assert(pbCol>0);
const pbRow=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:/^P\/B \(lần\)$/i})}).first();
const pbCell=pbRow.locator('td').nth(pbCol);
assert.match(await pbCell.innerText(),/đang chào bán/);
assert.match(await pbCell.getAttribute('title'),/không cộng vốn.*sau kỳ/);

const expectedRatios={'Q1/2025':[7.41,9.17],'Q2/2025':[23.14,30.50],'Q3/2025':[35.04,51.72],'Q4/2025':[15.67,24.73],'Q1/2026':[1.74,2.57],'Q2/2026':[0.89,1.12],'Q3/2026':[1.77,2.12]};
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
console.log('VIX seven quarterly ROA/ROE rendered in both monetary units');
await page.locator('#stockReportBasis').selectOption('consolidated');
assert.ok(!(await page.locator('#stockStatementHead').innerText()).includes('Q3/2026'),'Standalone source must not appear under consolidated scope');
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'vix-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('VIX browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'vix-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
