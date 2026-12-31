#!/usr/bin/env python3
"""Builds the video from edit.json. Run from anywhere: python3 make.py <command>

  doctor                      check that the needed tools are installed
  voice FILE NAME [--speed N] speed a raw read up with its pitch (default 1.35), save audio/NAME.wav, time its words; NAME must be new
  timeline                    edit.json -> scene/timeline.json (caption times, huss times)
  snap 1,5.98,8.4             timeline, then still frames plus a contact sheet in scene/snaps/
  render                      silent picture -> build/silent.mp4
  mix                         voice + effects over the picture -> build/final.mp4 (no music on purpose)
  check                       frames, loudness, transcript against captions, contact sheet
  all                         timeline, render, mix, check
"""
import argparse, difflib, glob, json, os, re, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); A = ROOT + '/audio/'; SC = ROOT + '/scene/'; B = ROOT + '/build/'; FPS = 30
def sh(*c, **k):
    r = subprocess.run([str(x) for x in c], capture_output=True, text=True, **k)
    if r.returncode: sys.exit(f'FAILED: {" ".join(map(str, c))[:200]}\n{(r.stderr or r.stdout)[-1500:]}')
    return r
edit = lambda: json.load(open(ROOT + '/edit.json'))
stem = lambda f: os.path.splitext(os.path.basename(f))[0]
ff = lambda *c: sh('ffmpeg', '-y', '-loglevel', 'error', *c)

def whisper(wav, out):
    """word times as JSON; one file per call, because mlx_whisper overwrites its output when given several"""
    w = shutil.which('mlx_whisper') or os.path.expanduser('~/.local/bin/mlx_whisper')
    if os.path.exists(w): sh(w, wav, '--model', 'mlx-community/whisper-large-v3-turbo', '--word-timestamps', 'True', '--output-format', 'json', '--output-dir', out)
    elif shutil.which('whisper'): sh('whisper', wav, '--model', 'turbo', '--word_timestamps', 'True', '--output_format', 'json', '--output_dir', out)
    else: sys.exit('No Whisper found: pip install mlx-whisper (Apple silicon) or openai-whisper')
    return [w for s in json.load(open(f'{out}/{stem(wav)}.json'))['segments'] for w in s['words']]

