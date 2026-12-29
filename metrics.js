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
