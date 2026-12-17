"""Assemble ../out/index.html for one module from the shared page shell.

Run from the module work folder (run.py does this). Reads data.json, meta.json and
narr.json made by content.py and narrate.py. Usage: python build.py [completion|first-try|split]
"""
import json, re, sys, html
esc=html.escape
mode = sys.argv[1] if len(sys.argv) > 1 else 'completion'
D = json.load(open('data.json')); N = json.load(open('narr.json'))
NP = len(D['PARTS']); NQ = len(D['QUIZ']); NL = len(D['LAB']['T'])
mins, secs = divmod(round(N['total']), 60)
M = json.load(open('meta.json')); FN = M['FN']

def rep(s, pairs, where):
    for a, b in pairs:
        assert a in s, f'{where}: missing {a[:70]!r}'
        s = s.replace(a, b)
    return s

# ---------- page shell ----------
A = open('partA.html').read().replace('@@CSS_ORIG@@', open('css_orig.css').read().rstrip())
A = A.replace('<title>', '<meta name="description" content="'+esc(M['search'])+'">\n<title>', 1)
A = re.sub(r'/\* VOICE:.*?\*/', '''/* VOICE: warm, clear teaching voice; one idea per scene.
   IDEA: '''+M['idea']+'''
   PICTURE: a 16:9 page of hand-drawn line sketches; graphs with distinct marker shapes and labels, never color alone.
   COLOUR and TYPE: UIC Navy Pier Blue #001E62 and Fire Engine Red #D50032 on white; Arial. */''', A, flags=re.S)
A = rep(A, [
 ('<title>Reinforcement and Punishment Explainer</title>', '<title>'+M['title']+' Explainer</title>'),
 ('<h1>Reinforcement and Punishment</h1>', '<h1>'+M['title']+'</h1>'),
 ('<p>A narrated explainer. It has six short parts, and each part ends with a check-in. Parts unlock in order. Then Part 7 asks you to apply what you learned to real-life scenarios, and Part 8 is a practice lab. Once you finish the six check-ins, you can jump to any scene.</p>',
  f'<p>A narrated explainer on {M["about"]} It has {NP} short parts, and each part ends with a check-in. Parts unlock in order. Then Part {NP+1} asks you to apply what you learned to real-life situations, and Part {NP+2} is a practice lab. Once you finish the {NQ} check-ins, you can jump to any scene.</p>'),
 ('Part 7: Apply it to real life</h2>', f'Part {NP+1}: Apply it to real life</h2>'),
 ('Part 8: Practice lab</h2>', f'Part {NP+2}: Practice lab</h2>'),
 ('Check-ins: 0 of 6 complete', f'Check-ins: 0 of {NQ} complete'),
 ('/* Part 7: apply it.', '/* Apply it.'), ('/* Part 8: practice lab */', '/* Practice lab */'),
], 'partA')
A = A.replace('</style>', '.goal{margin:1rem 0 1.25rem}.goal h2{margin-top:0}\n.labfig{margin:0 0 1rem}.labfig svg{width:100%;max-width:840px;height:auto;display:block}.labfig figcaption{font-size:.95rem;margin-top:.4rem}\n</style>', 1)
A = A.replace('<main>\n', '<main>\n  '+'<section class="card goal" aria-labelledby="goalH"><h2 id="goalH">The goal of this lesson</h2><p>'+esc(M['goal'])+'</p><p>By the end, you will be able to:</p><ol>'+''.join('<li>'+esc(o)+'</li>' for o in M['obj'])+'</ol><p><strong>The question to carry:</strong> '+esc(M['carry'])+'</p></section>'+'\n', 1)
assert 'goalH' in A
dl = f'''<li><a href="downloads/{FN}_Quick_Notes.docx" download>Quick notes (Word)</a><p>{M['notesdesc']} Easy to edit, enlarge, or add your own notes to.</p></li>
          <li><a href="downloads/{FN}_Quick_Notes.pdf" download>Quick notes (PDF)</a><p>The same notes, tagged for screen readers and ready to print.</p></li>
          <li><a href="narration.mp3" download="{FN}_Audio.mp3">Audio only (MP3, {mins} minutes {secs} seconds)</a><p>The narration, to play on your phone later. The check-in questions are not in the audio.</p></li>
          <li><a href="downloads/{FN}_Captions.srt" download>Captions (SRT)</a><p>Timed captions that match the MP3. Most video and audio players can load them.</p></li>
          <li><a href="downloads/{FN}_Text_Version.md" download>Text version (Markdown)</a><p>The full script, what is on screen in each scene, the check-in questions, and the Part {NP+1} scenarios, with clear headings for a screen reader.</p></li>'''
