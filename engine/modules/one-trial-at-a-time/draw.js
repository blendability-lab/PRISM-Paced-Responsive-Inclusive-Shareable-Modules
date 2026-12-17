/* ---------- One trial at a time: helpers ---------- */
const OK='var(--ok)';
const lbl=(x,y,t,z=24,col=B3,a='middle')=>tx(x,y,t,z,{a,w:'bold',f:col});
const strike=(x,y,w,col=B3)=>S(`M${x} ${y}L${x+w} ${y-4}`,{s:col,w:6});
function clock(cx,cy,r=60){return circ(cx,cy,r,{f:BG,w:5,single:1})+S(`M${cx} ${cy}V${cy-r*.7}M${cx} ${cy}L${f1(cx-r*.5)} ${f1(cy-r*.25)}`,{w:5});}
function phone(x,y){return box(x,y,90,160,{f:BG,w:5})+circ(x+45,y+140,8,{w:3,single:1})+S(`M${x+20} ${y+30}h50M${x+20} ${y+55}h50M${x+20} ${y+80}h30`,{w:3,s:SOFT});}
/* Ximena: two braids; Beckett: short hair */
function braids(x,s=1,ft=700){const cy=ft-220*s,r=32*s;
  return S(`M${f1(x-r*1.0)} ${f1(cy-r*.2)}Q${f1(x-r*.2)} ${f1(cy-r*1.5)} ${f1(x+r*1.0)} ${f1(cy-r*.2)}`,{w:8})
   +[-1,1].map(k=>S(`M${f1(x+k*r*1.0)} ${f1(cy)}q${f1(k*r*.35)} ${f1(r*.6)} 0 ${f1(r*1.2)}q${f1(-k*r*.3)} ${f1(r*.5)} 0 ${f1(r*1.0)}`,{w:7})+circ(x+k*r*1.0,cy+r*2.3,r*.14,{f:B3,s:B3,w:3,single:1})).join('');}
const ximena=(x,s=1,ft=700,label,o={})=>fig(x,'plain',Object.assign({s,foot:ft,label},o))+braids(x,s,ft);
function crop(x,s=1,ft=700){const cy=ft-220*s,r=32*s;return S(`M${f1(x-r*1.0)} ${f1(cy-r*.3)}Q${f1(x-r*.7)} ${f1(cy-r*1.3)} ${f1(x+r*.2)} ${f1(cy-r*1.15)}Q${f1(x+r*.9)} ${f1(cy-r*1.1)} ${f1(x+r*1.0)} ${f1(cy-r*.3)}`,{w:9});}
const beckett=(x,s=1,ft=700,label,o={})=>fig(x,'plain',Object.assign({s,foot:ft,label},o))+crop(x,s,ft);
/* coins: size, value, and name label (never color alone) */
const CN={q:['25¢','quarter',50],d:['10¢','dime',38],n:['5¢','nickel',44]};
function coin(cx,cy,k,s=1,o={}){const [v,nm,r]=CN[k];
  return circ(cx,cy,r*s,{f:o.hl?'var(--ok-bg)':SURF,s:o.hl?OK:INK,w:o.hl?7:4,single:1})+circ(cx,cy,r*s*.78,{s:SOFT,w:2,single:1})
   +tx(cx,cy+9*s,v,24*s,{a:'middle',w:'bold'})+(o.nolabel?'':tx(cx,cy+r*s+30*s,nm,20*s,{a:'middle',w:'bold',f:SOFT}));}
function cashbox(x,y,s=1){return box(x,y,200*s,110*s,{f:SURF,w:5})+S(`M${f1(x+20*s)} ${f1(y+30*s)}h${f1(160*s)}`,{w:3})
   +[0,1,2,3].map(i=>box(x+18*s+i*42*s,y+44*s,34*s,46*s,{f:BG,w:3})).join('')+tx(x+100*s,y+140*s,'cash box',18*s,{a:'middle',w:'bold',f:SOFT});}
