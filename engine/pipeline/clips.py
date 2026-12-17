"""Render the short audio clips (audio description, read-aloud check-ins, scenarios, lab) into ../out/audio/.
Usage: python clips.py [clip names...]   (no names = all clips)"""
import json, os, sys
from voicelib import say
D=json.load(open('data.json'));L='ABCD';O='../out/audio/'
jobs=[]
for i,(t,d) in enumerate(D['SCENES']): jobs.append((f'ad{i+1:02d}',f'Scene {i+1}: {t}. {d}'))
for i,q in enumerate(D['QUIZ']):
    jobs.append((f'q{i+1}',f'Check-in {i+1}. {q["q"]} '+' '.join(f'Option {L[n]}: {o[0]}' for n,o in enumerate(q['o']))))
    for n,o in enumerate(q['o']): jobs.append((f'q{i+1}{L[n].lower()}',('Correct. ' if o[1] else 'Not quite. ')+o[2]+('' if o[1] else ' Choose another answer and check again.')))
A=D['AP'];e=A['example'];T=D['TERMS']
jobs.append(('ex','Worked example. '+''.join(p[0] for p in e['parts'])+' '+e['q']+' '+' '.join(' '.join(x) for x in e['steps'])+' '+e['note']))
ot=lambda o:('Why it fits: '+o[2]) if o[1] else ('Why it falls short: '+o[2]+' How to fix it: '+o[3])
for n,s in enumerate(A['practice']):
    jobs.append((f's{n+1}q',''.join(p[0] for p in s['parts'])+' '+A['q']+' '+' '.join(f'Option {L[i]}: {o[0]}' for i,o in enumerate(s['opts']))))
    for v in range(3): jobs.append((f's{n+1}{"abc"[v]}','You chose '+L[v]+'. '+ot(s['opts'][v])+' '+A['lensLabel']+': '+s['lens']+' '+A.get('fourLabel','Include, track, validate, honor no')+'. '+' '.join(s['four'])+' A question for your supervisor: '+s['sup']))
for n in range(len(D['LAB']['T'])):
    jobs.append((f'lab{n+1}i',f'Activity {n+1}. '+D['LAB']['I'][n])); jobs.append((f'lab{n+1}x',D['LAB']['X'][n]))
json.dump(dict(jobs),open('clips.json','w'),ensure_ascii=False,indent=0)
only=set(sys.argv[1:])
for name,text in jobs:
    if only and name not in only: continue
    say(text,O+name+'.mp3');print(name,flush=True)
print('DONE',len(jobs))
