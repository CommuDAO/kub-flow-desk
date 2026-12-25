/* The drawn half of the page. Every picture here restates numbers that stay readable in the
   section's own table, and is built from the same state (D, W, CANDLES) the tables use. */

/* Some stored labels are kubscan's whole tag object, and some are only a cut-off address. */
function label(l){
  if(!l)return null;
  if(l[0]==="{"){try{l=JSON.parse(l).label||null}catch(e){return null}}
  l=l&&l.replace(/ \(kubscan tag\)$/,"");
  return l&&!/^0x[0-9a-f]+(\.|…|$)/i.test(l)?l:null;
}
const tiny=a=>a.slice(0,6)+"…"+a.slice(-4);
const big=v=>{const a=Math.abs(v);return a>=1e6?fmt(v/1e6,2)+"M":a>=1e4?fmt(v/1e3,0)+"k":a>=1e3?fmt(v/1e3,1)+"k":fmt(v)};
// An empty box takes no room on the page, so its width is read from what holds it.
const boxW=n=>{n=typeof n==="string"?$(n):n;while(n&&!n.clientWidth)n=n.parentElement;return Math.max(300,Math.round(n?n.clientWidth:880))};

/* ---- headline tiles ---- */
function kpis(){
  const n=D.now||{},num=v=>v==null?NaN:+v;
  const ask=num(n.best_ask),bid=num(n.best_bid),last=num(n.price_thb),sp=num(n.spread_bps)/100,lo=num(n.low_24h),hi=num(n.high_24h);
  const volK=num(n.vol_24h_kub),volT=n.vol_24h_thb!=null?+n.vol_24h_thb:volK*last;
  const chg=num(n.change_pct_24h),nf=num(n.netflow_out_24h_kub),tk=num(n.taker_buy_pct_24h);
  const sells=(D.slipNow||[]).filter(r=>r.side==="SELL").sort((a,b)=>a.size_kub-b.size_kub),s10=sells.find(r=>+r.size_kub===10000);
  const t24=(D.taker||[]).find(t=>t.win==="24h")||{},nf24=(D.netflow||[]).find(t=>t.win==="24h")||{};
  const px=isNaN(ask)?last:ask;
  const tile=(c,t,v,g,s)=>`<div class="kpi tile" style="--c:${c}"><dt>${t}</dt><dd>${v}</dd><div class="mini">${g}</div><div class="sub">${s}</div></div>`;
  const at=v=>Math.max(0,Math.min(100,(v-lo)/(hi-lo)*100)).toFixed(1);
  const range=hi>lo&&!isNaN(last)?`<div class="rng"><i style="left:${at(last)}%"></i></div><div class="ends"><span>฿${lo.toFixed(2)}</span><span>24 h</span><span>฿${hi.toFixed(2)}</span></div>`:"";
  const vols=(D.hourly||[]).slice(-24).map(r=>+r.trade_kub||0),vm=Math.max(1,...vols);
  const spark=`<div class="spark">${vols.map(v=>`<i style="height:${Math.max(3,v/vm*100).toFixed(0)}%"></i>`).join("")}</div>`;
  const sm=Math.max(.01,...sells.map(r=>+r.slippage_pct));
  const steps=`<div class="steps">${sells.map(r=>`<span class="${+r.size_kub===10000?"on":""}"><i style="height:${Math.max(4,r.slippage_pct/sm*100).toFixed(0)}%"></i>${big(+r.size_kub)}</span>`).join("")}</div>`;
  const o=+nf24.out_of_exchange_kub||0,i=+nf24.into_exchange_kub||0,m=Math.max(1,o,i);
  const flow=`<div class="duo"><span>${T("dir_in")}</span><b style="--w:${(i/m*100).toFixed(1)}%;--c:var(--up)"></b><span>${big(i)}</span><span>${T("dir_out")}</span><b style="--w:${(o/m*100).toFixed(1)}%;--c:var(--down)"></b><span>${big(o)}</span></div>`;
  const wins=`<div class="duo">${["1h","4h","24h"].map(w=>(D.taker||[]).find(t=>t.win===w)).filter(Boolean).map(t=>`<span>${t.win}</span><b class="split" style="--w:${+t.taker_buy_pct}%"></b><span>${(+t.taker_buy_pct).toFixed(0)}%</span>`).join("")}</div>`;
  $("#kpis").innerHTML=
    tile("var(--accent)",T("k_offer"),"฿"+(isNaN(px)?"—":px.toFixed(2)),range,
      (isNaN(bid)?"":`${T("k_bid")} <b>฿${bid.toFixed(2)}</b> · `)+(isNaN(last)?"":`${T("k_last")} <b>฿${last.toFixed(2)}</b> · `)+(isNaN(sp)?"—":sp.toFixed(2))+"% "+T("k_spread"))
   +tile("var(--alt)",T("k_vol"),fmt(volK)+" KUB",vols.length?spark:"",
      "฿"+fmt(volT)+" · "+T("k_ticker")+(isNaN(chg)?"":` · <b style="color:${chg>=0?"var(--up)":"var(--down)"}">${chg>=0?"+":""}${chg.toFixed(2)}%</b>`))
   +tile("var(--down)",T("k_sell"),s10?"−"+(+s10.slippage_pct).toFixed(2)+"%":"—",sells.length?steps:"",s10?"฿"+(+s10.vwap).toFixed(2)+" · "+s10.levels_used+" "+T("k_lv"):"")
   +tile("var(--warn)",T("k_nf"),fmt(nf)+" KUB",nf24.win?flow:"","24 h"+(nf24.win?` · ${T("dir_in")} <b>${fmt(i)}</b> · ${T("dir_out")} <b>${fmt(o)}</b>`:""))
   +tile("var(--up)",T("k_taker"),(isNaN(tk)?"—":tk.toFixed(1))+"%",wins,"24 h · "+fmt(t24.fills)+" "+T("k_trades"));
}

