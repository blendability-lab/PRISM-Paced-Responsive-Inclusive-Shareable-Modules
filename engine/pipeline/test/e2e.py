import os
from pathlib import Path
ROOT=Path(os.environ.get('EXPLAINER_ROOT','.'))  # repo root; run.py sets AXE_PATH directly
# Chrome: set CHROME_PATH to use an installed Chrome; otherwise Playwright's own Chromium is used
LAUNCH=dict(executable_path=os.environ['CHROME_PATH']) if os.environ.get('CHROME_PATH') else {}
PORT=int(os.environ.get('TEST_PORT','8766'))
import asyncio, subprocess, time, json, sys
from playwright.async_api import async_playwright
import os;OUT=os.path.abspath('../out')
h=open(OUT+'/index.html').read()
h=h.replace('requestAnimationFrame(loop);\n}\n</script>','requestAnimationFrame(loop);\nwindow.__t={openQuiz,QUIZ,get done(){return done}};\n}\n</script>',1)
assert 'window.__t' in h
open(OUT+'/_test.html','w').write(h)
srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'-d',OUT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
AXE=open(os.environ.get('AXE_PATH',str(ROOT/'node_modules/axe-core/axe.min.js'))).read()
VIOL=[]
async def axe(pg,label):
    await pg.add_script_tag(content=AXE)
    r=await pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']}).then(r=>r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    print('AXE',label,r)
    VIOL.extend(label+': '+x for x in r)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    pg=await b.new_page(viewport={'width':1300,'height':1000})
    errs=[];pg.on('pageerror',lambda e: errs.append(str(e)));pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    await pg.goto('http://localhost:'+str(PORT)+'/_test.html');await pg.wait_for_timeout(1200)
    await axe(pg,'start')
    D=json.load(open('./data.json'))
    for i,q in enumerate(D['QUIZ']):
        await pg.evaluate(f'__t.openQuiz({i})');await pg.wait_for_timeout(200)
        if i==0:
            await pg.check('#quiz input[value="1"]');await pg.click('#qCheck');await pg.wait_for_timeout(100)
            print('wrong fb:',(await pg.inner_text('#fb'))[:100].replace('\n',' '))
            await axe(pg,'quiz')
        ci=[n for n,o in enumerate(q['o']) if o[1]][0]
        await pg.check(f'#quiz input[value="{ci}"]');await pg.click('#qCheck');await pg.wait_for_timeout(100)
        await pg.click('#qGo');await pg.wait_for_timeout(300)
    print('prog:',await pg.inner_text('#prog'))
    for n,s in enumerate(D['AP']['practice']):
        await pg.check(f'#scen{n} input[value="{n%3}"]');await pg.click(f'#scen{n} button[type=submit]');await pg.wait_for_timeout(150)
        if n==0: print('scen fb:',(await pg.inner_text(f'#scen{n} .fb'))[:200].replace('\n',' '))
    await axe(pg,'apply')
    await pg.screenshot(path='./test/apply.png',full_page=True)
    await pg.click('#toLab');await pg.wait_for_timeout(300)
    L=D['LAB']
    for n in (0,1):
        Q=L['pairs'][n]
        for i,c in enumerate(Q):
            await pg.check(f'#lab{n} input[name=pr{n}_{i}][value="{c[2] if i else (c[2]+1)%len(c[1])}"]')
        await pg.click(f'#lab{n} button[data-act=pairCheck]');await pg.wait_for_timeout(100)
        print('pair wrong:',(await pg.inner_text(f'#lab{n} .fb'))[:160].replace('\n',' '))
        await pg.check(f'#lab{n} input[name=pr{n}_0][value="{Q[0][2]}"]');await pg.click(f'#lab{n} button[data-act=pairCheck]');await pg.wait_for_timeout(100)
        print('pair ok:',(await pg.inner_text(f'#lab{n} .lx'))[:80].replace('\n',' '))
    for i,c in enumerate(L['sort']):
        await pg.click(f'#lab2 .dcard[data-card="{i}"]');await pg.click(f'#lab2 button[data-place="{c[1] if i else 1}"]');await pg.wait_for_timeout(50)
    await pg.click('#lab2 button[data-act=sortCheck]');await pg.wait_for_timeout(100)
    print('sort wrong:',(await pg.inner_text('#lab2 .fb'))[:200].replace('\n',' '))
    await pg.click('#lab2 .dcard[data-card="0"]');await pg.click('#lab2 button[data-place="0"]');await pg.click('#lab2 button[data-act=sortCheck]');await pg.wait_for_timeout(150)
    await axe(pg,'lab')
    print('prog:',await pg.inner_text('#prog'))
    await pg.screenshot(path='./test/lab.png',full_page=True)
    print('errors',errs)
    # Reflow (WCAG 1.4.10): no sideways scrolling at phone, tablet and laptop widths
    for w in (320,768,1280):
        await pg.set_viewport_size({'width':w,'height':900});await pg.wait_for_timeout(300)
        sw=await pg.evaluate('document.documentElement.scrollWidth')
        print(f'reflow {w}px: page width {sw}px', 'OK' if sw<=w+1 else 'SIDEWAYS SCROLL')
        if sw>w+1: VIOL.append(f'reflow at {w}px: page is {sw}px wide')
    await b.close()
    if VIOL or errs:
        print('FAILED:', len(VIOL), 'accessibility or layout problems,', len(errs), 'page errors'); sys.exit(1)
    print('PASSED: no axe violations, no page errors, reflow OK')
try:
    asyncio.run(main())
finally:
    srv.terminate()
