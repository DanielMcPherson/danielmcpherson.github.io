"""python3 film.py <game-dir> <from-to> [<from-to> ...]     e.g. film.py moonshiner 0-13 57-66 113-133
Films the best parts of one continuous bot run, with sound, to /tmp/plank/<game-dir>-bot-run.mp4. Slow: about a second or more per frame-second; film one game at a time.
Set up a richer starting save with the SETUP environment variable (JavaScript run before the start)."""
import asyncio,base64,os,subprocess,sys
from common import ready,ARGS
from playwright.async_api import async_playwright
d=sys.argv[1];CUT=[tuple(map(int,a.split('-'))) for a in sys.argv[2:]];o=ready(d);T='/tmp/plank/'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS);c=await b.new_context(viewport={'width':412,'height':892},device_scale_factor=1.4);g=await c.new_page()
    g.on('pageerror',lambda e:print('ERR',str(e)[:300]));await g.add_init_script('window.__CAP=1;window.__BOT=1');await g.goto(f'file://{o}/index.html');await g.wait_for_timeout(600)
    await g.evaluate(f"()=>{{__g.C.opt.goal=120;{os.environ.get('SETUP','')};__g.C.quick()}}")
    ff=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-vf','scale=576:1248','-c:v','libx264','-crf','24','-preset','veryfast','-pix_fmt','yuv420p',T+'v.mp4'],stdin=subprocess.PIPE)
    for a,z in CUT:
      await g.evaluate(f'()=>{{while(__g.C.time<{a}-1){{__g.C.time+=1/30;__g.sim(1/30)}};while(__g.C.time<{a}-1/60)__g.C.frame(1/30)}}')
      for _ in range((z-a)*30): await g.evaluate('__g.C.frame(1/30)');ff.stdin.write(await g.screenshot(type='jpeg',quality=85,timeout=90000))
      print(a,z,flush=True)
    ff.stdin.close();ff.wait();ev=await g.evaluate('__g.C.events');pcm=b''
    for a,z in CUT: pcm+=base64.b64decode(await g.evaluate('([d,e])=>{__g.C.mode="play";return __g.C.audio(d,e)}',[z-a,[[e[0]-a]+e[1:] for e in ev if a<=e[0]<z-.1]]))
    open(T+'a.pcm','wb').write(pcm);await b.close()
asyncio.run(main())
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',T+'v.mp4','-f','s16le','-ar','44100','-ac','1','-i',T+'a.pcm','-af','alimiter=limit=0.9','-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',T+d+'-bot-run.mp4'],check=True);print(T+d+'-bot-run.mp4')
