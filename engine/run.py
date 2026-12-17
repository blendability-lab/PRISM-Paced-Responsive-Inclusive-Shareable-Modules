#!/usr/bin/env python3
"""Build one explainer module, start to finish.

    python run.py modules/one-trial-at-a-time                 # every stage
    python run.py modules/one-trial-at-a-time --stages build,notes,texts,dist,test
    python run.py modules/one-trial-at-a-time --list          # show the stages

Folders it makes (all ignored by git):
    build/<slug>/work   the pipeline files + this module's files, where each step runs
    build/<slug>/out    the finished lesson: index.html, narration.mp3, audio/, downloads/, fonts/
    build/<slug>/dist   the course standalone zip, the SCORM 1.2 zip, and the all-files bundle
"""
import argparse, json, os, shutil, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PIPE = ROOT / 'pipeline'

STAGES = [
    ('content', 'Run content.py: write data.json and meta.json from the module content'),
    ('narrate', 'Render the full narration with Kokoro (narration.mp3, narr.json). Slow: several minutes on a laptop CPU'),
    ('clips',   'Render the short audio clips (audio description, read-aloud check-ins, feedback). Slow'),
    ('build',   'Assemble out/index.html from the page shell, the scenes, and the module data'),
    ('notes',   'Write the quick notes Word file and convert it to a tagged PDF with LibreOffice'),
    ('texts',   'Write the captions (SRT) and the Markdown text version'),
    ('fonts',   'Copy the OpenDyslexic fonts from assets/fonts into out/fonts (skipped if missing)'),
    ('dist',    'Make the course standalone zip and the SCORM 1.2 zip'),
    ('test',    'End-to-end test with Playwright and axe-core (WCAG 2.1 A and AA rules), plus a reflow check'),
    ('shots',   'Screenshot every scene end state into build/<slug>/work/test/ for the layout check'),
    ('bundle',  'Zip everything a course builder needs into dist/<FN>_All_Files.zip'),
]

def sh(cmd, cwd, env=None):
    print('$', ' '.join(map(str, cmd)), flush=True)
    r = subprocess.run(cmd, cwd=cwd, env=env)
    if r.returncode: sys.exit(f'Step failed: {" ".join(map(str, cmd))}')

