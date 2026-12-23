import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H=1200,630
FS='/tmp/fs/'
serif=FS+'fontsource-noto-serif-bengali-5.3.1/files/noto-serif-bengali-bengali-800-normal.woff'
hind6=FS+'fontsource-hind-siliguri-5.3.1/files/hind-siliguri-bengali-600-normal.woff'
hind5=FS+'fontsource-hind-siliguri-5.3.1/files/hind-siliguri-bengali-500-normal.woff'
latin=FS+'fontsource-hind-siliguri-5.3.1/files/hind-siliguri-latin-600-normal.woff'
logo_path, out = sys.argv[1], sys.argv[2]
L=ImageFont.Layout.RAQM
def F(p,s): return ImageFont.truetype(p,s,layout_engine=L)
# gradient background
import math
bg=Image.new('RGB',(W,H))
px=bg.load()
c0,c1,c2=(0x16,0x40,0x1E),(0x1B,0x4D,0x24),(0x2A,0x6B,0x35)
for y in range(H):
    for x in range(W):
        t=(x*0.8+y*0.6)/(W*0.8+H*0.6)
        if t<0.45: a,b,u=c0,c1,t/0.45
        else: a,b,u=c1,c2,(t-0.45)/0.55
        px[x,y]=tuple(int(a[i]+(b[i]-a[i])*u) for i in range(3))
img=bg.convert('RGBA')
# soft light glow top right
glow=Image.new('RGBA',(W,H),(0,0,0,0)); g=ImageDraw.Draw(glow)
g.ellipse((700,-260,1400,380),fill=(255,255,255,26))
img=Image.alpha_composite(img,glow.filter(ImageFilter.GaussianBlur(60)))
d=ImageDraw.Draw(img)
# gold accent bar
d.rounded_rectangle((70,150,80,238),radius=5,fill=(0xE9,0xB9,0x49,255))
# logo circle with shadow
cx,cy,r=915,315,222
sh=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(sh).ellipse((cx-r+6,cy-r+18,cx+r+6,cy+r+18),fill=(0,0,0,90))
img=Image.alpha_composite(img,sh.filter(ImageFilter.GaussianBlur(22)))
d=ImageDraw.Draw(img)
d.ellipse((cx-r,cy-r,cx+r,cy+r),fill=(255,255,255,255))
logo=Image.open(logo_path).convert('RGBA')
bbox=logo.getbbox(); logo=logo.crop(bbox)
s=min(330/logo.width,300/logo.height)
logo=logo.resize((int(logo.width*s),int(logo.height*s)),Image.LANCZOS)
img.alpha_composite(logo,(cx-logo.width//2,cy-logo.height//2+6))
d=ImageDraw.Draw(img)
# text
x=104
d.text((x,128),'রান্না শিখুন',font=F(serif,92),fill='white')
tag='সহজে বাংলায় রান্না শেখার প্ল্যাটফর্ম'
fs=40
while d.textlength(tag,font=F(hind6,fs))>560: fs-=1
d.text((72,278),tag,font=F(hind6,fs),fill=(0xFC,0xE7,0xA8))
f5=F(hind5,31); a='ঘরোয়া রেসিপি'; d.text((72,342),a,font=f5,fill=(255,255,255,225))
ax=72+d.textlength(a,font=f5)+16; d.ellipse((ax,362,ax+8,370),fill=(0xE9,0xB9,0x49,255))
d.text((ax+24,342),'প্রতিটি ধাপ ছবি সহ',font=f5,fill=(255,255,255,225))
# domain pill
dom='www.rannashikhun.com'; fd=F(latin,27)
tw=d.textlength(dom,font=fd)
d.rounded_rectangle((72,440,72+tw+52,496),radius=28,fill=(255,255,255,255))
d.text((72+26,468),dom,font=fd,fill=(0x1B,0x4D,0x24),anchor='lm')
print('tagline size',fs)
img.convert('RGB').save(out,'JPEG',quality=92,optimize=True,progressive=True)
img.convert('RGB').save(out.replace('.jpg','.png'))
