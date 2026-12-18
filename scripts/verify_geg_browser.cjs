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
await page.locator('#stockSymbol').selectOption('GEG');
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
const expectedPB={'Q1/2025':1.22,'Q2/2025':1.35,'Q3/2025':1.34,'Q4/2025':1.25,'Q1/2026':1.29,'Q2/2026':1.2,'Q3/2026':0.95};
for(const unit of ['billion','million']){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [period,pb] of Object.entries(expectedPB)){
  const raw=await cell(/^P\/B \(lần\)$/i,period);
  assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period);
  assert.match(raw,/theo vốn góp ưu đãi/);
 }
}

const expectedRatios={'Q1/2025':[15.88,40.39],'Q2/2025':[4.08,9.80],'Q3/2025':[2.10,4.90],'Q4/2025':[2.53,5.88],'Q1/2026':[6.97,15.91],'Q2/2026':[0.21,0.48],'Q3/2026':[2.56,5.91]};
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
console.log('GEG seven quarterly ROA/ROE rendered in both monetary units');
await page.locator('#stockReportBasis').selectOption('separate');
assert.ok(Math.abs(number(await cell(/^ROA \(%\)$/i,'Q3/2026'))-2.40)<=0.0500001);
assert.ok(Math.abs(number(await cell(/^ROE \(%\)$/i,'Q3/2026'))-3.11)<=0.0500001);
assert.equal(await cell(/^P\/B \(lần\)$/i,'Q3/2026'),'—');
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockUnit').selectOption('billion');
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
const cashLabels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
for(const label of cashLabels)assert.match(await cell(label,'Q2/2026'),/^[-—–]$/,'Unresolved quarter must remain withheld');
await page.locator('#stockCashflowBasis').selectOption('ytd');
for(const [i,n] of [707905.751019,-734466.295121,51927.115815].entries()){
 const raw=await cell(cashLabels[i],'Q2/2026');assert.notEqual(raw,'—');assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n/1000)<=0.051,raw);
}
const ytdDetails=[
 [/^Lợi nhuận kế toán trước thuế$/i,'Q2/2026',304983.996509],
 [/^Thu từ đi vay$/i,'Q2/2026',768326.501740],
 [/^Trả nợ gốc vay$/i,'Q2/2026',-711356.519610],
 [/^Trả nợ gốc thuê tài chính$/i,'Q2/2026',-4991.802915],
 [/^Chi cho vay, mua công cụ nợ$/i,'Q3/2026',-168752.319115],
 [/^Thu từ đi vay$/i,'Q3/2026',1234266.196433],
 [/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/i,'Q3/2026',1156568.657472],
 [/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/i,'Q3/2026',-1374338.221742],
 [/^Lưu chuyển tiền thuần từ hoạt động tài chính$/i,'Q3/2026',238886.926705],
 [/^Tiền và tương đương tiền cuối kỳ$/i,'Q3/2026',96057.123821],
 [/^Chi đầu tư tài sản cố định$/i,'Q3/2026',-1258013.980158]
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
await page.locator('#stockReportBasis').selectOption('separate');
await page.locator('#stockCashflowBasis').selectOption('ytd');
const parentDetails=[
 [/^Lợi nhuận kế toán trước thuế$/i,140259.436990],
 [/^Thu từ đi vay$/i,220366.309244],
 [/^Trả nợ gốc vay$/i,-464974.172536],
 [/^Thu hồi đầu tư góp vốn$/i,0],
 [cashLabels[0],217593.679877],[cashLabels[1],41628.463504],[cashLabels[2],-244608.566692],
 [/^Tiền và tương đương tiền cuối kỳ$/i,23939.007782],
 [/^Tiền và tương đương tiền đầu kỳ$/i,9335.191789],
 [/^Chi đầu tư tài sản cố định$/i,-1893.223165]
];
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [label,n] of parentDetails){
  const raw=await cell(label,'Q3/2026');assert.notEqual(raw,'—',String(label));
  assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n/scale)<=tol,String(label)+': '+raw);
 }
}
await page.locator('#stockCashflowBasis').selectOption('quarter');
assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:/^Thu từ đi vay$/i}).count(),0);
for(const [i,n] of [140337.505286,-8242.632242,-118432.707785].entries()){
 const raw=await cell(cashLabels[i],'Q3/2026');assert.notEqual(raw,'—');
 assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n)<=0.501,raw);
}
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.locator('#stockUnit').selectOption('billion');
await page.screenshot({path:'geg-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('GEG browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'geg-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
