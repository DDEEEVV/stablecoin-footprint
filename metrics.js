function footprint(series, days) {
  const rows=Object.entries(series).map(([name,v])=>{
    const start=v.at(-days-1), end=v.at(-1)
    return {name,start,end,delta:end-start,growth:end/start-1,values:v.slice(-days-1)}
  })
  const total=rows.reduce((sum,r)=>sum+r.end,0)
  const prior=rows.reduce((sum,r)=>sum+r.start,0)
  for(const r of rows){
    r.share=r.end/total
    r.shift=r.share-r.start/prior
  }
  return {rows,total,delta:total-prior,concentration:rows.reduce((n,r)=>n+r.share**2,0)}
}
if(typeof module!=='undefined') module.exports=footprint

// Prices target one US dollar. Compare at the precision of the published quotes.
function basisPoints(price){
  return price==null?null:Math.round((price-1)*1e8)/1e4
}
function analyzeCoin(symbol,coin,days,band){
  const price=coin.prices.at(-1),units=coin.units.at(-1)
  const base=coin.units.at(-days-1)
  const path=coin.prices.slice(-days).map(basisPoints)
  const valid=path.filter(v=>v!=null)
  const worst=valid.reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b)
  const breaches=valid.filter(v=>Math.abs(v)>=band).length
  let streak=0,longest=0
  for(const v of path){
    streak=v!=null&&Math.abs(v)>=band?streak+1:0
    longest=Math.max(streak,longest)
  }
  return {...coin,symbol,price,units,value:units*price,delta:base==null?null:units-base,
    growth:base==null?null:units/base-1,dev:basisPoints(price),valid:valid.length,
    worst,worstIndex:path.indexOf(worst),breaches,longest,path}
}
if(typeof module!=='undefined') Object.assign(module.exports,{analyzeCoin,basisPoints})

function comparePegs(left,right,band){
  if(left.length!==right.length)throw Error('Date windows must align')
  const gaps=left.map((v,i)=>v==null||right[i]==null?null:v-right[i])
  const shared=gaps.map((v,i)=>v==null?null:i).filter(i=>i!=null)
  const summarize=series=>{
    const abs=shared.map(i=>Math.abs(series[i]))
    return {mean:abs.length?abs.reduce((a,b)=>a+b,0)/abs.length:null,
      breaches:abs.filter(v=>v>=band).length}
  }
  const both=shared.filter(i=>Math.abs(left[i])>=band&&Math.abs(right[i])>=band).length
  return {left:summarize(left),right:summarize(right),both,count:shared.length,gaps}
}
if(typeof module!=='undefined')module.exports.comparePegs=comparePegs
