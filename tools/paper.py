# 紙用久了的樣子：摺過的痕、捲過的波、墨裂、邊角磨白、曬黃、翹起來的角。目錄的海報（images.py）與店裡牆上那排（art.mjs）共用
import math, sys, numpy as np
from PIL import Image, ImageFilter
# edge 白邊寬（960 寬的圖上幾點）｜folds 橫摺、直摺在哪｜deep 摺多深｜crack 墨裂多少｜wave 捲過的波｜crease 亂壓的痕｜gloss 亮面反光｜fade 褪色｜sun 曬黃｜curl 哪個角翹、多大、多圓
LOOK = {
    'dive': dict(edge=0, folds=([.25, .5, .75], [.5]), deep=.115, crack=1, gloss=.030),
    'await': dict(edge=17, wave=.050, gloss=.085, crease=2),
    'burp': dict(edge=17, wave=.030, gloss=.070),
    'goddess': dict(edge=0, folds=([.5], [.5]), deep=.085, crack=.7, gloss=.050, curl=(-1, 128, 27)),
    'paw': dict(edge=22, folds=([.5], []), deep=.090, crack=.5, crease=5, fade=.05),
    'mid': dict(edge=15, folds=([.252, .5, .748], [.5]), deep=.130, crack=.9, crease=4, fade=.14, sun=.8, curl=(1, 176, 33)),
    'trio': dict(edge=13, wave=.034, crease=8, fade=.06, sun=.25, gloss=.040)}
