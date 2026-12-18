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
await page.locator('#stockSymbol').selectOption('VHM');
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
const number=s=>Number(s.replace(/,/g,''));
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 const check=async(label,expected,period='Q3/2026')=>{const raw=await cell(label,period);assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-expected/scale)<=tol,label+': '+raw);};
 await page.locator('[data-statement="balance"]').click();
 await check(/^Tổng cộng tài sản$/i,1339198759);
 await page.locator('[data-statement="income"]').click();
 await check(/^Doanh thu thuần$/i,85364008);
 await check(/^Lợi nhuận gộp$/i,51489700);
 await check(/^Lợi nhuận trước thuế$/i,29523104);
 await check(/^Lợi nhuận sau thuế$/i,23021010);
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 for(const [i,n] of [92493627,-105672777,-470946].entries())await check(labels[i],n);
 await check(/^Tiền và tương đương tiền cuối kỳ$/i,39530384);
 const disposal=/^Thu thanh lý, nhượng bán tài sản dài hạn$/i;
 assert.match(await cell(disposal,'Q3/2026'),/^[-—–]$/);
 for(const [i,n] of [-1719228,4716440,-1802935].entries())await check(labels[i],n,'Q4/2025');
 await check(disposal,2157280,'Q4/2025');
 const loanOut=/^Chi cho vay, mua công cụ nợ$/;
 const loanIn=/^Thu hồi cho vay, công cụ nợ$/;
 const borrowing=/^Thu từ đi vay$/;
 assert.equal(await cell(loanOut,'Q3/2025'),'—');
 assert.equal(await cell(loanIn,'Q3/2025'),'—');
 assert.equal(await cell(loanOut,'Q2/2026'),'—');
 assert.equal(await cell(borrowing,'Q4/2025'),'—');
 await check(loanOut,-21198510,'Q4/2025');
 await check(loanIn,37983551,'Q4/2025');
 await check(loanOut,-3104080);

 await check(/^Tiền và tương đương tiền cuối kỳ$/i,49961891,'Q4/2025');
 const auditedHead=page.locator('#stockStatementHead th').filter({hasText:'Q4/2025'});
 assert.match(await auditedHead.innerText(),/Kiểm toán/);
 assert.match(await auditedHead.locator('a').getAttribute('href'),/2446278.*#page=20$/);
 await page.locator('#stockCashflowBasis').selectOption('ytd');
 for(const [i,n] of [41189141,-78087978,58080605].entries())await check(labels[i],n,'Q4/2025');
 await check(disposal,4660874,'Q4/2025');
 await check(loanOut,-35399908,'Q4/2025');
 await check(loanIn,46089440,'Q4/2025');
 await check(borrowing,137179577,'Q4/2025');
 await check(loanOut,-17136271);

 for(const [i,n] of [181069884,-259780979,69156052].entries())await check(labels[i],n);
 await page.locator('[data-statement="ratios"]').click();
 for(const [label,n] of [[/^ROA \(%\)$/i,7.51],[/^ROE \(%\)$/i,31.08]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>!document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'vhm-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('VHM browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'vhm-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