/* ---- indicators ---- */
function gTech(){
  const box=$("#g-tech"),c=CANDLES.map(r=>r[4]),h=CANDLES.map(r=>r[2]),l=CANDLES.map(r=>r[3]),px=c[c.length-1];
  const dial=(nm,v,a,b,lo,hi,d=1)=>{
    if(v==null)return `<div class="dial"><span>${nm}</span><div class="zone na"></div><b>—</b></div>`;
    const p=x=>Math.max(0,Math.min(100,(x-a)/(b-a)*100)).toFixed(1);
    return `<div class="dial"><span>${nm}</span><div class="zone" style="--a:${p(lo)}%;--b:${p(hi)}%"><i style="left:${p(v)}%"></i><em style="left:${p(lo)}%">${lo}</em><em style="left:${p(hi)}%">${hi}</em></div><b>${v.toFixed(d)}</b></div>`};
  const st=STOCH(h,l,c),bb=BB(c);
  const osc=dial("RSI (14)",RSI(c),0,100,30,70)+dial("Stochastic %K",st&&st.k,0,100,20,80)+dial("CCI (20)",CCI(h,l,c),-250,250,-100,100)+dial("Williams %R",WILLR(h,l,c),-100,0,-80,-20)
    +dial("Bollinger %",bb&&bb.up>bb.low?(px-bb.low)/(bb.up-bb.low)*100:null,-25,125,0,100);
  const ma=[["SMA",SMA],["EMA",EMA]].flatMap(([nm,f])=>[10,20,50].map(n=>[`${nm} (${n})`,f(c,n)]));
  const gaps=ma.map(([,v])=>v==null?0:Math.abs(px/v-1)*100),mx=Math.max(.1,...gaps);
  const avg=ma.map(([nm,v])=>{
    if(v==null)return `<div class="dial"><span>${nm}</span><div class="mid"></div><b>—</b></div>`;
    const g=(px/v-1)*100,w=(Math.abs(g)/mx*50).toFixed(1);
    return `<div class="dial"><span>${nm}</span><div class="mid"><i style="width:${w}%;${g>=0?"left:50%":"right:50%"};background:${g>=0?"var(--up)":"var(--down)"}"></i></div><b style="color:${g>=0?"var(--up)":"var(--down)"}">${signed(g)}</b></div>`}).join("");
  box.innerHTML=`<div class="two"><div class="pnl" style="--c:var(--accent)"><h3>${T("tc_osc")}</h3>${osc}</div><div class="pnl" style="--c:var(--alt)"><h3>${T("tc_ma")}</h3>${avg}</div></div>`;
}

/* ---- DEX quotes: one order, five ways out ---- */
function gDex(){
  const rows=(D.dex||[]).filter(r=>+r.size_kub===DEXSIZE&&r.dex!=="diamon"&&r.quoted!==false&&r.usdt_out!=null).sort((a,b)=>b.usdt_out-a.usdt_out);
  const box=$("#g-dex");if(!rows.length){box.innerHTML="";return}
  const best=+rows[0].usdt_out;
  box.innerHTML=`<div class="fan"><div class="fn" style="--c:var(--accent)"><div class="big">${fmt(DEXSIZE)} KUB</div></div><div class="legs">`
    +rows.map(r=>{const c=r.is_best?"var(--up)":"var(--accent)",p=(r.usdt_out/best*100).toFixed(2);
      return `<div class="leg" style="--c:${c}"><i class="wire"></i><div class="legb"><div class="legt"><span><b>${esc(r.dex)}</b>${r.is_best?' <span class="best">BEST</span>':""}</span><span class="mono">${fmt(r.usdt_out,2)} ${esc(r.quote_token||"KUSDT")}</span></div><div class="track"><i style="width:${p}%"></i></div></div><span class="mono gap" ${+r.vs_best_pct<-1?'style="color:var(--down)"':""}>${(+r.vs_best_pct).toFixed(2)}%</span></div>`}).join("")
    +`</div></div>`;
}

/* ---- a picture of who is connected to what ----
   nodes {id,col,name,sub,c,addr,v}  links {a,b,v,c,tip,dash}. Solid links are as thick as their amount;
   dashed ones only say that a connection exists. */
