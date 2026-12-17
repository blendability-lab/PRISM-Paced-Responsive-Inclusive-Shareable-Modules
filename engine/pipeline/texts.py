"""Write the captions (SRT) and the Markdown text version into ../out/downloads/."""
import json
M=json.load(open('meta.json'))
D=json.load(open('data.json'));N=json.load(open('narr.json'))
S,C,Q,P=D['SCENES'],D['CAPS'],D['QUIZ'],D['PARTS'];FN='../out/downloads/'+M['FN']+'_'
def ts(t):
    ms=int(round(t*1000));h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000);return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'
open(FN+'Captions.srt','w',encoding='utf-8').write(''.join(f"{i+1}\n{ts(a)} --> {ts(b)}\n{C[i][1]}\n\n" for i,(a,b) in enumerate(N['caps'])))
L='ABCD';NP=len(P)
md=['# '+M['title']+': Text Version','','This is the full script of the narrated explainer, a description of what is on screen in each scene, the check-in questions, the apply-it scenarios, and the practice lab. It is written for screen readers and for reading on your own.','',
'## The goal of this lesson','',M['goal']+' By the end, you will be able to:','']+[f'{i+1}. {o}' for i,o in enumerate(M['obj'])]+['','The question to carry: '+M['carry'],'',
'## How this file is organized','',f'- The lesson has {NP} parts. Each part is a level 2 heading.','- Each scene is a level 3 heading, with the narration first, then what is on screen.','- Each part ends with a check-in question. Answer it in the lesson to get feedback and credit. The answers are not listed here.','']
for p,q in enumerate(Q):
    start=Q[p-1]['after']+1 if p else 0
    md+=[f'## Part {p+1}: {P[p]}','']
    for s in range(start,q['after']+1):
        md+=[f'### Scene {s+1}: {S[s][0]}','','**Narration:** '+' '.join(t for sc,t in C if sc==s),'',f'**On screen:** {S[s][1]}','']
    md+=[f'### Check-in {p+1}','',q['q'],'']+[f'- {L[n]}. {o[0]}' for n,o in enumerate(q['o'])]+['']
A=D['AP'];e=A['example']
md+=[f'## Part {NP+1}: Apply it to real life','',A['intro'],'',
 f'### Worked example: {e["setting"]}','',''.join(p[0] for p in e['parts']),'',e['q'],'']+[f'{i+1}. **{a}** {b}' for i,(a,b) in enumerate(e['steps'])]+['',e['note'],'']
for n,s in enumerate(A['practice']):
    md+=[f'### Scenario {n+1}: {s["setting"]}','',''.join(p[0] for p in s['parts']),'',A['q'],'']+[f'- {L[i]}. {o[0]}' for i,o in enumerate(s['opts'])]+['','#### Feedback (read after you choose)','']
    md+=[f'- **{L[i]}:** '+(f'Why it fits: {o[2]}' if o[1] else f'Why it falls short: {o[2]} How to fix it: {o[3]}') for i,o in enumerate(s['opts'])]
    md+=['',f'**{A["lensLabel"]}:** {s["lens"]}','','**'+A.get('fourLabel','Include, track, validate, honor no')+':**','']+[f'- {t}' for t in s['four']]+['',f'**A question for your supervisor:** {s["sup"]}','']
LB=D['LAB']
md+=[f'## Part {NP+2}: Practice lab','','Three short activities. Do them in the lesson to get feedback. Each one works with a keyboard and a screen reader.','']
md+=[f'{n+1}. **{t}.** {LB["I"][n]}' for n,t in enumerate(LB['T'])]+['']
md+=M['mdextra']+['## Key ideas','']+['- '+x for x in M['keyideas']]+['','## References','']
from refs import REFS
md+=[f'- {a}*{t}*{b}' for a,t,b in REFS]+['']
open(FN+'Text_Version.md','w',encoding='utf-8').write('\n'.join(md))
print('ok')
