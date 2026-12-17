
/* =====================================================================
   v2 runtime: phases that unlock in order, speed, audio description,
   read-aloud check-ins, and progress saved to SCORM 1.2 or this browser.
   ===================================================================== */
/* Grade sent to the course site when all six check-ins are done:
   'first-try'  = percent of check-ins answered right on the first try
   'completion' = 100 for finishing
   'split'      = 50 for finishing + 50 x first-try percent            */
const SCORE_MODE='@@SCORE_MODE@@';
const PARTS=['Probability, not certainty','Reinforcement and positive reinforcement','Negative reinforcement','Punishment','Effect, not intent','The whole map'];
const LTR='ABCD',NQ=QUIZ.length;
const $=id=>document.getElementById(id);
const stage=$('stage'),cap=$('cap'),audio=$('audio'),voice=$('voice'),scrub=$('scrub'),quiz=$('quiz');
let cur=-1,playing=false,acc=0,t0=0,hasAudio=false,lastCap=-1,openQ=-1,rate=1,describing=false,adFor=-1;
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const say=msg=>{$('live').textContent='';setTimeout(()=>{$('live').textContent=msg;},60);};
const pad=n=>String(n).padStart(2,'0');

/* ---------- phases: each part ends at a check-in ---------- */
const phaseStart=QUIZ.map((q,i)=>i?QUIZ[i-1].after+1:0);
const phaseOf=s=>Math.max(0,QUIZ.findIndex(q=>s<=q.after));

/* ---------- progress store: SCORM 1.2 when an LMS is present, otherwise this browser ---------- */
const lms=(()=>{
  const find=w=>{for(let n=0;w&&n<12;n++){try{if(w.API)return w.API;}catch(e){}try{if(!w.parent||w.parent===w)break;w=w.parent;}catch(e){break;}}return null;};
  let api=find(window);if(!api&&window.opener)api=find(window.opener);
  if(!api)return null;
  try{if(String(api.LMSInitialize(''))!=='true')return null;}catch(e){return null;}
  const o={api,get:k=>{try{return String(api.LMSGetValue(k)||'');}catch(e){return '';}},set:(k,v)=>{try{api.LMSSetValue(k,String(v));}catch(e){}},commit:()=>{try{api.LMSCommit('');}catch(e){}},done:false};
  const st=o.get('cmi.core.lesson_status');if(!st||st==='not attempted'){o.set('cmi.core.lesson_status','incomplete');o.commit();}
  return o;
})();
const KEY='rp-explainer-progress-v2';
let done=new Set(),first={},maxF=0,apDone=new Set(),resp={},labDone=new Set(),labFirst={};
(function load(){
  let raw='';
  if(lms)raw=lms.get('cmi.suspend_data');else{try{raw=localStorage.getItem(KEY)||'';}catch(e){}}
  try{const d=JSON.parse(raw||'{}');done=new Set((d.d||[]).filter(n=>n>=0&&n<NQ));first=d.f||{};maxF=Math.min(1,Math.max(0,+d.m||0));apDone=new Set((d.a||[]).filter(n=>n>=0&&n<3));resp=d.r||{};labDone=new Set((d.l||[]).filter(n=>n>=0&&n<5));labFirst=d.lf||{};}catch(e){}
})();
const allDone=()=>done.size===NQ;
const firstRight=()=>QUIZ.filter((q,i)=>first[i]===1).length;
function score(){const p=firstRight()/NQ;return Math.round(SCORE_MODE==='completion'?100:SCORE_MODE==='split'?50+50*p:100*p);}
let lastSave=0;
function save(){
  lastSave=performance.now();
  const data=JSON.stringify({d:[...done],f:first,m:+maxF.toFixed(4),a:[...apDone],r:resp,l:[...labDone],lf:labFirst});
  if(!lms){try{localStorage.setItem(KEY,data);}catch(e){}return;}
  lms.set('cmi.suspend_data',data);lms.set('cmi.core.lesson_location',String(Math.max(cur,0)));
  if(lessonComplete()){lms.set('cmi.core.score.min','0');lms.set('cmi.core.score.max','100');lms.set('cmi.core.score.raw',String(score()));lms.set('cmi.core.lesson_status','completed');}
  lms.commit();
}
const started=Date.now();
function finishLms(){
  if(!lms||lms.done)return;lms.done=true;save();
  const s=Math.round((Date.now()-started)/1000);
  lms.set('cmi.core.session_time',`${String(Math.floor(s/3600)).padStart(4,'0')}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`);
  lms.set('cmi.core.exit',lessonComplete()?'':'suspend');lms.commit();
  try{lms.api.LMSFinish('');}catch(e){}
}
window.addEventListener('pagehide',finishLms);window.addEventListener('beforeunload',finishLms);