function net(sel,nodes,links,opt={}){
  const host=typeof sel==="string"?$(sel):sel;host.innerHTML="";
  const W=boxW(host),nw=11,cols=[...new Set(nodes.map(n=>n.col))].sort((a,b)=>a-b),N=new Map(nodes.map(n=>[n.id,n]));
  links=links.filter(l=>N.has(l.a)&&N.has(l.b));
  const mx=Math.max(1,...cols.map(c=>nodes.filter(n=>n.col===c).reduce((s,n)=>s+(n.v||0),0)));
  const sc=(opt.tall||170)/mx,gap=42,top=36;
  nodes.forEach(n=>{n.h=Math.max(n.v?3:9,(n.v||0)*sc)});
  const tall=c=>nodes.filter(n=>n.col===c).reduce((s,n)=>s+n.h+gap,0)-gap,H=top+Math.max(...cols.map(tall))+12;
  cols.forEach((c,i)=>{let y=top+(opt.centre===false?0:(H-12-top-tall(c))/2);
    nodes.filter(n=>n.col===c).forEach(n=>{n.x=cols.length<2?0:i*(W-nw)/(cols.length-1);n.i=i;n.y=y;n.o=0;n.p=0;y+=n.h+gap})});
  const s=el("svg",{viewBox:`0 0 ${W} ${H}`,role:"group","aria-label":opt.name||""},host);
  links.forEach(l=>{const a=N.get(l.a),b=N.get(l.b);
    if(l.dash){const y1=a.y+a.h/2,y2=b.y+b.h/2,same=a.col===b.col,x1=a.x+nw,x2=same?b.x+nw:b.x,m=same?x1+46:(x1+x2)/2;
      const d=`M${x1},${y1}C${m},${y1} ${m},${y2} ${x2},${y2}`,g=el("g",{},s);
      el("path",{class:"gasline",d,style:`stroke:${l.c};stroke-width:2`},g);el("path",{d,fill:"none",stroke:"transparent","stroke-width":14},g);hov(g,l.tip)}
    else{const h=Math.max(1.5,(l.v||0)*sc);band(s,a.x+nw,a.y+a.o,h,b.x,b.y+b.p,h,l.c,l.tip);a.o+=h;b.p+=h}});
  nodes.forEach(n=>{const g=el("g",n.addr?{class:"walbtn",tabindex:0,role:"button","data-addr":n.addr}:{},s);
    if(n.addr)el("title",{},g).textContent=n.addr;
    el("rect",{x:n.x,y:n.y,width:nw,height:n.h,rx:2,fill:n.c},g);
    const end=n.i===cols.length-1&&cols.length>1,midc=n.i&&!end,x=end?W:midc?n.x+nw/2:n.x,an=end?"end":midc?"middle":"start";
    el("text",{class:"tn",x,y:n.y-19,"text-anchor":an},g).textContent=n.name;
    el("text",{x,y:n.y-6,"text-anchor":an},g).textContent=n.sub||""});
  return s;
}
document.addEventListener("keydown",e=>{const t=e.target;if((e.key==="Enter"||e.key===" ")&&t.matches&&t.matches("g.walbtn")){e.preventDefault();openWallet(t.dataset.addr)}});

/* ---- Bitkub in and out over the chosen range ---- */
function gExchange(){
  const days=(RANGES.find(r=>r[0]===EXRANGE)||[])[1]||7,f=((D.exchange||{}).flow||[]).slice(-days).filter(r=>r.covered!==false);
  const i=f.reduce((s,r)=>s+(+r.in||0),0),o=f.reduce((s,r)=>s+(+r.out||0),0),it=f.reduce((s,r)=>s+(+r.in_tx||0),0),ot=f.reduce((s,r)=>s+(+r.out_tx||0),0),box=$("#g-ex");
  if(!i&&!o){box.innerHTML="";return}
  const txs=n=>fmt(n)+" "+T("th_txn").toLowerCase();
  net(box,[{id:"i",col:0,name:T("x_from"),sub:big(i)+" KUB",c:"var(--up)",v:i},{id:"b",col:1,name:"Bitkub",sub:big((D.exchange||{}).balance||0)+" KUB",c:"var(--accent)",v:Math.max(i,o)},{id:"o",col:2,name:T("x_to"),sub:big(o)+" KUB",c:"var(--down)",v:o}],
    [{a:"i",b:"b",v:i,c:"var(--up)",tip:`<b>${T("ex_in")}</b><br>${fmt(i)} KUB<br>${txs(it)}`},{a:"b",b:"o",v:o,c:"var(--down)",tip:`<b>${T("ex_out")}</b><br>${fmt(o)} KUB<br>${txs(ot)}`}],{tall:110,name:T("h_ex")});
}

