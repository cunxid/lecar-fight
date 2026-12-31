#!/usr/bin/env python3
"""photo | anime bust side-by-side sheet for likeness tuning."""
import subprocess, os, sys, struct, zlib

PHOTOS = {
 'guanya':'Guanya_Commencement.jpg','xiaoxuan':'Shirley.jpg','eliot':'Eliot.png','chaoyi':'Chaoyi.jpg',
 'zeji':'Zeji.jpg','jin':'Jin.jpg','giri':'Giri.jpg','anoushka':'Anoushka.jpg','wenli':'Wenli.jpg',
 'cunxi':'Cunxi.png','alexis':'Alexis.jpg','tonghe':'Tonghe.jpg','lingxiao':'Lingxiao.jpg',
 'angchen':'Angchen.jpg','yutong':'Yutong.jpeg','jia':'Jia.jpg','xinyao':'Xinyao.jpg',
 'chenyuan':'Chenyuan.jpg','wenhan':'Wen-Han.png','ishayu':'Ishayu.jpg','yi':'Yi.jpg'}
ORDER = list(PHOTOS)

def read_png(path):
    data = open(path,'rb').read(); pos=8; w=h=None; idat=b''
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos+4])[0]; typ = data[pos+4:pos+8]; chunk = data[pos+8:pos+8+ln]; pos += 12+ln
        if typ==b'IHDR': w,h,bd,ct = struct.unpack('>IIBB', chunk[:10]); assert bd==8 and ct==6
        elif typ==b'IDAT': idat += chunk
        elif typ==b'IEND': break
    raw = zlib.decompress(idat); stride=w*4; out=bytearray(w*h*4); prev=bytearray(stride)
    for y in range(h):
        f=raw[y*(stride+1)]; line=bytearray(raw[y*(stride+1)+1:(y+1)*(stride+1)])
        for x in range(stride):
            a=line[x-4] if x>=4 else 0; b=prev[x]; c=prev[x-4] if x>=4 else 0
            if f==1: line[x]=(line[x]+a)&255
            elif f==2: line[x]=(line[x]+b)&255
            elif f==3: line[x]=(line[x]+(a+b)//2)&255
            elif f==4:
                p=a+b-c; pa=abs(p-a); pb=abs(p-b); pc=abs(p-c)
                pr=a if pa<=pb and pa<=pc else (b if pb<=pc else c)
                line[x]=(line[x]+pr)&255
        out[y*stride:(y+1)*stride]=line; prev=line
    return w,h,bytes(out)

def write_png(path, w, h, rgba):
    raw=b''.join(b'\x00'+rgba[y*w*4:(y+1)*w*4] for y in range(h))
    def ch(t,d):
        c=t+d; return struct.pack('>I',len(d))+c+struct.pack('>I',zlib.crc32(c)&0xffffffff)
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b''))

S=96
os.makedirs('build/anime', exist_ok=True)
cols, rows = 7, 3
cw, chh = S*2+6, S+18
W, H = cols*cw, rows*chh
sheet = bytearray(W*H*4)
for i in range(0, len(sheet), 4): sheet[i:i+4] = bytes((30,28,40,255))

for n, cid in enumerate(ORDER):
    cx, cy = (n%cols)*cw, (n//cols)*chh+14
    # photo -> 96x96 rgba via ffmpeg
    src = f'research/photos/{PHOTOS[cid]}'
    p = subprocess.run(['ffmpeg','-v','error','-i',src,'-vf',f'crop=min(iw\\,ih):min(iw\\,ih),scale={S}:{S}','-frames:v','1','-f','rawvideo','-pix_fmt','rgba','-'],capture_output=True)
    ph = p.stdout
    if len(ph) >= S*S*4:
        for y in range(S):
            row = ph[y*S*4:(y+1)*S*4]
            di = ((cy+y)*W + cx)*4
            sheet[di:di+S*4] = row
    # bust png
    bp = f'build/anime/{cid}_bust.png'
    if os.path.exists(bp):
        bw,bh,br = read_png(bp)
        for y in range(min(S,bh)):
            for x in range(min(S,bw)):
                si=(y*bw+x)*4; a=br[si+3]
                if a==0: continue
                di=((cy+y)*W+(cx+S+6+x))*4; na=a/255
                for k in range(3): sheet[di+k]=int(br[si+k]*na+sheet[di+k]*(1-na))
                sheet[di+3]=255
write_png('build/anime/compare.png', W, H, bytes(sheet))
print('wrote build/anime/compare.png', W, 'x', H)
