"""python3 plays.py <folder of the private plank-plays clone>
Says which games Daniel plays on the board most and longest. Desk tests (board false) and false starts under 15 seconds are left out."""
import json,glob,sys,datetime as D
P=[];before={}
for f in glob.glob(sys.argv[1]+'/plays-*.json'):
    j=json.load(open(f));P+=[p for p in j['plays'] if p.get('board') and p['secs']>=15]
    for g,b in j.get('before',{}).items(): before.setdefault(g,[]).append(b)
if not P: print('No board plays recorded yet.')
now=D.datetime.now(D.timezone.utc);when=lambda p:D.datetime.fromisoformat(p['at'].replace('Z','+00:00'));m=lambda s:f'{int(s)//60}:{int(s)%60:02d}'
rows=[]
for g in {p['game'] for p in P}:
    q=sorted((p for p in P if p['game']==g),key=when);days={when(p).astimezone().date() for p in q}
    rows.append((sum(p['secs'] for p in q),g,q,days))
for tot,g,q,days in sorted(rows,key=lambda r:-r[0]):
    past=[p['secs']-p['goal'] for p in q if p['secs']>=p['goal']]
    print(f"{g}: total {m(tot)}, {len(q)} planks on {len(days)} days, average {m(tot/len(q))}, longest {m(max(p['secs'] for p in q))}, reached goal {len(past)} of {len(q)}"+(f" (average {m(sum(past)/len(past))} beyond it)" if past else '')+f", last 14 days {sum((now-when(p)).days<14 for p in q)}, first {when(q[0]):%Y-%m-%d}, latest {when(q[-1]):%Y-%m-%d}")
if before: print('Before this log began (may include desk tests):',json.dumps(before))