def prepare(mod, work, out):
    """Copy the shared pipeline, then the module's files (module files win on a name clash)."""
    work.mkdir(parents=True, exist_ok=True)
    for d in (out, out / 'audio', out / 'downloads', work / 'test'): d.mkdir(parents=True, exist_ok=True)
    for f in PIPE.iterdir():
        if f.is_file() and f.suffix in ('.py', '.js', '.html', '.css', '.xml'): shutil.copy(f, work / f.name)
    for f in (PIPE / 'test').glob('*.py'): shutil.copy(f, work / 'test' / f.name)
    for f in mod.iterdir():
        if not f.is_file() or f.suffix == '.md': continue
        if f.name == 'draw.js':
            # scene drawings = shared sketch helpers + this module's draw code
            (work / 'draw.js').write_text((PIPE / 'draw_helpers.js').read_text() + '\n' + f.read_text())
        elif f.name == 'pronunciations.py':
            shutil.copy(f, work / 'module_pronunciations.py')
        else:
            shutil.copy(f, work / f.name)

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('module', nargs='?', help='path to a module folder, e.g. modules/one-trial-at-a-time')
    ap.add_argument('--stages', help='comma-separated stages to run (default: all)')
    ap.add_argument('--score', default='completion', choices=['completion', 'first-try', 'split'],
                    help='what the SCORM package reports as the grade (default: completion)')
    ap.add_argument('--list', action='store_true', help='list the stages and exit')
    a = ap.parse_args()
    if a.list or not a.module:
        for n, d in STAGES: print(f'  {n:8} {d}')
        return
    mod = (ROOT / a.module).resolve() if not Path(a.module).is_absolute() else Path(a.module)
    if not (mod / 'content.py').is_file(): sys.exit(f'{mod} has no content.py')
    slug = mod.name
    base = ROOT / 'build' / slug; work, out = base / 'work', base / 'out'
    want = [s.strip() for s in a.stages.split(',')] if a.stages else [n for n, _ in STAGES]
    unknown = set(want) - {n for n, _ in STAGES}
    if unknown: sys.exit(f'Unknown stage(s): {", ".join(sorted(unknown))}. Try --list.')

    cfg = json.loads((ROOT / 'config.json').read_text()) if (ROOT / 'config.json').is_file() else {}
    env = dict(os.environ)
    for k, e in (('author', 'EXPLAINER_AUTHOR'), ('voice', 'KOKORO_VOICE'), ('speed', 'KOKORO_SPEED'), ('model_dir', 'KOKORO_MODEL_DIR')):
        if cfg.get(k) not in (None, '') and e not in env:
            v = str(cfg[k])
            if k == 'model_dir' and not Path(v).is_absolute(): v = str(ROOT / v)
            env[e] = v
    env.setdefault('KOKORO_MODEL_DIR', str(ROOT / 'models'))
    env.setdefault('AXE_PATH', str(ROOT / 'node_modules' / 'axe-core' / 'axe.min.js'))
    py = sys.executable

    prepare(mod, work, out)
    for stage, _ in STAGES:
        if stage not in want: continue
        print(f'\n== {stage}', flush=True)
        if stage == 'content': sh([py, 'content.py'], work, env)
        elif stage == 'narrate': sh([py, 'narrate.py'], work, env)
        elif stage == 'clips': sh([py, 'clips.py'], work, env)
        elif stage == 'build':
            if not (work / 'narr.json').is_file(): sys.exit('No narr.json yet. Run the narrate stage first.')
            sh([py, 'build.py', a.score], work, env)
        elif stage == 'notes':
            sh([py, 'notes.py'], work, env)
            fn = json.loads((work / 'meta.json').read_text())['FN']
            docx = out / 'downloads' / f'{fn}_Quick_Notes.docx'
            office = shutil.which('soffice') or shutil.which('libreoffice')
            if not office: print('NOTE: LibreOffice not found, so no PDF. Install it, or export the Word file to a tagged PDF yourself.')
            else:
                # UseTaggedPDF keeps headings, lists and table headers for screen readers
                sh([office, '--headless', '--convert-to',
                    'pdf:writer_pdf_Export:{"UseTaggedPDF":{"type":"boolean","value":"true"}}',
                    '--outdir', str(docx.parent), str(docx)], work, env)
        elif stage == 'texts': sh([py, 'texts.py'], work, env)
        elif stage == 'fonts':
            src = ROOT / 'assets' / 'fonts'; fonts = sorted(src.glob('*.woff*')) if src.is_dir() else []
            if not fonts: print('NOTE: no fonts in assets/fonts. The OpenDyslexic option falls back to system fonts. See README.')
            else:
                (out / 'fonts').mkdir(exist_ok=True)
                for f in fonts: shutil.copy(f, out / 'fonts' / f.name)
        elif stage == 'dist': sh([py, 'dist.py'], work, env)
        elif stage == 'test': sh([py, 'test/e2e.py'], work, env)
        elif stage == 'shots': sh([py, 'test/shots.py'], work, env)
        elif stage == 'bundle':
            fn = json.loads((work / 'meta.json').read_text())['FN']
            dist = base / 'dist'; dist.mkdir(exist_ok=True)
            zp = dist / f'{fn}_All_Files.zip'
            with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
                for f in sorted(dist.glob('*.zip')):
                    if f != zp: z.write(f, f.name)
                for f in sorted((out / 'downloads').glob('*')): z.write(f, f.name)
                if (out / 'narration.mp3').is_file(): z.write(out / 'narration.mp3', f'{fn}_Audio.mp3')
            print('wrote', zp.relative_to(ROOT))
    print('\nDone. Lesson:', (out / 'index.html').relative_to(ROOT))

if __name__ == '__main__':
    main()
