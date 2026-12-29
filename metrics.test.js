const test=require('node:test'),assert=require('node:assert/strict')
const footprint=require('./metrics')
test('supply growth can coincide with falling share',()=>{
  const p=footprint({A:[10,12],B:[10,18]},1)
  assert.equal(p.delta,10)
  assert.ok(p.rows[0].shift<0)
  assert.equal(p.rows.reduce((s,r)=>s+r.share,0),1)
  assert.equal(p.concentration,.52)
})
test('baseline follows selected period',()=>{
  assert.equal(footprint({A:[10,8,6]},1).delta,-2)
})
