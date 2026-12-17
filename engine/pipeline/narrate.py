"""Render the full narration (../out/narration.mp3) from data.json CAPS and write narr.json (caption timings)."""
import json, os, tempfile, numpy as np, soundfile as sf, subprocess
from voicelib import synth
D=json.load(open('data.json'));C=D['CAPS']
out=[];t=0.5;caps=[];sr=24000
out.append(np.zeros(int(sr*0.5),dtype=np.float32))
for i,(s,txt) in enumerate(C):
    if i and C[i-1][0]!=s:
        out.append(np.zeros(int(sr*0.9),dtype=np.float32));t+=0.9
    a,sr=synth(txt);a=a.astype(np.float32)
    # trim leading/trailing near-silence
    nz=np.where(np.abs(a)>0.01)[0]
    if len(nz):a=a[max(0,nz[0]-240):nz[-1]+480]
    d=len(a)/sr;caps.append([round(t,2),round(t+d,2)]);out.append(a);t+=d
    out.append(np.zeros(int(sr*0.35),dtype=np.float32));t+=0.35
    print(i,round(d,2),flush=True)
out.append(np.zeros(int(sr*2.0),dtype=np.float32));t+=2.0
with tempfile.TemporaryDirectory() as td:
    wav=os.path.join(td,'narr.wav');sf.write(wav,np.concatenate(out),sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-ac','1','-b:a','64k','../out/narration.mp3'],check=True)
json.dump({'caps':caps,'total':round(t,2)},open('narr.json','w'))
print('total',round(t,2))
