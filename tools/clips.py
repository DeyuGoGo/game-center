# 錄好的畫面 → 機台螢幕播的影片：一支八格合一（遠看）、每款一支清楚的（正面），各有一支手機用的小支。
# 錄影放 work/footage/<代號>/，一格一張 jpg、4:3（直的也行，見下面的裁切）、至少 360 張。沒放的就從 docs/clips 現有的影片拆回來用。
# 用法：clips.py cuts [代號…]（找鏡頭切換點）｜clips.py build [atlas 代號…]｜clips.py stills
import os, re, subprocess, sys, numpy as np
from concurrent.futures import ProcessPoolExecutor as Pool
from pathlib import Path
from PIL import Image, ImageEnhance
ROOT = Path(__file__).resolve().parent.parent; SRC = ROOT/'work/footage'; WORK = ROOT/'work/clips'; OUT = ROOT/os.environ.get('CLIPS', 'docs/clips')
ORDER = re.findall(r"^  \{ id: '(\w+)'", (ROOT/'src/games.js').read_text(), re.M)   # 最多八個
N, FPS, CW, CH, BW, BH = 360, '30', 480, 360, 960, 720

# 剪接表：每款 360 格（30 fps、12 秒）。[起, 迄)，直式遊戲多一個裁切的上緣。shift：從第幾格開始播，免得整排同時換鏡頭。tone：整片很白的畫面放進映像管會糊成一片，先壓暗、加一點顏色
CUT = {
  'dive': dict(shift=75, parts=[(0, 45), (72, 132), (132, 228), (228, 298), (298, 387)]),
  'await': dict(shift=150, parts=[(0, 36), (80, 152), (157, 233), (235, 275), (278, 362), (366, 418)]),
  'burp': dict(shift=20, parts=[(0, 61), (75, 124), (229, 324), (170, 229), (324, 420)]),
  'goddess': dict(shift=205, parts=[(0, 45), (75, 164), (164, 234), (240, 301), (319, 414)]),
  'paw': dict(shift=350, parts=[(0, 360)], tone=(.94, 1.5, 1.22)),
  'mid': dict(shift=250, parts=[(0, 360)]),
  'trio': dict(shift=10, parts=[(0, 360)]) }

def tool(name):  # 用到才編
    src, out = ROOT/f'tools/{name}.swift', ROOT/f'work/bin/{name}'; out.parent.mkdir(parents=True, exist_ok=True)
    if not out.exists() or out.stat().st_mtime < src.stat().st_mtime: subprocess.run(['swiftc', '-O', src, '-o', out], check=True)
    return out
def frames(g): return sorted((SRC/g).glob('*.jpg'))
def tiny(p): return np.asarray(Image.open(p).convert('RGB').resize((64, 48))).astype(np.int16)
def cuts(names):
    for g in names or ORDER:
        fs = frames(g)
        if not fs: print(g, '還沒有'); continue
        with Pool(6) as ex: a = list(ex.map(tiny, fs, chunksize=20))
        d = [float(np.abs(a[i] - a[i-1]).mean()) for i in range(1, len(a))]; m = np.median(d); print(g, len(fs), Image.open(fs[0]).size, '每格變化', round(float(m), 2), '切換點', [(i+1, round(d[i], 1)) for i in range(len(d)) if d[i] > max(12, m*4)], '幾乎不動的格數', sum(x < .15 for x in d))
def table(g):
    fs = frames(g); c = CUT.get(g, dict(shift=0, parts=[(0, len(fs))])); t = [(fs[i], p[2] if len(p) > 2 else None) for p in c['parts'] for i in range(p[0], min(p[1], len(fs)))]
    t = (t*(N//len(t) + 1))[:N]; return t[c['shift']:] + t[:c['shift']]
def grade(im, gain, gamma, sat): return ImageEnhance.Color(im.point([round(255*gain*(i/255)**gamma) for i in range(256)]*3)).enhance(sat)
def big(a):
    g, i, (p, top) = a; im = Image.open(p).convert('RGB'); im = im.crop((0, top, im.width, top + im.width*3//4)) if top is not None else im
    if t := CUT.get(g, {}).get('tone'): im = grade(im, *t)
    im.resize((BW, BH), Image.LANCZOS).save(WORK/f'{g}/{i:04d}.jpg', quality=95, subsampling=0)
def cell(i):
    W = Image.new('RGB', (CW*4, CH*2))
    for k, g in enumerate(ORDER): W.paste(Image.open(WORK/f'{g}/{i:04d}.jpg').resize((CW, CH), Image.LANCZOS), (k%4*CW, k//4*CH))
    W.save(WORK/f'atlas/{i:04d}.jpg', quality=95, subsampling=0)
def small(a): n, i = a; Image.open(WORK/n/f'{i:04d}.jpg').resize((960, 360) if n == 'atlas' else (640, 480), Image.LANCZOS).save(WORK/f'{n}-s/{i:04d}.jpg', quality=95, subsampling=0)
def movie(name, mbps): subprocess.run([tool('mp4'), OUT/f'{name}.mp4', FPS, mbps, WORK/name], check=True); print(name, (OUT/f'{name}.mp4').stat().st_size//1024, 'KB')
def stills(names):  # 第一格另存成圖：影片還沒好、或使用者不要會動的東西時用
    for n in names: Image.open(WORK/n/'0000.jpg').save(OUT/f'{n}.webp', quality=84, method=5)
def build(names):
    todo = names or ['atlas'] + ORDER; OUT.mkdir(parents=True, exist_ok=True); tool('mp4')
    for n in {*todo, *ORDER, *(f'{t}-s' for t in todo)}: (WORK/n).mkdir(parents=True, exist_ok=True)
    fresh = [g for g in ORDER if g in todo and frames(g)]; need = [g for g in ORDER if g not in fresh and (g in todo or 'atlas' in todo) and len(list((WORK/g).glob('*.jpg'))) < N]
    for g in need: subprocess.run([tool('frames'), ROOT/f'docs/clips/{g}.mp4', WORK/g], check=True)
    with Pool(8) as ex:
        list(ex.map(big, [(g, i, j) for g in fresh for i, j in enumerate(table(g))], chunksize=10))
        if 'atlas' in todo: list(ex.map(cell, range(N), chunksize=10))
        list(ex.map(small, [(n, i) for n in todo for i in range(N)], chunksize=20))
    for n in todo: movie(n, '4.6' if n == 'atlas' else '3.6'); movie(f'{n}-s', '1.6' if n == 'atlas' else '1.3')
    for f in OUT.glob('*.sb-*'): f.unlink()   # 寫影片時系統留下的暫存
    stills(todo)
if __name__ == '__main__':
    { 'cuts': cuts, 'build': build, 'stills': lambda n: stills(n or ['atlas'] + ORDER) }[sys.argv[1]](sys.argv[2:])
