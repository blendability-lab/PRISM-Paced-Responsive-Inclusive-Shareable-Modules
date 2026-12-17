import os
from pathlib import Path
ROOT=Path(os.environ.get('EXPLAINER_ROOT','.'))  # repo root; run.py sets AXE_PATH directly
# Chrome: set CHROME_PATH to use an installed Chrome; otherwise Playwright's own Chromium is used
LAUNCH=dict(executable_path=os.environ['CHROME_PATH']) if os.environ.get('CHROME_PATH') else {}
PORT=int(os.environ.get('TEST_PORT','8765'))
import asyncio, sys, subprocess, time, os
from playwright.async_api import async_playwright
import os;OUT=os.path.abspath('../out'); T='./test'
h=open(OUT+'/index.html').read()
h=h.replace('requestAnimationFrame(loop);\n}\n</script>','requestAnimationFrame(loop);\nwindow.__t={render,sc,get k(){return k},open:()=>{QUIZ.forEach((q,i)=>done.add(i));renderParts(true);},openQuiz,goApply,goLab,apDone,renderApply};\n}\n</script>',1)
open(OUT+'/_test.html','w').write(h)
srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'-d',OUT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH,args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1400,'height':1000})
    errs=[];pg.on('console',lambda m: errs.append(m.text) if m.type in('error','warning') else None);pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    await pg.goto('http://localhost:'+str(PORT)+'/_test.html');await pg.wait_for_timeout(1500)
    n=await pg.evaluate('__t.sc.length')
    which=[int(x) for x in sys.argv[1:]] or range(n)
    for i in which:
      await pg.evaluate(f'(()=>{{const t=__t;t.render({i},t.sc[{i}].start*t.k,(t.sc[{i}].end-t.sc[{i}].start)*t.k-0.05);}})()')
      await pg.wait_for_timeout(300)
      await pg.locator('#stage').screenshot(path=f'{T}/scene{i+1:02d}.png')
    print('errors:',errs[:10])
    await b.close()
try:
    asyncio.run(main())
finally:
    srv.terminate()
