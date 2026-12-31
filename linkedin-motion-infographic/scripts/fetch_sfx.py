#!/usr/bin/env python3
"""Download the approved sound-effect kit from the Lots of Sounds free sample API (CC0,
commercial use OK, no attribution required; https://www.lotsofsounds.com/license).

  python3 fetch_sfx.py --out SFX_DIR            # fetch the kit below
  python3 fetch_sfx.py --search "mechanical keyboard"   # browse alternatives (<=12 results)

If the kit already exists in the user's assets folder (00-Assets/SOUNDS/SFX), stage that
instead of downloading. Behind a TLS-intercepting proxy set SSL_CERT_FILE to its CA bundle.
"""
import argparse, json, os, urllib.parse, urllib.request

API = 'https://api.lotsofsounds.com/api/v1/sounds/sample'
KIT = {   # file name : sound id   (chosen and approved in the first video)
    'paper.mp3':    'fs-181774',  # Rustling Paper - paper unfold
    'whoosh.mp3':   'fs-127196',  # Cinematic Whoosh Hit - push-ins / end card
    'whoosh2.mp3':  'fs-127197',  # Cinematic Whoosh Hit Alt - jump between zooms
    'click.mp3':    'fs-170229',  # Camera Shutter Click - stat tiles + box draws (lowpassed)
    'keys.mp3':     'fs-450282',  # Mechanical Keyboard Typing (clicky) - notes typing
    'filmroll.mp3': 'fs-151641',  # Film Camera Rolling - faint texture bed
}

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'linkedin-motion-infographic/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

ap = argparse.ArgumentParser()
ap.add_argument('--out')
ap.add_argument('--search')
a = ap.parse_args()
if a.search:
    d = json.loads(get(f'{API}?{urllib.parse.urlencode({"q": a.search, "limit": 12})}'))
    for s in d['data']:
        print(s['id'], '|', s['name'], '|', round(s['duration'], 1), 's |', (s.get('description') or '')[:90])
else:
    os.makedirs(a.out, exist_ok=True)
    for name, sid in KIT.items():
        url = json.loads(get(f'{API}/{sid}/stream'))['data']['stream_url']
        data = get(url)
        open(os.path.join(a.out, name), 'wb').write(data)
        print(name, sid, len(data), 'bytes')
