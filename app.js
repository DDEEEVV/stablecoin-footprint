'use strict'
const el=id=>document.getElementById(id)
const colors={Ethereum:'#235d65',Tron:'#26af91',Solana:'#f4b857',Base:'#5679dd',Arbitrum:'#b783ad'}
const num=(v,n=2)=>v.toLocaleString('en-US',{maximumFractionDigits:n,minimumFractionDigits:n})
function compact(v){
  if(v==null)return '—'
  const i=Math.max(0,Math.min(3,Math.floor(Math.log10(Math.abs(v)||1)/3)))
  return num(v/1000**i)+['','K','M','B'][i]
}
const usd=v=>v==null?'—':'$'+compact(v)
const pct=v=>v==null?'—':num(100*v)+'%'
const bp=v=>v==null?'—':(v>0?'+':'')+num(v,1)+' bp'
const tone=v=>v>0?'up':v<0?'down':''
const signed=(v,f=compact)=>v==null?'—':`<span class="${tone(v)}">${v>0?'+':v<0?'−':''}${f(Math.abs(v))}</span>`
const dot=name=>`<i class="dot" style="background:${colors[name]}"></i>${name}`
const coin=s=>`<button class="coin" data-coin="${s}"><img alt="" src="icons/${s}.png">${s}</button>`
const cards=items=>'<div class="cards">'+items.map(([k,v,n])=>
  `<div class="card"><small>${k}</small><b>${v}</b><p>${n}</p></div>`).join('')+'</div>'
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')||`<tr><td colspan="${head.length}">No coins match the current filters.</td></tr>`}</tbody></table></div>`
const group=(key,values,active)=>`<div class="switch">${values.map(v=>`<button data-${key}="${v}" aria-pressed="${active===v}">${v}</button>`).join('')}</div>`
let data,rows,days=90,tab='Market',measure='Value',mode='Share',band=10,query='',onlySaved=false,onlyOutside=false
let selected=null,detailMode='Peg',sortKey='value',direction=-1
const saved=new Set()
try{
  const prefs=JSON.parse(localStorage.getItem('footprint.preferences')||'{}')
  for(const s of prefs.saved||[])saved.add(s)
  if([5,10,25,50,100].includes(prefs.band))band=prefs.band
}catch{}
function persist(){
  try{localStorage.setItem('footprint.preferences',JSON.stringify({saved:[...saved],band}))}
  catch{el('notice').textContent='Preferences will last for this tab only.'}
}
const breached=r=>Math.abs(r.dev)>=band
const byDeviation=()=>[...rows].sort((a,b)=>Math.abs(b.dev)-Math.abs(a.dev))
const bandSelector=()=>`<select aria-label="Peg threshold" id="band">${[5,10,25,50,100].map(n=>`<option value="${n}" ${n===band?'selected':''}>±${n} bp</option>`).join('')}</select>`
function linePath(values,x,y){
  return values.map((v,i)=>v==null?'':(i&&values[i-1]!=null?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join('')
}
function spark(v,color){
  const points=v.filter(n=>n!=null),lo=Math.min(...points),hi=Math.max(...points)
  const path=linePath(v,i=>i*78/(v.length-1)+1,n=>25-22*(n-lo)/(hi-lo||1))
  return `<svg class="spark" viewBox="0 0 80 28" aria-hidden="true"><path d="${path}" fill="none" stroke="${color}" stroke-width="1.7" stroke-linejoin="round"/></svg>`
}
function lineChart(id,values,fmt,peg=false){
  const svg=el(id),w=svg.clientWidth,right=w-70,h=178,n=values.length-1
  const valid=values.filter(v=>v!=null)
  let lo=Math.min(...valid),hi=Math.max(...valid)
  if(peg){hi=Math.max(Math.abs(lo),Math.abs(hi),band)*1.15;lo=-hi}
  const margin=(hi-lo)*.09||1
  lo-=margin;hi+=margin
  const x=i=>right*i/n,y=v=>12+h*(hi-v)/(hi-lo)
  const dates=data.dates.slice(-values.length)
  const dark=id==='trend',color=dark?'#75f1c6':'#087d74'
  svg.setAttribute('viewBox',`0 0 ${w} 220`)
  let html=`<defs><linearGradient id="fill-${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".34"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>`
  if(peg)html+=`<rect x="0" y="${y(band)}" width="${right}" height="${y(-band)-y(band)}" fill="#def5ec"/>`
  for(let i=0;i<=4;i++){
    const v=hi-i*(hi-lo)/4
    html+=`<path d="M0 ${y(v)}H${right}" stroke="${dark?'#ffffff29':'#d5e4e3'}" stroke-dasharray="3 4"/><text x="${w}" y="${y(v)+4}" text-anchor="end">${fmt(v)}</text>`
  }
  const ticks=w<460?2:5
  for(let i=0;i<=ticks;i++){
    const j=Math.round(n*i/ticks)
    html+=`<text x="${x(j)}" y="213" text-anchor="${i?'middle':'start'}">${dates[j].slice(5)}</text>`
  }
  const path=linePath(values,x,y)
  if(id==='spread'&&lo<=0&&hi>=0)html+=`<path d="M0 ${y(0)}H${right}" stroke="#58767a" stroke-dasharray="4 3"/>`
  if(!peg&&valid.length===values.length)html+=`<path d="${path} L${right} 190 H0 Z" fill="url(#fill-${id})"/>`
  html+=`<path d="${path}" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" fill="none"/>`
  if(peg)values.forEach((v,i)=>{
    if(v!=null&&Math.abs(v)>=band)html+=`<circle cx="${x(i)}" cy="${y(v)}" r="2.5" fill="#d95431"/>`
  })
  svg.innerHTML=html+`<path id="${id}Guide" stroke="${color}" stroke-dasharray="4 4"/><circle id="${id}Point" r="4.5" fill="${color}" stroke="#fff"/>`
  let index=n
  function show(i){
    index=Math.max(0,Math.min(n,i))
    const v=values[index]
    el(id+'Guide').setAttribute('d',`M${x(index)} 12V190`)
    el(id+'Point').style.display=v==null?'none':''
    el(id+'Point').setAttribute('cx',x(index))
    el(id+'Point').setAttribute('cy',v==null?0:y(v))
    el(id+'Text').textContent=dates[index]+' UTC   ·   '+(v==null?'No observation':fmt(v)+(peg?'   /   $'+num(1+v/10000,6):''))
  }
  show(n)
  svg.onpointermove=e=>show(Math.round((e.clientX-svg.getBoundingClientRect().left)*n/right))
  svg.onpointerleave=()=>show(n)
  svg.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')show(index+(e.key==='ArrowLeft'?-1:1))}
}
function overview(){
  const v=data.market.slice(-days-1),total=v.at(-1),change=total-v[0]
  const byGrowth=rows.filter(r=>r.growth!=null).sort((a,b)=>b.growth-a.growth)
  const leader=byGrowth[0],lag=byGrowth.at(-1),largest=rows[0]
  const visible=byDeviation().slice(0,4)
  return `<div class="grid"><section class="hero">
    <div class="row"><small>Global USD stablecoin value</small>${group('measure',['Value','Change'],measure)}</div>
    <h2>${usd(total)}</h2><p>${signed(change,usd)} &nbsp; ${signed(change/v[0],pct)} &nbsp; over ${days} days</p>
    <svg id="trend" tabindex="0" role="img" aria-label="Global market history. Use arrow keys to inspect daily points."></svg>
    <p id="trendText"></p></section>
    <section><div class="row"><h2>Peg watch</h2>${bandSelector()}</div>
    <p>Largest deviations from $1 · latest daily prices</p>
    ${visible.map(r=>`<div class="signal">${coin(r.symbol)}${spark(r.path,breached(r)?'#c55535':'#02836b')}<div><b>$${num(r.price,5)}</b><span class="${breached(r)?'down':'muted'}">${bp(r.dev)}</span></div></div>`).join('')}
    <div class="row"><span class="chip ${rows.some(breached)?'warn':''}">${rows.filter(breached).length} of ${rows.length} at limit or beyond</span><button class="link" data-tab="Peg monitor">Inspect →</button></div></section></div>`
    +cards([['Market leader',pct(largest.value/total),largest.symbol+' share of global value'],
      ['Fastest expansion',leader.symbol,signed(leader.growth,pct)+' token supply'],
      ['Slowest growth',lag.symbol,signed(lag.growth,pct)+' token supply'],
      ['Five-network share',pct(footprint(data.series,days).total/total),'<button class="link" data-tab="Networks">See distribution →</button>']])
}
function pegOverview(){
  const worst=[...rows].sort((a,b)=>Math.abs(b.worst)-Math.abs(a.worst))[0]
  const outside=rows.filter(breached)
  const most=[...rows].sort((a,b)=>b.breaches-a.breaches)[0]
  return cards([['At or beyond limit',outside.length+' / '+rows.length,'Latest price · ±'+band+' bp'],
    ['Largest deviation',bp(worst.worst),worst.symbol+' · '+data.dates.slice(-days)[worst.worstIndex]],
    ['Most breach days',most.symbol,most.breaches+' of '+most.valid+' observations'],
    ['Largest current gap',bp(byDeviation()[0].dev),byDeviation()[0].symbol+' · latest price']])+
    `<section><div class="row"><h2>Daily peg history</h2>${bandSelector()}</div>
    <p>Each column represents one day. Orange is below the band, blue is above it, green is inside and grey is missing. Click a cell to inspect the coin.</p>
    <div class="scroll" id="heat">${byDeviation().map(r=>`<div class="heatrow">${coin(r.symbol)}<button class="tiles" data-coin="${r.symbol}" aria-label="Explore ${r.symbol} history">${r.path.map(v=>`<i style="background:${v==null?'#d5dbdf':v<=-band?'#d6633b':v>=band?'#5271c8':'#b1e3d3'}"></i>`).join('')}</button><b>${r.breaches} / ${r.valid}</b></div>`).join('')}</div>
    <p id="heatText">${data.dates.at(-days)} → ${data.dates.at(-1)} UTC · Hover to inspect a daily observation.</p></section>`
}
function filters(){
  return `<section><div class="row"><h2>${tab==='Market'?'Stablecoin explorer':'Peg statistics'}</h2>
    <div class="tools"><input type="search" id="search" placeholder="Find a coin" aria-label="Search by symbol">
    <button id="starred" aria-pressed="${onlySaved}">★ Saved</button>
    <button id="outside" aria-pressed="${onlyOutside}">Outside ±${band} bp</button></div></div>
    <p id="count"></p><div id="table"></div>
    <p>Changes use ${days} days. One basis point (bp) is $0.0001. A dash means data is unavailable. Selections filter the table and its export.</p></section>`
}
function filtered(){
  return rows.filter(r=>r.symbol.toLowerCase().includes(query.trim().toLowerCase())&&(!onlySaved||saved.has(r.symbol))&&(!onlyOutside||breached(r)))
    .sort((a,b)=>{
      const number=r=>['dev','worst'].includes(sortKey)?Math.abs(r[sortKey]):r[sortKey]
      if(a[sortKey]==null||b[sortKey]==null)return (a[sortKey]==null)-(b[sortKey]==null)
      return direction*(number(a)-number(b))
    })
}
function fill(){
  const list=filtered(),market=tab==='Market'
  const head=(key,label)=>`<button data-sort="${key}">${label} ${sortKey===key?(direction>0?'↑':'↓'):'↕'}</button>`
  const extra=market?[head('value','Market value'),head('delta','Supply Δ'),head('growth','Growth'),'Supply trend']:
    [head('worst','Worst gap'),head('breaches','Breach days'),head('longest','Longest run'),'Peg trend']
  el('count').textContent=`${list.length} of ${rows.length} assets · Select a coin for daily history, network balances and an exposure calculator.`
  el('table').innerHTML=table(['Save','Asset',head('price','USD price'),head('dev','Peg gap'),...extra,'Status'],list.map(r=>{
    const series=market?r.rawUnits.slice(-days-1):r.path
    return [`<button class="star" data-star="${r.symbol}" aria-label="Save ${r.symbol}" aria-pressed="${saved.has(r.symbol)}">${saved.has(r.symbol)?'★':'☆'}</button>`,
      coin(r.symbol),'$'+num(r.price,6),bp(r.dev),
      ...(market?[usd(r.value),signed(r.delta),signed(r.growth,pct)]:[bp(r.worst),r.breaches+' / '+r.valid,r.longest+'d']),
      spark(series,market?(r.delta<0?'#bc5937':'#0a8972'):(breached(r)?'#bc5937':'#0a8972')),
      breached(r)?'<span class="chip warn">Review</span>':'<span class="chip">In band</span>']
  }))
}
function networks(){
  const {rows:chains,total,delta,concentration}=footprint(data.series,days)
  const leader=chains.reduce((a,b)=>a.shift>b.shift?a:b)
  return cards([['Five-network value',usd(total),pct(total/data.market.at(-1))+' of global USD value'],
    ['Net change',signed(delta,usd),signed(delta/(total-delta),pct)+' over '+days+' days'],
    ['Largest share gain',leader.name,signed(leader.shift,v=>num(v*100)+' pp')],
    ['Effective networks',num(1/concentration),'1 concentrated · 5 equal']])+
    `<section><div class="row"><h2>Network composition</h2>${group('mode',['Share','USD'],mode)}</div>
    <div class="legend">${chains.map(r=>'<span>'+dot(r.name)+'</span>').join('')}</div>
    <svg id="chart" role="img" tabindex="0" aria-label="Network breakdown by day"></svg><output id="readout"></output>
    ${table(['Network','USD value','Change','Growth','Share','Share shift'],chains.map(r=>[dot(r.name),usd(r.end),signed(r.delta,usd),signed(r.growth,pct),pct(r.share),signed(r.shift,v=>num(v*100)+' pp')]))}
    <p>Share uses the five-network total. Effective network count equals one divided by the sum of squared shares. A share shift is measured in percentage points.</p></section>
    <section><h2>Where tokens circulate</h2><p>Latest units by chain. Darker cells represent a larger fraction of that token’s global supply.</p>
    ${table(['Token',...Object.keys(colors)],rows.map(r=>[coin(r.symbol),...Object.keys(colors).map(c=>{
      const n=r.networks[c]
      return n?`<span class="cell" style="background:rgba(44,185,146,${.04+.5*n/r.units})">${compact(n)}</span>`:'—'
    })]))}<p>Missing or zero chain balances appear as dashes. Bridged balances and provider coverage can differ from global totals.</p></section>`
}
function inspect(symbol){
  selected=rows.find(r=>r.symbol===symbol)
  detailMode='Peg'
  detail()
  el('detail').showModal()
  drawDetail()
}
function detail(){
  const r=selected
  el('inside').innerHTML=`<div class="row"><div class="coin"><img alt="" src="icons/${r.symbol}.png"><h2>${r.symbol} · ${days}D analysis</h2></div><button id="close">Close ✕</button></div>
  ${cards([['Last price','$'+num(r.price,5),bp(r.dev)],['Worst gap',bp(r.worst),data.dates.slice(-days)[r.worstIndex]],
    ['Breach days',r.breaches+' / '+r.valid,'At or beyond ±'+band+' bp'],['Supply',compact(r.units),signed(r.growth,pct)+' over '+days+' days']])}
  <section><div class="row"><h2 id="metric">Distance from $1</h2>${group('detail',['Peg','Supply'],detailMode)}</div>
  <svg id="mini" role="img" tabindex="0" aria-label="Daily coin history"></svg><p id="miniText"></p>
  <p id="hint"></p></section>
  <section><h2>Exposure calculator</h2><p>Compare a hypothetical position with its $1 face value. Excludes fees and slippage.</p>
  <div class="exposure"><label>${r.symbol} units<input id="qty" type="number" min="0" max="1000000000000" step="any" value="10000"></label>
  <label>Scenario price in USD<input id="scenario" type="number" min="0" max="10" step="any" value="${r.price}"></label></div>
  <div class="tools" style="margin-top:10px"><button data-price="${r.price}">Latest</button><button data-price="0.99">$0.99</button><button data-price="0.95">$0.95</button><button data-price="0.90">$0.90</button></div><div id="result" role="status"></div></section>
  <section><h2>Network balances</h2>${table(['Network','Units','Global token share'],Object.keys(colors).map(k=>[dot(k),compact(r.networks[k]),r.networks[k]?pct(r.networks[k]/r.units):'—']))}</section>`
  el('close').onclick=()=>el('detail').close()
  el('qty').oninput=el('scenario').oninput=calculate
  calculate()
}
function calculate(){
  const qty=el('qty').valueAsNumber,price=el('scenario').valueAsNumber
  el('result').textContent=[qty,price].every(Number.isFinite)&&el('qty').validity.valid&&el('scenario').validity.valid?
    `Market value $${num(qty*price)} · ${price>=1?'Gain':'Loss'} vs. peg $${num(Math.abs(qty*(price-1)))}`:'Enter valid units and a price between $0 and $10.'
}
function drawDetail(){
  const peg=detailMode==='Peg',v=peg?selected.path:selected.rawUnits.slice(-days-1)
  el('metric').textContent=peg?'Distance from $1':'Circulating units'
  el('hint').textContent=(peg?'Shading shows your band. Orange marks breaches. ':'')+v.filter(x=>x!=null).length+' of '+v.length+' observations available.'
  lineChart('mini',v,peg?bp:compact,peg)
}
function plot(rows,dates){
  const svg=el('chart'), w=svg.clientWidth, right=w-48, h=218
  const totals=dates.map((_,i)=>rows.reduce((n,r)=>n+r.values[i],0))
  const max=Math.ceil(Math.max(...totals)/2e10)*2e10
  const x=i=>i*right/days, y=(v,i)=>10+h*(1-v/(mode==='Share'?totals[i]:max))
  svg.setAttribute('viewBox',`0 0 ${w} 260`)
  let lower=dates.map(()=>0),html=''
  for(const row of rows){
    const upper=lower.map((v,i)=>v+row.values[i])
    const path=a=>a.map((v,i)=>x(i)+','+y(v,i))
    html+=`<polygon points="${path(upper).concat(path(lower).reverse()).join(' ')}" fill="${colors[row.name]}"/>`
    lower=upper
  }
  for(let i=0;i<5;i++){
    const yy=10+h*i/4
    html+=`<path d="M0 ${yy}H${right}" stroke="#fff5"/><text x="${w}" y="${yy+4}" text-anchor="end">${mode==='Share'?100-25*i+'%':'$'+max*(4-i)/4e9+'B'}</text>`
  }
  const ticks=w<540?2:6
  for(let i=0;i<=ticks;i++){
    const j=Math.round(days*i/ticks)
    html+=`<text x="${x(j)}" y="249" text-anchor="${i?'middle':'start'}">${dates[j].slice(5)}</text>`
  }
  svg.innerHTML=html+'<path id="guide" stroke="#161818" stroke-dasharray="4 4"/>'
  let index=days
  function show(i){
    index=Math.min(days,Math.max(0,i))
    el('guide').setAttribute('d',`M${x(index)} 10V228`)
    el('readout').textContent=dates[index]+'   ·   '+rows.map(r=>r.name+' '+(mode==='Share'?pct(r.values[index]/totals[index]):usd(r.values[index]))).join('   /   ')
  }
  show(days)
  svg.onpointermove=e=>show(Math.round((e.clientX-svg.getBoundingClientRect().left)*days/right))
  svg.onpointerleave=()=>show(days)
  svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))show(index+(e.key==='ArrowLeft'?-1:1))}
}
function draw(){
  if(tab==='Networks')plot(footprint(data.series,days).rows,data.dates.slice(-days-1))
  if(tab==='Market'){
    const v=data.market.slice(-days-1)
    lineChart('trend',measure==='Value'?v:v.map(n=>n/v[0]-1),measure==='Value'?usd:pct)
  }
  if(el('compare'))drawPair()
  if(el('detail').open)drawDetail()
}
function render(){
  rows=Object.entries(data.coins).map(([k,v])=>({...analyzeCoin(k,v,days,band),rawUnits:v.units})).sort((a,b)=>b.value-a.value)
  el('title').textContent=tab==='Market'?'Market overview':tab==='Networks'?'Network distribution':'Peg monitor'
  el('period').innerHTML=[7,30,90,180,365].map(v=>`<button data-days="${v}" aria-pressed="${days===v}">${v===365?'1Y':v+'D'}</button>`).join('')
  el('tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===tab))
  el('content').innerHTML=tab==='Networks'?networks():((tab==='Market'?overview():pegOverview()+comparison())+filters())
  if(tab!=='Networks'){
    el('band').onchange=e=>{band=+e.target.value;persist();render()}
    el('search').value=query
    el('search').oninput=e=>{query=e.target.value;fill()}
    fill()
    if(tab==='Peg monitor')el('heat').onpointermove=e=>{
      const t=e.target.closest('.tiles')
      if(!t)return
      const r=rows.find(c=>c.symbol===t.dataset.coin)
      const i=Math.max(0,Math.min(days-1,Math.floor((e.clientX-t.getBoundingClientRect().left)*days/t.clientWidth)))
      el('heatText').textContent=r.symbol+' · '+data.dates.slice(-days)[i]+' · '+bp(r.path[i])
    }
  }
  draw()
}
function download(){
  let output
  if(tab==='Networks'){
    const chains=Object.keys(data.series)
    output=[['date_utc',...chains.map(n=>n+'_usd')],...data.dates.slice(-days-1).map((d,i)=>[d,...chains.map(c=>data.series[c].at(i-days-1))])]
  }else{
    output=[['date_utc','symbol','price_usd','peg_gap_bp','threshold_bp','breach','supply_units','value_usd']]
    for(const r of filtered()){
      for(let i=-days;i<0;i++){
        const price=r.prices.at(i),v=basisPoints(price),n=r.rawUnits.at(i)
        output.push([data.dates.at(i),r.symbol,price,v,band,v==null?'':Math.abs(v)>=band,n,n&&price?n*price:''])
      }
    }
  }
  saveCsv(output,'footprint-'+tab+'-'+days+'d-'+data.dates.at(-1)+'.csv')
}
function saveCsv(output,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([output.map(row=>row.join(',')).join('\r\n')],{type:'text/csv'}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!data||!b)return
  const d=b.dataset
  if(d.coin)return inspect(d.coin)
  if(d.detail){
    detailMode=d.detail
    b.parentElement.querySelectorAll('button').forEach(c=>c.setAttribute('aria-pressed',c===b))
    return drawDetail()
  }
  if(d.price){el('scenario').value=d.price;return calculate()}
  if(d.star){
    if(saved.has(d.star))saved.delete(d.star);else saved.add(d.star)
    persist();return fill()
  }
  if(d.sort){direction=sortKey===d.sort?-direction:-1;sortKey=d.sort;return fill()}
  if(b.id==='export')return download()
  if(d.tab||b.closest('#tabs')){
    tab=d.tab||b.textContent
    sortKey=tab==='Market'?'value':'dev';direction=-1
    scrollTo(0,0)
  }else if(d.days)days=Number(d.days)
  else if(d.measure)measure=d.measure
  else if(d.mode)mode=d.mode
  else if(b.id==='starred')onlySaved=!onlySaved
  else if(b.id==='outside')onlyOutside=!onlyOutside
  else return
  render()
})
function bundledSnapshot(){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='offline.js?v=3'
    script.onload=()=>resolve(window.footprintSnapshot)
    script.onerror=()=>reject(Error('No bundled data'))
    document.head.append(script)
  })
}
async function loadSnapshot(){
  if(location.protocol==='file:')return bundledSnapshot()
  try{
    const response=await fetch('snapshot.json?v=3',{cache:'no-store'})
    if(!response.ok)throw Error('Snapshot request failed')
    const snapshot=await response.json()
    if(!snapshot.coins||!snapshot.market)throw Error('Outdated snapshot')
    return snapshot
  }catch{
    el('notice').textContent='Using the bundled snapshot. Check the displayed date before comparing prices.'
    return bundledSnapshot()
  }
}
loadSnapshot().then(d=>{
  data=d
  el('asof').textContent='DeFiLlama   /   Daily snapshot   ·   '+d.dates.at(-1)+' UTC'
  if(Date.now()-Date.parse(d.dates.at(-1))>3*86400000)el('notice').textContent='Historical snapshot. Last observation is over three days old.'
  render()
  el('export').disabled=false
  window.onresize=draw
}).catch(err=>{
  console.error(err)
  el('asof').textContent='Snapshot unavailable'
  el('notice').innerHTML='Could not load the dashboard. <a href="https://ddeeevv.github.io/stablecoin-footprint/?v=3">Open the published version ↗</a>'
})

