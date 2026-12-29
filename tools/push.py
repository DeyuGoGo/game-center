# 把 push.swift 算好的四張按鈕調色、去背、排成一列 → docs/img/push.webp（紅彈起、紅按下、黃彈起、黃按下）
import numpy as np, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent; D = ROOT/'work/bake'; C = 320; out = []
for name in ('red', 'yellow'):
    for state in ('up', 'down'):
        a = np.fromfile(D/f'push-{name}-{state}.bin', np.float32); S = int((a.size/8)**.5); a = a.reshape(S, S, 2, 4); cov = a[..., 0, 3:]; rgb = a[..., 0, :3]/np.maximum(cov, 1e-4)
        lit = a[..., 1, :1]/np.maximum(a[..., 1, 1:2], 1e-4); free = np.median(lit[:S//12, :][a[:S//12, :, 1, 1] > .5]); shade = np.clip(1 - lit/free, 0, 1)*(a[..., 1, 1:2] > 1e-3)
        c = 1 - np.exp(-np.maximum(rgb*2.5 - .012, 0));  c = np.where(c <= .0031308, c*12.92, 1.055*np.maximum(c, 1e-6)**(1/2.4) - .055); c = c*.55 + c*c*(3 - 2*c)*.45; y, x = np.mgrid[0:S, 0:S]/(S - 1)*2 - 1; fade = np.clip((1 - np.maximum(abs(x), abs(y)))/.10, 0, 1)[..., None]   # 影子到邊緣要收乾淨
        al = cov + (1 - cov)*np.clip(shade*1.2 - .03, 0, .92)*fade; pm = np.concatenate([c*cov, al], -1); k = S//C; pm = pm[:C*k, :C*k].reshape(C, k, C, k, 4).mean((1, 3)); out.append(np.concatenate([pm[..., :3]/np.maximum(pm[..., 3:], 1e-4), pm[..., 3:]], -1))
im = Image.fromarray((np.concatenate(out, 1).clip(0, 1)*255 + .5).astype(np.uint8), 'RGBA'); im.save(ROOT/'docs/img/push.webp', quality=88, method=6, alpha_quality=100); print('push', im.size, (ROOT/'docs/img/push.webp').stat().st_size//1024, 'KB')