/* ---- links between wallets ---- */
let LK=null;
const LKIND={dep:["lk_same","var(--warn)"],gas:["lk_gas","var(--alt)"],dir:["lk_dir","var(--accent)"]};
const node=id=>LK&&LK.map.get(id);
const nameOf=id=>{const n=node(id);return (n&&label(n.tag))||tiny(id)};
function setLinks(j){
  j.map=new Map(j.nodes.map(n=>[n.id,n]));j.rel=new Map();
  const add=(a,b,k,via)=>{if(a===b)return;[[a,b],[b,a]].forEach(([x,y])=>{const m=j.rel.get(x)||new Map(),e=m.get(y)||{k:new Set(),via:new Set()};e.k.add(k);if(via)e.via.add(via);m.set(y,e);j.rel.set(x,m)})};
  const plain=id=>(j.map.get(id)||{}).kind==="wallet",pay=new Map();
  j.edges.forEach(e=>{
    if(e.k==="gas"||e.k==="dir")add(e.a,e.b,e.k);
    // An exchange or service pays into many people's accounts, so sharing one with it links nobody.
    else if(e.k==="dep"&&plain(e.a))pay.set(e.b,(pay.get(e.b)||[]).concat(e.a))});
  pay.forEach((ws,acct)=>ws.forEach((a,i)=>ws.slice(i+1).forEach(b=>add(a,b,"dep",acct))));
  LK=j;
}
const why=e=>[...e.k].map(k=>T(LKIND[k][0])).join(" · ");
/* The links of one wallet, as buttons that open the other one. */
function relChips(addr){
  const m=LK&&LK.rel.get(addr);if(!m)return "";
  const all=[...m],show=all.slice(0,3);
  return `<div class="rel">`+show.map(([b,e])=>`<button type="button" class="walbtn relb" data-addr="${esc(b)}" title="${esc(b)}" style="--c:${LKIND[[...e.k][0]][1]}"><i></i>${esc(nameOf(b))} <span>${esc(why(e))}</span></button>`).join("")
    +(all.length>3?`<span class="more">${tpl("n_more",{n:all.length-3})}</span>`:"")+`</div>`;
}
function groups(){
  const seen=new Set(),out=[];
  LK.rel.forEach((_,start)=>{if(seen.has(start))return;const q=[start],g=[];seen.add(start);
    while(q.length){const x=q.pop();g.push(x);LK.rel.get(x).forEach((_,y)=>{if(!seen.has(y)){seen.add(y);q.push(y)}})}
    if(g.some(x=>node(x)&&(node(x).listed||node(x).anomaly)))out.push(g)});
  return out;
}
function gLinks(){
  const box=$("#g-links");if(!LK){box.innerHTML="";return}
  const gs=groups().map(ws=>{const S=new Set(ws),es=LK.edges.filter(e=>(e.k==="dep"&&S.has(e.a)&&LK.edges.some(f=>f.k==="dep"&&f.b===e.b&&f.a!==e.a&&S.has(f.a)))||((e.k==="gas"||e.k==="dir")&&S.has(e.a)&&S.has(e.b)));
    return {ws,es,kub:es.reduce((s,e)=>s+e.kub,0)}}).sort((a,b)=>b.kub-a.kub);
  box.innerHTML=`<div class="pnl" style="--c:var(--warn)"><h3>${T("lk_title")}</h3><p class="note">${T("lk_sub")}</p>`
    +(gs.length?`<ul class="legend">${Object.values(LKIND).map(([k,c])=>`<li><span class="sw box" style="background:${c}"></span>${T(k)}</li>`).join("")}</ul><div class="grps">${gs.map((g,i)=>`<div class="grp${g.ws.length>3?" wide":""}"><h4>${tpl("lk_grp",{n:i+1,w:g.ws.length})}</h4><div class="gnet"></div></div>`).join("")}</div>`:`<p class="note">${T("lk_none")}</p>`)
    +`<p class="note">${tpl("lk_cov",{a:fmt(LK.scanned),b:fmt(LK.people)})}</p>`
    +(gs.length?`<details class="nums"><summary>${T("lk_proof")}</summary><div class="tw"><table><thead><tr><th>${T("th_from")}</th><th>${T("th_to")}</th><th>${T("th_link")}</th><th class="n">${T("th_txn")}</th><th class="n">KUB</th><th class="n">${T("th_last")}</th><th></th></tr></thead><tbody>`
      +gs.flatMap(g=>g.es).map(e=>`<tr><td>${walLink(e.a,label((node(e.a)||{}).tag))}</td><td>${walLink(e.b,label((node(e.b)||{}).tag))}${e.k==="dep"?` <span class="tag">${T("lk_acct")}</span>`:""}</td><td>${T(LKIND[e.k][0])}</td><td class="n">${fmt(e.n)}</td><td class="n">${fmt(e.kub,e.kub<100?2:0)}</td><td class="n">${dmyt(e.ts)}</td><td class="n">${ext(SCAN.kub+"tx/"+e.tx,"tx ↗")}</td></tr>`).join("")
      +`</tbody></table></div></details>`:"")+`</div>`;
  box.querySelectorAll(".gnet").forEach((h,i)=>{const {ws,es}=gs[i],accts=[...new Set(es.filter(e=>e.k==="dep").map(e=>e.b))],pair=es.filter(e=>e.k!=="dep");
    // Senders stand left of the wallets they sent to, and Bitkub accounts at the far right.
    const lvl=new Map(ws.map(w=>[w,0]));for(let r=0;r<3;r++)pair.forEach(e=>{if(lvl.get(e.b)<=lvl.get(e.a)&&lvl.get(e.a)<3)lvl.set(e.b,lvl.get(e.a)+1)});
    const last=Math.max(...lvl.values())+1,sum=(f)=>es.filter(f).reduce((s,e)=>s+e.kub,0);
    const nodes=ws.map(w=>({id:w,col:lvl.get(w),name:nameOf(w),sub:sum(e=>e.a===w&&e.k==="dep")?big(sum(e=>e.a===w&&e.k==="dep"))+" KUB":"",c:node(w)&&(node(w).listed||node(w).anomaly)?"var(--accent)":"#7f8694",addr:w,v:sum(e=>e.a===w&&e.k==="dep")}))
      .sort((a,b)=>b.v-a.v).concat(accts.map(a=>({id:a,col:last,name:"Bitkub "+tiny(a),sub:big(sum(e=>e.b===a&&e.k==="dep"))+" KUB",c:"var(--warn)",addr:a,v:sum(e=>e.b===a&&e.k==="dep")})));
    net(h,nodes,es.map(e=>({a:e.a,b:e.b,v:e.kub,dash:e.k!=="dep",c:LKIND[e.k][1],tip:`<b>${T(LKIND[e.k][0])}</b><br>${esc(nameOf(e.a))} → ${esc(nameOf(e.b))}<br>${fmt(e.kub,e.kub<100?2:0)} KUB · ${fmt(e.n)} ${T("th_txn").toLowerCase()}<br>${dmyt(e.ts)}`})),{tall:120,name:tpl("lk_grp",{n:i+1,w:ws.length})})});
}
/* Lines down the side of a list, joining the rows whose wallets are linked. */
function gutter(list){
  const old=list.querySelector("svg.gut");if(old)old.remove();
  if(!LK)return;
  // Making room for the lines can wrap the rows, so it comes before measuring them.
  list.classList.add("linked");
  const rows=[...list.querySelectorAll(".rw")],at=new Map(rows.map(r=>[r.dataset.w,r.offsetTop+16])),done=new Set(),pairs=[];
  rows.forEach(r=>{const m=LK.rel.get(r.dataset.w);if(m)m.forEach((e,b)=>{const k=[r.dataset.w,b].sort().join();if(at.has(b)&&!done.has(k)){done.add(k);pairs.push([at.get(r.dataset.w),at.get(b),e,r.dataset.w,b])}})});
  list.classList.toggle("linked",pairs.length>0);
  if(!pairs.length)return;
  const H=list.offsetHeight,s=el("svg",{class:"gut",viewBox:`0 0 30 ${H}`,width:30,height:H},list);
  pairs.sort((a,b)=>Math.abs(a[1]-a[0])-Math.abs(b[1]-b[0])).forEach(([a,b,e,x,y],i)=>{const out=Math.max(3,20-i*5%18),d=`M28,${a}H${out+5}Q${out},${a} ${out},${a+(b>a?5:-5)}V${b-(b>a?5:-5)}Q${out},${b} ${out+5},${b}H28`,c=LKIND[[...e.k][0]][1],g=el("g",{},s);
    el("path",{class:"gasline",d,style:`stroke:${c};stroke-width:2`},g);el("path",{d,fill:"none",stroke:"transparent","stroke-width":12},g);
    [a,b].forEach(q=>el("circle",{cx:27,cy:q,r:3,fill:c},g));hov(g,`<b>${why(e)}</b><br>${esc(nameOf(x))} ↔ ${esc(nameOf(y))}`)});
}
/* Pointing at a row lights up the rows it is linked to. */
document.addEventListener("pointerover",e=>{const r=e.target.closest&&e.target.closest(".rw[data-w]");
  document.querySelectorAll(".rw.near").forEach(n=>n.classList.remove("near"));
  const m=r&&LK&&LK.rel.get(r.dataset.w);if(m)r.parentNode.querySelectorAll(".rw").forEach(n=>{if(m.has(n.dataset.w))n.classList.add("near")})});

