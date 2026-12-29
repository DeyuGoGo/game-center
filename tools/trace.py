# 把手繪字標描成向量：次像素輪廓 → 平滑曲線（Schneider 擬合）
import json, math, numpy as np
from pathlib import Path
from PIL import Image, ImageFilter
ROOT = Path(__file__).resolve().parent.parent
def contours(f, level=.50013):  # 行進方格
    h, w = f.shape; seg = {}; P = lambda a, b, va, vb: a + (b - a)*(level - va)/(vb - va)
    b = f > level; code = b[:-1, :-1]*1 + b[:-1, 1:]*2 + b[1:, 1:]*4 + b[1:, :-1]*8
    for y, x in zip(*np.nonzero((code > 0) & (code < 15))):
        tl, tr, br, bl = f[y, x], f[y, x+1], f[y+1, x+1], f[y+1, x]; T = (P(x, x+1, tl, tr), y) if (tl > level) != (tr > level) else None; R = (x+1, P(y, y+1, tr, br)) if (tr > level) != (br > level) else None; B = (P(x, x+1, bl, br), y+1) if (bl > level) != (br > level) else None; L = (x, P(y, y+1, tl, bl)) if (tl > level) != (bl > level) else None
        c = code[y, x]; pairs = {1: [(L, T)], 2: [(T, R)], 3: [(L, R)], 4: [(R, B)], 5: [(L, T), (R, B)], 6: [(T, B)], 7: [(L, B)], 8: [(B, L)], 9: [(B, T)], 10: [(T, R), (B, L)], 11: [(B, R)], 12: [(R, L)], 13: [(R, T)], 14: [(T, L)]}[int(c)]
        for a, q in pairs: seg[tuple(round(float(v), 9) for v in a)] = tuple(round(float(v), 9) for v in q)
    out = []
    while seg:
        s, e = seg.popitem(); line = [s, e]
        while line[-1] in seg: line.append(seg.pop(line[-1]))
        if len(line) > 12 and math.dist(line[0], line[-1]) < 1.6: out.append(np.array(line[:-1] if math.dist(line[0], line[-1]) < 1e-3 else line))
    return out
def smooth(p, s):  # 封閉曲線高斯平滑
    r = int(s*3); k = np.exp(-np.arange(-r, r+1)**2/2/s/s); k /= k.sum(); return np.stack([np.convolve(np.concatenate([p[-r:, i], p[:, i], p[:r, i]]), k, 'valid') for i in (0, 1)], 1)
def fit(pts, err):
    n = lambda v: v/(np.hypot(*v) or 1); B = lambda t: np.stack([(1-t)**3, 3*t*(1-t)**2, 3*t*t*(1-t), t**3], 1)
    def solve(p, u, a, b):
        A = np.stack([a*B(u)[:, 1:2], b*B(u)[:, 2:3]], 1); C = np.einsum('nik,njk->ij', A, A); d = p - (B(u)[:, :1] + B(u)[:, 1:2])*p[0] - (B(u)[:, 2:3] + B(u)[:, 3:4])*p[-1]; X = np.einsum('nik,nk->i', A, d); D = np.linalg.det(C); L = math.dist(p[0], p[-1])
        al, be = (np.linalg.solve(C, X) if abs(D) > 1e-9 else (L/3, L/3)); 
        if al < L*1e-3 or be < L*1e-3: al = be = L/3
        return np.array([p[0], p[0] + a*al, p[-1] + b*be, p[-1]])
    def go(p, a, b, out):
        if len(p) < 3: L = math.dist(p[0], p[-1])/3; out.append(np.array([p[0], p[0] + a*L, p[-1] + b*L, p[-1]])); return
        d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); u = d/d[-1]
        for _ in range(6):
            c = solve(p, u, a, b); q = B(u) @ c; e = ((q - p)**2).sum(1); k = int(e.argmax())
            if e[k] < err**2: out.append(c); return
            d1 = 3*(np.stack([(1-u)**2, 2*u*(1-u), u*u], 1) @ np.diff(c, axis=0)); d2 = 6*(np.stack([1-u, u], 1) @ np.diff(c, 2, axis=0)); num = ((q - p)*d1).sum(1); den = (d1**2).sum(1) + ((q - p)*d2).sum(1); u = np.clip(u - np.where(abs(den) > 1e-9, num/np.where(den == 0, 1, den), 0), 0, 1); u = np.maximum.accumulate(u)
        k = min(max(k, 1), len(p)-2); t = n(p[max(0, k-3)] - p[min(len(p)-1, k+3)]); go(p[:k+1], a, t, out); go(p[k:], -t, b, out)
    out = []; go(pts, n(pts[min(3, len(pts)-1)] - pts[0]), n(pts[-min(4, len(pts))] - pts[-1]), out); return out
def path(poly, err=.9, corner=52):
    p = smooth(poly, 1.6); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.vstack([p, p[:1]]), axis=0).T))]); m = max(24, int(d[-1]/2)); s = np.linspace(0, d[-1], m, endpoint=False); q = np.stack([np.interp(s, d, np.append(p[:, i], p[0, i])) for i in (0, 1)], 1)
    k = 5; a = q - np.roll(q, k, 0); b = np.roll(q, -k, 0) - q; ang = np.degrees(np.arccos(np.clip((a*b).sum(1)/np.hypot(*a.T)/np.hypot(*b.T), -1, 1))); C = [i for i in range(m) if ang[i] > corner and ang[i] >= max(ang[(i+j) % m] for j in range(-6, 7))]
    if len(C) < 2: C = [0, m//2] if not C else [C[0], (C[0]+m//2) % m]
    C = sorted(set(C)); r = []; q2 = np.vstack([q, q])
    for i, c in enumerate(C): e = C[(i+1) % len(C)] + (m if i == len(C)-1 else 0); r += fit(q2[c:e+1], err)
    f = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'); return f'M{f(r[0][0][0])} {f(r[0][0][1])}' + ''.join('C' + ' '.join(f(v) for v in c[1:].ravel()) for c in r) + 'Z', q
im = np.asarray(Image.open(ROOT/'art/lettering.png').convert('RGB').filter(ImageFilter.GaussianBlur(.6))).astype(float)/255
ivory = np.clip(im[..., 2]*1.02, 0, 1); parts = {}
boxes = {'ei': (540, 130, 880, 445), 'lai': (30, 480, 366, 860), 'yi': (957, 595, 1216, 725), 'xia': (1204, 510, 1510, 860)}
for poly in contours(ivory):
    x, y = poly.mean(0); lo = poly.min(0); hi = poly.max(0); name = next((k for k, b in boxes.items() if lo[0] >= b[0] and lo[1] >= b[1] and hi[0] <= b[2] and hi[1] <= b[3]), 'wan'); parts.setdefault(name, []).append(path(poly)[0])
out = {k: ' '.join(v) for k, v in parts.items()}; json.dump(out, open(ROOT/'src/lettering.json', 'w'), indent=0); print({k: len(v) for k, v in out.items()})
