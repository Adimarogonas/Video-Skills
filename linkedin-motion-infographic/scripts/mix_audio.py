#!/usr/bin/env python3
"""Mix sound effects + a lofi music bed onto the silent template render and mux it.

  python3 mix_audio.py --video silent.mp4 --sfx SFX_DIR --music track.mp3 --out final.mp4
       [--music-start auto|SECONDS] [--drop-at 2.0]

Cue times are OUTPUT seconds for the stock 20s template timing (see SKILL.md). If you
change WARP in motion.html, move the cues to match. Levels below are the approved,
user-tuned values - change them only when asked:
  - stat-tile clicks: lowpass 3 kHz, quiet;  box-draw clicks: lowpass 1.8 kHz, quieter still
  - paper rustle: lowpass 2.2 kHz, sits just under the music
  - whooshes pulled back; NO typewriter dings; mechanical keyboard, not a typewriter
  - film-camera hum: lowpass 3 kHz, faint texture only
  - master: compressor (thr -26 dB, 4:1) then 2-pass loudnorm to -18 LUFS, LRA 4, TP -1.5
--music-start auto finds the track's first big energy rise (the beat drop) and starts
the track so the drop lands at --drop-at seconds (when the stat tiles land).
"""
import argparse, json, os, subprocess, tempfile
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('--video', required=True)
ap.add_argument('--sfx', required=True)
ap.add_argument('--music', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--music-start', default='auto')
ap.add_argument('--drop-at', type=float, default=2.0)
ap.add_argument('--music-gain', type=float, default=-18.0, help='dB, before master')
ap.add_argument('--duration', type=float, default=20.0)
a = ap.parse_args()
S = lambda n: os.path.join(a.sfx, n)
D = a.duration

def find_drop(path, search=90):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-t', str(search), '-i', path, '-ac', '1', '-ar', '8000',
                          '-f', 's16le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.int16).astype(float)
    e = 20 * np.log10(np.sqrt(np.convolve(x * x, np.ones(8000) / 8000, 'same'))[::4000] / 32768 + 1e-9)  # 0.5s hop
    body = np.median(e[len(e) // 3:]) if len(e) > 6 else e.max()
    for i in range(2, len(e) - 4):          # first point where level jumps up and stays near the body level
        if e[i] - e[i - 2] > 5 and np.mean(e[i:i + 4]) > body - 3:
            return i * 0.5
    return 0.0

if a.music_start == 'auto':
    drop = find_drop(a.music)
    mstart = max(0.0, drop - a.drop_at)
    print(f'music: drop at {drop:.1f}s in the track -> start at {mstart:.1f}s')
else:
    mstart = float(a.music_start)

# label: (file, trim_start, trim_end or None, gain_dB, delay_s, extra filters)
cues = [
    ('paper.mp3',    1.0, 2.6,  3,  4.55, 'lowpass=f=2200:p=2,afade=t=in:d=0.2,afade=t=out:st=1.1:d=0.5'),
    ('whoosh.mp3',   0,   None, -4, 5.80, ''),                       # push-in to beat 1
    ('whoosh2.mp3',  0,   None, -5, 10.95, ''),                      # jump between zooms
    ('whoosh.mp3',   0,   None, -9, 16.05, ''),                      # into the end card
    ('click.mp3',    0,   None, -19, 2.42, 'lowpass=f=3000:p=2'),    # stat tile 1
    ('click.mp3',    0,   None, -19, 2.66, 'lowpass=f=3000:p=2'),    # stat tile 2
    ('click.mp3',    0,   None, -28, 6.86, 'lowpass=f=3000:p=2,lowpass=f=1800:p=2'),  # box 1 starts
    ('click.mp3',    0,   None, -24, 7.30, 'lowpass=f=3000:p=2,lowpass=f=1800:p=2'),  # box 1 corners
    ('click.mp3',    0,   None, -24, 12.10, 'lowpass=f=3000:p=2,lowpass=f=1800:p=2'), # box 2 corners
    ('keys.mp3',     13.0, 15.3, 14, 7.80, 'afade=t=in:d=0.05,afade=t=out:st=2.15:d=0.15'),  # note 1 types
    ('keys.mp3',     16.0, 18.4, 15, 12.50, 'afade=t=in:d=0.05,afade=t=out:st=2.25:d=0.15'), # note 2 types
    ('filmroll.mp3', 4.5, 17.0, -8, 4.70, 'lowpass=f=3000:p=2,afade=t=in:d=1.5,afade=t=out:st=10.5:d=1.7'),
]
inputs, chains, labels = [], [], []
for i, (f, s0, s1, g, dly, extra) in enumerate(cues):
    inputs += ['-i', S(f)]
    trim = f'atrim={s0}:{s1},' if s1 else ''
    ms = int(dly * 1000)
    chains.append(f'[{i}]aresample=44100,{trim}asetpts=PTS-STARTPTS,volume={g}dB'
                  + (',' + extra if extra else '') + f',adelay={ms}|{ms}[c{i}]')
    labels.append(f'[c{i}]')
n = len(cues)
inputs += ['-f', 'lavfi', '-t', str(D), '-i', 'anullsrc=r=44100:cl=stereo', '-i', a.music]
chains.append(f'[{n + 1}]atrim={mstart}:{mstart + D},asetpts=PTS-STARTPTS,aresample=44100,volume={a.music_gain}dB,'
              f'afade=t=in:d=0.8,afade=t=out:st={D - 1.8}:d=1.8[mus]')
graph = ';'.join(chains) + f';[{n}]' + ''.join(labels) + '[mus]' + \
    f'amix=inputs={n + 2}:normalize=0:duration=first,volume=5dB,' \
    'acompressor=threshold=-26dB:ratio=4:attack=3:release=180:knee=6:makeup=4dB[out]'

tmpd = tempfile.mkdtemp()
pre, mix = os.path.join(tmpd, 'pre.wav'), os.path.join(tmpd, 'mix.wav')
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *inputs, '-filter_complex', graph, '-map', '[out]',
                '-ac', '2', '-c:a', 'pcm_s16le', pre], check=True)
meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', pre, '-af', 'loudnorm=I=-18:LRA=4:TP=-1.5:print_format=json',
                       '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
ln = (f"loudnorm=I=-18:LRA=4:TP=-1.5:measured_I={j['input_i']}:measured_LRA={j['input_lra']}:"
      f"measured_TP={j['input_tp']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', pre, '-af', ln + ',aresample=48000', '-c:a', 'pcm_s16le', mix],
               check=True)
tmp_out = a.out + '.part.mp4'
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', a.video, '-i', mix, '-map', '0:v', '-map', '1:a',
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp_out], check=True)
os.replace(tmp_out, a.out)
print('wrote', a.out)