/* One row per wallet: what moved toward selling on the left, toward holding on the right. */
function wings(r,m,parts){
  const side=(cls,ps)=>`<div class="${cls}"><span class="mono">${ps.some(p=>p[0]>0)?big(ps.reduce((s,p)=>s+p[0],0)):""}</span><div class="bar">${ps.filter(p=>p[0]>0).map(([v,c,k])=>`<i style="width:${(v/m*100).toFixed(2)}%;background:${c}" title="${esc(T(k)+" "+fmt(v))}"></i>`).join("")}</div></div>`;
  return `<div class="wing">${side("wl",parts[0])}${side("wr",parts[1])}</div>`;
}
const SELLC="#ef5350",SELL2="#a63a3a",BUYC="#26a69a",BUY2="#1b6f67";
const keyRow=ks=>`<ul class="legend">${ks.map(([k,c])=>`<li><span class="sw box" style="background:${c}"></span>${T(k)}</li>`).join("")}</ul>`;
function gWallets(){
  const box=$("#g-wal"),rows=((W&&W.wallets)||[]).slice(0,15);if(!rows.length){box.innerHTML="";return}
  const m=Math.max(1,...rows.flatMap(r=>[r.in+r.sell,r.out+r.buy]));
  box.innerHTML=keyRow([["th_wdep",SELL2],["th_dsell",SELLC],["th_dbuy",BUYC],["th_wout",BUY2]])+`<div class="rows">`+rows.map(r=>{const fresh=!r.first||Date.now()-Date.parse(r.first)<7*864e5;
    return `<div class="rw" data-w="${esc(r.addr)}"><div class="who">${walLink(r.addr,label(r.tag)||tiny(r.addr))}${r.service?` <span class="tag">${T("wal_svc")}</span>`:""}${fresh?` <span class="tag">${T("wal_new")}</span>`:""}<small>${T("th_last")} ${bkk(r.last)}</small></div>${wings(r,m,[[[r.sell,SELLC,"th_dsell"],[r.in,SELL2,"th_wdep"]],[[r.buy,BUYC,"th_dbuy"],[r.out,BUY2,"th_wout"]]])}${relChips(r.addr)}</div>`}).join("")+`</div><p class="note">${T("bar_note")}</p>`;
  gutter(box.querySelector(".rows"));
}
function gTraders(){
  const box=$("#g-dext"),rows=((W&&W.traders)||[]).slice(0,15);if(!rows.length){box.innerHTML="";return}
  const m=Math.max(1,...rows.flatMap(r=>[r.sell,r.buy]));
  box.innerHTML=keyRow([["th_dsell",SELLC],["th_dbuy",BUYC]])+`<div class="rows">`+rows.map(r=>`<div class="rw" data-w="${esc(r.addr)}"><div class="who">${walLink(r.addr,label(r.tag)||tiny(r.addr))} <span class="chip mid">${pattern(r)}</span><small>${fmt(r.txs)} ${T("th_txn").toLowerCase()} · ${esc(r.venues.join(", "))}</small></div>${wings(r,m,[[[r.sell,SELLC,"th_dsell"]],[[r.buy,BUYC,"th_dbuy"]]])}${relChips(r.addr)}</div>`).join("")+`</div><p class="note">${T("bar_note")}</p>`;
  gutter(box.querySelector(".rows"));
}

