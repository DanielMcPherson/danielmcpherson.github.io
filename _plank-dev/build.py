"""Builds ../plank (the live games page) from this folder. Run after changing anything here:  python3 _plank-dev/build.py
Only games listed in page/games.js are published. Folders in games/ that are not listed there are parked."""
import shutil,os,json,hashlib,re
R=os.path.dirname(os.path.abspath(__file__))+'/';O=R+'../plank/'
dirs=re.findall(r"dir:'([a-z0-9-]+)'",open(R+'page/games.js').read())
CSS='.allgames{position:fixed;left:12px;top:calc(env(safe-area-inset-top) + 12px);z-index:9;padding:12px 16px;border-radius:12px;background:#000a;color:#fff;font-weight:700;text-decoration:none}'
def assemble(d,out,site):
    shutil.copytree(R+'games/'+d,out);p=out+'/index.html';h=open(p).read()
    for f in os.listdir(R+'shared'):
        if f'src="{f}"' in h: shutil.copy(R+'shared/'+f,out)
    if not site: return
    A=['id="menu"><div>','id="done" hidden><div>']
    assert '</style>' in h and all(a in h for a in A),d+': index.html must keep the shared menu and done panels'
    h=h.replace('</style>',CSS+'\n</style><meta name="robots" content="noindex"><link rel="manifest" href="../manifest.webmanifest">',1)
    h=h.replace('</head>',f'<script src="../plays.js" data-game="{d}" defer></script></head>',1);assert 'plays.js' in h,d
    for a in A: h=h.replace(a,a+'<a class="allgames" href="../">All games</a>',1)
    open(p,'w').write(h)
if __name__=='__main__':
    shutil.rmtree(O,ignore_errors=True);os.makedirs(O)
    for d in dirs: assemble(d,O+d,True);shutil.copy(R+f'page/{d}.jpg',O)
    for f in ('index.html','games.js','plays.js','plays.html','icon-192.png','icon-512.png'): shutil.copy(R+'page/'+f,O)
    json.dump({"name":"Plank games","short_name":"Plank","start_url":"./","scope":"./","display":"standalone","background_color":"#07424f","theme_color":"#07424f","icons":[{"src":f"icon-{s}.png","sizes":f"{s}x{s}","type":"image/png","purpose":"any"} for s in (192,512)]},open(O+'manifest.webmanifest','w'))
    # big model files are left out of the offline copy made on the first visit (they would be a 50 MB download); they are kept as they are played
    files=sorted(os.path.relpath(os.path.join(r,f),O) for r,_,fs in os.walk(O) for f in fs if f!='sw.js')
    small=[f for f in files if os.path.getsize(O+f)<1e6 and not f.endswith('-arm.json')]
    v=hashlib.sha1(b''.join(open(O+f,'rb').read() for f in files)).hexdigest()[:8]
    open(O+'sw.js','w').write("""/* Newest version when online, saved copy when not. */
const V='plank-%s',F=%s;
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(F)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('plank-')&&x!=V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method!='GET'||!e.request.url.startsWith(registration.scope))return;e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(V).then(k=>k.put(e.request,c)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())))});
"""%(v,json.dumps(['./']+[d+'/' for d in dirs]+small)))
    print(v,len(files),'files, published:',', '.join(dirs))
