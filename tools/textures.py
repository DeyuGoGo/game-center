# 貼圖：磨石子、漆面與塑膠的細節、用久了的痕跡、貼紙
import json, math, os, sys, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont
ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT/os.environ.get('SHOP', 'docs/shop'); OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(25)
def noise(n, beta, lo=0, hi=1e9, seed=0):  # 可無縫接的雜訊：頻率 lo–hi，能量隨頻率 beta 次方遞減
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n)*n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1
    s = np.fft.fft2(r.standard_normal((n, n)))*np.where((k >= lo) & (k <= hi), k**-beta, 0); x = np.fft.ifft2(s).real; return (x - x.mean())/x.std()

def terrazzo(n=2048, metre=1.2):
    ss = 2; N = n*ss; px = N/metre/1000  # 每公釐幾點
    base = np.array([52, 58, 53], float); im = Image.new('RGB', (N, N), tuple(int(v) for v in base)); d = ImageDraw.Draw(im); q = 8; occ = np.zeros((N//q, N//q), bool)
    tones = [((222, 214, 196), .30), ((178, 172, 158), .22), ((128, 128, 120), .16), ((92, 104, 94), .12), ((34, 37, 35), .11), ((150, 112, 88), .05), ((104, 72, 60), .04)]; cum = np.cumsum([t[1] for t in tones])
    sizes = np.sort(np.concatenate([rng.uniform(9, 16, 700), rng.uniform(5, 10, 5200), rng.uniform(2.2, 5, 17000), rng.uniform(1, 2.4, 22000)]))[::-1]
    for size in sizes:
        r = size*px/2; k = int(rng.integers(5, 9)); a = np.sort(rng.uniform(0, 2*math.pi, k)); rad = r*rng.uniform(.62, 1.08, k); el = rng.uniform(.62, 1); th = rng.uniform(0, math.pi)
        for _ in range(3):
            cx, cy = rng.uniform(0, N, 2); m = max(1, int(r*.92/q)); ys = (np.arange(int(cy/q)-m, int(cy/q)+m+1)) % occ.shape[0]; xs = (np.arange(int(cx/q)-m, int(cx/q)+m+1)) % occ.shape[1]
            if not occ[np.ix_(ys, xs)].any(): break
        else: continue
        if r > q*.8: occ[np.ix_(ys, xs)] = True
        x = np.cos(a)*rad; y = np.sin(a)*rad*el; X = cx + x*math.cos(th) - y*math.sin(th); Y = cy + x*math.sin(th) + y*math.cos(th)
        c = np.array(tones[int(np.searchsorted(cum, rng.random()*cum[-1]))][0], float)*rng.uniform(.80, 1.08); c = tuple(int(v) for v in np.clip(c + rng.normal(0, 4, 3), 0, 255))
        for ox in ((0,) if r < cx < N-r else (-N, 0, N)):
            for oy in ((0,) if r < cy < N-r else (-N, 0, N)): d.polygon([(px_ + ox, py_ + oy) for px_, py_ in zip(X, Y)], fill=c)
    a = np.asarray(im.resize((n, n), Image.LANCZOS), float)
    vein = noise(n, 1.1, 20, 600, 3)[..., None]*5; grime = noise(n, 1.5, 1, 40, 4)[..., None]*3.5; pores = (noise(n, .1, 200, 900, 5) > 2.75)[..., None]*-26
    a = np.clip(a + vein + grime + pores, 0, 255).astype(np.uint8); Image.fromarray(a).save(OUT/'terrazzo.webp', quality=86, method=6)

def detail(n=1024):
    peel = noise(n, .55, 22, 60, 11)*.75 + noise(n, 1.2, 3, 14, 12)*.35                          # R：漆面橘皮
    smudge = noise(n, 1.35, 2, 60, 13); fine = noise(n, .6, 80, 400, 14); grime = .62*smudge + .38*fine*(smudge > .1) # G：油污
    s = Image.new('L', (n*2, n*2), 0); d = ImageDraw.Draw(s)
    for _ in range(420):                                                                        # B：細刮痕與小坑
        x, y = rng.uniform(0, n*2, 2); L = rng.exponential(60) + 8; t = rng.normal(.5, .9); v = int(rng.uniform(40, 200)); c = rng.normal(0, .002)
        pts = [(x + math.cos(t + c*k)*k, y + math.sin(t + c*k)*k) for k in np.linspace(0, L, 8)]
        for ox in (-2*n, 0, 2*n):
            for oy in (-2*n, 0, 2*n): d.line([(p + ox, q + oy) for p, q in pts], fill=v, width=int(rng.choice([1, 1, 2])))
    for _ in range(500): x, y = rng.uniform(0, n*2, 2); r = rng.exponential(1.3) + .6; d.ellipse([x-r, y-r, x+r, y+r], fill=int(rng.uniform(90, 255)))
    scratch = np.asarray(s.resize((n, n), Image.LANCZOS), float)
    norm = lambda x: np.clip(x*42 + 128, 0, 255)
    Image.fromarray(np.stack([norm(peel), norm(grime), scratch], -1).astype(np.uint8)).save(OUT/'detail.webp', quality=88, method=6)
def wall(n=1024):  # 目錄那面牆：刷過漆的水泥，光從左上來。白底，疊在 CSS 的顏色上
    h = noise(n, .75, 14, 120, 31) + noise(n, 1.4, 3, 14, 32)*.9; d = (np.roll(h, 1, 0) - h) + (np.roll(h, 1, 1) - h); d /= d.std(); low = noise(n, 1.7, 1, 9, 33); spot = noise(n, .2, 60, 300, 34) > 3.1
    a = 247 + d*2.6 + low*1.9 - spot*9; Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGB').save(OUT.parent/'img/wall.webp', quality=78, method=6)
PANEL = json.load(open(ROOT/'src/scene/panel.json'))   # 每台裝了哪些控制零件：種類、x、離中線多遠、顏色、標籤、鍵帽的字
def wear(W=2048, H=1024):  # 用久了的痕跡。R：門板上的擦痕、鞋子踢到的黑印（左右接得起來），G：手磨的地方（檯面掉漆、塑膠前緣的手垢），B：燙痕。G、B 分八格，一台一格
    r = np.random.default_rng(8); big = lambda s, b=1.3, lo=2, hi=200: noise(2048, b, lo, hi, s)[:H, :W]
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    def line(x, y, t, c, L, v, w):
        k = np.linspace(0, L, 14); pts = [(x + math.cos(t + c*q)*q, y + math.sin(t + c*q)*q) for q in k]
        for ox in (-W, 0, W): d.line([(p + ox, q) for p, q in pts], fill=int(v), width=int(w), joint='curve')
    for _ in range(150): line(r.uniform(0, W), H*(1 - np.clip(r.normal(.30, .17), .03, .97)), r.normal(0, .30), r.normal(0, .0006), min(r.exponential(80) + 20, 260), r.uniform(60, 235), r.choice([1, 2, 2, 3, 5]))
    for _ in range(30):   # 鞋印：好幾道靠在一起，差不多同方向
        x, y, t, c, L, v = r.uniform(0, W), H*(1 - np.clip(r.normal(.17, .09), .03, .5)), r.normal(0, .35), r.normal(0, .0012), r.uniform(60, 250), r.uniform(70, 190)
        for k in range(int(r.integers(4, 11))): o = r.uniform(-.2, .35)*L; line(x + math.cos(t)*o - math.sin(t)*k*3.4, y + math.sin(t)*o + math.cos(t)*k*2.2, t + r.normal(0, .05), c, L*r.uniform(.35, 1), v*r.uniform(.4, 1), r.choice([1, 2, 3, 4]))
    R_ = np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), float)/255*np.clip(.55 + big(41, .5, 30, 400)*.75, 0, 1)
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)   # 鞋底擦過的黑印：寬、短、邊緣糊、斷斷續續
    for _ in range(34): line(r.uniform(0, W), H*(1 - np.clip(r.normal(.13, .075), .02, .42)), r.normal(0, .5), r.normal(0, .0022), r.uniform(50, 210), r.uniform(60, 215), r.uniform(7, 30))
    R_ = np.maximum(R_, np.asarray(im.filter(ImageFilter.GaussianBlur(3.2)), float)/255*np.clip(.30 + big(43, .35, 20, 500)*.55 + big(44, 1.2, 3, 40)*.45, 0, 1))
    smear = np.clip(big(42, 1.6, 1, 24)*.5 - .25, 0, 1)*np.linspace(0, 1, H)[:, None]**2*.55; R_ = np.clip(R_ + smear, 0, 1)
    G_, B_ = np.zeros((H, W)), np.zeros((H, W)); w, h = W//4, H//2; X = np.linspace(-.345, .345, w)[None]; Z = np.linspace(.64, .925, h)[:, None]
    front = .772 + .9954*np.minimum(.119, .121 - .0684*np.abs(X)); inside = front - Z; soft = lambda a, b, x: np.clip((x - a)/(b - a), 0, 1)   # 檯面鐵板的前緣在哪
    for i in range(8):
        n1, n2 = big(50 + i, 1.1, 3, 90)[:h, :w], big(60 + i, .5, 20, 300)[:h, :w]; warp = big(80 + i, 1.6, 2, 16)[:h, :w]; g = np.zeros((h, w)); b = np.zeros((h, w)); hand = np.zeros((1, w))
        for kind, x, v, *_ in PANEL[i]:   # 零件外圈磨一環（靠玩家那側多一點）、手掌靠的地方一片
            R1, wide, a = {'stick': (.022, .024, 1), 'ball': (.055, .014, .95), 'big': (.034, .015, .9), 'button': (.017, .012, .75), 'key': (.026, .006, .25)}.get(kind, (0, 1, 0)); z = .772 - v
            if not a: continue
            a *= r.uniform(.62, 1); q = np.hypot(X - x, Z - z); side = np.clip(.42 + .58*((Z - z) + (X - x)*r.uniform(-.7, .7))/np.maximum(q, 1e-4), .08, 1); q = q*(1 + warp*.13); reach = .036 + R1*.6
            g = np.maximum(g, np.exp(-(np.maximum(np.abs(q - R1) - wide*.3, 0)/wide)**2)*a*side); g = np.maximum(g, np.exp(-(((X - x)/reach)**2 + ((Z - .852 + warp*.004)/.026)**2)*(1.1 + warp*.25))*a*r.uniform(.70, .98)); hand += np.exp(-((X - x)/(reach + .022))**2)*a
        chip = np.clip(big(70 + i, .7, 8, 160)[:1, :w]*.55 + np.minimum(hand, 1)*.55, 0, 1.1); g += np.exp(-np.maximum(inside, 0)/.0034)*chip*1.05
        s = Image.new('L', (w, h), 0); q = ImageDraw.Draw(s)
        for _ in range(90): x, y = r.uniform(0, w), r.uniform(.1, 1)*h; L = r.exponential(40) + 8; t = r.uniform(0, math.pi); q.line([(x, y), (x + math.cos(t)*L, y + math.sin(t)*L*1.2)], fill=int(r.uniform(60, 220)), width=1)
        g = np.clip(g*np.clip(.74 + n1*.30 + n2*.12, 0, 1.25), 0, 1) + np.asarray(s, float)/255*.5
        grease = np.clip(.10 + np.minimum(hand, 1)*.62, 0, 1)*np.clip(.80 + warp*.14 + n1*.16 + n2*.05, 0, 1.1); g = np.where(inside > -.002, g, grease*soft(.002, .008, -inside))
        for _ in range([2, 1, 3, 0, 1, 4, 2, 2][i]):   # 塑膠前緣的菸痕：深色芯、邊緣泛黃
            cx, cz, L, a, t = r.uniform(-.30, .30), r.uniform(.884, .893), r.uniform(.0085, .012), r.uniform(.0026, .0036), r.normal(0, .22); dx, dz = X - cx, Z - cz; u, v = dx*math.cos(t) + dz*math.sin(t), -dx*math.sin(t) + dz*math.cos(t)
            D = np.sqrt((u/a)**2 + (v/L)**2)*(1 + n2*.10 + n1*.08); b = np.maximum(b, np.exp(-D**2*.95)*r.uniform(.8, 1))
        y0, x0 = (i >> 2)*h, (i & 3)*w; G_[y0:y0 + h, x0:x0 + w] = np.clip(g, 0, 1); B_[y0:y0 + h, x0:x0 + w] = b
    Image.fromarray((np.stack([R_, G_, B_], -1)*255).astype(np.uint8)).save(OUT/'wear.webp', quality=84, method=6)