/* ---- unusual transfers: wallet -> its Bitkub account -> Bitkub -> wallet ---- */
function gAnomaly(){
  const box=$("#g-anomaly"),all=D.anomalies||[];if(!all.length){box.innerHTML="";return}
  const hot=r=>/bitkub/i.test(label(r.label)||""),sum=new Map(),other=all.filter(r=>!hot(r));
  // The same transfer can stand out for both ends; it is drawn once, from the outside address.
  other.forEach(r=>{const k=r.direction+r.addr,g=sum.get(k)||{addr:r.addr,dir:r.direction,v:0,n:0,z:0,ts:r.ts,label:r.label};g.v+=r.value;g.n++;g.z=Math.max(g.z,r.z);if(r.ts>g.ts)g.ts=r.ts;sum.set(k,g)});
  const top=[...sum.values()].sort((a,b)=>b.v-a.v),ins=top.filter(g=>g.dir==="exchange_in").slice(0,7),outs=top.filter(g=>g.dir!=="exchange_in").slice(0,5);
  const wide=boxW("#g-anomaly")>=700,nodes=[],links=[],have=new Set(),txt=g=>`${big(g.v)} KUB · ${bkk(g.ts)}`;
  const tipOf=g=>`<b>${esc(nameOf(g.addr))}</b><br>${fmt(g.v)} KUB · ${fmt(g.n)} ${T("th_txn").toLowerCase()}<br>${T("th_z")} ${g.z.toFixed(2)}<br>${bkk(g.ts)}`;
  ins.forEach(g=>{nodes.push({id:g.addr,col:1,name:nameOf(g.addr),sub:wide?txt(g):big(g.v)+" KUB",c:"var(--up)",addr:g.addr,v:g.v});links.push({a:g.addr,b:"bk",v:g.v,c:"var(--up)",tip:tipOf(g)});
    if(LK)LK.edges.filter(e=>e.k==="dep"&&e.b===g.addr).sort((a,b)=>b.kub-a.kub).slice(0,3).forEach(e=>{
      if(!have.has(e.a)){have.add(e.a);const n=node(e.a)||{};nodes.push({id:e.a,col:0,name:nameOf(e.a),sub:n.kind==="service"?T("wal_svc"):"",c:n.kind==="service"?"#7f8694":"var(--accent)",addr:e.a})}
      links.push({a:e.a,b:g.addr,dash:true,c:(node(e.a)||{}).kind==="service"?"#7f8694":"var(--warn)",tip:`<b>${T("an_paid")}</b><br>${esc(nameOf(e.a))} → ${esc(nameOf(g.addr))}<br>${fmt(e.kub)} KUB · ${fmt(e.n)} ${T("th_txn").toLowerCase()}`})})});
  nodes.push({id:"bk",col:2,name:"Bitkub",sub:"",c:"var(--accent)",v:Math.max(ins.reduce((s,g)=>s+g.v,0),outs.reduce((s,g)=>s+g.v,0))});
  outs.forEach(g=>{nodes.push({id:"o"+g.addr,col:3,name:nameOf(g.addr),sub:wide?txt(g):big(g.v)+" KUB",c:"var(--down)",addr:g.addr,v:g.v});links.push({a:"bk",b:"o"+g.addr,v:g.v,c:"var(--down)",tip:tipOf(g)})});
  box.innerHTML=`<ul class="legend"><li><span class="sw box" style="background:var(--up)"></span>${T("ex_in")}</li><li><span class="sw box" style="background:var(--down)"></span>${T("ex_out")}</li><li><span class="sw dash"></span>${T("an_paid")}</li></ul><div class="scroll"><div class="anet"></div></div><p class="note">${T("an_note")}</p>`;
  net(box.querySelector(".anet"),nodes,links,{tall:150,name:T("h_anomaly")});
}

