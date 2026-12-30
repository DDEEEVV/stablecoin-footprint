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
test('coin comparisons use only shared observations and absolute deviations',()=>{
  const c=footprint.comparePegs([10,null,0,-20],[15,25,null,5],10)
  assert.deepEqual(c.gaps,[-5,null,null,-25])
  assert.deepEqual([c.count,c.both,c.left.mean,c.right.mean],[2,1,15,10])
  assert.equal(footprint.comparePegs([null],[0],10).left.mean,null)
})
