/* ---------- apply it (choose what you would do; why it fits or falls short, and how to fix it) ---------- */
const AP=D.AP,TERMS=D.TERMS,NP=PARTS.length,PA=NP+1,PL=NP+2;
const plain=parts=>esc(parts.map(p=>p[0]).join(''));
const NLAB=D.LAB.T.length;
const applyComplete=()=>apDone.size===AP.practice.length;
const lessonComplete=()=>allDone()&&applyComplete()&&labDone.size===NLAB;
const SEEEX=AP.seeEx,SEEQ=AP.seeEx;
function logChoice(id,letter,ok){
  if(resp[id])return;resp[id]=letter;
  if(!lms)return;
  lms.ic=Math.max(lms.ic||0,parseInt(lms.get('cmi.interactions._count'),10)||0);const n=lms.ic++,p='cmi.interactions.'+n+'.',d=new Date();
  lms.set(p+'id',id);lms.set(p+'type','choice');lms.set(p+'student_response',letter.toLowerCase());lms.set(p+'result',ok?'correct':'wrong');
  lms.set(p+'time',`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
}
const optFb=o=>o[1]?`<p><strong>Why it fits:</strong> ${esc(o[2])}</p>`:`<p><strong>Why it falls short:</strong> ${esc(o[2])}</p><p><strong>How to fix it:</strong> ${esc(o[3])}</p>`;
function renderApply(){
  const body=$('applyBody');
  if(!allDone()){body.innerHTML=`<p><strong>Locked.</strong> This part opens after you finish all ${NQ} check-ins in the lesson above.</p>`;return;}
  const e=AP.example;
  let h=`<p>${esc(AP.intro)}</p>
  <h3>Worked example: ${esc(e.setting)}</h3>
  <p class="scn">${plain(e.parts)}</p>
  <p><strong>${esc(e.q)}</strong></p>
  <ol class="steps">${e.steps.map(([a,b])=>`<li><strong>${esc(a)}</strong> ${esc(b)}</li>`).join('')}</ol>
  <p>${esc(e.note)}</p>
  <p><button type="button" class="listen" data-say="ex">Listen to the walkthrough</button> ${seeBtn(SEEEX,SCENES[SEEEX[0]][0],'apply')}</p>
  <h3>Your turn: three scenarios</h3>
  <p>Choose what you would do. Then read why it fits or falls short. You can read the feedback for every choice.</p>
  <p id="apProg" role="status">${apDone.size} of ${AP.practice.length} scenarios done.</p>`;
  h+=AP.practice.map((s,n)=>{const ok=apDone.has(n);return `<section class="scen" id="scen${n}" aria-labelledby="scH${n}">
    <h4 id="scH${n}">Scenario ${n+1}: ${esc(s.setting)} <span class="st ${ok?'done':''}">${ok?'Done':'To do'}</span></h4>
    <p class="scn">${plain(s.parts)}</p>
    ${ok?`<div class="fb">${consFb(n)}</div>`:`<form data-n="${n}"><fieldset><legend>${esc(AP.q)}</legend>${s.opts.map((o,i)=>`<label class="opt"><input type="radio" name="sc${n}" value="${i}"><span class="ltr">${LTR[i]}.</span><span>${esc(o[0])}</span></label>`).join('')}</fieldset>
    <div class="acts"><button class="main" type="submit">See feedback</button><button type="button" class="listen" data-say="s${n+1}q">Listen to scenario</button></div></form>
    <div class="fb" role="status" aria-live="polite"></div>`}
  </section>`;}).join('');
  if(applyComplete())h+=`<p class="next7"><strong>All three scenarios done.</strong> <button type="button" class="main" id="toLab">Continue to Part ${PL}: Practice lab</button></p>`;
  h+=`<h3>Your responses</h3><p>Download a one-page text file of your first answers to the check-ins, your choices in the scenarios, and the practice lab. Your instructor may ask you to upload it.</p><button type="button" id="sumDl">Download my response summary (TXT)</button>`;
  body.innerHTML=h;$('sumDl').addEventListener('click',downloadSummary);const tl=$('toLab');if(tl)tl.addEventListener('click',goLab);if(typeof renderLab==='function')renderLab();
}
function consFb(n){
  const s=AP.practice[n],r=resp['scenario'+(n+1)],v=r?LTR.indexOf(r):0,o=s.opts[v],ab='abc',best=s.opts.findIndex(x=>x[1]);
  return `<div class="box ${o[1]?'good':'bad'}"><p><strong><span aria-hidden="true">${o[1]?'✓ ':'✗ '}</span>You chose ${LTR[v]}.${o[1]?' This fits.':' This falls short.'}</strong></p><p class="q">${esc(o[0])}</p>${optFb(o)}
   <button type="button" class="listen" data-say="s${n+1}${ab[v]}">Listen to feedback</button>
   ${o[1]?'':`<p><strong>A choice that fits:</strong> ${LTR[best]}. ${esc(s.opts[best][0])}</p>`}
   ${s.opts.map((x,i)=>i===v?'':`<details><summary>Feedback for ${LTR[i]}: ${esc(x[0])}</summary>${optFb(x)}</details>`).join('')}
   <p><strong>${esc(AP.lensLabel)}:</strong> ${esc(s.lens)}</p>
   <p><strong>${esc(AP.fourLabel||'Include, track, validate, honor no')}:</strong></p><ul>${s.four.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
   <p><strong>A question for your supervisor:</strong> ${esc(s.sup)}</p>
   <p>${seeBtn(s.see||SEEQ,SCENES[(s.see||SEEQ)[0]][0],'apply')}</p></div>`;
}
const optTxt=o=>o[1]?'Why it fits: '+o[2]:'Why it falls short: '+o[2]+' How to fix it: '+o[3];
const SAYTXT=id=>{
  const e=AP.example;if(id==='ex')return 'Worked example. '+e.parts.map(p=>p[0]).join('')+' '+e.q+' '+e.steps.map(s=>s.join(' ')).join(' ')+' '+e.note;
  const m=id.match(/^s(\d)(q|[a-c])$/),s=AP.practice[+m[1]-1];
  if(m[2]==='q')return s.parts.map(p=>p[0]).join('')+' '+AP.q+' '+s.opts.map((o,i)=>`Option ${LTR[i]}: ${o[0]}`).join(' ');
  const v='abc'.indexOf(m[2]);return 'You chose '+LTR[v]+'. '+optTxt(s.opts[v])+' '+AP.lensLabel+': '+s.lens+' '+(AP.fourLabel||'Include, track, validate, honor no')+'. '+s.four.join(' ')+' A question for your supervisor: '+s.sup;
};
$('applyBody').addEventListener('click',e=>{const b=e.target.closest('button[data-say]');if(b)speak(`audio/${b.dataset.say}.mp3`,SAYTXT(b.dataset.say));});
$('applyBody').addEventListener('submit',e=>{
  e.preventDefault();const f=e.target,n=+f.dataset.n,sec=$('scen'+n),fb=sec.querySelector('.fb');
  const sel=f.querySelector('input:checked');
  if(!sel){fb.innerHTML=`<div class="box"><p><strong>Pick a choice first.</strong></p></div>`;return;}
  const v=+sel.value,o=AP.practice[n].opts[v];stopVoice();logChoice('scenario'+(n+1),LTR[v],o[1]);
  apDone.add(n);save();showProg();renderApply();renderParts();
  const h=$('scH'+n);h.setAttribute('tabindex','-1');h.focus();
  say(`You chose ${LTR[v]}. ${o[1]?'This fits.':'This falls short.'} Feedback is now shown under the scenario.`+(lessonComplete()?' '+doneMsg():''));
  if($('readQ').checked)speak(`audio/s${n+1}${'abc'[v]}.mp3`,SAYTXT(`s${n+1}${'abc'[v]}`));
});
const doneMsg=()=>'Lesson complete.'+(lms?' Your completion was sent to your course.':'')+' You can review any scene or scenario.';

/* ---------- Practice lab (three activities, each with a keyboard and screen-reader path) ---------- */
const LAB=D.LAB,LABT=LAB.T,LABI=LAB.I,LABX=LAB.X;
const COLS=LAB.cols,COLSUB=LAB.colsub;
const LABSEE=LAB.see;
const labComplete=()=>labDone.size===NLAB;
const st={sort:{},sel:null};
const chip=ok=>`<span class="st ${ok?'done':''}">${ok?'Done':'To do'}</span>`;
function labLog(n,ok){
  if(labFirst[n]!==undefined)return;labFirst[n]=ok?1:0;
  if(!lms)return;
  lms.ic=Math.max(lms.ic||0,parseInt(lms.get('cmi.interactions._count'),10)||0);const i=lms.ic++,p='cmi.interactions.'+i+'.';
  lms.set(p+'id','lab'+(n+1));lms.set(p+'type','performance');lms.set(p+'student_response',ok?'matched':'not yet');lms.set(p+'result',ok?'correct':'wrong');
}
const labHead=n=>'All correct.';
function labDoneNow(n){
  labDone.add(n);save();showProg();renderParts();
  const box=$('lab'+n);box.querySelector('h3 .st').outerHTML=chip(true);
  box.querySelector('.lx').innerHTML=`<div class="box good"><p><strong><span aria-hidden="true">✓ </span>${labHead(n)}</strong> ${esc(LABX[n])}</p><button type="button" class="listen" data-say="lab${n+1}x">Listen to the explanation</button></div>`;
  say(labHead(n)+' '+LABX[n]+(lessonComplete()?' '+doneMsg():''));
  if($('readQ').checked)speak(`audio/lab${n+1}x.mp3`,LABX[n]);
}
function labWrong(n,msg){
  labLog(n,false);const [r,l]=LABSEE[n];
  $('lab'+n).querySelector('.fb').innerHTML=`<div class="box bad"><p><strong><span aria-hidden="true">✗ </span>Not yet.</strong> ${msg}</p><p>${seeBtn(r,l,'lab')}</p></div>`;
}
function labOk(n){labLog(n,true);$('lab'+n).querySelector('.fb').innerHTML='';labDoneNow(n);}
function renderLab(){
  const body=$('labBody');
  if(!applyComplete()){body.innerHTML=`<p><strong>Locked.</strong> This part opens after you finish the three scenarios in Part ${PA}.</p>`;return;}
  body.innerHTML=`<p>Three quick activities to practice in different ways. Every activity works with a mouse, touch, keyboard, or screen reader.</p>`+LABT.map((t,n)=>`<section class="lab" id="lab${n}" aria-labelledby="labH${n}">
    <h3 id="labH${n}" tabindex="-1">Activity ${n+1}: ${esc(t)} ${chip(labDone.has(n))}</h3>
    <p>${esc(LABI[n])} <button type="button" class="listen" data-say="lab${n+1}i">Listen to the directions</button></p>
    <div class="lb"></div><div class="fb" role="status" aria-live="polite"></div><div class="lx"></div></section>`).join('');
  pairUI(0);pairUI(1);sortUI();
  LABT.forEach((t,n)=>{if(labDone.has(n))$('lab'+n).querySelector('.lx').innerHTML=`<div class="box good"><p><strong><span aria-hidden="true">✓ </span>Done.</strong> ${esc(LABX[n])}</p><button type="button" class="listen" data-say="lab${n+1}x">Listen to the explanation</button></div>`;});
}
/* 3. sort into three columns: pointer drag, or select a card then Place here */
function sortUI(){
  const b=$('lab2').querySelector('.lb'),done=labDone.has(2),N=LAB.sort.length;
  if(done)LAB.sort.forEach((c,i)=>{st.sort[i]=c[1];});
  const card=(i,where)=>`<button type="button" class="dcard" data-card="${i}" aria-pressed="${st.sel===i}"${done?' disabled':''}>${esc(LAB.sort[i][0])}${where!==undefined?`<span class="sr-only"> Now in ${COLS[where]}.</span>`:''}</button>`;
  const pool=LAB.sort.map((c,i)=>i).filter(i=>st.sort[i]===undefined);
  b.innerHTML=(done?'':`<p class="note" id="sortHelp">Cards to place: ${pool.length}. ${st.sel!==null?'Selected: card '+(st.sel+1)+'.':''}</p>
   <div class="pool">${pool.map(i=>card(i)).join('')||'<p class="note">All cards are placed. Select a placed card to move it.</p>'}</div>`)+`
   <div class="sgrid2">${COLS.map((cn,k)=>`<div class="scell" data-cell="${k}" role="group" aria-label="${cn}: ${COLSUB[k]}"><p class="cl">${cn}</p><p class="note">${COLSUB[k]}</p>${LAB.sort.map((c,i)=>i).filter(i=>st.sort[i]===k).map(i=>card(i,k)).join('')}${done?'':`<button type="button" class="place" data-place="${k}"${st.sel===null?' aria-disabled="true"':''}>Place here<span class="sr-only">: ${cn}</span></button>`}</div>`).join('')}
   </div>${done?'':'<div class="acts"><button type="button" class="main" data-act="sortCheck">Check</button></div>'}`;
}
function sortPlace(i,k){st.sort[i]=+k;st.sel=null;sortUI();say(`Card ${i+1} placed in ${COLS[k]}.`);const nb=$('lab2').querySelector('.dcard:not([disabled])');if(nb)nb.focus();}
function sortCheck(){
  const N=LAB.sort.length,placed=Object.keys(st.sort).length;
  if(placed<N){labWrong(2,`<p>Place all ${N} cards first. ${N-placed} left.</p>`);return;}
  const off=LAB.sort.map((c,i)=>i).filter(i=>st.sort[i]!==LAB.sort[i][1]);
  if(!off.length){labOk(2);sortUI();return;}
  labWrong(2,`<p>${N-off.length} of ${N} are in the column where they fit. Look again at these:</p><ul>${off.map(i=>`<li><strong>Card ${i+1}, ${esc(LAB.sort[i][0])}:</strong> ${esc(LAB.sort[i][2])}</li>`).join('')}</ul>`);
}
let drag=null;
$('labBody')?.addEventListener('pointerdown',e=>{
  const c=e.target.closest('.dcard');if(!c||c.disabled||e.button>0)return;
  drag={el:c,i:+c.dataset.card,x:e.clientX,y:e.clientY,moved:false};c.setPointerCapture(e.pointerId);
});
$('labBody')?.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)>8){drag.moved=true;drag.el.classList.add('dragging');}
  if(drag.moved){drag.el.style.transform=`translate(${dx}px,${dy}px)`;e.preventDefault();
    document.querySelectorAll('.scell').forEach(s=>s.classList.remove('over'));
    drag.el.style.pointerEvents='none';const t=document.elementFromPoint(e.clientX,e.clientY);drag.el.style.pointerEvents='';
    const cell=t&&t.closest('.scell');if(cell)cell.classList.add('over');}
});
$('labBody')?.addEventListener('pointerup',e=>{
  if(!drag)return;const d=drag;drag=null;
  if(!d.moved){st.sel=st.sel===d.i?null:d.i;sortUI();const nb=$('lab2').querySelector(`.dcard[data-card="${d.i}"]`);if(nb)nb.focus();say(st.sel===null?'Card deselected.':`Card ${d.i+1} selected. Now select Place here in a column.`);return;}
  d.el.style.pointerEvents='none';const t=document.elementFromPoint(e.clientX,e.clientY);d.el.style.pointerEvents='';
  const cell=t&&t.closest('.scell');if(cell)sortPlace(d.i,cell.dataset.cell);else{d.el.style.transform='';d.el.classList.remove('dragging');}
});
/* 1 and 2. choose one answer per question; activity 2 adds a drawn strip with a text description */
function pairUI(n){
  const b=$('lab'+n).querySelector('.lb'),done=labDone.has(n),Q=LAB.pairs[n],fig=LAB.fig[n];
  b.innerHTML=(fig?`<figure class="labfig">${fig.svg}<figcaption>${esc(fig.cap)}</figcaption></figure>`:'')+`<div class="two">${Q.map(([d,os,a],i)=>`<fieldset${done?' disabled':''}><legend>${esc(d)}</legend>${os.map((t,k)=>`<label class="opt"><input type="radio" name="pr${n}_${i}" value="${k}"${done&&k===a?' checked':''}> ${esc(t)}</label>`).join('')}${done?`<p class="note">${esc(Q[i][3])}</p>`:''}</fieldset>`).join('')}</div>
   ${done?'':`<div class="acts"><button type="button" class="main" data-act="pairCheck" data-n="${n}">Check</button></div>`}`;
}
function pairCheck(n){
  const Q=LAB.pairs[n],N=Q.length,v=Q.map((t,i)=>{const r=$('lab'+n).querySelector(`input[name=pr${n}_${i}]:checked`);return r?+r.value:null;});
  if(v.includes(null)){labWrong(n,'Answer every question first.');return;}
  const wrong=Q.map((t,i)=>i).filter(i=>v[i]!==Q[i][2]);
  if(!wrong.length){labOk(n);pairUI(n);return;}
  labWrong(n,`${N-wrong.length} of ${N} match. Look again at ${wrong.map(i=>'question '+(i+1)).join(', ')}. ${LAB.hint[n]}`);
}
const LABACT={pairCheck,sortCheck};
$('labBody').addEventListener('click',e=>{
  const sy=e.target.closest('button[data-say]');if(sy){const id=sy.dataset.say,n=+id.match(/\d/)[0]-1;speak(`audio/${id}.mp3`,id.endsWith('i')?LABI[n]:LABX[n]);return;}
  const a=e.target.closest('button[data-act]');if(a){LABACT[a.dataset.act](+a.dataset.n);return;}
  const pl=e.target.closest('button.place');if(pl){if(st.sel===null){say('Select a card first, then select Place here.');return;}sortPlace(st.sel,pl.dataset.place);return;}
  const dc=e.target.closest('.dcard');if(dc&&e.detail===0){const i=+dc.dataset.card;st.sel=st.sel===i?null:i;sortUI();const nb=$('lab2').querySelector(`.dcard[data-card="${i}"]`);if(nb)nb.focus();say(st.sel===null?'Card deselected.':`Card ${i+1} selected. Now select Place here in a column.`);return;}
});
function goLab(){renderLab();showView('lab');const h=$('labH');$('lesson').scrollIntoView({block:'start'});h.focus();}

