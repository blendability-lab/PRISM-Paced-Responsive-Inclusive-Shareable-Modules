"""Package ../out into ../dist: a course standalone zip and a SCORM 1.2 zip."""
import shutil, zipfile, json
M=json.load(open('meta.json'));FN=M['FN']
from pathlib import Path
O=Path('../out'); D=Path('../dist'); shutil.rmtree(D,ignore_errors=True); D.mkdir()
SHARED=['index.html','narration.mp3','fonts','audio','downloads']
def copy(dst):
    dst.mkdir(parents=True)
    for s in SHARED:
        if not (O/s).exists(): print('NOTE: skipping missing', s); continue
        (shutil.copytree if (O/s).is_dir() else shutil.copy)(O/s,dst/s)
def zipdir(src,zp):
    with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED) as z:
        for f in sorted(src.rglob('*')):
            if f.is_file(): z.write(f,f.relative_to(src).as_posix())
c=D/'course_standalone'; copy(c)
s=D/'scorm'; copy(s)
files=sorted(f.relative_to(s).as_posix() for f in s.rglob('*') if f.is_file())
(s/'imsmanifest.xml').write_text(open('manifest.xml').read().replace('@@ID@@',M['scorm']).replace('@@TITLE@@',M['title']).replace('@@FILES@@','\n'.join(f'      <file href="{f}"/>' for f in files)))
zipdir(c,D/(FN+'_Course_Standalone.zip')); zipdir(s,D/(FN+'_SCORM12.zip'))
print(sorted(p.name for p in D.iterdir()))
