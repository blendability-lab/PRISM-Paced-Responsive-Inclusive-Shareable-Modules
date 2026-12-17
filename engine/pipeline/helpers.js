const INK='var(--ink)',BG='var(--bg)',SURF='var(--surface)',SOFT='var(--ink-soft)',B1='var(--brand-1)',B3='var(--brand-3)',ON='var(--on-brand)',RF='var(--rf)',PN='var(--pn)';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- sketch helpers: every line is drawn with a small seeded wobble ---------- */
let seed=7;
const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5;};
const j=a=>rnd()*a,f1=n=>n.toFixed(1);
const seg=(x1,y1,x2,y2,a=4)=>`M${f1(x1+j(a))} ${f1(y1+j(a))}Q${f1((x1+x2)/2+j(a*2.5))} ${f1((y1+y2)/2+j(a*2.5))} ${f1(x2+j(a))} ${f1(y2+j(a))}`;
const S=(d,o={})=>`<path d="${d}"${o.dr!==undefined?` class="a dr" pathLength="1"`:''} style="${o.dr!==undefined?`--d:${o.dr.toFixed(2)}s;`:''}fill:${o.f||'none'};stroke:${o.s||INK};stroke-width:${o.w||5};stroke-linecap:round;stroke-linejoin:round${o.dash?';stroke-dasharray:'+o.dash:''}"/>`;
const line=(x1,y1,x2,y2,o={})=>S(seg(x1,y1,x2,y2)+seg(x1,y1,x2,y2),o);
function box(x,y,w,h,o={}){
  const edge=()=>seg(x-4,y,x+w+4,y)+seg(x+w,y-4,x+w,y+h+4)+seg(x+w+4,y+h,x-4,y+h)+seg(x,y+h+4,x,y-4);
  return (o.f?`<path d="M${x} ${y}h${w}v${h}h${-w}Z" style="fill:${o.f}"/>`:'')+S(edge()+(o.dash?'':edge()),{s:o.s,w:o.w,dash:o.dash});
}
function circ(cx,cy,r,o={}){
  const mk=()=>{const n=9,ph=rnd()*6,p=[];for(let i=0;i<n;i++){const a=ph+i/n*6.2832,rr=r*(1.04+rnd()*.07);p.push([cx+rr*Math.cos(a),cy+rr*Math.sin(a)]);}
    const m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],s=m(p[n-1],p[0]);let d=`M${f1(s[0])} ${f1(s[1])}`;
    for(let i=0;i<n;i++){const e=m(p[i],p[(i+1)%n]);d+=`Q${f1(p[i][0])} ${f1(p[i][1])} ${f1(e[0])} ${f1(e[1])}`;}return d+'Z';};
  return S(mk(),o)+(o.single?'':S(mk(),{s:o.s,w:(o.w||5)*.6}));
}
const tx=(x,y,s,z,o={})=>`<text x="${x}" y="${y}" font-size="${z}" font-weight="${o.w||'normal'}" text-anchor="${o.a||'start'}"${o.i?' font-style="italic"':''} style="fill:${o.f||INK}">${esc(s).replace(/([+−↑↓→←])/g,`<tspan font-weight="bold" style="stroke:${o.f||INK};stroke-width:${Math.max(1.5,z/14).toFixed(1)}px;paint-order:stroke">$1</tspan>`)}</text>`;
const an=(cls,d,inner,st='')=>`<g class="a ${cls}" style="--d:${d.toFixed(2)}s;${st}">${inner}</g>`;
const ex=(d,inner)=>`<g class="x" style="--d:${d.toFixed(2)}s">${inner}</g>`;
function arrow(d,x1,y1,x2,y2,col=INK,w=8){const a=Math.atan2(y2-y1,x2-x1),h=26;
  return S(seg(x1,y1,x2,y2,3)+`M${f1(x2-h*Math.cos(a-.5))} ${f1(y2-h*Math.sin(a-.5))}L${x2} ${y2}L${f1(x2-h*Math.cos(a+.5))} ${f1(y2-h*Math.sin(a+.5))}`,{dr:d,s:col,w});}
/* stick figure: feet on the floor line, arms given as [dx,dy] from the shoulder */
function person(x,o={}){
  const s=o.s||1,ft=o.foot||720,c=o.c||INK,cy=ft-220*s,r=32*s,sh=cy+r+24*s,hip=ft-82*s,aL=o.aL||[-44,62],aR=o.aR||[44,62];
  let g=S(seg(x,cy+r,x,hip,2)+seg(x,hip,x-32*s,ft,2)+seg(x,hip,x+32*s,ft,2)+seg(x,sh,x+aL[0]*s,sh+aL[1]*s,2)+seg(x,sh,x+aR[0]*s,sh+aR[1]*s,2),{s:c,w:7});
  g+=circ(x,cy,r,{f:BG,s:c,w:6,single:1});
  g+=`<circle cx="${x-11*s}" cy="${cy-6*s}" r="${3.6*s}" style="fill:${c}"/><circle cx="${x+11*s}" cy="${cy-6*s}" r="${3.6*s}" style="fill:${c}"/>`;
  const my=cy+12*s,bend=o.face==='frown'?-9:o.face==='flat'?0:10;
  g+=o.face==='open'?circ(x,my+2,7*s,{s:c,w:4,single:1}):S(`M${f1(x-12*s)} ${f1(my)}Q${x} ${f1(my+bend*s)} ${f1(x+12*s)} ${f1(my)}`,{s:c,w:4});
  return g;
}
const floor=()=>line(60,720,1020,720,{w:5});
const smell=x0=>[0,40,80].map((dx,i)=>`<g class="rise" style="animation-delay:${-i}s">`+S(`M${x0+dx} 560c-14-20 14-40 0-60s14-40 0-60`,{s:PN,w:6})+`</g>`).join('');
function burst(cx,cy,rx,ry,word,z,tail){
  let d='';const n=20;for(let i=0;i<n;i++){const a=i/n*6.2832,m=i%2?0.74:1;d+=(i?'L':'M')+f1(cx+rx*m*Math.cos(a)+j(8))+' '+f1(cy+ry*m*Math.sin(a)+j(8));}
  return (tail?S(`M${tail[0]} ${tail[1]}L${tail[2]} ${tail[3]}L${tail[4]} ${tail[5]}Z`,{f:B3,w:5}):'')+S(d+'Z',{f:B3,w:5})+tx(cx,cy+z*.35,word,z,{a:'middle',w:'bold',f:ON});
}
const title=(s,d,col=INK)=>an('fu',d,tx(800,96,s,58,{a:'middle',w:'bold',f:col}));
const exTitle=(s,d)=>an('fu',d,tx(540,96,s,44,{a:'middle',w:'bold'}));
const bottom=(s,d)=>an('fu',d,tx(800,852,s,36,{a:'middle',w:'bold'}));