/* a cardinal: body, crest, tail, beak */
function bird(cx,cy,s=1){return S(`M${f1(cx-40*s)} ${f1(cy)}Q${f1(cx-10*s)} ${f1(cy-40*s)} ${f1(cx+26*s)} ${f1(cy-18*s)}L${f1(cx+20*s)} ${f1(cy-48*s)}L${f1(cx+38*s)} ${f1(cy-24*s)}Q${f1(cx+44*s)} ${f1(cy+16*s)} ${f1(cx+6*s)} ${f1(cy+22*s)}L${f1(cx-62*s)} ${f1(cy+36*s)}Z`,{f:B3,s:INK,w:4})
   +S(`M${f1(cx+38*s)} ${f1(cy-22*s)}l${f1(16*s)} ${f1(6*s)}l${f1(-14*s)} ${f1(6*s)}`,{f:'#F2C14E',w:3})+`<circle cx="${f1(cx+26*s)}" cy="${f1(cy-22*s)}" r="${f1(3.5*s)}" style="fill:${INK}"/>`
   +S(`M${f1(cx-6*s)} ${f1(cy+22*s)}v${f1(18*s)}M${f1(cx+8*s)} ${f1(cy+20*s)}v${f1(18*s)}`,{w:3});}
function feeder(x,y,s=1,lab=1){return S(`M${x} ${f1(y+40*s)}V${f1(y+120*s)}`,{w:4})+S(`M${f1(x-60*s)} ${y}h${f1(120*s)}l${f1(-14*s)} ${f1(40*s)}h${f1(-92*s)}Z`,{f:SURF,w:4})+(lab?tx(x,y+150*s,'feeder',18*s,{a:'middle',w:'bold',f:SOFT}):'');}
function windowF(x,y,w,h){return box(x,y,w,h,{f:'#EEF3FA',w:6})+S(`M${x-14} ${y+h+8}H${x+w+14}`,{w:8})+tx(x+w/2,y+h+40,'a cardinal at the feeder, outside the window',18,{a:'middle',w:'bold',f:SOFT});}
function drawing(x,y,s=1){return box(x,y,190*s,150*s,{f:BG,w:4})+`<g transform="translate(${f1(x+100*s)} ${f1(y+82*s)}) scale(${f1(.75*s)})">${bird(0,0,1)}</g>`+S(`M${f1(x+30*s)} ${f1(y+130*s)}h${f1(130*s)}`,{w:3,s:SOFT});}
/* data sheet with marks: C correct, P prompted, N no response */
function dsheet(x,y,marks,d0,step=.45){let g=box(x,y,500,90+marks.length*46,{f:'#FBF6E6',s:B1,w:5})+tx(x+250,y+44,'Data sheet',26,{a:'middle',w:'bold',f:B1})
   +tx(x+40,y+80,'Trial',20,{w:'bold',f:SOFT})+tx(x+250,y+80,'C / P / N',20,{w:'bold',f:SOFT});
  return g+marks.map((m,i)=>an('fu',d0+i*step,tx(x+60,y+120+i*46,String(i+1),22,{a:'middle',w:'bold'})+tx(x+290,y+120+i*46,m,26,{a:'middle',w:'bold',f:m==='C'?OK:m==='N'?B3:INK}))).join('');}
/* five-column voice log; rows appear one by one */
const VLH5=['Who said it','Choice offered','Their answer','What we did','Who I told'];
function vlog5(x,y,w,rows,z=19){const cw=w/5,rh=92;let g=tx(x,y-14,'Voice log',26,{w:'bold',f:B1})+box(x,y,w,52,{f:B1,w:3})+VLH5.map((h,i)=>tx(x+i*cw+12,y+34,h,z+1,{w:'bold',f:ON})).join('');
  rows.forEach(([cells,d],r)=>{g+=an('fu',d,box(x,y+52+r*rh,w,rh,{f:BG,w:3})+cells.map((c,i)=>txw(x+i*cw+12,y+52+r*rh+34,c,z,Math.floor(cw/(z*.56)),{w:'bold'})).join(''));});
  return g;}
