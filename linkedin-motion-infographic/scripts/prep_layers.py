#!/usr/bin/env python3
"""Build the parallax layers for the motion template.

Inputs
  --room   full photo (e.g. 2576x1717, 3:2)
  --cutout the same photo with the background removed. A real RGBA PNG is used as is;
           a cut-out flattened onto WHITE (common when exported as JPEG) is re-keyed:
           every near-white pixel becomes transparent, except inside --keep-white-from
           (fraction of width, e.g. a mirror whose glass is white).
  --paper  any paper/cardstock texture photo (dark or light)
Outputs (into --out): room.jpg, fg.png (3600x2400 RGBA), plate.jpg (photo with the
foreground painted out), paper.jpg (texture high-passed to mid-grey for an overlay blend).
Needs: pillow, numpy, scipy, opencv-python.
"""
import argparse, os
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd

ap = argparse.ArgumentParser()
ap.add_argument('--room', required=True)
ap.add_argument('--cutout', required=True)
ap.add_argument('--paper', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--white', type=int, default=236, help='min channel value treated as white matte')
ap.add_argument('--keep-white-from', type=float, default=1.0,
                help='fraction of width from which enclosed white is kept (mirror/glass); 1.0 = none')
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
FW, FH = 3600, 2400

# room photo (copied as-is, used for the paper-unfold)
Image.open(a.room).convert('RGB').save(os.path.join(a.out, 'room.jpg'), quality=92)

# foreground alpha
src = Image.open(a.cutout)
if src.mode == 'RGBA' and np.asarray(src)[..., 3].min() < 250:
    fg = src.resize((FW, FH), Image.LANCZOS)
    alpha = np.asarray(fg)[..., 3].astype(np.float32) / 255
    rgb = np.asarray(fg)[..., :3].astype(np.float32)
else:
    rgb = np.asarray(src.convert('RGB').resize((FW, FH), Image.LANCZOS)).astype(np.float32)
    white = rgb.min(axis=2) > a.white
    lab, _ = nd.label(white)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    border = border[border > 0]
    keep = ~np.isin(lab, border)
    xm = int(FW * a.keep_white_from)
    keep[:, :xm] &= ~white[:, :xm]          # gaps between hangers etc. become transparent
    keep = nd.binary_opening(keep, iterations=1)
    lab2, n2 = nd.label(keep)
    if n2:
        sizes = nd.sum(keep, lab2, range(1, n2 + 1))
        keep[np.isin(lab2, np.where(sizes < 60)[0] + 1)] = False
    alpha = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 0.9)
    fringe = (alpha > 0.02) & (alpha < 0.98)
    rgb[fringe] = cv2.erode(rgb, np.ones((5, 5), np.uint8))[fringe]   # kill white halo
Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(os.path.join(a.out, 'fg.png'))

# clean plate: inpaint the foreground out of the room photo
bg = cv2.imread(a.room)
H, W = bg.shape[:2]
m = cv2.resize((alpha > 0.05).astype(np.uint8) * 255, (W, H), interpolation=cv2.INTER_NEAREST)
m = cv2.dilate(m, np.ones((25, 25), np.uint8))
sm = cv2.resize(bg, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
mm = cv2.resize(m, (W // 4, H // 4), interpolation=cv2.INTER_NEAREST)
inp = cv2.GaussianBlur(cv2.inpaint(sm, mm, 9, cv2.INPAINT_TELEA), (0, 0), 2)
up = cv2.resize(inp, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
up += np.random.default_rng(1).normal(0, 3, (H, W, 1))
mf = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 6)[..., None]
cv2.imwrite(os.path.join(a.out, 'plate.jpg'), (bg * (1 - mf) + up * mf).clip(0, 255).astype(np.uint8),
            [cv2.IMWRITE_JPEG_QUALITY, 92])

# paper texture: high-pass to mid-grey so an overlay blend adds grain without darkening
tx = cv2.imread(a.paper).astype(np.float32).mean(axis=2)
hp = 128 + (tx - cv2.GaussianBlur(tx, (0, 0), 40)) * 2.2
cv2.imwrite(os.path.join(a.out, 'paper.jpg'),
            np.dstack([hp * 0.97, hp * 0.99, hp * 1.02]).clip(0, 255).astype(np.uint8),
            [cv2.IMWRITE_JPEG_QUALITY, 90])
print('wrote room.jpg fg.png plate.jpg paper.jpg to', a.out, '| fg coverage', round(float(alpha.mean()), 3))