/* first answer to each item: kept for the response summary and logged as a SCORM 1.2 interaction */
function logFirst(id,letter,correctLetter){
  if(resp[id])return;resp[id]=letter;
  if(!lms)return;
  lms.ic=Math.max(lms.ic||0,parseInt(lms.get('cmi.interactions._count'),10)||0);const n=lms.ic++,p='cmi.interactions.'+n+'.',d=new Date();
  lms.set(p+'id',id);lms.set(p+'type','choice');lms.set(p+'student_response',letter.toLowerCase());
  lms.set(p+'correct_responses.0.pattern',correctLetter.toLowerCase());lms.set(p+'result',letter===correctLetter?'correct':'wrong');
  lms.set(p+'time',`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
}
function summaryText(){
  const nm=lms?lms.get('cmi.core.student_name'):'';
  const L=['Explainer response summary','Name: '+(nm||'________________'),'Date: '+new Date().toLocaleString(),'',
    'Your FIRST answer to each item is listed. You kept going until you found the right answer.',''];
  QUIZ.forEach((q,i)=>{const r=resp['checkin'+(i+1)],ci=q.o.findIndex(o=>o[1]);
    L.push(`Check-in ${i+1}: ${q.q}`,`  Your first answer: ${r?r+'. '+q.o[LTR.indexOf(r)][0]:'(not answered)'}`,`  Right on the first try: ${r?(LTR.indexOf(r)===ci?'Yes':'No'):'-'}`,`  Correct answer: ${LTR[ci]}. ${q.o[ci][0]}`,'');});
  AP.practice.forEach((s,n)=>{const r=resp['scenario'+(n+1)];
    L.push(`Scenario ${n+1} (${s.setting}): ${s.parts.map(p=>p[0]).join('')}`,`  Your first answer: ${r?r+'. '+TERMS[LTR.indexOf(r)]:'(not answered)'}`,`  Right on the first try: ${r?(LTR.indexOf(r)===s.answer?'Yes':'No'):'-'}`,`  Correct answer: ${LTR[s.answer]}. ${TERMS[s.answer]}`,'');});
  L.push('Practice lab (right on the first try?):');LABT.forEach((t,n)=>L.push(`  Activity ${n+1}, ${t}: ${labFirst[n]===undefined?'(not done)':labFirst[n]?'Yes':'No'}`));
  return L.join('\r\n');
}
function downloadSummary(){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([summaryText()],{type:'text/plain;charset=utf-8'}));
  a.download='Explainer_My_Responses.txt';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
  say('Your response summary was downloaded as a text file.');
}

/* ---------- Part 7: apply it ---------- */
/* build.py replaces everything from the line above up to the gating marker with pipeline/applylab.js */

/* ---------- gating ---------- */
const maxT=()=>maxF*TOTAL*k;
const gateT=i=>QUIZ[i].after<sc.length-1?sc[QUIZ[i].after].end*k-0.1:TOTAL*k-0.25;
const nextGate=()=>QUIZ.findIndex((q,i)=>!done.has(i));
const limit=()=>{if(allDone())return TOTAL*k;const g=nextGate();return Math.min(maxT()+0.6,g>=0?gateT(g):TOTAL*k);};
const sceneOpen=s=>allDone()||sc[s].start*k<=maxT()+0.6;
const reach=tm=>{const f=tm/(TOTAL*k);if(f>maxF){maxF=Math.min(1,f);if(performance.now()-lastSave>5000)save();}};
const LOCKMSG='That part is locked. Finish the part you are on and its check-in to unlock it.';
function showProg(){
  const g=nextGate();
  $('prog').textContent=lessonComplete()?`Lesson complete. Check-ins: ${NQ} of ${NQ}, ${firstRight()} right on the first try. Scenarios: ${AP.practice.length} of ${AP.practice.length}. Practice lab: 4 of 4.`
    :applyComplete()&&allDone()?`Check-ins and scenarios complete. Next: Part 8, practice lab, ${labDone.size} of 4 activities done.`
    :allDone()?`All ${NQ} check-ins complete (${firstRight()} right on the first try). Next: Part 7, ${apDone.size} of ${AP.practice.length} scenarios done. You can now jump to any scene.`
    :`Check-ins: ${done.size} of ${NQ} complete. You are on part ${g+1} of 8.`;
  const ap=$('apProg');if(ap)ap.textContent=`${apDone.size} of ${AP.practice.length} scenarios done.`;
}
let partsSig='';
function renderParts(force){
  const g=nextGate();
  const sig=String(apDone.size)+labDone.size+QUIZ.map((q,p)=>(done.has(p)?'d':p===g?'n':'l')+Array.from({length:q.after-phaseStart[p]+1},(_,n)=>sceneOpen(phaseStart[p]+n)?1:0).join('')).join('|');
  if(sig!==partsSig||force){
    partsSig=sig;
    const ae=document.activeElement,keep=ae&&ae.closest&&ae.closest('#chapters')?ae.dataset.i:null;
    $('chapters').innerHTML=QUIZ.map((q,p)=>{
      const st=done.has(p)?'done':p===g?'now':'locked',lab={done:'Done',now:'In progress',locked:'Locked'}[st];
      let items='';
      for(let s=phaseStart[p];s<=q.after;s++){const open=sceneOpen(s);
        items+=`<li><button type="button" data-i="${s}"${open?'':' aria-disabled="true"'}><span class="n">${s+1}</span><span>${esc(SCENES[s][0])}</span>${open?'':'<span class="tag">Locked</span>'}</button></li>`;}
      return `<li class="${st==='now'?'now':''}"><h3>Part ${p+1}: ${esc(PARTS[p])} <span class="st ${st}">${lab}</span></h3><ol class="ch">${items}</ol><p class="note">Ends with check-in ${p+1}.</p></li>`;
    }).join('')+`<li class="${allDone()&&!applyComplete()?'now':''}"><h3>Part 7: Apply it to real life <span class="st ${applyComplete()?'done':allDone()?'':'locked'}">${applyComplete()?'Done':allDone()?'In progress':'Locked'}</span></h3><ol class="ch"><li><button type="button" data-i="apply"${allDone()?'':' aria-disabled="true"'}><span class="n">7</span><span>Worked example and three scenarios</span>${allDone()?'':'<span class="tag">Locked</span>'}</button></li></ol></li>`+(()=>{const op=allDone()&&apDone.size===AP.practice.length,dn=labDone.size===4;return `<li class="${op&&!dn?'now':''}"><h3>Part 8: Practice lab <span class="st ${dn?'done':op?'':'locked'}">${dn?'Done':op?'In progress':'Locked'}</span></h3><ol class="ch"><li><button type="button" data-i="lab"${op?'':' aria-disabled="true"'}><span class="n">8</span><span>Four quick activities</span>${op?'':'<span class="tag">Locked</span>'}</button></li></ol></li>`;})();
    if(keep!==null){const b=$('chapters').querySelector(`button[data-i="${keep}"]`);if(b)b.focus();}
  }
  document.querySelectorAll('#chapters button').forEach(b=>b.setAttribute('aria-current',+b.dataset.i===cur?'true':'false'));
}

/* ---------- voice: every clip is pre-recorded in the narration voice (Kokoro af_heart). No browser voice is used. ---------- */
function stopVoice(){voice.onended=null;voice.onerror=null;voice.pause();}
function speak(src,text,onend){
  stopVoice();let failed=false;const end=()=>{if(onend){const f=onend;onend=null;f();}};
  const fail=()=>{if(failed)return;failed=true;say('This audio could not play. The same words are shown on the page.');end();};
  voice.onended=end;voice.onerror=fail;voice.src=src;voice.defaultPlaybackRate=rate;voice.playbackRate=rate;
  const p=voice.play();if(p)p.catch(e=>{if(e&&e.name==='AbortError')return;fail();});
}

/* ---------- check-ins ---------- */
function openQuiz(i){
  if(openQ===i)return;
  acc=Math.min(now(),gateT(i));if(hasAudio){audio.pause();audio.currentTime=acc;}setPlaying(false);
  reach(gateT(i));save();
  openQ=i;const q=QUIZ[i];
  quiz.innerHTML=`<p class="eyebrow">Check-in ${i+1} of ${NQ}: end of part ${i+1}, ${esc(PARTS[i])}</p><h2 id="quizQ" tabindex="-1">${esc(q.q)}</h2>
   <form id="qf"><fieldset><legend>Choose one answer, then select Check answer.</legend>${q.o.map((o,n)=>`<label class="opt"><input type="radio" name="ans" value="${n}"><span class="ltr">${LTR[n]}.</span><span>${esc(o[0])}</span></label>`).join('')}</fieldset>
   <div class="acts"><button class="main" type="submit" id="qCheck">Check answer</button><button type="button" class="listen" id="qListen">Listen to question</button><button type="button" id="qBack">Rewatch this part</button></div></form>
   <div id="fb" role="status" aria-live="polite"></div><div id="fbActs" class="acts"></div>`;
  $('stageWrap').hidden=true;cap.hidden=true;quiz.hidden=false;$('play').disabled=true;
  const readQ=()=>speak(`audio/q${i+1}.mp3`,`Check-in ${i+1}. ${q.q} `+q.o.map((o,n)=>`Option ${LTR[n]}: ${o[0]}`).join(' '));
  $('qf').addEventListener('submit',e=>{e.preventDefault();check(i);});
  $('qListen').addEventListener('click',readQ);
  $('qBack').addEventListener('click',()=>seek(sc[phaseStart[i]].start*k));
  $('live').textContent='';$('quizQ').focus();renderParts();
  if($('readQ').checked)readQ();
}
function check(i){
  const q=QUIZ[i],sel=quiz.querySelector('input[name=ans]:checked'),fb=$('fb'),acts=$('fbActs');
  if(!sel){fb.innerHTML=`<div class="box"><strong>Pick an answer first.</strong><p>Choose one of the options above, then select Check answer.</p></div>`;return;}
  const n=+sel.value,o=q.o[n];
  if(first[i]===undefined)first[i]=o[1]?1:0;
  logFirst('checkin'+(i+1),LTR[n],LTR[q.o.findIndex(x=>x[1])]);
  stopVoice();
  quiz.querySelectorAll('.opt').forEach(l=>{l.classList.remove('right','wrong');const m=l.querySelector('.mk');if(m)m.remove();});
  const lb=sel.closest('.opt');if(lb){lb.classList.add(o[1]?'right':'wrong');lb.insertAdjacentHTML('beforeend',`<span class="mk">${o[1]?'<span aria-hidden="true">✓ </span>Correct':'<span aria-hidden="true">✗ </span>Not quite'}</span>`);}
  const fbText=(o[1]?'Correct. ':'Not quite. ')+o[2]+(o[1]?'':' Choose another answer and check again.');
  const listen=()=>speak(`audio/q${i+1}${LTR[n].toLowerCase()}.mp3`,fbText);
  if(o[1]){
    done.add(i);save();showProg();
    quiz.querySelectorAll('input[name=ans]').forEach(r=>{r.disabled=true;});$('qCheck').hidden=true;$('qBack').hidden=true;
    const last=nextGate()===-1;
    fb.innerHTML=`<div class="box good"><strong><span aria-hidden="true">✓ </span>Correct.</strong><p>${esc(o[2])}</p></div>`;
    acts.innerHTML=`<button class="main" type="button" id="qGo">${last?'Continue to part 7: Apply it':'Continue to part '+(i+2)}</button><button type="button" class="listen" id="fbListen">Listen to feedback</button>`;
    $('qGo').addEventListener('click',()=>{
      stopVoice();const end=q.after===sc.length-1;closeQuiz();renderParts();
      if(last){renderApply();showProg();goApply();}
      else{play();$('play').focus();}
    });
    $('qGo').focus();
  }else{
    fb.innerHTML=`<div class="box bad"><strong><span aria-hidden="true">✗ </span>Not quite.</strong><p>${esc(o[2])}</p><p><em>Choose another answer and check again.</em></p></div>`;
    acts.innerHTML=`<button type="button" class="listen" id="fbListen">Listen to feedback</button>`;
  }
  $('fbListen').addEventListener('click',listen);
  if($('readQ').checked)listen();
}
let view='video',replay=null;
const SEE=[[3,4],[5,6],[8,8],[9,9]],SEEFX=[10,10],SEEMAP=[11,11];
function showView(v){
  if(v!=='video'){if(playing)pause();closeQuiz();}
  view=v;$('stageWrap').hidden=v!=='video';cap.hidden=v!=='video'||!$('cc').checked;
  $('apply').hidden=v!=='apply';$('lab').hidden=v!=='lab';
  if(v!=='video'){replay=null;$('replayBar').hidden=true;}
}
function goApply(){renderApply();showView('apply');const h=$('apH');$('lesson').scrollIntoView({block:'start'});h.focus();}
function seeBtn(r,label,back){return `<button type="button" class="seeagain" data-see="${r[0]}-${r[1]}" data-back="${back}">See this section again <span class="note">(${esc(label)})</span></button>`;}
function startReplay(a,b,from,anchor,label){
  showView('video');replay={end:sc[b].end*k-0.05,from,anchor};
  $('replayMsg').textContent=`Replaying: ${label}. When it ends, you go back to the activity.`;$('replayBar').hidden=false;
  seek(sc[a].start*k);play();$('play').focus();
}
function endReplay(){
  if(!replay)return;const r=replay;replay=null;$('replayBar').hidden=true;
  if(r.from==='apply')goApply();else goLab();
  const el=document.getElementById(r.anchor);if(el){el.setAttribute('tabindex','-1');el.focus();}
  say('Back to the activity.');
}
$('replayBack').addEventListener('click',endReplay);
document.addEventListener('click',e=>{const b=e.target.closest('button[data-see]');if(!b)return;
  const [a,z]=b.dataset.see.split('-').map(Number),sec=b.closest('section[id]');
  startReplay(a,z,b.dataset.back,sec?sec.id:(b.dataset.back==='apply'?'apH':'labH'),b.querySelector('.note').textContent.replace(/[()]/g,''));});
function closeQuiz(){
  if(openQ<0)return;openQ=-1;stopVoice();quiz.hidden=true;quiz.innerHTML='';$('stageWrap').hidden=view!=='video';cap.hidden=view!=='video'||!$('cc').checked;$('play').disabled=false;
}

/* ---------- player ---------- */
function syncAnim(){try{stage.getAnimations({subtree:true}).forEach(a=>{a.playbackRate=rate;});}catch(e){}}
function render(i,tm,poster){
  const changed=i!==cur;cur=i;const o=sc[i];seed=101+i*977;
  const A=(c,off=0)=>((caps[o.caps[c]].start-o.start)+off)*k;
  stage.innerHTML=`<title id="stageLbl">Scene ${i+1} of 12: ${esc(SCENES[i][0])}. ${esc(SCENES[i][1])}</title>`+SC[i](A);
  stage.style.setProperty('--off',(poster!==undefined?poster:tm-o.start*k).toFixed(2)+'s');
  syncAnim();renderParts();
  if(changed)$('live').textContent=`Scene ${i+1}: ${SCENES[i][0]}`;
}
const sceneAt=tm=>{for(let i=sc.length-1;i>=0;i--)if(tm>=sc[i].start*k)return i;return 0;};
const now=()=>hasAudio?audio.currentTime:(playing&&!describing?acc+(performance.now()-t0)/1000*rate:acc);
function setPlaying(p){playing=p;stage.classList.toggle('paused',!p);$('play').textContent=p?'Pause':'Play';}
function resumeMain(){
  const tm=now();stage.classList.remove('paused');
  if(hasAudio){audio.defaultPlaybackRate=rate;audio.playbackRate=rate;audio.play().catch(()=>{setPlaying(false);$('status').textContent='The browser blocked playback. Press Play again.';});}
  else{acc=tm;t0=performance.now();}
}
function startAD(i){
  describing=true;adFor=i;acc=now();if(hasAudio)audio.pause();stage.classList.add('paused');
  cap.textContent='Audio description: '+SCENES[i][1];lastCap=-2;
  speak(`audio/ad${pad(i+1)}.mp3`,`Scene ${i+1}: ${SCENES[i][0]}. ${SCENES[i][1]}`,()=>{if(!describing)return;describing=false;if(playing)resumeMain();});
}
function play(){
  if(view!=='video')showView('video');
  if(openQ>=0)return;
  let tm=now();if(tm>=TOTAL*k-0.3&&nextGate()===-1){tm=0;seek(0);}
  const i=sceneAt(tm);setPlaying(true);render(i,tm);
  if($('ad').checked&&adFor!==i&&tm-sc[i].start*k<1){startAD(i);return;}
  resumeMain();
}
function pause(){
  if(describing){describing=false;adFor=-1;stopVoice();}
  acc=now();if(hasAudio)audio.pause();setPlaying(false);save();
}
function seek(tm){
  if(view!=='video')showView('video');
  tm=Math.min(Math.max(0,tm),TOTAL*k);
  const lim=limit();if(tm>lim+0.01){tm=lim;say(LOCKMSG);}
  const g=nextGate(),held=g>=0&&tm>=gateT(g)-0.01;
  if(held)tm=gateT(g);
  if(!held)closeQuiz();
  if(describing){describing=false;stopVoice();}
  adFor=-1;acc=tm;t0=performance.now();if(hasAudio)audio.currentTime=tm;
  render(sceneAt(tm),tm);update(tm);
  if(held)openQuiz(g);
  else if(playing){const i=sceneAt(tm);if($('ad').checked&&tm-sc[i].start*k<1){startAD(i);}else if(hasAudio&&audio.paused)resumeMain();}
}
let nextLocked=null;
function update(tm){
  scrub.value=tm;scrub.setAttribute('aria-valuetext',fmt(tm)+' of '+fmt(TOTAL*k));
  $('time').textContent=fmt(tm)+' / '+fmt(TOTAL*k);
  if(!describing){let ci=-1;for(let n=0;n<caps.length;n++)if(tm>=caps[n].start*k-0.1)ci=n;
    if(ci!==lastCap){lastCap=ci;cap.textContent=ci>=0?caps[ci].txt:'';}}
  const i=sceneAt(tm),nl=i<sc.length-1&&!sceneOpen(i+1);
  if(nl!==nextLocked){nextLocked=nl;if(nl)$('next').setAttribute('aria-disabled','true');else $('next').removeAttribute('aria-disabled');}
}
function loop(){
  if(playing&&!describing){
    const tm=now(),g=nextGate();
    if(replay&&tm>=replay.end){pause();endReplay();}
    else if(g>=0&&tm>=gateT(g)){update(gateT(g));openQuiz(g);}
    else if(!hasAudio&&tm>=TOTAL*k){acc=TOTAL*k;setPlaying(false);reach(acc);save();}
    else{reach(tm);const i=sceneAt(tm);if(i!==cur){render(i,tm);if($('ad').checked&&adFor!==i)startAD(i);}update(tm);}
  }
  requestAnimationFrame(loop);
}
function go(dir){
  const tm=now(),i=sceneAt(tm);
  if(dir<0)seek(openQ>=0||tm-sc[i].start*k>1.5?sc[i].start*k:sc[Math.max(0,i-1)].start*k);
  else if(i<sc.length-1){if(!sceneOpen(i+1)){say(LOCKMSG);return;}seek(sc[i+1].start*k);}
  else seek(TOTAL*k);
}
$('play').addEventListener('click',()=>playing?pause():play());
$('prev').addEventListener('click',()=>go(-1));
$('next').addEventListener('click',()=>go(1));
scrub.addEventListener('input',()=>seek(+scrub.value));
$('cc').addEventListener('change',e=>{if(openQ<0&&view==='video')cap.hidden=!e.target.checked;});
$('speed').addEventListener('change',e=>{
  const was=now();rate=+e.target.value;if(!hasAudio){acc=was;t0=performance.now();}
  audio.defaultPlaybackRate=rate;audio.playbackRate=rate;voice.defaultPlaybackRate=rate;voice.playbackRate=rate;syncAnim();
  try{localStorage.setItem('rp-explainer-speed',String(rate));}catch(err){}
});
$('ad').addEventListener('change',e=>{
  try{localStorage.setItem('rp-explainer-ad',e.target.checked?'1':'0');}catch(err){}
  if(!e.target.checked&&describing){describing=false;stopVoice();if(playing)resumeMain();}
});
$('readQ').addEventListener('change',e=>{try{localStorage.setItem('rp-explainer-readq',e.target.checked?'1':'0');}catch(err){}if(!e.target.checked)stopVoice();});
$('resetQ').addEventListener('click',()=>{done=new Set();first={};maxF=0;apDone=new Set();resp={};labDone=new Set();labFirst={};st.sort={};st.sel=null;st.build=0;st.spot=0;renderApply();save();showProg();closeQuiz();pause();renderParts(true);seek(0);say('Progress cleared. The lesson is back at the start.');});
document.addEventListener('keydown',e=>{
  if(!$('keys').checked||e.altKey||e.ctrlKey||e.metaKey)return;
  const el=e.target,tag=el.tagName;
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||el.closest('.a11y'))return;
  if(e.key==='k'||e.key==='K'){if(openQ<0){playing?pause():play();}e.preventDefault();}
  else if(e.key==='c'||e.key==='C'){const c=$('cc');c.checked=!c.checked;if(openQ<0&&view==='video')cap.hidden=!c.checked;}
  else if(e.key==='ArrowRight'){go(1);e.preventDefault();}
  else if(e.key==='ArrowLeft'){go(-1);e.preventDefault();}
});
audio.addEventListener('ended',()=>{setPlaying(false);if(replay){endReplay();return;}reach(TOTAL*k);save();const g=nextGate();if(g>=0)openQuiz(g);});
audio.addEventListener('error',()=>{
  if(!hasAudio)return;hasAudio=false;setTimes(EST,EST_TOTAL);k=1;scrub.max=TOTAL;lastCap=-2;
  $('status').textContent='The narration audio could not be loaded, so the scenes are playing silently on estimated timing. Captions still follow along.';
  render(0,0,3);update(0);
});
function useBuiltIn(){
  pause();closeQuiz();setTimes(NARR.caps,NARR.total);k=1;audio.src=NARR.src;audio.defaultPlaybackRate=rate;hasAudio=true;scrub.max=TOTAL;
  $('status').textContent='Playing the built-in narration (synthetic voice). Load a recording to replace it.';
  $('builtin').hidden=true;lastCap=-2;seek(0);
}
$('builtin').addEventListener('click',useBuiltIn);
$('aud').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  pause();closeQuiz();audio.src=URL.createObjectURL(f);audio.defaultPlaybackRate=rate;
  audio.addEventListener('loadedmetadata',()=>{
    setTimes(EST,EST_TOTAL);hasAudio=true;k=audio.duration/TOTAL;scrub.max=TOTAL*k;
    $('status').textContent=`Using "${f.name}" (${fmt(audio.duration)}). Scene timing is stretched to fit the audio.`;
    $('builtin').hidden=false;lastCap=-2;seek(0);
  },{once:true});
});
$('chapters').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.i==='lab'){if(b.getAttribute('aria-disabled')==='true'){say('Part 8 is locked. Finish the Part 7 scenarios first.');return;}goLab();return;}
  if(b.dataset.i==='apply'){if(b.getAttribute('aria-disabled')==='true'){say('Part 7 is locked. Finish all six check-ins first.');return;}goApply();return;}
  const s=+b.dataset.i;
  if(b.getAttribute('aria-disabled')==='true'){say(`Scene ${s+1} is locked. Finish part ${nextGate()+1} and its check-in first.`);return;}
  seek(sc[s].start*k);
});
$('transcript').innerHTML=SCENES.map((s,i)=>`<section><h3>Scene ${i+1}: ${esc(s[0])}</h3><p>${sc[i].caps.map(n=>esc(caps[n].txt)).join(' ')}</p><p class="vis"><strong>On screen:</strong> ${esc(s[1])}</p>${QUIZ.filter(q=>q.after===i).map(q=>`<p class="vis"><strong>Check-in question:</strong> ${esc(q.q)}</p>`).join('')}</section>`).join('');

/* bold every + − ↑ ↓ → ← in the page text so the symbols are easier to see */
function boldSyms(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>/[+−↑↓→←]/.test(n.nodeValue)&&!n.parentNode.closest('script,style,svg,b.sym,textarea,option,.a11y')?1:2});
  const list=[];while(w.nextNode())list.push(w.currentNode);
  list.forEach(n=>{const f=document.createDocumentFragment();n.nodeValue.split(/([+−↑↓→←])/).forEach(t=>{if(!t)return;if(/^[+−↑↓→←]$/.test(t)){const b=document.createElement('b');b.className='sym';b.textContent=t;f.appendChild(b);}else f.appendChild(document.createTextNode(t));});n.parentNode.replaceChild(f,n);});
}
new MutationObserver(ms=>{ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)boldSyms(n);else if(n.nodeType===3&&n.parentNode)boldSyms(n.parentNode);}));}).observe(document.querySelector('main'),{childList:true,subtree:true});
boldSyms(document.querySelector('main'));

/* ---------- start ---------- */
try{const r=+localStorage.getItem('rp-explainer-speed');if([0.5,1,1.5,2,3].includes(r))rate=r;
  $('ad').checked=localStorage.getItem('rp-explainer-ad')==='1';$('readQ').checked=localStorage.getItem('rp-explainer-readq')==='1';}catch(e){}
$('speed').value=String(rate);
if(lms){$('resetQ').hidden=true;const n=$('scormNote');n.hidden=false;n.textContent='This lesson is connected to your course site. Your progress is saved there, and your completion is sent when you finish every part: the six check-ins, the Part 7 scenarios, and the Part 8 practice lab.';}
setTimes(NARR.caps,NARR.total);audio.src=NARR.src;audio.defaultPlaybackRate=rate;hasAudio=true;scrub.max=TOTAL;
renderApply();showProg();
{
  const startAt=allDone()||maxF<=0?0:sc[sceneAt(Math.max(0,maxT()-0.2))].start*k;
  acc=startAt;if(startAt>0)audio.addEventListener('loadedmetadata',()=>{if(Math.abs(audio.currentTime-acc)>0.5)audio.currentTime=acc;},{once:true});render(sceneAt(startAt),startAt,3);update(startAt);renderParts(true);
  cap.textContent=startAt>0?'Welcome back. Press Play to pick up where you left off.':'Press Play to start.';lastCap=-2;
}
requestAnimationFrame(loop);
}
</script>