/* ---- large fills on the order book ---- */
function gWhale(){
  const rows=D.whaleTrades||[],box=$("#g-whale");if(!rows.length){box.innerHTML="";return}
  const buy=rows.filter(r=>r.side==="BUY"),sell=rows.filter(r=>r.side!=="BUY"),S=a=>a.reduce((s,r)=>s+r.amount,0),b=S(buy),q=S(sell);
  box.innerHTML=`<div class="tug"><span style="color:var(--down)">SELL <b class="mono">${big(q)}</b></span><div class="track two2"><i style="width:${(q/(b+q)*100).toFixed(1)}%;background:var(--down)"></i><i style="width:${(b/(b+q)*100).toFixed(1)}%;background:var(--up)"></i></div><span style="color:var(--up)"><b class="mono">${big(b)}</b> BUY</span></div><div id="c-whale"></div><p class="note">${T("wh_anon")}</p>`;
  const w=boxW("#c-whale"),H=250,Lx=48,R=22,Tp=22,B=30,s=mk("#c-whale",w,H),ts=rows.map(r=>Date.parse(r.ts)),t0=Math.min(...ts),t1=Math.max(...ts),ps=rows.map(r=>r.rate),pad=(Math.max(...ps)-Math.min(...ps))*.12||.1,p0=Math.min(...ps)-pad,p1=Math.max(...ps)+pad,am=Math.max(...rows.map(r=>r.amount));
  const x=t=>t1===t0?(Lx+w-R)/2:Lx+14+(t-t0)/(t1-t0)*(w-Lx-R-28),y=p=>H-B-(p-p0)/(p1-p0)*(H-B-Tp);
  [p0+pad,(p0+p1)/2,p1-pad].forEach(p=>{el("line",{class:"gl",x1:Lx,x2:w-R,y1:y(p),y2:y(p)},s);el("text",{class:"tick",x:Lx-7,y:y(p)+4,"text-anchor":"end"},s).textContent="฿"+p.toFixed(2)});
  [[t0,"start",Lx],[t1,"end",w-R]].forEach(([t,a,X])=>el("text",{class:"tick",x:X,y:H-8,"text-anchor":a},s).textContent=bkk(t));
  rows.slice().sort((a,b)=>b.amount-a.amount).forEach(r=>{const c=r.side==="BUY"?"var(--up)":"var(--down)";
    hov(el("circle",{cx:x(Date.parse(r.ts)),cy:y(r.rate),r:Math.sqrt(r.amount/am)*(w<500?15:22),fill:c,"fill-opacity":.42,stroke:c,"stroke-width":1.5},s),`<b>${r.side} ${fmt(r.amount)} KUB</b><br>฿${r.rate.toFixed(2)}<br>${bkk(r.ts)}`)});
}

/* ---- swing alerts ---- */
function gAlerts(){
  const box=$("#g-alert"),rows=(W&&W.alerts)||[],b=((W&&W.alertStats)||{}).backtest;if(!rows.length){box.innerHTML="";return}
  const m=Math.max(1,...rows.map(r=>Math.abs(r.net)));
  const dots=b&&b.n&&b.n<=200?`<div class="dots" role="img" aria-label="${b.hit}/${b.n}">${Array.from({length:b.n},(_,i)=>`<i class="${i<b.hit?"on":""}"></i>`).join("")}<b class="mono">${b.hit} / ${b.n}</b></div>`:"";
  box.innerHTML=dots+keyRow([["al_sold",SELLC],["al_bought",BUYC]])+`<div class="rows">`+rows.map(r=>`<div class="rw"><div class="who"><span class="mono">${bkk(r.ts)}</span> <span class="tag">${T(r.live?"al_live":"al_bt")}</span>${r.graded?`<span class="chip ${r.hit?"up":"mid"}">${r.hit?"✓ ":""}${T("th_range")} ${(+r.range).toFixed(2)}%</span>`:`<span class="chip mid">${T("al_wait")}</span>`}</div>${wings(r,m,[[[r.net>0?r.net:0,SELLC,"al_sold"]],[[r.net<0?-r.net:0,BUYC,"al_bought"]]])}</div>`).join("")+`</div>`;
}

