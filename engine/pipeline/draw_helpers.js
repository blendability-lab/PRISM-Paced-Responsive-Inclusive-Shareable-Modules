

/* ---------- extra helpers for this lesson ---------- */
function wrap(s,maxc){const w=String(s).split(/\s+/),L=[];let c='';for(const x of w){if(c&&(c+' '+x).length>maxc){L.push(c);c=x;}else c=c?c+' '+x:x;}if(c)L.push(c);return L;}
const txw=(x,y,s,z,maxc,o={})=>wrap(s,maxc).map((l,i)=>tx(x,y+i*z*1.22,l,z,o)).join('');
const pageTitle=(s,d,col=INK)=>an('fu',d,tx(800,84,s,52,{a:'middle',w:'bold',f:col}));
function bubble(x,y,w,h,lines,tail,z=28){
  return S(`M${tail[0]} ${tail[1]}L${tail[2]} ${tail[3]}L${tail[4]} ${tail[5]}`,{f:BG,w:5})+box(x,y,w,h,{f:BG,w:5})+lines.map((l,i)=>tx(x+w/2,y+48+i*z*1.25,l,z,{a:'middle',w:'bold'})).join('');
}
function cloud(cx,cy,rx,ry,o={}){
  let d='';const n=10;
  for(let i=0;i<n;i++){const a0=i/n*6.2832,a1=(i+1)/n*6.2832,am=(a0+a1)/2;
    const p0=[cx+rx*Math.cos(a0),cy+ry*Math.sin(a0)],p1=[cx+rx*Math.cos(a1),cy+ry*Math.sin(a1)],pm=[cx+rx*1.25*Math.cos(am),cy+ry*1.25*Math.sin(am)];
    d+=(i?'':`M${f1(p0[0])} ${f1(p0[1])}`)+`Q${f1(pm[0])} ${f1(pm[1])} ${f1(p1[0])} ${f1(p1[1])}`;}
  return S(d+'Z',{f:o.f||BG,s:o.s||INK,w:o.w||5});
}

