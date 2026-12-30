# 燈片照出來的顏色＝那張圖自己的平均顏色。改了燈箱或招牌的圖要重跑，再重烤。
import json, os, numpy as np
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent; SHOP = ROOT/os.environ.get('SHOP', 'docs/shop')
def lin(f): a = np.asarray(Image.open(SHOP/f).convert('RGB')).astype(np.float64)/255; return np.where(a <= .04045, a/12.92, ((a + .055)/1.055)**2.4)
lum = lambda c: float(c @ [.2126, .7152, .0722])
mq, sg = lin('marquee.webp'), lin('sign.webp'); h, H = mq.shape[0]//8, sg.shape[0]; CABS = len(json.load(open(ROOT/'src/scene/panel.json')))
box = [mq[i*h:(i + 1)*h].reshape(-1, 3).mean(0)*[1, .93, .80] for i in range(CABS)]; avg = np.mean([lum(c) for c in box])
box = [c*np.clip(lum(c)/avg, .55, 1.6)/(lum(c)/avg) for c in box]                 # 太亮、太暗的收一點，免得照出來差太多
tint = np.array([1, .95, .87]); r = lambda c: [round(float(v), 4) for v in c]
json.dump({'sign': r(sg[:int(H*.78)].reshape(-1, 3).mean(0)*tint), 'band': r(sg[int(H*.81):].reshape(-1, 3).mean(0)*tint), 'marquee': [r(c) for c in box]}, open(ROOT/'src/scene/glow.json', 'w'), indent=1)
print(open(ROOT/'src/scene/glow.json').read().replace('\n', ' '))
