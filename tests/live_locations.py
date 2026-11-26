"""Opt-in smoke check: a few user-facing lookups, no bulk enumeration."""
import json
import time
import requests
from locations import LocationSearch

search=LocationSearch()
for name in ('Mawlynnong','Ziro','Varanasi','793109'):
    payload,status=search.search(name)
    print(json.dumps({'query':name,'status':status,'partial':payload.get('partial'),'matches':[{k:p.get(k) for k in ('name','state','district','kind','provider','latitude','longitude')} for p in payload.get('results',[])[:3]],'error':payload.get('error')},ensure_ascii=False),flush=True)
    time.sleep(1.2)
