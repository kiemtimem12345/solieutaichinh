const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('assets/app.js','utf8');
const nav=html.match(/<nav id="mainNav"[\s\S]*?<\/nav>/)[0];
for(const id of ['van-tai','cang-vu','lao-dong','nong-nghiep']){
 assert.ok(!html.includes('id="'+id+'"'),id+' removed from page');
 assert.ok(!nav.includes('href="#'+id+'"'),id+' removed from navigation');
}
for(const id of ['transportDataTable','passengersDataTable','passengerTransportDataTable','agricultureDataTable','agriPriceDataTable','portsDataTable','laborDataTable','logisticsIndexTable','seaFreightTable','laborForceTable','coastalShippingTable']){
 assert.ok(!html.includes('id="'+id+'"'),id+' removed');
 assert.ok(!js.includes("table: '#"+id+"'"),id+' removed from chart targets');
}
for(const id of ['tien-te','bat-dong-san','hang-hoa','co-phieu','trai-phieu','vi-mo','xuat-nhap-khau','nguon']){
 assert.ok(html.includes('id="'+id+'"'),id+' retained');
 assert.ok(nav.includes('href="#'+id+'"'),id+' retained in nav');
}
for(const id of ['domesticCommodityFrame','forexOnlineQuotes','stockActualChartGrid','stockProfileTabs'])assert.ok(html.includes('id="'+id+'"'),id+' retained');
assert.ok(!html.includes('commodity-global-column')&&!html.includes('globalOnlineQuotes')&&!html.includes('globalCommodityReference'));
for(const id of ['propertyBondsChart','rubberExportsChart','rubberImportsChart','creditBalanceChart','creditGrowthChart','globalRiceChart','globalRubberChart','globalSteelChart','housingCpiChart'])assert.ok(!html.includes('id="'+id+'"'),id+' removed with supplementary section');
const data=JSON.parse(fs.readFileSync('data/category-data.json','utf8')).data;
for(const id of ['transport','agriculture','ports','labor','passengers','passenger-transport','labor-force','logistics-index','sea-freight','coastal-shipping-index'])assert.ok(data.some(r=>r.category===id),id+' historical data retained');
console.log('Compact main categories PASS: four main categories and supplementary section removed, preserved sources and retained sections');
