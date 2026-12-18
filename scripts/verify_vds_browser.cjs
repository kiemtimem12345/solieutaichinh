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
await page.locator('#stockSymbol').selectOption('VDS');
await page.locator('#stockProfileTabFinance').click();
await page.locator('#stockReportBasis').selectOption('consolidated');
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
for(const [period,pb] of Object.entries({'Q1/2025':1.63,'Q2/2025':1.38,'Q3/2025':1.97,'Q4/2025':1.52,'Q1/2026':1.33,'Q2/2026':1.27,'Q3/2026':0.97})){
 const raw=await cell(/^P\/B \(lần\)$/i,period);
 assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period+': '+raw);
}
const pbHeaders=await page.locator('#stockStatementHead th').allTextContents();
const pbCol=pbHeaders.findIndex(h=>h.includes('Q2/2025'));assert(pbCol>0);
const pbRow=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:/^P\/B \(lần\)$/i})}).first();
const pbCell=pbRow.locator('td').nth(pbCol);
assert.match(await pbCell.innerText(),/sau quyền/);
assert.match(await pbCell.getAttribute('title'),/243\.000\.000.*267\.300\.000/);

const expectedRatios={'Q1/2025':[1.19,2.69],'Q2/2025':[-0.68,-1.58],'Q3/2025':[14.49,35.30],'Q4/2025':[0.51,1.29],'Q1/2026':[-1.48,-3.85],'Q2/2026':[1.68,4.38],'Q3/2026':[-5.85,-15.39]};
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
console.log('VDS seven quarterly ROA/ROE rendered in both monetary units');
await page.locator('#stockReportBasis').selectOption('separate');
assert.ok(!(await page.locator('#stockStatementHead').innerText()).includes('Q3/2026'),'Consolidated source must not appear under separate scope');
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'vds-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('VDS browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'vds-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
