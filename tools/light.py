# 把烤好的各組光照合起來，存成網頁用的圖。
# 光的強弱與顏色在這裡調，不用重烤。用法：light.py [預覽]
import json, os, sys, numpy as np
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent; D = ROOT/'work/bake'; OUT = ROOT/os.environ.get('SHOP', 'docs/shop'); sc = json.load(open(D/'scene.json'))
QUICK = len(sys.argv) > 1
LIGHT = json.load(open(ROOT/'src/scene/light.json'))
RANGE, WARM, SCREEN = 4.0, 2.0, 1.0   # 圖上 1.0 代表多亮：日光燈、招牌燈、螢幕
def load(what):
    S = sc['envSize'] if what == 'env' else sc['cabSize']; return np.fromfile(D/f'atlas-{what}.bin', np.float16).reshape(S, S, 5, 4).astype(np.float32) / 64
g = lambda k: np.asarray(LIGHT[k]['tint'], np.float32) * LIGHT[k]['power']
tube = lambda a: a[..., 0, :3]*g('tube')
warm = lambda a: a[..., 1, :3]*g('sign') + a[..., 2, :3]*g('marquee') + a[..., 1, 3:4]*g('street')   # 日光燈以外都在這張
half = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2])/4
rng = np.random.default_rng(7)
def filler(what, S):  # 空格：先從同一片的鄰格往外長幾格，剩下的由粗到細補
    ids = np.fromfile(D/f'charts-{what}.bin', np.uint16).reshape(S, S); ok = ids > 0
    def grow(x, have):
        for _ in range(5):
            s = np.zeros_like(x); n = np.zeros(have.shape, np.float32)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                r = lambda a: np.roll(a, (dy, dx), (0, 1)); k = (r(have) & (r(ids) == ids)).astype(np.float32)*(1 if dy*dx == 0 else .5); s += r(x)*k[..., None]; n += k
            new = ~have & (n > 0) & ok; x = np.where(new[..., None], s/np.maximum(n, 1e-6)[..., None], x); have = have | new
        return x, have
    def run(x):
        x, have = grow(x, ok & (x.sum(-1) > 0)); w = have.astype(np.float32); lv = [(x*w[..., None], w)]
        while lv[-1][1].shape[0] > 4: a, b = lv[-1]; lv.append((half(a), half(b[..., None])[..., 0]))
        c = lv[-1][0]/np.maximum(lv[-1][1], 1e-6)[..., None]
        for a, b in reversed(lv[:-1]): up = c.repeat(2, 0).repeat(2, 1); k = np.minimum(b, 1)[..., None]; c = np.where(b[..., None] > 1e-6, a/np.maximum(b, 1e-6)[..., None], up)*np.minimum(k*4, 1) + up*(1 - np.minimum(k*4, 1))
        return np.where(w[..., None] > 0, x, c)
    return run
def enc(x, top):  # 立方根編碼：暗部才不會一階一階
    y = np.cbrt(np.clip(x/top, 0, 1))*255; return np.clip(np.floor(y + rng.random(y.shape, np.float32)*.9 + .05), 0, 255).astype(np.uint8)
def save(img, name, q): Image.fromarray(img).save(OUT/f'{name}.webp', quality=q, method=2 if QUICK else 6, **({'use_sharp_yuv': True} if q < 100 else {})); print(name, img.shape, (OUT/f'{name}.webp').stat().st_size//1024, 'KB')
S = sc['cabSize']; fillE = filler('env', sc['envSize']); L = np.zeros((S*2, S*4, 3), np.uint8); M = np.zeros((S*2, S*4, 3), np.uint8); W = np.zeros((S, S*2, 3), np.uint8); top = []
def one(i):
    fillC = filler(f'cab{i}', S); a = load(f'cab{i}'); y, x = i//4*S, i%4*S; st = fillC(tube(a)); L[y:y+S, x:x+S] = enc(st, RANGE); wm = fillC(warm(a)); W[y//2:(y+S)//2, x//2:(x+S)//2] = enc(half(wm), WARM); m = fillC(a[..., 3:5, :].reshape(S, S, 8))
    pad = np.zeros((S, S), np.float32); M[y:y+S, x:x+S] = enc(np.stack([m[..., i-1] if i else pad, m[..., i], m[..., i+1] if i < 7 else pad], -1), SCREEN); return np.concatenate([np.percentile(st[st.sum(-1) > 0], [50, 90, 99, 99.9]), np.percentile(wm[st.sum(-1) > 0], [50, 90, 99, 99.9])])
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(one, range(sc['cabs'])): top.append(r)
print('機台亮度 中位/90/99/99.9%', np.round(np.mean(top, 0), 2))
e = load('env'); st = fillE(tube(e)); wm = fillE(warm(e)); print('店面亮度', np.round(np.percentile(st[st.sum(-1) > 0], [50, 90, 99, 99.9]), 2), np.round(np.percentile(wm[st.sum(-1) > 0], [50, 90, 99, 99.9]), 2))
m = fillE(e[..., 3:5, :].reshape(sc['envSize'], sc['envSize'], 8))
jobs = [(L, 'light-cab', 97), (M, 'glow-cab', 92), (enc(st, RANGE), 'light-room', 98), (W, 'warm-cab', 95), (enc(half(wm), WARM), 'warm-room', 96)] + [(enc(half(np.concatenate([m, np.zeros_like(m[..., :1])], -1)[..., k*3:k*3+3]), SCREEN*.25), f'glow-room-{k}', 94) for k in range(3)]
with ThreadPoolExecutor(6) as ex: list(ex.map(lambda j: save(*j), jobs))