/* a stick figure with signature features: beard, hair, wig, glasses */
function fig(x,kind,o={}){
  const s=o.s||1.2,ft=o.foot||700,cy=ft-220*s,r=32*s,sh=cy+r+24*s,hip=ft-82*s,aL=o.aL||[-44,62],aR=o.aR||[44,62];
  let g=S(seg(x,cy+r,x,hip,2)+seg(x,hip,x-32*s,ft,2)+seg(x,hip,x+32*s,ft,2)+seg(x,sh,x+aL[0]*s,sh+aL[1]*s,2)+seg(x,sh,x+aR[0]*s,sh+aR[1]*s,2),{w:7});
  const robe=()=>S(`M${f1(x-30*s)} ${f1(sh-6*s)}L${f1(x+34*s)} ${f1(hip+30*s)}L${f1(x-38*s)} ${f1(hip+40*s)}Z`,{f:SURF,w:4});
  if(kind==='plato'||kind==='aristotle')g=robe()+g;
  if(kind==='watson')g+=S(`M${f1(x)} ${f1(sh)}l${f1(-8*s)} ${f1(14*s)}l${f1(8*s)} ${f1(40*s)}l${f1(8*s)} ${f1(-40*s)}Z`,{f:B1,s:B1,w:3});
  /* hair behind the head */
  if(kind==='descartes')g+=S(`M${f1(x-r*1.05)} ${f1(cy-r*.2)}Q${f1(x-r*1.4)} ${f1(cy+r*.9)} ${f1(x-r*1.1)} ${f1(cy+r*1.5)}M${f1(x+r*1.05)} ${f1(cy-r*.2)}Q${f1(x+r*1.4)} ${f1(cy+r*.9)} ${f1(x+r*1.1)} ${f1(cy+r*1.5)}`,{w:9});
  if(kind==='locke')g+=[0,1,2,3].map(i=>circ(x-r*1.05,cy-r*.3+i*r*.5,r*.26,{w:4,single:1})+circ(x+r*1.05,cy-r*.3+i*r*.5,r*.26,{w:4,single:1})).join('');
  if(kind==='hume')g+=[0,1].map(i=>circ(x-r*1.05,cy+i*r*.5,r*.28,{f:BG,w:4,single:1})+circ(x+r*1.05,cy+i*r*.5,r*.28,{f:BG,w:4,single:1})).join('')+S(`M${f1(x+r*.9)} ${f1(cy+r*.2)}l${f1(r*.6)} ${f1(r*.5)}`,{w:6});
  g+=circ(x,cy,r,{f:BG,w:6,single:1});
  /* eyes */
  if(o.closed)g+=S(`M${f1(x-17*s)} ${f1(cy-6*s)}q${f1(6*s)} ${f1(5*s)} ${f1(12*s)} 0M${f1(x+5*s)} ${f1(cy-6*s)}q${f1(6*s)} ${f1(5*s)} ${f1(12*s)} 0`,{w:3});
  else g+=`<circle cx="${f1(x-11*s)}" cy="${f1(cy-6*s)}" r="${f1(3.6*s)}" style="fill:${INK}"/><circle cx="${f1(x+11*s)}" cy="${f1(cy-6*s)}" r="${f1(3.6*s)}" style="fill:${INK}"/>`;
  const my=cy+12*s;
  const beard=(len,fill)=>{let d=`M${f1(x-r*.85)} ${f1(cy+r*.2)}`;const n=6;
    for(let i=0;i<=n;i++){const t=i/n,bx=x-r*.85+t*r*1.7,by=cy+r*.2+Math.sin(t*3.1416)*r*len;d+=`Q${f1(bx-r*.12)} ${f1(by+r*.25)} ${f1(bx)} ${f1(by)}`;}
    return S(d+'Z',{f:fill||SURF,w:4});};
  if(kind==='plato')g+=beard(2.3);
  else if(kind==='aristotle')g+=beard(1.3);
  else if(kind==='james')g+=beard(1.6);
  else if(kind==='pavlov')g+=beard(1.9,BG)+S(`M${f1(x-r*.7)} ${f1(cy-r*.75)}q${f1(r*.7)} ${f1(-r*.35)} ${f1(r*1.4)} 0`,{w:4,s:SOFT});
  else g+=S(`M${f1(x-12*s)} ${f1(my)}Q${x} ${f1(my+(o.frown?-9:o.flat?0:10)*s)} ${f1(x+12*s)} ${f1(my)}`,{w:4});
  if(kind==='descartes'||kind==='thorndike')g+=S(`M${f1(x-14*s)} ${f1(my-4*s)}q${f1(7*s)} ${f1(-6*s)} ${f1(14*s)} 0q${f1(7*s)} ${f1(-6*s)} ${f1(14*s)} 0`,{w:4});
  /* hair on top */
  if(kind==='descartes'||kind==='locke')g+=S(`M${f1(x-r*1.02)} ${f1(cy-r*.15)}Q${f1(x-r*.6)} ${f1(cy-r*1.25)} ${f1(x)} ${f1(cy-r*1.05)}Q${f1(x+r*.6)} ${f1(cy-r*1.25)} ${f1(x+r*1.02)} ${f1(cy-r*.15)}`,{w:8});
  if(kind==='thorndike')g+=S(`M${f1(x-r*.95)} ${f1(cy-r*.4)}Q${f1(x-r*.5)} ${f1(cy-r*1.15)} ${f1(x-r*.2)} ${f1(cy-r*1.0)}M${f1(x-r*.1)} ${f1(cy-r*1.02)}Q${f1(x+r*.6)} ${f1(cy-r*1.2)} ${f1(x+r*.98)} ${f1(cy-r*.35)}`,{w:7});
  if(kind==='watson')g+=S(`M${f1(x-r*.98)} ${f1(cy-r*.3)}Q${f1(x-r*.3)} ${f1(cy-r*1.35)} ${f1(x+r*.98)} ${f1(cy-r*.4)}`,{w:10})+S(`M${f1(x-r*.4)} ${f1(cy-r*.85)}l${f1(r*.9)} ${f1(r*.1)}`,{w:3,s:SOFT});
  if(kind==='hume')g+=S(`M${f1(x-r*1.0)} ${f1(cy-r*.3)}Q${f1(x)} ${f1(cy-r*1.4)} ${f1(x+r*1.0)} ${f1(cy-r*.3)}`,{w:8});
  if(kind==='skinner'){
    g+=circ(x-11*s,cy-6*s,10*s,{w:3.5,single:1})+circ(x+11*s,cy-6*s,10*s,{w:3.5,single:1})+S(`M${f1(x-2*s)} ${f1(cy-7*s)}h${f1(4*s)}M${f1(x-21*s)} ${f1(cy-8*s)}l${f1(-10*s)} ${f1(-3*s)}M${f1(x+21*s)} ${f1(cy-8*s)}l${f1(10*s)} ${f1(-3*s)}`,{w:3.5});
    g+=S(`M${f1(x-r*.98)} ${f1(cy-r*.25)}q${f1(r*.1)} ${f1(-r*.5)} ${f1(r*.4)} ${f1(-r*.65)}M${f1(x+r*.98)} ${f1(cy-r*.25)}q${f1(-r*.1)} ${f1(-r*.5)} ${f1(-r*.4)} ${f1(-r*.65)}`,{w:7});
  }
  if(o.label)g+=tx(x,ft+44,o.label,28,{a:'middle',w:'bold',f:B1});
  return g;
}