def legend(W=1024, H=424):  # 檯面的標籤（白膠帶黑字）與鍵帽上的字。灰階：白是膠帶、黑是字、中間灰是沒東西
    S = 3; sheet = Image.new('L', (W*2, H*4), 128); f = lambda s: ImageFont.truetype(str(ROOT/'art/fonts/jf-openhuninn-2.1.ttf'), int(s*S)); k = W/.69; r = np.random.default_rng(5)
    for i, row in enumerate(PANEL):
        im = Image.new('L', (W*S, H*S), 128); d = ImageDraw.Draw(im)
        for kind, x, v, *rest in row:
            t = [q for q in rest if isinstance(q, str)]; t = t if kind in ('stick', 'ball') else t[1:]; tag, cap = (t + ['', ''])[:2]; cx, cy = (x + .345)*k*S, (.772 - v*.9954 - .64)*k*S
            if cap: d.text((cx, cy + 1*S), cap, font=f(25), fill=0, anchor='mm')
            if not tag or kind == 'hole': continue
            low = {'stick': .040, 'ball': .0675, 'big': .0465, 'button': .029, 'key': .037, 'start': .0245}[kind]; cx -= .022*k*S if tag == '放招' else 0; F = f(18); L = d.textlength(tag, font=F) + 13*S; y = cy + low*k*S; tw = Image.new('L', (int(L) + 8*S, 34*S), 128); q = ImageDraw.Draw(tw); q.rectangle([4*S, 4*S, 4*S + L, 30*S], fill=255); q.text((4*S + L/2, 17*S), tag, font=F, fill=0, anchor='mm')
            tw = tw.rotate(r.normal(0, 1.5), Image.BICUBIC, expand=True, fillcolor=128); im.paste(tw, (int(cx - tw.width/2), int(y - tw.height/2)))
        sheet.paste(im.resize((W, H), Image.LANCZOS), (i % 2*W, i//2*H))
    sheet.convert('RGB').save(OUT/'legend.webp', quality=88, method=6)
def marks(C=256):  # 機台上的貼紙與紙膠帶，4 × 4 格；第 i 台用第 2i、2i+1 格（cab.js 的 MARKS）。最後一格是塑膠杯上的印刷
    tint = lambda s: Image.merge('RGBA', [c.point(lambda v, g=g: min(255, int(v*g))) for c, g in zip(s.split()[:3], (1.10, 1.16, 1.34))] + [s.split()[3]])   # 紙膠帶調白一點，才不會跟機身同色
    names = ['whale', None, 'tape-wait', 'cat', 'burger', None, 'moon', None, 'paw', 'tape-drink', None, 'swords', 'trio', 'tape-soft', 'star', None]; sheet = Image.new('RGBA', (C*4, C*4), (0, 0, 0, 0))
    for i, k in enumerate(names):
        if k: s = Image.open(ROOT/f'art/marks/{k}.webp').convert('RGBA'); s = tint(s) if 'tape' in k else s; s.thumbnail((C - 8, C - 8), Image.LANCZOS); sheet.paste(s, (i % 4*C + (C - s.width)//2, i//4*C + (C - s.height)//2))
    S = 4; cup = Image.new('RGBA', (C*S, C*S), (0, 0, 0, 0)); d = ImageDraw.Draw(cup); paper, ink = (247, 236, 208, 255), (196, 38, 26, 255); f = ImageFont.truetype(str(ROOT/'art/fonts/jf-openhuninn-2.1.ttf'), 88*S); m = C*S//2
    for y, t in ((26, 9), (42, 4), (214, 4), (225, 9)): d.rectangle([0, y*S, C*S, (y + t)*S], fill=paper)
    d.rounded_rectangle([m - 62*S, m - 66*S, m + 62*S, m + 66*S], 14*S, fill=paper); d.rounded_rectangle([m - 54*S, m - 58*S, m + 54*S, m + 58*S], 9*S, outline=ink, width=4*S); d.text((m, m), '茶', font=f, fill=ink, anchor='mm'); cup = cup.resize((C, C), Image.LANCZOS); sheet.paste(cup, (C*3, C*3))
    a = np.asarray(sheet).astype(np.float32); rgb, al = a[..., :3].copy(), a[..., 3:]/255   # 透明處補上旁邊的顏色，縮小時才不會有黑邊
    for k in range(8):
        P = Image.fromarray((rgb*al).clip(0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(2**k)); Q = Image.fromarray((al[..., 0]*255).astype(np.uint8)).filter(ImageFilter.BoxBlur(2**k)); q = np.asarray(Q, np.float32)[..., None]/255
        if k == 0: out = np.where(al > .99, rgb, 0); have = al > .99
        new = (q > .02) & ~have; out = np.where(new, np.asarray(P, np.float32)/np.maximum(q, .02), out); have |= new
    Image.fromarray(np.concatenate([out.clip(0, 255), al*255], -1).astype(np.uint8)).save(OUT/'marks.webp', quality=88, method=6, exact=True)
def pool(W=960, H=1200):  # 日光燈照在目錄牆上的亮暗：1.2 公尺的燈管，離牆 0.9 公尺，再加整間店的反射光
    x = np.linspace(-1.3, 1.3, W)[None]; y = np.linspace(0, 2.1, H)[:, None]; E = 0
    for t in np.linspace(-.6, .6, 41): s2 = (y + .1)**2 + .81; E = E + .9*np.sqrt(s2)/((x - t)**2 + s2)**2
    E /= E.max(); v = (E + .56)/1.56; tint = np.stack([v, v*(.955 + .045*E), v*(.87 + .13*E)], -1)   # 直接照到的偏白，反射光偏黃
    a = np.clip(tint, 0, 1)**(1/2.2)*255 + rng.normal(0, .8, (H, W, 1)); Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT.parent/'img/pool.webp', quality=86, method=6)
def tape(C=300):  # 六段膠帶排成一列：皺摺反光的地方比較白、比較不透，邊緣一圈亮。四列四種：泛黃的透明膠帶、白色紙膠帶、咖啡色封箱膠帶、綠色紙膠帶
    H = round(C/3); s = np.zeros((H*4, C*6, 4), np.float32); kinds = [([.925, .862, .66], .40, 1), ([.93, .90, .81], .90, .55), ([.60, .43, .25], .84, .9), ([.47, .66, .55], .90, .55)]
    for i in range(6):
        t = Image.open(ROOT/f'art/marks/blank-{i}.webp').convert('RGBA'); k = min((C - 6)/t.width, (H - 4)/t.height); t = np.asarray(t.resize((round(t.width*k), round(t.height*k)), Image.LANCZOS), np.float32)/255; m = t[..., 3]
        l = t[..., :3].mean(-1); soft = np.asarray(Image.fromarray((l*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(C*.05)), np.float32)/255; crease = np.clip((l - soft)*7, -1, 1)
        inner = np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2)), np.float32)/255; rim = np.clip((1 - inner)*2.1, 0, 1)*m
        for j, (col, base, k) in enumerate(kinds):
            al = np.clip(base + (np.maximum(crease, 0)*.30 + np.maximum(-crease, 0)*.12 + rim*.22)*k, 0, .82 if j == 0 else .97)*m; c = np.array(col)*(1 + (.10 if j == 0 else .16)*crease[..., None]) + rim[..., None]*np.array([.05, .08, .16])*(1 if j == 0 else .5)
            y, x = j*H + (H - t.shape[0])//2, i*C + (C - t.shape[1])//2; s[y:y+t.shape[0], x:x+t.shape[1]] = np.concatenate([np.clip(c, 0, 1), al[..., None]], -1)
    Image.fromarray((s*255 + .5).astype(np.uint8)).save(OUT.parent/'img/tape.webp', quality=88, method=6)
def moto(W=1024):  # 門外那台機車：裁到剛好，透明的地方補上旁邊的顏色，縮小時邊緣才不會發黑
    im = Image.open(ROOT/'art/moto.webp').convert('RGBA'); a = np.asarray(im)[..., 3]; ys, xs = np.where(a > 40); im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); im = im.resize((W, round(im.height*W/im.width)), Image.LANCZOS)
    s = np.asarray(im, np.float32); m = (s[..., 3:] > 200).astype(np.float32); acc, wt = s[..., :3]*m, m
    for r in (2, 5, 14, 40, 120):   # 一圈一圈往外補
        blur = lambda x: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32); w = blur(wt[..., 0]*255)[..., None]/255; c = blur(acc)/np.maximum(w, 1e-3); fill = (wt < .5) & (w > .04); acc, wt = np.where(fill, c, acc), np.where(fill, 1, wt)
    Image.fromarray(np.concatenate([np.clip(acc, 0, 255), s[..., 3:]], -1).astype(np.uint8), 'RGBA').save(OUT/'moto.webp', quality=86, method=6, exact=True)