/* trial strip cell */
function tcell(x,y,w,h,head,body,col,z=22){return box(x,y,w,h,{f:BG,s:col,w:5})+box(x,y,w,52,{f:col,s:col,w:3})+tx(x+w/2,y+36,head,24,{a:'middle',w:'bold',f:ON})+txw(x+w/2,y+92,body,z,Math.floor(w/(z*.55)),{a:'middle',w:'bold'});}

const SC=[
 /* 1 meet Ximena */
 A=>pageTitle('Meet Ximena',A(0,0))
   +an('fd',A(0,0),ximena(260,1.1,650,'Ximena, 8'))
   +an('fu',A(1,0),drawing(440,140,1.05)+lbl(540,330,'her bird drawing',22,B1))
   +an('fu',A(1,2),feeder(780,200,.9)+`<g transform="translate(780 175)">${bird(0,0,.7)}</g>`)
   +an('fu',A(2,0),box(980,130,560,130,{f:SURF,w:4})+tx(1260,180,'Her family works for the city:',24,{a:'middle',w:'bold'})+tx(1260,222,'mom, parks programs; dad, street crew',22,{a:'middle',w:'bold',f:B1}))
   +an('fu',A(3,0),box(440,400,640,340,{f:BG,s:B1,w:5})+tx(760,445,'Friday store',30,{a:'middle',w:'bold',f:B1})+cashbox(480,480,1)+tx(720,520,'pencils, stickers',22,{w:'bold',f:SOFT}))
   +an('fu',A(3,1.5),box(1120,300,420,140,{f:B1,w:4})+tx(1330,350,'Her goal, her choice:',26,{a:'middle',w:'bold',f:ON})+tx(1330,400,'run the register',30,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(4,0),coin(760,630,'q',.9)+coin(880,630,'d',.9)+coin(990,630,'n',.9))
   +an('fd',A(5,0),beckett(1330,.95,740,'Beckett, RBT'))
   +an('fu',A(5,1),lbl(1000,830,'one short trial at a time',30,B1)),
 /* 2 discrete trial teaching */
 A=>pageTitle('Discrete trial teaching',A(0,0))
   +an('fu',A(0,0),box(160,120,1280,100,{f:B1,w:4})+tx(800,165,'DTT: teaching a skill in small parts',32,{a:'middle',w:'bold',f:ON})+tx(800,202,'through short, repeated trials, each with a clear start and end',22,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(2,0),tcell(70,270,350,330,'1. Instruction','"Which one\'s the quarter?"',B1,26))
   +an('fu',A(3,0),tx(245,560,'+ a prompt,',22,{a:'middle',w:'bold',f:B3})+tx(245,590,'if needed',22,{a:'middle',w:'bold',f:B3}))
   +an('fu',A(4,0),tcell(450,270,350,330,'2. Response','Ximena touches a coin',B1,26)+coin(580,490,'q',.8)+coin(680,490,'d',.8))
   +an('fu',A(5,0),tcell(830,270,350,330,'3. Consequence','right: praise and a sticker she picked',OK,24)+an('fu',A(5,2),tx(1005,520,'not yet: a brief,',22,{a:'middle',w:'bold',f:B3})+tx(1005,552,'neutral correction',22,{a:'middle',w:'bold',f:B3})))
   +an('fu',A(6,0),tcell(1210,270,330,330,'4. Inter-trial interval','a short pause: record and reset',SOFT,24))
   +an('fu',A(6,1),S(`M1375 640Q800 820 245 640`,{w:5,dash:'14 10'})+lbl(800,800,'then the next trial',24,SOFT))
   +an('fu',A(1,0),box(70,800,290,60,{f:BG,w:3})+tx(215,840,'Leaf et al., 2022',20,{a:'middle',i:1})),
 /* 3 discrimination training */
 A=>pageTitle('Discrimination training',A(0,0))
   +an('fu',A(0,0),box(160,120,1280,110,{f:B1,w:4})+tx(800,165,'What it means',32,{a:'middle',w:'bold',f:ON})+tx(800,206,'reinforcing a response when one stimulus is present, and not when another is',22,{a:'middle',w:'bold',f:ON}))
   +an('pop',A(2,0),say_(800,300,'Which one\'s the quarter?',28,420))
   +an('fu',A(2,1),coin(420,480,'q',1.5,{hl:1}))
   +an('fu',A(3,0),lbl(420,640,'SD',40,OK)+lbl(420,680,'discriminative stimulus',22,OK)+tx(420,740,'✓ reinforced',28,{a:'middle',w:'bold',f:OK}))
   +an('fu',A(4,0),coin(900,480,'d',1.5)+coin(1200,480,'n',1.5)+lbl(900,640,'SΔ (S-delta)',32,B3)+lbl(1200,640,'SΔ (S-delta)',32,B3)
     +tx(900,700,'– not reinforced',24,{a:'middle',w:'bold',f:SOFT})+tx(1200,700,'– not reinforced',24,{a:'middle',w:'bold',f:SOFT}))
   +an('fu',A(5,0),box(200,770,1200,100,{f:SURF,w:4})+tx(800,812,'Stimulus control: touching the quarter becomes more likely when asked for',24,{a:'middle',w:'bold',f:B1}))+an('fu',A(6,0),tx(800,852,'likelihood, not force: she still decides',24,{a:'middle',w:'bold',f:OK})),
 /* 4 two ways to run DTT */
 A=>pageTitle('Two ways to run DTT',A(0,0))
   +an('fu',A(0,0),line(180,360,1420,360,{w:7})+circ(180,360,20,{f:B1,s:B1,w:4,single:1})+circ(1420,360,20,{f:B3,s:B3,w:4,single:1})+lbl(800,320,'a range',24,SOFT))
   +an('fu',A(0,1.5),box(1120,140,380,70,{f:BG,w:3})+tx(1310,184,'Leaf et al., 2022',24,{a:'middle',i:1}))
   +an('fu',A(1,0),box(90,420,620,330,{f:BG,s:B1,w:5})+tx(400,470,'Conventional',34,{a:'middle',w:'bold',f:B1})
     +txw(400,520,'A fixed protocol decides each step.',26,34,{a:'middle',w:'bold'})+tx(130,630,'• the exact words',24,{w:'bold'})+tx(130,680,'• where each coin goes',24,{w:'bold'}))
   +an('fu',A(2,0),box(890,420,620,330,{f:BG,s:B3,w:5})+tx(1200,470,'Progressive',34,{a:'middle',w:'bold',f:B3})
     +txw(1200,520,'The teacher adjusts in the moment,',26,36,{a:'middle',w:'bold'})+txw(1200,560,'based on how the learner responds.',26,36,{a:'middle',w:'bold'})
     +tx(930,650,'• trained, and within the plan',24,{w:'bold'})),
 /* 5 watching the learner, not just the sheet */
 A=>pageTitle('Watching the learner, not just the sheet',A(0,0))
   +an('fu',A(1,0),[0,1,2,3,4].map(i=>{const ks=[['d','n','q'],['q','d','n'],['n','q','d'],['d','q','n'],['q','n','d']][i];return an('fu',A(1,i*.5),ks.map((k,c)=>coin(120+c*110,170+i*110,k,.7,{nolabel:1})+(c===2?circ(340,170+i*110,48,{s:B1,w:5,dash:'8 7',single:1}):'')).join(''));}).join('')
     +tx(40,740,'dashed ring: where she touched',20,{w:'bold',f:SOFT}))
   +an('fu',A(1,2),box(400,330,200,70,{f:B3,w:4})+tx(500,375,'side bias',28,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(2,0),`<g opacity=".45">`+box(660,140,300,240,{f:BG,s:SOFT,w:4})+tx(810,185,'rotation chart',22,{a:'middle',w:'bold',f:SOFT})+[0,1,2,3].map(i=>tx(700,230+i*38,`trial ${i+1}: left, mid, right…`,18,{f:SOFT})).join('')+`</g>`
     +lbl(810,420,'right by chance 1 in 3',22,B3))
   +an('fd',A(3,0),beckett(640,.8,820,'Beckett'))
   +an('fu',A(3,1),lbl(930,650,'Beckett moves the quarter to the left',22,B1)+arrow(0,1040,690,830,690,B1,5)+coin(820,760,'q',.8,{hl:1})+coin(930,760,'d',.8)+coin(1040,760,'n',.8)+tx(930,860,'she finds it ✓',24,{a:'middle',w:'bold',f:OK}))
   +an('pop',A(4,0),say_(1240,180,'Which one\'s the quarter?',22,330))
   +an('pop',A(4,.8),say_(1240,300,'Find the quarter.',22,330))
   +an('pop',A(4,1.6),say_(1240,420,'Which one\'s worth 25 cents?',22,360))
   +an('fu',A(5,0),lbl(1240,520,'same words every time: boring, for anyone',20,SOFT)),
 /* 6 adjusting within the plan */
 A=>pageTitle('Adjusting within the plan',A(0,0))
   +an('fu',A(1,0),box(100,130,700,240,{f:'#FBF6E6',s:B1,w:5})+tx(450,175,'Plan: progressive DTT',28,{a:'middle',w:'bold',f:B1})
     +tx(130,230,'✓ Beckett trained to a mastery criterion',24,{w:'bold',f:OK})+tx(130,275,'✓ move coins as needed',24,{w:'bold'})+tx(130,320,'✓ vary the instruction',24,{w:'bold'}))
   +an('fu',A(2,0),box(860,130,640,240,{f:B1,w:4})+tx(1180,195,'Task List F.2',34,{a:'middle',w:'bold',f:ON})+txw(1180,250,'Provide services only after demonstrating competence.',26,38,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(3,0),lbl(450,420,'newer staff need more training to make these calls',22,SOFT))
   +an('fu',A(4,0),S('M800 460V560M800 560L420 650M800 560L1180 650',{w:7})+circ(800,560,14,{f:INK,w:3,single:1})
     +box(180,660,480,140,{f:BG,s:OK,w:5})+tx(420,715,'Inside the plan',30,{a:'middle',w:'bold',f:OK})+tx(420,765,'adjust',28,{a:'middle',w:'bold'}))
   +an('fu',A(4,1.5),box(940,660,480,140,{f:BG,s:B3,w:5})+tx(1180,715,'Outside the plan',30,{a:'middle',w:'bold',f:B3})+tx(1180,765,'ask the supervisor',28,{a:'middle',w:'bold'}))
   +an('fu',A(4,2.5),lbl(1180,850,"don't invent a new procedure",22,B3)),
 /* 7 her no ends the trial */
 A=>pageTitle('Her no ends the trial',A(0,0))
   +an('fu',A(0,0),windowF(980,130,420,300)+feeder(1190,300,.8,0)+`<g transform="translate(1190 280)">${bird(0,0,.75)}</g>`)
   +an('fd',A(0,0),ximena(700,1,700,'Ximena'))
   +an('fu',A(0,1),coin(390,640,'q',.8,{nolabel:1})+coin(300,660,'d',.8,{nolabel:1})+arrow(0,560,600,440,620,INK,5)+lbl(370,730,'coins pushed away',22,INK))
   +an('fu',A(1,0),box(100,130,700,150,{f:B1,w:4})+tx(450,180,"Assent: a child's ongoing yes",30,{a:'middle',w:'bold',f:ON})+tx(450,232,'A no ends the activity.',30,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(2,0),say_(300,380,'Just three more?',26,300)+cross(510,370,26)+lbl(550,380,'not this',24,B3,'start'))
   +an('fd',A(3,0),beckett(1390,.8,740,'Beckett'))
   +an('pop',A(3,.3),bubble(900,490,420,110,['Draw the bird for a minute,','or count the cash box?'],[1260,600,1330,620,1290,600],24))
   +an('fu',A(4,0),drawing(960,620,.9)+lbl(1045,790,'she picks the bird',24,OK))+an('fu',A(5,0),lbl(450,830,'coming back to coins: her choice',24,OK)),
 /* 8 track it */
 A=>pageTitle('Track it',A(0,0))
   +an('fu',A(0,0),vlog5(80,170,1440,[[['Ximena','Coin trials','Pushed away: a no','Paused, offered a choice','Dr. Thibodeaux'],A(2,0)],[['Ximena','Practice materials','Chose the real cash box','Used it next session','Dr. Thibodeaux'],A(3,0)]]))
   +an('fu',A(1,0),lbl(800,520,'who · choice · answer, including no · what we did · who I told',24,SOFT))
   +an('fu',A(4,0),box(320,600,960,110,{f:B3,w:4})+tx(800,668,'A pattern of no is information.',38,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(5,0),tx(560,780,'session too long?',28,{a:'middle',w:'bold',f:B1})+tx(1060,780,'too far from what she cares about?',28,{a:'middle',w:'bold',f:B1})),
 /* 9 structure, without coldness */
 A=>pageTitle('Structure, without coldness',A(0,0))
   +an('fu',A(0,0),`<g opacity=".5">`+box(90,140,560,300,{f:BG,s:SOFT,w:4})+[0,1,2,3,4].map(i=>tx(120,190+i*44,`trial ${i*10+1} to ${i*10+10}`,22,{f:SOFT})).join('')+clock(530,250,50)+tx(370,425,'rigid, long, no choices',22,{a:'middle',w:'bold',f:SOFT})+`</g>`)
   +an('fu',A(0,1),arrow(0,670,290,800,290,INK,6))
   +an('fu',A(0,2),box(830,140,680,300,{f:BG,s:B1,w:5})+tx(1170,185,'the real Friday store',28,{a:'middle',w:'bold',f:B1})+cashbox(870,220,.9)+fig(1220,'plain',{s:.45,foot:400})+braids(1220,.45,400)+fig(1360,'plain',{s:.45,foot:400})+tx(1290,428,'Ximena and a classmate',18,{a:'middle',w:'bold',f:SOFT}))
   +an('fu',A(1,0),card(90,490,900,150,'Catrone et al., 2023: race, disability, and language shape whose learning gets called "behind"',28,{mc:52,s:B3,c:B3}))
   +an('fu',A(2,0),tx(540,682,'Bilingual kids are under-credited when only English counts.',22,{a:'middle',w:'bold',f:B3}))
   +an('fu',A(3,0),box(1040,490,440,270,{f:'#FBF6E6',s:B1,w:5})+tx(1260,535,'her answer',26,{a:'middle',w:'bold',f:B1})+tx(1080,595,'in Spanish',26,{w:'bold'})+tx(1430,595,'✓ C',28,{a:'end',w:'bold',f:OK})+tx(1080,650,'in English',26,{w:'bold'})+tx(1430,650,'✓ C',28,{a:'end',w:'bold',f:OK})+tx(1260,725,'program rule: both count',24,{a:'middle',w:'bold',f:OK}))
   +an('fu',A(4,0),lbl(540,750,'real coins, real store, as soon as they can',26,B1)),
 /* 10 record and report */
 A=>pageTitle('Record and report',A(0,0))
   +dsheet(100,130,['C','C','P','C','N','C','P','C','C','C'],A(0,.3),.35)
   +an('fu',A(0,1),lbl(350,770,'written right after each trial',22,B1))
   +an('fu',A(1,0),box(700,150,820,200,{f:BG,s:B3,w:7})+tx(1110,210,'Many trials in a row without reinforcement?',28,{a:'middle',w:'bold',f:B3})+tx(1110,270,'The program needs a look,',30,{a:'middle',w:'bold'})+tx(1110,315,'not the learner.',30,{a:'middle',w:'bold'}))
   +an('fd',A(2,0),beckett(820,.8,720,'Beckett')+phone(900,450))
   +an('fu',A(2,1),box(1060,430,460,170,{f:BG,s:B1,w:5})+tx(1290,480,'To Dr. Thibodeaux',24,{a:'middle',w:'bold',f:B1})+tx(1290,525,'the same day',30,{a:'middle',w:'bold',f:OK})+tx(1290,570,'Task List E.2',20,{a:'middle',i:1}))
   +an('fu',A(2,2),lbl(1290,680,'C correct · P prompted · N no response',22,SOFT)),
 /* 11 validate, out loud */
 A=>pageTitle('Validate, out loud',A(0,0))
   +an('fd',A(0,0),beckett(300,1,650,'Beckett'))
   +an('pop',A(0,.3),bubble(440,130,560,120,['You found the quarter on the left.','Nice catch.'],[442,175,370,330,442,215],26))
   +an('pop',A(1,0),bubble(440,300,560,120,['You told me you needed a minute.','Thanks for telling me.'],[442,345,370,400,442,385],26))
   +an('fd',A(1,1),ximena(1250,1,650,'Ximena')+drawing(1050,200,.9))
   +an('fu',A(2,0),box(160,740,1280,120,{f:B1,w:4})+tx(800,790,'Validation',32,{a:'middle',w:'bold',f:ON})+tx(800,835,'telling people their knowledge and feelings make sense',26,{a:'middle',w:'bold',f:ON}))
   +an('fu',A(3,0),lbl(720,620,'her no works',30,OK)),
 /* 12 who does what, and the question to carry */
 A=>pageTitle('Who does what',A(0,0))
   +an('fu',A(1,0),box(60,120,600,470,{f:BG,s:B1,w:5})+tx(360,165,'RBT does',30,{a:'middle',w:'bold',f:B1}))
   +['runs trials as trained','adjusts only within the plan','records right away','honors no','keeps the voice log','reports'].map((t,i)=>an('fu',A(1,i*.9),tx(90,220+i*58,'✓ '+t,26,{w:'bold'}))).join('')
   +an('fu',A(2,0),box(690,120,480,470,{f:BG,s:B3,w:5})+tx(930,165,'Supervisor leads',30,{a:'middle',w:'bold',f:B3}))
   +['designs the program','trains to competence','changes the plan'].map((t,i)=>an('fu',A(2,.4+i*1.1),tx(720,225+i*62,'✓ '+t,26,{w:'bold'}))).join('')
   +an('fu',A(3,0),box(1200,120,340,470,{f:SURF,s:OK,w:5})+tx(1370,165,'Ximena and',28,{a:'middle',w:'bold',f:OK})+tx(1370,200,'her family',28,{a:'middle',w:'bold',f:OK})+tx(1370,290,'✓ set the goal',26,{a:'middle',w:'bold'})+cashbox(1270,360,.7))
   +an('fu',A(4,0),box(160,640,1280,200,{f:B1,w:4})+tx(800,700,'The question to carry',26,{a:'middle',w:'bold',f:ON})
     +an('fu',A(5,0),tx(800,760,'Would this session feel like learning, or like testing,',36,{a:'middle',w:'bold',f:ON})+tx(800,808,'to the person in front of me?',36,{a:'middle',w:'bold',f:ON}))),
];