def doctor(a):
    ok = True
    def t(name, good, fix):
        nonlocal ok; ok &= bool(good); print(('ok      ' if good else 'MISSING ') + name + ('' if good else f'  -> {fix}'))
    t('ffmpeg', shutil.which('ffmpeg') and shutil.which('ffprobe'), 'brew install ffmpeg'); t('node', shutil.which('node'), 'brew install node')
    t('Chrome', any(os.path.exists(p) for p in [os.environ.get('CHROME', ''), '/Applications/Google Chrome.app', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe']), 'install Google Chrome, or set CHROME')
    t('Whisper', shutil.which('mlx_whisper') or shutil.which('whisper') or os.path.exists(os.path.expanduser('~/.local/bin/mlx_whisper')), 'pip install mlx-whisper (Apple silicon) or openai-whisper')
    t('scene packages', os.path.isdir(SC + 'node_modules/three'), f'cd "{SC}" && npm ci')
    if not any(glob.glob(os.path.expanduser(d) + '/SF*Rounded*') for d in ('/Library/Fonts', '~/Library/Fonts', '/System/Library/Fonts')): print('note    SF Pro Rounded not found: captions fall back to Arial Rounded (free from developer.apple.com/fonts)')
    sys.exit(0 if ok else 1)

def voice(a):
    if not re.fullmatch(r'[\w-]+', a.name): sys.exit('NAME: letters, digits, - and _ only (Whisper cuts names at dots)')
    old = glob.glob(f'{A}{a.name}.*') + glob.glob(f'{A}words/{a.name}.json')
    if old: sys.exit(f'{a.name} is already used ({old[0]}). Pick a new name, then point edit.json at audio/NAME.wav')
    os.makedirs(A + 'words', exist_ok=True); out = f'{A}{a.name}.wav'
    ff('-i', a.file, '-af', f'aresample=48000,asetrate={round(48000 * a.speed)},aresample=48000', out)  # pitch rises with speed: that is the meme voice
    for w in whisper(out, A + 'words'): print(f"{w['start']:6.2f} {w['end']:6.2f}  {w['word'].strip()}")
    print(f'saved: use "file": "{a.name}.wav" in edit.json')

def timeline(a):
    e = edit(); caps, unused = [], []
    for f in dict.fromkeys(l['file'] for l in e['lines']):
        segs, toks = [l for l in e['lines'] if l['file'] == f], []
        for w in (w for s in json.load(open(f'{A}words/{stem(f)}.json'))['segments'] for w in s['words']):
            t = w['word'].strip()
            if t.startswith(',') and toks: toks[-1][0] += t; toks[-1][2] = w['end']   # "320" + ",000"
            else: toks.append([t, w['start'], w['end']])
        for t, s, x in toks:
            mid = (s + x) / 2; gap = lambda l: max(l['in'] - mid, mid - l['out'], 0); l = min(segs, key=gap)
            if gap(l) > .2: unused.append(f'{t}@{s:.2f} ({f})'); continue
            c = re.sub(r'[.?!]|,(?!\d)', '', t); c = e.get('caption_fix', {}).get(c, c)
            caps.append([c if c in e.get('keep_case', []) else c.lower(), round(max(s, l['in']) - l['in'] + l['at'], 3), round(x - l['in'] + l['at'], 3)])
    caps.sort(key=lambda c: c[1])
    for p, q in zip(caps, caps[1:]):
        if q[1] - p[2] < .35: p[2] = q[1]   # hold each word until the next, but not across pauses
    ls = sorted(e['lines'], key=lambda l: l['at'])
    for p, q in zip(ls, ls[1:]):
        if p['at'] + p['out'] - p['in'] > q['at']: print('WARNING lines overlap:', p, q)
    for x in e['lines'] + e['sounds']:
        if not os.path.exists(A + x['file']): sys.exit(f"edit.json: audio/{x['file']} does not exist")
    end = max(l['at'] + l['out'] - l['in'] for l in ls)
    if end > e['duration']: print(f"WARNING the voice ends at {end:.2f}s but duration is {e['duration']}s: it will be cut off")
    hs = [h if isinstance(h, dict) else {'at': h} for h in e.get('huss', [])]
    json.dump(dict(duration=e['duration'], captions=caps, huss=[h['at'] for h in hs], quiet=[h['at'] for h in hs if h.get('quiet')]), open(SC + 'timeline.json', 'w'), indent=1)
    print(' '.join(f'{c}@{s}' for c, s, _ in caps)); print('\nRecorded words NOT used (each should be a cut you meant):', ', '.join(unused) or 'none')

def sheet(files, out):
    n = len(files); cols = min(6, n); lay = '|'.join(f'{(i % cols) * 300}_{(i // cols) * 533}' for i in range(n))
    if n == 1: return ff('-i', files[0], '-vf', 'scale=300:533', out)
    ff(*[x for f in files for x in ('-i', f)], '-filter_complex', ''.join(f'[{i}]scale=300:533[v{i}];' for i in range(n)) + ''.join(f'[v{i}]' for i in range(n)) + f'xstack=inputs={n}:layout={lay}:fill=black', '-frames:v', '1', out)
def snap(a):
    timeline(a)
    r = sh('node', 'render.mjs', '--snap', a.times, cwd=SC); print(r.stderr.strip())
    sheet([f'{SC}snaps/t{t}.jpg' for t in a.times.split(',')], SC + 'snaps/sheet.png'); print('contact sheet:', SC + 'snaps/sheet.png')

def render(a):
    os.makedirs(B, exist_ok=True); n = round(edit()['duration'] * FPS); k = 3; cut = [round(n * i / k) for i in range(k + 1)]
    ps = [subprocess.Popen(['node', 'render.mjs', f'{B}p{i}.mp4', str(cut[i]), str(cut[i + 1])], cwd=SC) for i in range(k)]
    if any([p.wait() for p in ps]): sys.exit('RENDER FAILED')
    open(B + 'parts.txt', 'w').write(''.join(f"file 'p{i}.mp4'\n" for i in range(k))); ff('-f', 'concat', '-safe', '0', '-i', B + 'parts.txt', '-c', 'copy', B + 'silent.mp4')

def mix(a):
    e = edit(); D = e['duration']; ins, f = [], []
    def add(o, vol, fi, fo):
        i = len(f) + 1; ins.extend(['-i', A + o['file']])
        f.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim={o.get('in', 0)}:{o.get('out', 99)},asetpts=PTS-STARTPTS,afade=t=in:d={fi},areverse,afade=t=in:d={fo},areverse,volume={vol},adelay={round(o['at'] * 1000)}:all=1[a{i}]")
    for l in e['lines']: add(l, l.get('vol', 1.0), .01, .03)
    for s in e['sounds']: add(s, s['vol'], s.get('fade_in', .005), s.get('fade_out', .03))
    m = ''.join(f'[a{i + 1}]' for i in range(len(f))) + f'amix={len(f)}:normalize=0:duration=longest,apad,atrim=0:{D}[m]'
    run = lambda tail, *x: sh('ffmpeg', '-y', '-hide_banner', '-i', B + 'silent.mp4', *ins, '-filter_complex', ';'.join(f + [m, tail]), *x).stderr
    r = run('[m]loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json[o]', '-map', '[o]', '-f', 'null', '-'); g = -14 - float(json.loads(r[r.rindex('{'):r.rindex('}') + 1])['input_i'])
    run(f'[m]volume={g:.2f}dB,alimiter=limit=0.80:level=0:attack=3:release=60[o]', '-map', '0:v', '-map', '[o]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', D, '-movflags', '+faststart', B + 'final.mp4')
    print(f'mixed, gain {g:.1f} dB ->', B + 'final.mp4')

def check(a):
    V = B + 'final.mp4'; D = edit()['duration']; n = round(D * FPS)
    got = int(sh('ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', V).stdout.strip().strip(','))
    r = sh('ffmpeg', '-hide_banner', '-i', V, '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr
    I, P = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1])
    print('ok  ' if got == n else 'FAIL', f'{got}/{n} frames'); print('ok  ' if abs(I + 14) <= .7 else 'FAIL', f'{I} LUFS (target -14)'); print('ok  ' if P <= -1 else 'FAIL', f'{P} dB peak (limit -1)')
    ff('-i', V, '-vn', B + 'final.wav'); heard = ' '.join(w['word'].strip() for w in whisper(B + 'final.wav', B)); norm = lambda s: re.findall(r"[a-z0-9$']+", re.sub(r'(?<=\d)[, ]+(?=[\d,])', '', s.lower()))
    h = [w for w in norm(heard) if not re.fullmatch('h[ua]?o?ss', w)]; c = norm(' '.join(x[0] for x in json.load(open(SC + 'timeline.json'))['captions']))
    print('\nheard:', heard, '\n\ncaptions vs heard (number and currency wording may differ harmlessly):')
    d = [f'  caption {" ".join(c[i:j]) or "-"!r}  heard {" ".join(h[k:l]) or "-"!r}' for o, i, j, k, l in difflib.SequenceMatcher(None, c, h, False).get_opcodes() if o != 'equal']; print('\n'.join(d) or '  identical')
    ff('-i', V, '-vf', f"select='lt(mod(n*36,{n}),36)',scale=200:-1,tile=12x3", '-frames:v', '1', '-fps_mode', 'passthrough', B + 'sheet.png'); print('\nLOOK at', B + 'sheet.png', 'and have a person listen once: this check cannot hear tone or timing.')

p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(dest='cmd', required=True)
for c in ('doctor', 'timeline', 'render', 'mix', 'check', 'all'): s.add_parser(c)
v = s.add_parser('voice'); v.add_argument('file'); v.add_argument('name'); v.add_argument('--speed', type=float, default=1.35); s.add_parser('snap').add_argument('times')
a = p.parse_args()
for c in (('timeline', 'render', 'mix', 'check') if a.cmd == 'all' else (a.cmd,)): globals()[c](a)
