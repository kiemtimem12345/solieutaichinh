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
await page.locator('#stockSymbol').selectOption('IDC');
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
const expectedPB={'Q1/2025':3.26,'Q2/2025':2.54,'Q3/2025':2.22,'Q4/2025':2.14,'Q1/2026':2.78,'Q2/2026':2.33,'Q3/2026':1.93};
for(const unit of ['billion','million']){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [period,pb] of Object.entries(expectedPB))assert.equal(parseFloat((await cell(/^P\/B \(lần\)$/i,period)).replace(/,/g,'')),pb,period);
}

const expectedRatios={'Q1/2025':[8.73,23.27],'Q2/2025':[8.53,22.82],'Q3/2025':[19.19,49.61],'Q4/2025':[9.71,25.98],'Q1/2026':[5.78,15.80],'Q2/2026':[11.27,30.02],'Q3/2026':[9.16,23.77]};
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
console.log('IDC seven quarterly ROA/ROE rendered in both monetary units');
await page.locator('#stockReportBasis').selectOption('separate');
assert.ok(!(await page.locator('#stockStatementHead').innerText()).includes('Q3/2026'),'Consolidated source must not appear under separate scope');
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockUnit').selectOption('billion');
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
const cashLabels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
for(const label of cashLabels)assert.match(await cell(label,'Q2/2026'),/^[-—–]$/,'Unresolved quarter must remain withheld');
await page.locator('#stockCashflowBasis').selectOption('ytd');
for(const [i,n] of [-5019.03791,412225.133057,-352471.108238].entries()){
 const raw=await cell(cashLabels[i],'Q2/2026');assert.notEqual(raw,'—');assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n/1000)<=0.051,raw);
}
const ytdDetails=[
 [/^Lợi nhuận kế toán trước thuế$/i,'Q2/2026',1253232.495504],
 [/^Chi tiền gửi có kỳ hạn$/i,'Q2/2026',-4964858.845159],
 [/^Thu hồi tiền gửi có kỳ hạn$/i,'Q2/2026',5291471.508571],
 [/^Thu từ đi vay$/i,'Q2/2026',1926326.343008],
 [/^Trả nợ gốc vay$/i,'Q2/2026',-2493677.418821],
 [/^Thu từ đi vay$/i,'Q3/2026',3207584.664005]
];
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [label,period,n] of ytdDetails){
  const raw=await cell(label,period);
  assert.notEqual(raw,'—',period+' '+label);
  assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n/scale)<=tol,period+' '+label+': '+raw);
 }
}
await page.locator('#stockCashflowBasis').selectOption('quarter');
assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:/^Thu từ đi vay$/i}).count(),0,'YTD-only rows cannot appear in quarter mode');
for(const label of cashLabels)assert.match(await cell(label,'Q2/2026'),/^[-—–]$/);
await page.locator('#stockUnit').selectOption('billion');
await page.locator('#stockCashflowBasis').selectOption('quarter');
await page.screenshot({path:'idc-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('IDC browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'idc-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
