const el=id=>document.getElementById(id)
const colors={Ethereum:'#15574f',Tron:'#52ac92',Solana:'#f0bd59',Base:'#5876cc',Arbitrum:'#c3819b'}
const usd=n=>(n<0?'−':'')+'$'+(Math.abs(n)/(Math.abs(n)>=1e9?1e9:1e6)).toFixed(2)+(Math.abs(n)>=1e9?'B':'M')
const pct=n=>(n*100).toFixed(2)+'%'
const signed=(v,format)=>(v>0?'+':'')+format(v)
const dot=name=>`<i class="dot" style="background:${colors[name]}"></i>${name}`
let data,days=365,mode='Share'
function options(id,values,current,fn){
  el(id).replaceChildren(...values.map(v=>{
    const b=document.createElement('button')
    b.textContent=typeof v==='number'?v+'D':v
    b.setAttribute('aria-pressed',current===v)
    b.onclick=()=>{fn(v);render()}
    return b
  }))
}
function render(){
  options('period',[30,90,180,365],days,v=>days=v)
  options('mode',['Share','USD'],mode,v=>mode=v)
  const {rows,total,delta,concentration}=footprint(data.series,days)
  const dates=data.dates.slice(-days-1)
  const leader=rows.reduce((a,b)=>a.shift>b.shift?a:b)
  el('dates').textContent=dates[0]+' → '+dates.at(-1)+' UTC'
  el('stats').innerHTML=[
    ['Total value',usd(total),'Across five networks'],
    ['Net change',signed(delta,usd),signed(delta/(total-delta),pct)+' in '+days+' days'],
    ['Largest share gain',leader.name,'+'+(leader.shift*100).toFixed(2)+' pp'],
    ['Effective networks',(1/concentration).toFixed(2),'Scale of 1 to 5']
  ].map(([k,v,t])=>`<div><small>${k}</small><b>${v}</b><p>${t}</p></div>`).join('')
  el('title').textContent=mode==='Share'?'Share of sampled value':'Circulating value in USD'
  el('key').innerHTML=rows.map(r=>'<span>'+dot(r.name)+'</span>').join('')
  const cell=(v,f)=>`<td class="${v<0?'down':'up'}">${signed(v,f)}</td>`
  el('rows').innerHTML=rows.map(r=>`<tr><td>${dot(r.name)}</td><td>${usd(r.end)}</td>${cell(r.delta,usd)}${cell(r.growth,pct)}<td>${pct(r.share)}</td>${cell(r.shift,x=>(100*x).toFixed(2)+' pp')}</tr>`).join('')
  const divergence=rows.find(r=>r.delta*r.shift<0)
  el('caption').textContent=divergence?
    `${divergence.name} changed by ${signed(divergence.delta,usd)} in value while its share moved ${signed(divergence.shift,v=>(v*100).toFixed(2))} pp.`:
    'All five networks moved in the same direction in value and share within each network.'
  plot(rows,dates)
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
fetch('snapshot.json').then(r=>r.json()).then(d=>{data=d;render();window.onresize=render})
.catch(()=>el('title').textContent='Snapshot unavailable. Serve the project over HTTP and retry.')
