"""python3 playtest.py <game-dir> [seconds]
Bot run with pictures, then simulated phone tilt, drop detection and saving across a reload. Every line should say ok.
Needs: pip install playwright (and a Chromium). The game must set window.__g={C,sim,draw,...} and play itself when window.__BOT is set."""
import asyncio,sys
from common import ready,ARGS
from playwright.async_api import async_playwright
d=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 150;o=ready(d);U=f'file://{o}/index.html';bad=[]
def ok(n,v,x=''): print('ok  ' if v else 'FAIL',n,x,flush=True);v or bad.append(n)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS);errs=[]
    g=await b.new_page(viewport={'width':400,'height':860});g.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await g.add_init_script('window.__CAP=1;window.__BOT=1');await g.goto(U);await g.wait_for_timeout(600)
    await g.evaluate('for(let i=0;i<5;i++)__g.C.frame(1/30)');await g.screenshot(path=o+'/shot-menu.png',timeout=90000)
    await g.evaluate('()=>{__g.C.opt.goal=Math.min(120,__g.C.opt.goal);__g.C.quick()}')
    for i in range(1,7):
      t=N*i//6;await g.evaluate(f'()=>{{while(__g.C.time<{t}){{__g.C.time+=1/30;__g.sim(1/30)}};for(let i=0;i<6;i++)__g.C.frame(1/30)}}');await g.screenshot(path=f'{o}/shot-{t}.png',timeout=90000)
    ok('bot run without page errors',not errs,' | '.join(errs[:3]));await g.close()
    errs.clear();c=await b.new_context(viewport={'width':240,'height':480});g=await c.new_page();g.on('pageerror',lambda e:errs.append(str(e)[:300]));await g.goto(U)
    await g.evaluate('''()=>{window.tilt=[3,-5];window.wob=.4;setInterval(()=>{const D=Math.PI/180,t=performance.now()/1000,r=(tilt[0]+Math.sin(t*3)*wob)*D,f=(tilt[1]+Math.cos(t*2)*wob)*D;dispatchEvent(Object.assign(new Event('devicemotion'),{accelerationIncludingGravity:{x:-9.8*Math.sin(r),y:-9.8*Math.sin(f),z:9.8*Math.cos(r)*Math.cos(f)}}))},16)}''')
    await g.click('#cont')
    for _ in range(160):
      await g.wait_for_timeout(500)
      if await g.evaluate('__g.C.mode')=='play': break
    for n,t,f in [('level','[3,-5]',lambda x,y:abs(x)<.2 and abs(y)<.2),('right','[12,-5]',lambda x,y:x>.6),('left','[-6,-5]',lambda x,y:x<-.6),('forward','[3,4]',lambda x,y:y>.6),('back','[3,-14]',lambda x,y:y<-.6)]:
      await g.evaluate(f'tilt={t}');await g.wait_for_timeout(4000);x,y=await g.evaluate('[__g.C.x,__g.C.y]');ok('tilt '+n,f(x,y),f'{x:.2f} {y:.2f}')
    await g.evaluate('tilt=[14,-5];wob=.4');await g.wait_for_timeout(9000);ok('a long hard lean does not end the plank',await g.evaluate('__g.C.mode')=='play')
    async def tap(x,y):
      await g.evaluate("([x,y])=>{for(const t of ['pointerdown','pointerup'])document.getElementById('gl').dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,isPrimary:true,bubbles:true}))}",[x,y])
    await tap(120,300);await g.wait_for_timeout(900);await tap(120,300);await g.evaluate("new Promise(r=>setTimeout(r,150))");await tap(20,60);await g.wait_for_timeout(700);ok('stray touches (sweat) do not pause',await g.evaluate('__g.C.mode')=='play')
    await g.evaluate("new Promise(r=>{const t=()=>{for(const n of ['pointerdown','pointerup'])document.getElementById('gl').dispatchEvent(new PointerEvent(n,{clientX:120,clientY:300,isPrimary:true,bubbles:true}))};t();setTimeout(()=>{t();r()},200)})");await g.wait_for_timeout(500);ok('a double tap pauses',await g.evaluate('__g.C.mode')=='paused')
    await g.click('#resume')
    for _ in range(120):
      await g.wait_for_timeout(500)
      if await g.evaluate('__g.C.mode')=='play': break
    await g.evaluate('tilt=[tilt[0]+11,-5];wob=0');await g.wait_for_timeout(24000);ok('put down ends the plank',await g.evaluate('__g.C.mode')=='done')
    q="JSON.stringify(Object.keys(localStorage).filter(k=>k.endsWith('.save')).map(k=>localStorage[k]))";s=await g.evaluate(q);await g.goto(U);await g.wait_for_timeout(800);ok('save survives a reload',len(s)>4 and await g.evaluate(q)==s,s[:120]);ok('tilt run without page errors',not errs,' | '.join(errs[:3]));await b.close()
  print('Pictures in',o,'- look at them.');sys.exit(bool(bad))
asyncio.run(main())
