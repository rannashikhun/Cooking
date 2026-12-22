# Runs on the CI runner: switch to 3-button navigation, open a recipe, open
# cook mode and print small base64 screenshots of the bottom of the screen.
import base64, io, re, subprocess, time
from PIL import Image
def sh(*a):
    return subprocess.run(['adb', 'shell', *a], capture_output=True).stdout
def dump():
    for _ in range(8):
        sh('uiautomator', 'dump', '/sdcard/u.xml')
        x = sh('cat', '/sdcard/u.xml').decode('utf-8', 'replace')
        if '<hierarchy' in x and "isn't responding" in x:
            m = re.search(r'<node [^>]*text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
            if m:
                b = list(map(int, m.groups()))
                subprocess.run(['adb', 'shell', 'input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)])
                time.sleep(2)
                continue
        if '<hierarchy' in x:
            return x
        time.sleep(2)
    return ''
def find(text):
    for m in re.finditer(r'<node [^>]*>', dump()):
        n = m.group(0)
        if text in (re.search(r' text="([^"]*)"', n).group(1) + re.search(r'content-desc="([^"]*)"', n).group(1)):
            b = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n).group(1))))
            return ((b[0] + b[2]) // 2, (b[1] + b[3]) // 2)
    return None
def tap(p):
    subprocess.run(['adb', 'shell', 'input', 'tap', str(p[0]), str(p[1])])
def shot(name):
    png = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout
    im = Image.open(io.BytesIO(png)).convert('RGB')
    w, h = im.size
    for tag, img in (('bar', im.crop((0, int(h * 0.80), w, h)).resize((w // 2, int(h * 0.20) // 2))), ('full', im.resize((w // 4, h // 4)))):
        b = io.BytesIO(); img.save(b, 'JPEG', quality=60)
        print(f'@@IMG {name} {tag} ' + base64.b64encode(b.getvalue()).decode())
p = None
for _ in range(6):
    p = find('রান্না শুরু করুন')
    if p: break
    subprocess.run(['adb', 'shell', 'input', 'swipe', '540', '1700', '540', '900', '500']); time.sleep(2)
print(f'::notice title=cook button::{p}')
if p:
    tap(p); time.sleep(4); shot('cook0')
    q = find('রান্না শুরু')
    if q: tap(q); time.sleep(3); shot('cook1')