def floor(W=1536, H=1024):  # 地板用久的痕跡，橫 6 公尺（左右接得起來）、深 4 公尺（離牆 0.4 起）。R：鞋子擦過的膠痕、凳腳刮的弧線，G：拖把拖過、打翻飲料、踩到發霧的地方，B：踩扁的口香糖
    K, r = W/6, np.random.default_rng(31); N = lambda s, b, lo, hi: noise(W, b, lo, hi, s)[:H]; row = lambda z: (z - .4)*K; new = lambda: Image.new('L', (W, H), 0); soft = lambda im, s: np.asarray(im.filter(ImageFilter.GaussianBlur(s)), float)/255
    def line(d, x, z, t, c, L, v, w):   # 公尺；c 是彎的程度
        q = np.linspace(0, L, 16); pts = [(x + math.cos(t + c*k)*k, z + math.sin(t + c*k)*k) for k in q]
        for o in (-6, 0, 6): d.line([((a + o)*K, row(b)) for a, b in pts], fill=int(np.clip(v, 0, 255)), width=max(1, round(w*K)), joint='curve')
    where = lambda: r.normal(1.62, .22) if r.random() < .55 else r.normal(2.35, .55)
    a = new(); d = ImageDraw.Draw(a)
    for _ in range(95): line(d, r.uniform(0, 6), where(), r.uniform(0, 6.28), r.normal(0, 5), r.uniform(.03, .16), r.uniform(70, 230), r.uniform(.006, .017))   # 鞋跟
    b = new(); d = ImageDraw.Draw(b)
    for i in range(6):   # 凳子底盤：轉過、拖過的細弧線
        for _ in range(6): cx, cz, t0 = i + r.normal(0, .10), 1.20 + r.normal(.04, .09), r.uniform(0, 6.28); L = r.uniform(.12, .42); line(d, cx + .19*math.cos(t0), cz + .19*math.sin(t0), t0 + 1.571, 1/.38, L, r.uniform(60, 190), .003)
        x, z, t = i + r.normal(0, .08), 1.34, 1.57 + r.normal(0, .25)
        for k in range(4): line(d, x + (k - 1.5)*.045 + r.normal(0, .008), z + r.uniform(0, .05), t, r.normal(0, .25), r.uniform(.12, .40), r.uniform(50, 150), .003)
    R_ = soft(a, 1.3)*np.clip(.42 + N(1, .35, 40, 700)*.42 + N(2, 1.2, 6, 60)*.30, 0, 1) + soft(b, .6)*np.clip(.6 + N(3, .4, 30, 600)*.5, 0, 1)
    g = new(); d = ImageDraw.Draw(g)
    for _ in range(26):   # 拖把：一束平行的弧線，有深有淺
        x, z, t, c, L, v = r.uniform(0, 6), r.uniform(1.1, 4.2), r.normal(0, .30), r.choice([-1, 1])*r.uniform(.35, .9), r.uniform(.8, 1.7), r.uniform(45, 110)
        for k in range(22): o = (k - 11)*.0095 + r.normal(0, .002); q = r.uniform(0, .18); line(d, x - math.sin(t)*o + math.cos(t)*q, z + math.cos(t)*o + math.sin(t)*q, t + r.normal(0, .012), c, L*r.uniform(.62, 1), v*r.uniform(.15, 1), r.choice([.004, .006, .010]))
    G_ = soft(g, 1.5)*np.clip(.72 + N(4, 1.2, 4, 60)*.30, 0, 1) + np.clip(N(5, 1.5, 2, 40)*.20 - .04, 0, 1)
    Z, X = np.mgrid[0:H, 0:W]/K; warp = N(6, 1.5, 4, 90)
    for x, z, q in ((.72, 1.92, .085), (2.36, 1.72, .06), (4.62, 2.05, .10), (5.2, 1.62, .05)):   # 飲料乾掉的一圈
        D = np.hypot(X - x, (Z + .4 - z)*1.15)/q*(1 + warp*.10); G_ += np.clip((1.02 - D)*14, 0, 1)*.34; R_ += np.exp(-((D - 1)/.055)**2)*.42
    m = new(); d = ImageDraw.Draw(m)
    for _ in range(64):   # 口香糖
        x, z, q, k = r.uniform(0, 6), where(), r.uniform(.007, .014), r.uniform(.72, 1); ph, v = r.uniform(0, 6.28, 3), int(r.uniform(150, 255)); pts = [(q*(1 + .16*math.sin(2*t + ph[0]) + .10*math.sin(3*t + ph[1]) + .06*math.sin(5*t + ph[2]))*np.array([math.cos(t), k*math.sin(t)])) for t in np.linspace(0, 6.28, 24)]
        for o in (-6, 0, 6): d.polygon([((x + o + p[0])*K, row(z + p[1])) for p in pts], fill=v)
    Image.fromarray((np.clip(np.stack([R_, G_, soft(m, .7)], -1), 0, 1)*255).astype(np.uint8)).save(OUT/'floor.webp', quality=82, method=6)
ALL = {'terrazzo': 'terrazzo.webp', 'detail': 'detail.webp', 'wear': 'wear.webp', 'floor': 'floor.webp', 'marks': 'marks.webp', 'legend': 'legend.webp', 'moto': 'moto.webp', 'wall': '../img/wall.webp', 'pool': '../img/pool.webp', 'tape': '../img/tape.webp'}
for f in sys.argv[1:] or ALL: globals()[f](); print(f, (OUT/ALL[f]).stat().st_size//1024, 'KB')