/* ---- months ---- */
function gDigest(){
  const box=$("#g-digest"),ohlc=D.dailyOhlc||[];if(!ohlc.length){box.innerHTML="";return}
  const P=new Map(),F=new Map();
  ohlc.forEach(r=>{const k=monthKey(r[0]),p=P.get(k);p?(p.c=+r[4],p.h=Math.max(p.h,+r[2]),p.l=Math.min(p.l,+r[3])):P.set(k,{o:+r[1],c:+r[4],h:+r[2],l:+r[3]})});
  ((D.exchange||{}).flow||[]).forEach(r=>{if(r.covered===false||DIGEST_OUTLIER_DAYS.has(r.day))return;const k=monthKey(r.day);F.set(k,(F.get(k)||0)+(r.net||0))});
  const ks=[...P.keys()].sort();box.innerHTML=`<div class="pnl" style="--c:var(--accent)"><h3>${T("th_price")}</h3><div id="c-dig1"></div><h3 style="margin-top:16px">${T("th_flow")}</h3>${keyRow([["ex_in","var(--up)"],["ex_out","var(--down)"]])}<div id="c-dig2"></div></div>`;
  const w=boxW("#c-dig1"),Lx=46,sl=(w-Lx-4)/ks.length,bw=Math.min(26,sl*.6),cx=i=>Lx+sl*i+sl/2,ev=Math.ceil(58/sl);
  const a=mk("#c-dig1",w,190),hi=Math.max(...[...P.values()].map(p=>p.h)),lo=Math.min(...[...P.values()].map(p=>p.l)),y=v=>170-(v-lo)/(hi-lo)*155;
  [lo,(lo+hi)/2,hi].forEach(g=>{el("line",{class:"gl",x1:Lx,x2:w,y1:y(g),y2:y(g)},a);el("text",{class:"tick",x:Lx-7,y:y(g)+4,"text-anchor":"end"},a).textContent="฿"+g.toFixed(0)});
  ks.forEach((k,i)=>{const p=P.get(k),c=p.c>=p.o?"var(--up)":"var(--down)";el("line",{x1:cx(i),x2:cx(i),y1:y(p.h),y2:y(p.l),stroke:c,"stroke-width":1.5},a);
    el("rect",{x:cx(i)-bw/2,y:y(Math.max(p.o,p.c)),width:bw,height:Math.max(2,Math.abs(y(p.o)-y(p.c))),rx:2,fill:c},a);
    hov(el("rect",{class:"hit",x:cx(i)-sl/2,y:0,width:sl,height:180},a),`<b>${monthLabel(k)}</b><br>฿${p.o.toFixed(2)} → ฿${p.c.toFixed(2)}<br>${signed((p.c/p.o-1)*100)}`)});
  const s=mk("#c-dig2",w,170),mx=Math.max(1,...ks.map(k=>Math.abs(F.get(k)||0))),z=v=>75-v/mx*66;
  el("line",{class:"ax",x1:Lx,x2:w,y1:75,y2:75},s);[mx,-mx].forEach(g=>el("text",{class:"tick",x:Lx-7,y:z(g)+4,"text-anchor":"end"},s).textContent=big(Math.abs(g)));
  ks.forEach((k,i)=>{const v=F.get(k);if(v!=null){const inn=-v;el("rect",{x:cx(i)-bw/2,y:inn>=0?z(inn):75,width:bw,height:Math.max(1.5,Math.abs(z(inn)-75)),rx:2,fill:inn>=0?"var(--up)":"var(--down)"},s)}
    if((ks.length-1-i)%ev===0)el("text",{class:"tick",x:cx(i),y:163,"text-anchor":"middle"},s).textContent=monthLabel(k);
    hov(el("rect",{class:"hit",x:cx(i)-sl/2,y:0,width:sl,height:150},s),`<b>${monthLabel(k)}</b><br>${v==null?"—":T(v<0?"ex_in":"ex_out")+" "+fmt(Math.abs(v))+" KUB"}`)});
}

/* ---- who holds it ---- */
function gTreasury(){
  const C={stake:"var(--up)",fund:"var(--accent)",cex_cold:"var(--warn)",cex_hot:"var(--warn)",reserve:"#e07b39"},m=new Map();
  (D.treasury||[]).forEach(t=>{const k=(label(t.label)||T("th_wallet")).replace(/\s*#\d+\s*$/,"").replace(/\s*\((?:cold|hot)[^)]*\)\s*$/i,"").trim(),g=m.get(k)||{k,v:0,n:0,c:C[t.cat]||"#7f8694"};g.v+=t.kub;g.n++;m.set(k,g)});
  const rows=[...m.values()].filter(r=>r.v>=1).sort((a,b)=>b.v-a.v).slice(0,10),mx=Math.max(1,...rows.map(r=>r.v));
  $("#g-treas").innerHTML=rows.length?`<div class="hold">${rows.map(r=>`<div class="h"><span>${esc(r.k)}${r.n>1?` <span class="tag">×${r.n}</span>`:""}</span><div class="track" style="--c:${r.c}"><i style="width:${(r.v/mx*100).toFixed(1)}%"></i></div><span class="mono">${fmt(r.v)}</span></div>`).join("")}</div>`:"";
}

/* ---- collectors ---- */
function gHealth(){
  $("#g-health").innerHTML=`<div class="jobs">${(D.health||[]).map(r=>{const ok=r.runs?(r.runs-r.failed)/r.runs*100:0;return `<div class="job" style="--c:${r.failed?(ok<90?"var(--down)":"var(--warn)"):"var(--up)"}"><span>${esc(r.job)}</span><div class="track"><i style="width:${ok.toFixed(1)}%"></i></div><small class="mono">${fmt(r.runs-r.failed)} / ${fmt(r.runs)}</small></div>`}).join("")}</div>`;
}
function drawLinked(){gLinks();gWallets();gTraders();gAnomaly()}
let RW=innerWidth,RT;
addEventListener("resize",()=>{if(innerWidth===RW)return;RW=innerWidth;clearTimeout(RT);RT=setTimeout(render,200)});
