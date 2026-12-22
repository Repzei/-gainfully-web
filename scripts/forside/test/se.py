# Ser paa en optagelse fra valider.mjs. flueben: hvor stor en del af forandringen sker i eet spring?
# skive: hvilket renderet billede ligner hvert skaermbillede mest, og hvor godt? Spoegelser ligner intet; gentagelser gaar baglaens
import glob, json, os, sys
from PIL import Image, ImageChops, ImageStat
what, folder, size, *mode = sys.argv[1:]
files = sorted(glob.glob(folder + '/*.jpg')); ms = [int(os.path.basename(f)[:5]) for f in files]
mad = lambda a, b: sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3
if what == 'flueben':
    # Zoomet er faerdigt efter ca. 0,8 s, og saa staar telefonen stille, mens der krydses af
    F = [(t, Image.open(f).convert('RGB')) for f, t in zip(files, ms) if t > 900]
    w, h = F[0][1].size; F = [(t, i.crop((int(w * .5) if size == 'pc' else 0, int(h * .3), w, int(h * .85))).resize((160, 160), Image.BOX)) for t, i in F]
    d = [(mad(F[i][1], F[i - 1][1]), F[i][0], F[i][0] - F[i - 1][0]) for i in range(1, len(F))]
    total = mad(F[0][1], F[-1][1]); top = max(d)
    moving = sum(1 for x in d if x[0] > .02)
    dark = min(ImageStat.Stat(i.convert('L')).mean[0] for _, i in F) / ImageStat.Stat(F[-1][1].convert('L')).mean[0]
    share = top[0] / max(total, .01)
    print(json.dumps(dict(ok=share < .3 and moving > 25 and dark > .6, stoerste_spring=round(share, 2), ved_ms=top[1], billeder_i_bevaegelse=moving, moerkest=round(dark, 2)))); sys.exit()
ref_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../hero-prototype/out-render/hd/')
w, h = Image.open(files[0]).size; ar = 16 / 9 if size == 'pc' else .5
W = max(w, h * ar); H = W / ar; k = 160 / w
# Kun midten: overskrift, toning og kort ligger over og under
box = (int(w * .5), int(h * .2), int(w * .95), int(h * .8)) if size == 'pc' else (0, int(h * (.62 if h < 700 else .34)), w, int(h * (.7 if h < 700 else .67)))
def small(im, crop): return im.crop(crop).resize((160, 110), Image.BOX)
cache = os.path.join(ref_dir, f'../ref-{size}-{w}x{h}-{box[1]}-{box[3]}'); os.makedirs(cache, exist_ok=True)
if len(os.listdir(cache)) < 89:
    for n in range(89):
        a = Image.open(f'{ref_dir}laeg-{size}-{n:03d}.png').convert('RGB'); s = a.width / W; ox, oy = (W - w) / 2, (H - h) / 2
        a.crop(tuple(int((v + o) * s) for v, o in zip(box, (ox, oy, ox, oy)))).resize((160, 110), Image.BOX).save(f'{cache}/{n:03d}.png')
# Fra billede 70 er skiven landet og ryster kun lidt: de billeder ligner hinanden og taelles som eet
# Paa smaa telefoner ligger der en svag toning over billedet
LIM = 4.2 if h < 700 else 2.5
R = [Image.open(f'{cache}/{n:03d}.png') for n in range(89)]
seq = []
for f, t in zip(files, ms):
    a = small(Image.open(f).convert('RGB'), box); m = [mad(a, r) for r in R]; i = min(range(89), key=m.__getitem__); seq.append((t, min(i, 70), m[i], m[88]))
if 'stille' in mode:
    late = [x for x in seq if x[0] > 250]; worst = max((x[3], x[0]) for x in late) if late else (0, 0)
    print(json.dumps(dict(ok=worst[0] < LIM, vaerste_afvigelse=round(worst[0], 1), ved_ms=worst[1], billeder=len(late)))); sys.exit()
# Fra skiven staar frit (det groenne flueben er tonet ud) til enden
start = next((n for n, x in enumerate(seq) if x[1] <= 3 and x[2] < LIM), None)
if start is None: print(json.dumps(dict(ok=False, fejl='skiven kom aldrig', bedst=round(min(x[2] for x in seq), 1)))); sys.exit()
S = seq[start:]; back = [(a[0], a[1], b[1]) for a, b in zip(S, S[1:]) if b[1] < a[1] - 2]; ghost = [(x[0], round(x[2], 1)) for x in S if x[2] > LIM]
end = S[-1][3]; jump = max((b[1] - a[1] for a, b in zip(S, S[1:])), default=0)
print(json.dumps(dict(ok=not back and not ghost and end < min(LIM, 3) and len(S) > 30 and jump <= 9, baglaens=back[:3], spoegelser=ghost[:4], antal_spoegelser=len(ghost), slut_afvigelse=round(end, 2), stoerste_hop=jump, billeder=len(S))))
