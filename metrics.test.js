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
const {analyzeCoin,basisPoints}=footprint
test('threshold includes the boundary and gaps interrupt a run',()=>{
  const c=analyzeCoin('USD',{prices:[1,.999,.998,null,1.001],units:[50,60,70,80,100]},4,10)
  assert.deepEqual([c.valid,c.breaches,c.longest,c.worst,c.delta],[3,3,2,-20,50])
  assert.equal(basisPoints(null),null)
})
test('unavailable supply baseline cannot imply growth',()=>{
  const c=analyzeCoin('USD',{prices:[1,1],units:[null,100]},1,10)
  assert.equal(c.growth,null)
  assert.equal(c.delta,null)
})
