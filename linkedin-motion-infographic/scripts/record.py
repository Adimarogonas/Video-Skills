#!/usr/bin/env python3
"""Render the motion template to a silent MP4, or grab check frames.

  python3 record.py --dir BUILD_DIR --out video.mp4            # full render (~5 min for 20s)
  python3 record.py --dir BUILD_DIR --snap 3.9 9.9 15.5         # JPEG stills snap_<t>.jpg in BUILD_DIR
Serves BUILD_DIR over http (canvas pixel access fails on file://), drives window.render(T)
frame by frame with Playwright, pipes JPEGs into ffmpeg (libx264 crf 18, yuv420p, 30 fps).
"""
import argparse, os, subprocess, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('--dir', required=True)
ap.add_argument('--html', default='motion.html')
ap.add_argument('--out')
ap.add_argument('--fps', type=int, default=30)
ap.add_argument('--duration', type=float, default=None, help='defaults to the template DURATION')
ap.add_argument('--snap', type=float, nargs='*')
a = ap.parse_args()
root = os.path.abspath(a.dir)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
Handler = functools.partial(Quiet, directory=root)
srv = socketserver.TCPServer(('127.0.0.1', 0), Handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{port}/{a.html}'

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1200, 'height': 1200})
    pg.goto(url)
    pg.wait_for_function('window.ready', timeout=60000)
    if a.snap:
        for t in a.snap:
            pg.evaluate(f'render({t})')
            pg.screenshot(path=os.path.join(root, f'snap_{t}.jpg'), type='jpeg', quality=88)
        print('snaps written to', root)
    else:
        dur = a.duration or pg.evaluate('DURATION')
        n = int(round(dur * a.fps))
        tmp = a.out + '.part.mp4'
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(a.fps),
                               '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast',
                               '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
        for i in range(n):
            pg.evaluate(f'render({i / a.fps})')
            ff.stdin.write(pg.screenshot(type='jpeg', quality=92))
        ff.stdin.close()
        if ff.wait() == 0:
            os.replace(tmp, a.out)
            print('wrote', a.out, n, 'frames')
        else:
            raise SystemExit('ffmpeg failed')
    b.close()
srv.shutdown()