A = re.sub(r'<li><a href="downloads/Explainer_Quick_Notes\.docx".*?Text_Version\.md" download>.*?</li>', dl, A, flags=re.S)
assert 'downloads/Explainer_' not in A, 'download links were not renamed'
A = A.replace('.sgrid{', '.sgrid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem;align-items:stretch}\n.scell .note{margin:0 0 .3rem;font-size:.9rem}\n@media(max-width:700px){.sgrid3{grid-template-columns:minmax(0,1fr)}}\n.sgrid{', 1).replace('.sgrid{', '.sgrid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;align-items:stretch}\n@media(max-width:700px){.sgrid2{grid-template-columns:minmax(0,1fr)}}\n.sgrid{', 1)

# ---------- scenes: data + timing + drawings ----------
old = open('scenes.js').read()
timing = old[old.index('/* estimated timing'):old.index('/* ---------- sketch helpers')]
timing = re.sub(r'const NARR=\{.*?\};', 'const NARR=' + json.dumps({'src': 'narration.mp3', 'caps': N['caps'], 'total': N['total']}) + ';', timing, flags=re.S)
helpers = open('helpers.js').read()
head = helpers.split('\n', 2)
scenes = head[0] + '\n' + head[1] + '\n' + 'const D=' + json.dumps(D, ensure_ascii=False) + ';\nconst SCENES=D.SCENES,CAPS=D.CAPS,QUIZ=D.QUIZ;\n\n' + timing + head[2] + open('draw.js').read()

