# Runs on the CI runner: tap each tab of the floating menu, report which tab
# the accessibility tree marks selected, and print small base64 screenshots.
import base64, io, re, subprocess, sys, time
from PIL import Image
TABS = ['হোম', 'রেসিপি', 'প্রিমিয়াম', 'প্রিয়', 'প্রোফাইল']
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
def nodes(x):
    out = {}
    for m in re.finditer(r'<node [^>]*>', x):
        n = m.group(0)
        d = re.search(r'content-desc="([^"]*)"', n).group(1)
        if d in TABS:
            b = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n).group(1))))
            sel = re.search(r'selected="([^"]*)"', n).group(1)
            out[d] = (b, sel)
    return out
def shot(name):
    png = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout
    im = Image.open(io.BytesIO(png)).convert('RGB')
    w, h = im.size
    bar = im.crop((0, int(h * 0.82), w, h)).resize((w // 2, int(h * 0.18) // 2))
    full = im.resize((w // 4, h // 4))
    for tag, img in (('bar', bar), ('full', full)):
        b = io.BytesIO(); img.save(b, 'JPEG', quality=60)
        print(f'@@IMG {name} {tag} ' + base64.b64encode(b.getvalue()).decode())
x = dump(); n = nodes(x)
print('::notice title=tabs found::' + ', '.join(f'{k}:{v[1]}' for k, v in n.items()))
shot('start')
for i, t in enumerate(TABS):
    if t not in n:
        print(f'::error title={t}::tab not found'); continue
    b = n[t][0]
    subprocess.run(['adb', 'shell', 'input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)])
    time.sleep(5)
    n2 = nodes(dump())
    sel = [k for k, v in n2.items() if v[1] == 'true']
    print(f'::notice title=after tap {i}::selected={sel}')
    shot(f'tap{i}')
