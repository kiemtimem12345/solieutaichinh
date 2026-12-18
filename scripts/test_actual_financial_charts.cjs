const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('assets/app.js','utf8').split('// BEGIN actual quarterly chart definitions')[1].split('// END actual quarterly chart definitions')[0];
const build=vm.runInNewContext(src+'\nbuildActualFinancialCharts');
const ps=['2025-Q1','2025-Q2','2025-Q3','2025-Q4','2026-Q1','2026-Q2','2026-Q3'];
const rows=Object.fromEntries(ps.map((p,i)=>[p,{revenue:100+i*10,net_profit_attributable:10+i,net_profit:12+i,pretax_profit:20+i,operating_profit:19+i,other_profit:1,cost_of_goods_sold:60,admin_expense:10,gross_profit:40+i*10,total_assets:300+i*10,total_liabilities:200+i*10,equity:100,roa:2,roe:12,pb:1.2,price:20000,operating_cash_flow:2,investing_cash_flow:-3,financing_cash_flow:1,inventory:60,short_term_receivables:50,customer_advances:20,short_term_borrowings:20,long_term_borrowings:30,fixed_assets:70,long_term_construction_in_progress:30,bank_net_interest_income:80,bank_net_service_income:10,bank_customer_loans:100,bank_customer_deposits:120,bank_valuable_papers:15,bank_operating_expenses:30,bank_provision_expense:10,bank_pre_provision_operating_profit:30+i,bank_customer_loan_loss_allowance:3,bank_customer_loans_gross:103,broker_brokerage_revenue:20,broker_lending_income:10,broker_lending_assets:40,broker_fvtpl_assets:30}]));
const read=(p,k)=>rows[p]?.[k]??null;
for(const sector of ['banking','securities','real_estate','oil_gas','energy','construction','technology']){
 const c=build(ps,read,sector,'Doanh thu',true);assert.ok(c.length>=8,sector);
 for(const card of c)for(const ds of card.datasets){assert.equal(ds.data.length,ps.length);if(!ds.label.includes('Tăng trưởng'))assert.ok(ds.data.every(Number.isFinite),card.title);}
 assert.ok(c.some(x=>x.title==='Nguồn vốn'));assert.ok(c.some(x=>x.title==='ROA, ROE & A/E'));assert.ok(c.some(x=>x.title==='Định giá P/B'));assert.ok(!c.some(x=>/CASA|NIM|YE[A]|COF|dự phóng|khuyến nghị|nợ xấu/i.test(x.title)));
 if(sector==='banking'){assert.ok(c.some(x=>x.title.includes('(CIR)')));assert.ok(c.some(x=>x.title==='Cho vay và tiền gửi khách hàng'));assert.ok(!c.some(x=>x.title==='Dư nợ cho vay chứng khoán'));}
 if(sector==='securities'){assert.ok(c.some(x=>x.title==='Doanh thu môi giới'));assert.ok(!c.some(x=>x.title.includes('(CIR)')));}
 if(sector==='real_estate')assert.ok(c.some(x=>x.title==='Người mua trả tiền trước'));
}
assert.equal(build(ps,()=>null,'banking','Thu nhập',true).length,0);
assert.equal(build([ps[0]],read,'banking','Thu nhập',true).length,0);
const missing=(p,k)=>p===ps[3]&&['net_profit_attributable','operating_cash_flow','pb','bank_customer_deposits'].includes(k)?null:read(p,k);
const c=build(ps,missing,'banking','Thu nhập',true);
assert.ok(c.some(x=>x.title==='Lợi nhuận sau thuế'));assert.ok(!c.some(x=>x.title==='Lợi nhuận sau thuế công ty mẹ'));
assert.ok(!c.some(x=>x.title==='Định giá P/B'));assert.ok(!c.some(x=>x.title==='Lưu chuyển tiền tệ riêng quý'));
assert.ok(c.some(x=>x.title==='Cho vay khách hàng'));
const growth=build(ps,read,'banking','Thu nhập',true).find(x=>x.title==='Thu nhập').datasets[1];
assert.equal(growth.data[0],null);assert.equal(growth.data[4],40);
assert.ok(build(ps,(p,k)=>k==='revenue'?0:null,'other','Doanh thu',false).some(x=>x.title==='Doanh thu'));
const raw=fs.readFileSync('assets/app.js','utf8');assert.ok(raw.includes("!validNumber(row[selectedKey])||!validNumber(resolved.value)"));assert.ok(raw.includes("['roa','roe','pb','pe','price','eps'].includes(key)"));
console.log('Industry-aware financial chart completeness, missing data, sector routing and axes PASS');