LAMP = np.array([.26, -.70, .66]); LAMP /= np.linalg.norm(LAMP); PAPER = np.array([.83, .80, .71])   # 光從上面來，偏右一點
lin = lambda a: np.where(a <= .04045, a/12.92, ((a + .055)/1.055)**2.4); srgb = lambda a: np.where(a <= .0031308, a*12.92, 1.055*np.maximum(a, 1e-9)**(1/2.4) - .055)
step = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
def soft(r, w, h, nx, ny): return np.asarray(Image.fromarray(r.standard_normal((ny + 3, nx + 3)).astype(np.float32)).resize((w, h), Image.BICUBIC))
def blur(m, s): return np.asarray(Image.fromarray(np.clip(m*255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32)/255
def aged(im, name, border=True, curl=True):
    o = dict(edge=0, folds=([], []), deep=0, crack=0, wave=0, crease=0, gloss=0, fade=0, sun=0, curl=None) | LOOK.get(name, dict(edge=17, wave=.035, gloss=.05)); r = np.random.default_rng(sum(map(ord, name))*7); W, H = im.size; k = W/960; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    a = lin(np.asarray(im.convert('RGB'), np.float32)/255)
    if border and o['edge']: e = round(o['edge']*k); a = lin(np.asarray(im.convert('RGB').resize((W - 2*e, H - 2*e), Image.LANCZOS), np.float32)/255); a = np.pad(a, ((e, H - e - a.shape[0]), (e, W - e - a.shape[1]), (0, 0)), constant_values=-1); a = np.where(a < 0, PAPER, a)
    if o['fade']: g = a @ [.2126, .7152, .0722]; a = a + (g[..., None] - a)*o['fade']*1.2; a = a*(1 - o['fade']*.5) + PAPER*o['fade']*.10
    if o['sun']: s = np.clip(.55 + .45*(Y/H) + soft(r, W, H, 3, 4)*.14, 0, 1)*o['sun']; a = a*(1 - s[..., None]*np.array([.02, .07, .20]))
    sx, sy, raw = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32), np.zeros((H, W), np.float32); fine = soft(r, W, H, 240, 360); mid = soft(r, W, H, 60, 90)
    if o['wave']: a0, q = r.uniform(0, 6), H*r.uniform(.27, .36); sy += o['wave']*np.sin(Y/q*6.283 + a0 + soft(r, W, H, 2, 2)*.5)*(.6 + .4*np.cos(X/W*3.1)); sx += soft(r, W, H, 3, 4)*o['wave']*.35
    for axis, at in enumerate(o['folds']):     # 摺痕：一邊亮一邊暗，慢慢退掉；線上的墨裂開
        for j, f in enumerate(at):
            u, v, n = (X, Y, H) if axis == 0 else (Y, X, W); wob = np.interp(u[0] if axis == 0 else u[:, 0], np.linspace(0, W if axis == 0 else H, 9), r.normal(0, 1.1*k, 9)); d = v - f*n - (wob[None] if axis == 0 else wob[:, None]); up = 1 if (j + axis) % 2 else -1; amp = o['deep']*np.clip(1 + mid*.16, .4, 1.6)
            s = -up*np.sign(d)*(amp*np.exp(-np.abs(d)/(62*k)) + amp*1.5*np.exp(-np.abs(d)/(5*k))); sx, sy = (sx, sy + s) if axis == 0 else (sx + s*1.5, sy)
            raw = np.maximum(raw, np.exp(-(d/(1.15*k))**2)*step(.25, 1.1, fine*.5 + mid*.45 + .72)*o['crack'])
    for fy in o['folds'][0]:                   # 兩條摺痕交叉的地方磨得最白
        for fx in o['folds'][1]: q = np.hypot(X - fx*W, Y - fy*H)/k; raw = np.maximum(raw, step(11, 2, q + fine*2.4 + mid*2)*o['crack']*.95)
    for _ in range(o['crease']):               # 亂壓的痕：短短一條，多半在角落
        x0, y0 = r.choice([r.uniform(.02, .25), r.uniform(.75, .98)])*W, r.choice([r.uniform(.02, .2), r.uniform(.8, .98), r.uniform(.2, .8)])*H; t = r.uniform(0, 3.14); c, s_ = math.cos(t), math.sin(t); p, q = (X - x0)*c + (Y - y0)*s_, -(X - x0)*s_ + (Y - y0)*c; L = r.uniform(45, 120)*k; q = q + np.sin(p/L*2 + t)*4*k; m = np.exp(-(p/L)**4)*r.uniform(.05, .10)*r.choice([-1, 1]); w = r.uniform(7, 16)*k
        s = np.sign(q)*np.exp(-np.abs(q)/w)*m; sx += -s_*s; sy += c*s; raw = np.maximum(raw, np.exp(-(q/(.8*k))**2)*np.exp(-(p/L)**4)*step(.5, 1.5, fine*.6 + mid*.5 + .4)*.55)
    edge = np.minimum(np.minimum(X, W - 1 - X), np.minimum(Y, H - 1 - Y))/k; cor = np.hypot(np.minimum(X, W - 1 - X), np.minimum(Y, H - 1 - Y))/k; raw = np.maximum(raw, np.maximum(step(3.0, .7, edge + fine*.75 + mid*1.0), step(15, 4, cor + fine*1.6 + mid*3.4)*.9)*(.9 if not o['edge'] else .35))
    for v in (sx, sy): v += soft(r, W, H, 5, 7)*.008
    a = a + (PAPER*.96 - a)*raw[..., None]*.86
    lit = lambda nx, ny, nz: np.clip((nx*LAMP[0] + ny*LAMP[1] + nz*LAMP[2])/LAMP[2], .16, 1.7); inv = 1/np.sqrt(1 + sx*sx + sy*sy); a = a*lit(-sx*inv, -sy*inv, inv)[..., None]
    if o['gloss']: a = a + (np.exp(-((Y/H - .20 - sy*3.4)/.17)**2 - ((X/W - .56 + sx*3)/.52)**2)*o['gloss'])[..., None]*np.array([.97, 1, .95])
    alpha = np.ones((H, W), np.float32)
    if curl and o['curl']:                     # 翹起來的角：紙沿著一根看不見的圓棒捲過來，看得到背面
        side, D, R = o['curl'][0], o['curl'][1]*k, o['curl'][2]*k; n = np.array([side, 1.22]); n = n/np.hypot(*n); C = np.array([W if side > 0 else 0, H], float); s = (X - C[0])*n[0] + (Y - C[1])*n[1] + D; t1 = np.arcsin(np.clip(s/R, 0, 1)); a1 = R*t1; a2 = np.where(s >= 0, R*(math.pi - t1), math.pi*R - s)
        inside = lambda m: ((X + n[0]*m) >= 0) & ((X + n[0]*m) <= W - 1) & ((Y + n[1]*m) >= 0) & ((Y + n[1]*m) <= H - 1); back = (s <= R) & inside(a2 - s); roll = (s > 0) & (s <= R) & inside(a1 - s)
        xi, yi = np.clip(X + n[0]*(a1 - s), 0, W - 1), np.clip(Y + n[1]*(a1 - s), 0, H - 1); x0, y0 = np.floor(xi).astype(int), np.floor(yi).astype(int); fx, fy = (xi - x0)[..., None], (yi - y0)[..., None]; x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1); front = (a[y0, x0]*(1 - fx) + a[y0, x1]*fx)*(1 - fy) + (a[y1, x0]*(1 - fx) + a[y1, x1]*fx)*fy
        t2 = np.where(s >= 0, math.pi - t1, math.pi); f = front*lit(-np.sin(t1)*n[0], -np.sin(t1)*n[1], np.cos(t1))[..., None]; b = PAPER*np.array([.97, .965, .95])*(1 + fine[..., None]*.012)*(lit(np.sin(t2)*n[0], np.sin(t2)*n[1], -np.cos(t2))*.92 + .10)[..., None]
        flat = s <= 0; B = back.astype(np.float32); near_ = blur(np.roll(B, round(5*k), 0), 9*k); a = np.where(back[..., None], b, np.where(roll[..., None], f, a*(1 - near_[..., None]*.62))); body = (back | roll | flat).astype(np.float32)
        cast = np.clip(blur(np.roll(B, round(20*k), 0), 13*k)*.85 + blur(B, 26*k)*.35, 0, .72); edgeAA = blur(body, .55); alpha = edgeAA + (1 - edgeAA)*cast; a = np.where(body[..., None] > 0, a, a*0 + np.array([.028, .022, .010]))*1.0
        a = np.where((body[..., None] == 0), np.array([.020, .016, .008]), a)
    out = np.clip(srgb(np.clip(a, 0, 1)), 0, 1); out = np.concatenate([out, alpha[..., None]], -1); return Image.fromarray((out*255 + .5).astype(np.uint8), 'RGBA')
if __name__ == '__main__':                      # 店裡那排：art.mjs 畫好的整張圖，一格一格處理
    f, ids, w = sys.argv[1], sys.argv[2].split(','), int(sys.argv[3]); s = Image.open(f).convert('RGB')
    for i, n in enumerate(ids): s.paste(aged(s.crop((i*w, 0, (i + 1)*w, s.height)), n, border=False, curl=False).convert('RGB'), (i*w, 0))
    s.save(f)
