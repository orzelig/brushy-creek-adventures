#!/usr/bin/env python3
"""Downloads the public USGS 3DEP lidar survey of the game area (Central Texas, flown 2017) into tools/raw/lidar/.
The survey is US Government public domain: https://registry.opendata.aws/usgs-lidar/
Usage: python3 tools/fetch_lidar.py            (about 2 GB; then run tools/build_lidar.py)"""
import urllib.request, json, math, os, sys, concurrent.futures as cf
B="https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_TX_Central_B1_2017_LAS_2019/"
LAT0, LON0 = 30.50730725, -97.77215525; KX = math.cos(math.radians(LAT0))*111320; KZ=110540
def merc(x,z):
    lon=LON0+x/KX; lat=LAT0-z/KZ
    return lon*20037508.34/180, math.log(math.tan(math.pi/4+math.radians(lat)/2))*6378137
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'raw', 'lidar'); os.makedirs(OUT, exist_ok=True)
x0, z0, x1, z1 = [float(a) for a in sys.argv[1:5]] if len(sys.argv) > 4 else (-2400, -3760, 6450, 2840)   # the map's bounds, in game metres
DEPTH = 11                                                # about one point for each square metre
(ax,ay),(bx,by)=merc(x0,z1),merc(x1,z0)
get=lambda u: urllib.request.urlopen(u,timeout=60).read()
ept=json.loads(get(B+"ept.json")); bb=ept['bounds']; size=bb[3]-bb[0]
print(ept['dataType'], ept.get('srs'), size)
def hit(d,x,y):
    s=size/2**d; return bb[0]+x*s<bx and bb[0]+(x+1)*s>ax and bb[1]+y*s<by and bb[1]+(y+1)*s>ay
todo=[]; hier=["0-0-0-0"]; seen=set()
def loadh(k):
    return json.loads(get(B+"ept-hierarchy/"+k+".json"))
while hier:
    with cf.ThreadPoolExecutor(32) as ex: res=list(ex.map(loadh,hier))
    nxt=[]
    for h in res:
        for k,n in h.items():
            d,x,y,z=map(int,k.split('-'))
            if d>DEPTH or not hit(d,x,y): continue
            if n==-1:
                if k not in seen: seen.add(k); nxt.append(k)
            elif n>0: todo.append(k)
    hier=nxt
todo=sorted(set(todo)); print(len(todo),'nodes')
def dl(k):
    f=os.path.join(OUT, k + ".laz")
    if os.path.exists(f): return 0
    for t in range(4):
        try:
            d=get(B+"ept-data/"+k+".laz"); open(f+'.p','wb').write(d); os.rename(f+'.p',f); return len(d)
        except Exception as e: err=e
    print('fail',k,err); return 0
with cf.ThreadPoolExecutor(48) as ex: tot=sum(ex.map(dl,todo))
print('MB',tot/1e6)