let pair=['USDT','USDC']
function comparison(){
  const select=index=>`<select id="side${index}" aria-label="Comparison asset ${index+1}">${rows.map(r=>
    `<option ${pair[index]===r.symbol?'selected':''}>${r.symbol}</option>`).join('')}</select>`
  return `<section id="compare"><div class="row"><h2>Compare pegs</h2>
    <div class="tools">${select(0)} vs ${select(1)}<button id="pairExport">Export pair ↓</button></div></div>
    <div id="paired"></div><svg id="spread" tabindex="0" role="img" aria-label="Daily price difference in basis points. Use arrow keys for values."></svg>
    <p id="spreadText"></p><p id="overlap"></p></section>`
}
function drawPair(){
  const [a,b]=pair.map(symbol=>rows.find(r=>r.symbol===symbol))
  const result=comparePegs(a.path,b.path,band)
  const dates=data.dates.slice(-days)
  const stats=(r,side)=>`<div>${coin(r.symbol)}<p>Mean absolute gap <b>${num(side.mean,2)} bp</b> · ${side.breaches} breach days</p></div>`
  el('paired').innerHTML=stats(a,result.left)+stats(b,result.right)
  el('overlap').textContent=`${result.count} of ${days} shared daily prices. Both coins reached or exceeded ±${band} bp on ${result.both} of those days. The chart shows ${a.symbol} minus ${b.symbol} relative to $1.`
  lineChart('spread',result.gaps,bp)
  pair.forEach((symbol,i)=>{
    el('side'+i).onchange=e=>{
      if(pair[1-i]===e.target.value)pair[1-i]=symbol
      pair[i]=e.target.value
      el('side'+(1-i)).value=pair[1-i]
      drawPair()
    }
  })
  el('pairExport').onclick=()=>{
    const lines=[['date_utc',a.symbol+'_gap_bp',b.symbol+'_gap_bp','spread_bp','limit_bp'],
      ...dates.map((d,i)=>[d,a.path[i],b.path[i],result.gaps[i],band])]
    saveCsv(lines,pair.join('-')+'-'+days+'d.csv')
  }
}