/* ---------- lesson helpers: the three-part strip ---------- */
const HEAD=['What controls it','Response','Consequence'];
function strip3(A,cells,o={}){
  const y=o.y||150,h=o.h||300;
  return cells.map(([inner,d],i)=>{const x=80+i*500;
    return an('fu',d,box(x,y,440,h,{f:BG,s:i===0?B3:B1,w:5})+tx(x+220,y+44,HEAD[i],28,{a:'middle',w:'bold',f:i===0?B3:B1})+inner(x,y))
      +(i<2?an('fd',d+.3,arrow(d+.3,x+452,y+h/2,x+488,y+h/2,INK,6)):'');}).join('');
}
const say_=(cx,cy,t,z=34,w)=>{w=w||Math.max(150,t.length*z*.58+50);return box(cx-w/2,cy-40,w,72,{f:BG,w:4})+S(`M${cx-20} ${cy+32}l-14 26l34-26`,{f:BG,w:4})+tx(cx,cy+10,t,z,{a:'middle',w:'bold'});};
const card=(x,y,w,h,t,z=28,o={})=>box(x,y,w,h,{f:o.f||BG,s:o.s||B1,w:4})+txw(x+w/2,y+h/2+z*.35-(wrap(t,o.mc||22).length-1)*z*.61,t,z,o.mc||22,{a:'middle',w:'bold',f:o.c||(o.f===B1?ON:B1)});
const note_=(s,d,y=860,col=B1)=>an('fu',d,tx(800,y,s,32,{a:'middle',w:'bold',f:col}));

/* ---------- Module D helpers: graphs, stars ---------- */
const dash=(d,col='var(--soft)',w=4,da='14 10')=>`<path d="${d}" style="fill:none;stroke:${col};stroke-width:${w};stroke-dasharray:${da}"/>`;
function axes(x0,y0,x1,y1,yl='Requests per day'){return S(`M${x0} ${y0}V${y1}H${x1}`,{w:5})+tx(x0-20,(y0+y1)/2,yl,22,{a:'middle',w:'bold',f:SOFT}).replace('<text ',`<text transform="rotate(-90 ${x0-20} ${(y0+y1)/2})" `)+tx((x0+x1)/2,y1+44,'Days',22,{a:'middle',w:'bold',f:SOFT});}
function mark(x,y,k){ /* k: 0 circle (baseline), 1 square (teaching), 2 diamond (probe) */
  if(k===1)return `<rect x="${x-11}" y="${y-11}" width="22" height="22" style="fill:${B3};stroke:${INK};stroke-width:3"/>`;
  if(k===2)return `<path d="M${x} ${y-15}L${x+15} ${y}L${x} ${y+15}L${x-15} ${y}Z" style="fill:${BG};stroke:${B1};stroke-width:5"/>`;
  return `<circle cx="${x}" cy="${y}" r="12" style="fill:${B1};stroke:${INK};stroke-width:3"/>`;}
function series(A,c,o,pts,k){ /* pts [[x,y]...], drawn in one after another */
  return pts.map(([x,y],i)=>an('pop',A(c,o+i*.25),mark(x,y,k)+(i?`<path d="M${pts[i-1][0]} ${pts[i-1][1]}L${x} ${y}" style="fill:none;stroke:${k===1?B3:B1};stroke-width:3"/>`:''))).join('');}
