const fs=require('node:fs');const vm=require('node:vm');const assert=require('node:assert/strict');
const src=fs.readFileSync('assets/app.js','utf8').split('// BEGIN independent FX reference adapter')[1].split('// END independent FX reference adapter')[0];
const parse=vm.runInNewContext(src+'\nparseReferenceFx');
const sample={base:'VND',quote:'USD',date:'2026-12-18',rate:0.00004};
const rows=parse([sample],'2026-12-18');
assert.ok(Math.abs(rows[0].value-25000)<1e-8);
for(const bad of [{rate:0},{rate:null},{rate:'0.1'},{rate:Infinity},{base:'USD'},{date:'2026-12-19'},{date:'2026-02-31'},{quote:'XXX'}])assert.throws(()=>parse([{...sample,...bad}],'2026-12-18'));
assert.throws(()=>parse([sample,sample],'2026-12-18'));assert.throws(()=>parse([],'2026-12-18'));assert.throws(()=>parse([{...sample,quote:'EUR'}],'2026-12-18'));
console.log('Independent reference FX parser PASS');
