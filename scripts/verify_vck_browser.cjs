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
await page.locator('#stockSymbol').selectOption('VCK');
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
for(const [period,pb] of Object.entries({'Q4/2025':2.64,'Q1/2026':2.73,'Q2/2026':2.58,'Q3/2026':2.12})){
 const raw=await cell(/^P\/B \(lần\)$/i,period);
 assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period+': '+raw);
}
for(const period of ['Q1/2025','Q2/2025','Q3/2025'])assert.equal(await cell(/^P\/B \(lần\)$/i,period),'—');

const expectedRatios={'Q1/2025':[8.84,25.06],'Q2/2025':[8.23,22.56],'Q3/2025':[12.64,33.72],'Q4/2025':[9.26,18.97],'Q1/2026':[9.72,16.77],'Q2/2026':[8.74,14.41],'Q3/2026':[7.39,11.30]};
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
console.log('VCK seven quarterly ROA/ROE rendered in both monetary units');
await page.locator('#stockReportBasis').selectOption('consolidated');
assert.ok(!(await page.locator('#stockStatementHead').innerText()).includes('Q3/2026'),'Standalone source must not appear under consolidated scope');
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'vck-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('VCK browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'vck-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