# ---------- runtime ----------
C = open('partC.js').read().replace('@@SCORE_MODE@@', mode)
a, b = C.index('/* ---------- Part 7: apply it'), C.index('/* ---------- gating')
C = C[:a] + open('applylab.js').read() + C[b:]
C = re.sub(r"const PARTS=\[[^\]]*\];", 'const PARTS=D.PARTS;', C)
C = C.replace('rp-explainer', M['key'])
C = re.sub(r'/\* Grade sent to the course site.*?\*/', "/* Grade sent to the course site when every part is done:\n   'completion' = 100 for finishing (the default for this lesson)\n   'first-try'  = percent of check-ins answered right on the first try\n   'split'      = 50 for finishing + 50 x first-try percent */", C, flags=re.S)
C = rep(C, [
 ("'Explainer response summary'", "'"+M['title']+" explainer response summary'"),
 ("L.push(`Scenario ${n+1} (${s.setting}): ${s.parts.map(p=>p[0]).join('')}`,`  Your first answer: ${r?r+'. '+TERMS[LTR.indexOf(r)]:'(not answered)'}`,`  Right on the first try: ${r?(LTR.indexOf(r)===s.answer?'Yes':'No'):'-'}`,`  Correct answer: ${LTR[s.answer]}. ${TERMS[s.answer]}`,'');",
  "L.push(`Scenario ${n+1} (${s.setting}): ${s.parts.map(p=>p[0]).join('')}`,`  Your choice: ${r?r+'. '+s.opts[LTR.indexOf(r)][0]:'(not answered)'}`,`  Choice that fits: ${LTR[s.opts.findIndex(o=>o[1])]}`,'');"),
 ("'Your FIRST answer to each item is listed. You kept going until you found the right answer.'", "'Your FIRST answer to each check-in is listed, and your choice for each scenario.'"),
 ("a.download='Explainer_My_Responses.txt'", f"a.download='{FN}_My_Responses.txt'"),
 ("`Lesson complete. Check-ins: ${NQ} of ${NQ}, ${firstRight()} right on the first try. Scenarios: ${AP.practice.length} of ${AP.practice.length}. Practice lab: 4 of 4.`",
  "`Lesson complete. Check-ins: ${NQ} of ${NQ}, ${firstRight()} right on the first try. Scenarios: ${AP.practice.length} of ${AP.practice.length}. Practice lab: ${NLAB} of ${NLAB}.`"),
 ("`Check-ins and scenarios complete. Next: Part 8, practice lab, ${labDone.size} of 4 activities done.`", "`Check-ins and scenarios complete. Next: Part ${PL}, practice lab, ${labDone.size} of ${NLAB} activities done.`"),
 ("Next: Part 7, ${apDone.size}", "Next: Part ${PA}, ${apDone.size}"),
 ("You are on part ${g+1} of 8.`", "You are on part ${g+1} of ${PL}.`"),
 ('<h3>Part 7: Apply it to real life', '<h3>Part ${PA}: Apply it to real life'),
 ('<span class="n">7</span>', '<span class="n">${PA}</span>'),
 ('const op=allDone()&&apDone.size===AP.practice.length,dn=labDone.size===4;', 'const op=allDone()&&apDone.size===AP.practice.length,dn=labDone.size===NLAB;'),
 ('<h3>Part 8: Practice lab', '<h3>Part ${PL}: Practice lab'),
 ('<span class="n">8</span><span>Four quick activities</span>', '<span class="n">${PL}</span><span>Three quick activities</span>'),
 ("last?'Continue to part 7: Apply it':", "last?'Continue to part '+PA+': Apply it':"),
 ('const SEE=[[3,4],[5,6],[8,8],[9,9]],SEEFX=[10,10],SEEMAP=[11,11];\n', ''),
 ('Scene ${i+1} of 12:', 'Scene ${i+1} of ${SCENES.length}:'),
 ("say('Part 8 is locked. Finish the Part 7 scenarios first.')", "say(`Part ${PL} is locked. Finish the Part ${PA} scenarios first.`)"),
 ("say('Part 7 is locked. Finish all six check-ins first.')", "say(`Part ${PA} is locked. Finish all ${NQ} check-ins first.`)"),
 ("n.textContent='This lesson is connected to your course site. Your progress is saved there, and your completion is sent when you finish every part: the six check-ins, the Part 7 scenarios, and the Part 8 practice lab.';",
  "n.textContent=`This lesson is connected to your course site. Your progress is saved there, and your completion is sent when you finish every part: the ${NQ} check-ins, the Part ${PA} scenarios, and the Part ${PL} practice lab.`;"),
 ("$('resetQ').addEventListener('click',()=>{done=new Set();first={};maxF=0;apDone=new Set();resp={};labDone=new Set();labFirst={};st.sort={};st.sel=null;st.build=0;st.spot=0;",
  "$('resetQ').addEventListener('click',()=>{done=new Set();first={};maxF=0;apDone=new Set();resp={};labDone=new Set();labFirst={};st.sort={};st.sel=null;"),
], 'partC')
# the Apply scenarios list "Scenario n (setting)" in the summary; keep the lab lines generic
for bad in ['Canvas', 'Part 7', 'Part 8', 'six', 'labDone.size===4']:
    hits = [m.start() for m in re.finditer(re.escape(bad), C)]
    if hits: print('NOTE partC still contains', repr(bad), 'x', len(hits), [C[h-60:h+40].replace('\n', ' ') for h in hits[:3]])

W = open('widget.html').read().replace('Best inside Canvas, where a floating button can end up off screen','Best inside a course site, where a floating button can end up off screen')
html = A + scenes + C + W
open('../out/index.html', 'w').write(html)
print('index.html', len(html), 'bytes;', mins, 'min', secs, 's narration')
