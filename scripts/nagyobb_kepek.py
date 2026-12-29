import json,glob,os,sys,time,urllib.request,urllib.parse
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
B='tatarjaras-csomag/adatok/kepek/';KI=sys.argv[1]
UA={'User-Agent':'asset-fetch/1.0'}
def get(u,t=60):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
        except Exception as e: err=e; time.sleep(4*(i+1))
    raise err
for x in json.load(open(B+'licencek.json')):
    n=x['id'][:2]; f=glob.glob(B+n+'_*')
    if not f: continue
    w,h=Image.open(f[0]).size; lap=urllib.parse.unquote(x['lap']); t='File:'+lap.split('File:')[-1] if 'File:' in lap else None
    if not t: print(n,(w,h),'nincs File',lap); continue
    if glob.glob(f'{KI}/{n}.*'): continue
    try:
        j=json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',prop='imageinfo',iiprop='url|size|mime|sha1',iiurlwidth=3840,titles=t))))
        i=list(j['query']['pages'].values())[0]['imageinfo'][0]; W,H=i['width'],i['height']
        if max(W,H)<=max(w,h)*1.15: print(n,(w,h),'nincs nagyobb',(W,H)); continue
        u=i['thumburl'] if W>3840 else i['url']; d=get(u); e=u.split('?')[0].rsplit('.',1)[-1].lower(); open(f'{KI}/{n}.{e}','wb').write(d); a,b=Image.open(f'{KI}/{n}.{e}').size
        print(n,(w,h),'->',(a,b),len(d)//1024,'KB','ARÁNY ELTÉR' if abs(a/b-w/h)/(w/h)>.01 else '',flush=True); time.sleep(1.2)
    except Exception as e: print(n,'HIBA',e,flush=True)