const phase=(x,y0,y1,label,col=INK)=>dash(`M${x} ${y0}V${y1}`,INK,4,'10 8')+(label?tx(x+14,y0+22,label,24,{w:'bold',f:col}):'');
function star(cx,cy,r,f=B3){let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,m=i%2?r*.45:r;d+=(i?'L':'M')+f1(cx+m*Math.cos(a))+' '+f1(cy+m*Math.sin(a));}return `<path d="${d}Z" style="fill:${f};stroke:${INK};stroke-width:3"/>`;}
const qbox=(x,y,w,t,z=24,col=B1)=>box(x,y,w,64,{f:BG,s:col,w:4})+tx(x+24,y+42,t,z,{w:'bold'});
const legend=(x,y)=>mark(x,y,0)+tx(x+24,y+8,'baseline',20,{})+mark(x+150,y,1)+tx(x+174,y+8,'teaching',20,{})+mark(x+300,y,2)+tx(x+324,y+8,'probe',20,{});
const yv=v=>600-v*70,ym=v=>540-v*60;


/* ---------- What punishment teaches: extra helpers ---------- */
const ylv=(v,y1=520,k=50)=>y1-v*k;
const chk=(x,y,t,z=26,col=B1)=>tx(x,y,'✓ '+t,z,{w:'bold',f:col});
const quote=(x,y,w,h,q,who,z=30,mc=40)=>box(x,y,w,h,{f:BG,s:B3,w:5})+txw(x+w/2,y+56,q,z,mc,{a:'middle',w:'bold',i:1})+tx(x+w-30,y+h-24,who,22,{a:'end',w:'bold',f:B3});
/* ---------- From marks to meaning: extra helpers ---------- */
function pie(cx,cy,r,fr,col){const a=-Math.PI/2+fr*2*Math.PI,x=cx+r*Math.cos(a),y=cy+r*Math.sin(a),lg=fr>.5?1:0;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${SURF};stroke:${INK};stroke-width:4"/>`+`<path d="M${cx} ${cy}L${cx} ${cy-r}A${r} ${r} 0 ${lg} 1 ${f1(x)} ${f1(y)}Z" style="fill:${col};stroke:${INK};stroke-width:4"/>`;}
const rect=(x,y,w,h,col,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill:${col};stroke:${INK};stroke-width:3${o}"/>`;
const tally=(x,y,n)=>[...Array(n)].map((_,i)=>line(x+i*26,y,x+i*26,y+54,{w:6})).join('');
const TX=m=>140+m*66; /* timeline: minute -> x */
/* ---------- Counting and sampling: helpers ---------- */
const LV=[[2.5,1],[6.5,1],[9.5,1],[12.25,5]];
const ivP=i=>LV.some(([s,d])=>s<i+1&&s+d>i),ivW=i=>LV.some(([s,d])=>s<=i&&s+d>=i+1),ivM=i=>LV.some(([s,d])=>s<i+1&&s+d>i+1);
function tline(y,o={}){
  const ticks=[0,5,10,15,20].map(m=>S(`M${TX(m)} ${y-12}V${y+12}`,{w:4})+tx(TX(m),y+44,'1:'+String(m).padStart(2,'0'),22,{a:'middle',f:SOFT})).join('');
  return S(`M${TX(0)} ${y}H${TX(20)}`,{w:5})+ticks;
}
const leaves=(A,y,c,o0=0,col=B1,step=.5)=>LV.map(([s,d],i)=>an('pop',A(c,o0+i*step),rect(TX(s),y-46,d*66,40,i===3?B3:col))).join('');
function ivRow(A,y,c,fn,col=B1,step=.12){
  return [...Array(20)].map((_,i)=>rect(TX(i)+2,y,62,44,SURF)).join('')
    +[...Array(20)].map((_,i)=>fn(i)?an('pop',A(c,i*step),rect(TX(i)+2,y,62,44,col)+tx(TX(i)+33,y+32,'✓',24,{a:'middle',w:'bold',f:ON})):'').join('');
}
function gauge2(x,y,lbl,dir){ /* truth line with an arrow above or below */
  return S(`M${x} ${y}H${x+360}`,{w:5})+tx(x+180,y-14,'truth: 8 of 20',22,{a:'middle',w:'bold',f:SOFT})
    +arrow(0,x+180,y+(dir>0?60:-60)+ (dir>0?0:0),x+180,y+(dir>0?110:-110),dir>0?B3:B1,7)+tx(x+180,y+(dir>0?150:-130),lbl,28,{a:'middle',w:'bold',f:dir>0?B3:B1});
}
const eye=(x,y)=>S(`M${x-16} ${y}Q${x} ${y-14} ${x+16} ${y}Q${x} ${y+14} ${x-16} ${y}Z`,{w:3})+`<circle cx="${x}" cy="${y}" r="4" style="fill:${INK}"/>`;
function cardRF(x,y,s=1){return box(x,y,150*s,96*s,{f:BG,s:B1,w:4})+tx(x+75*s,y+40*s,'AYUDA',22*s,{a:'middle',w:'bold',f:B1})+tx(x+75*s,y+72*s,'HELP',22*s,{a:'middle',w:'bold',f:B1});}
/* ---------- What does the person choose: helpers ---------- */
const NM={lego:'Lego',draw:'drawing',dom:'dominoes',vid:'train video',stk:'stickers'};
function itm(k,x,y,s=1){ /* item icon centered on x,y, about 100*s wide */
  const r=(a,b,w,h,c)=>rect(f1(x+a*s),f1(y+b*s),f1(w*s),f1(h*s),c);
  if(k==='lego')return r(-44,-4,88,40,B1)+[0,1,2].map(i=>r(-38+i*28,-16,18,12,B1)).join('')+r(-30,-46,60,40,B3)+[0,1].map(i=>r(-24+i*28,-58,18,12,B3)).join('');
  if(k==='draw')return r(-46,-44,80,84,BG)+S(`M${f1(x-36*s)} ${f1(y+10*s)}q${f1(14*s)} ${f1(-34*s)} ${f1(28*s)} 0t${f1(28*s)} 0`,{s:B3,w:5})+`<g transform="rotate(-35 ${f1(x+30*s)} ${f1(y-4*s)})">`+r(22,-40,16,70,B1)+`</g>`;
  if(k==='dom')return r(-24,-48,48,96,BG)+S(`M${f1(x-24*s)} ${y}H${f1(x+24*s)}`,{w:3})+[[-10,-34],[10,-14],[0,-24],[-10,14],[10,14],[-10,34],[10,34]].map(([a,b])=>`<circle cx="${f1(x+a*s)}" cy="${f1(y+b*s)}" r="${f1(5*s)}" style="fill:${INK}"/>`).join('');
  if(k==='vid')return r(-50,-36,100,72,SURF)+S(`M${f1(x-12*s)} ${f1(y-18*s)}L${f1(x+18*s)} ${y}L${f1(x-12*s)} ${f1(y+18*s)}Z`,{f:B1,s:B1,w:3});
  if(k==='stk')return r(-40,-44,80,88,BG)+[[-18,-20],[18,-20],[-18,20],[18,20]].map(([a,b])=>star(x+a*s,y+b*s,13*s,B3)).join('');
  return '';
}
const itmL=(k,x,y,s=1,z=22)=>itm(k,x,y,s)+tx(x,y+82*s,NM[k],z,{a:'middle',w:'bold'});
const house=(x,y,s=1,col=B1)=>S(`M${x-22*s} ${y}L${x} ${y-22*s}L${x+22*s} ${y}M${x-16*s} ${y-4*s}V${y+20*s}H${x+16*s}V${y-4*s}`,{s:col,w:4});
function cardBR(x,y,s=1){return box(x,y,170*s,96*s,{f:BG,s:B3,w:4})+tx(x+85*s,y+40*s,'DESCANSO',22*s,{a:'middle',w:'bold',f:B3})+tx(x+85*s,y+72*s,'BREAK',22*s,{a:'middle',w:'bold',f:B3});}
const xmark=(x,y,w)=>S(`M${x-6} ${y}H${x+w+6}`,{s:B3,w:6});
const cross=(x,y,r=22)=>S(`M${x-r} ${y-r}L${x+r} ${y+r}M${x+r} ${y-r}L${x-r} ${y+r}`,{s:B3,w:7});
const ITEMS=['lego','draw','dom','vid','stk'];
const RANK_FO=['lego','draw','dom','vid','stk'],RANK_PS=['lego','dom','draw','vid','stk'];

