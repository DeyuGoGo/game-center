# 目錄海報、機台前面的遊戲字標、小圖示用的圖。用法：images.py
import json, re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageFilter
from paper import LOOK, aged
ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT/'docs/img'; OUT.mkdir(parents=True, exist_ok=True); sizes = {}; TITLE = json.load(open(ROOT/'art/title.json'))
IDS = re.findall(r"^  \{ id: '(\w+)'", (ROOT/'src/games.js').read_text(), re.M)
def save(im, name, q): im.save(OUT/f'{name}.webp', quality=q, method=6); return round((OUT/f'{name}.webp').stat().st_size/1024)
def titled(p, logo, t):  # 海報加上標題字，跟牆上那張一樣
    W, H = p.size; w = round(W*t['w']/100); l = logo.resize((w, round(w*logo.height/logo.width)), Image.LANCZOS); at = ((W - w)//2, round(H*t['y']/100)); pad = 60
    m = Image.new('L', (l.width + pad*2, l.height + pad*2)); m.paste(l.getchannel('A'), (pad, pad)); m = m.filter(ImageFilter.GaussianBlur(W*.011)).point(lambda v: v*.5); p.paste((0, 0, 0), (at[0] - pad, at[1] - pad + round(W*.008)), m); p.paste(l, at, l); return p
def one(i):
    kb = 0; a = Image.open(ROOT/f'art/logo/{i}.webp').convert('RGBA'); a = a.crop(a.getbbox()); full = a; k = min(1, 900/a.width, 420/a.height); a = a.resize((round(a.width*k), round(a.height*k)), Image.LANCZOS); sizes[i] = a.size; kb += save(a, f'logo-{i}', 90)
    p = Image.open(ROOT/f'art/poster/{i}.webp').convert('RGB'); p = titled(p, full, TITLE.get(i, {'w': 84, 'y': 5})); p = aged(p.resize((1920, 2880), Image.LANCZOS), i); p = p if LOOK.get(i, {}).get('curl') else p.convert('RGB')   # 做成貼久了的紙；畫兩倍大再縮，邊才不會有鋸齒
    return kb + save(p.resize((960, 1440), Image.LANCZOS), f'poster-{i}', 84) + save(p.resize((480, 720), Image.LANCZOS), f'poster-{i}-s', 82)
with ThreadPoolExecutor(7) as ex: kb = sum(ex.map(one, IDS))
p = Image.open(ROOT/'art/paper.webp'); print('紙', p.size, p.mode); kb += save(p.resize((600, round(600*p.height/p.width)), Image.LANCZOS), 'paper', 86)
json.dump({i: sizes[i] for i in IDS}, open(ROOT/'src/logos.json', 'w')); print(sizes, kb, 'KB')
