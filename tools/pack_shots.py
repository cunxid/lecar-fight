#!/usr/bin/env python3
import json, base64, struct, zlib, os, sys
os.makedirs('build/shots', exist_ok=True)
def write_png(path,w,h,rgba):
    raw=b''.join(b'\x00'+rgba[y*w*4:(y+1)*w*4] for y in range(h))
    def ch(t,d):
        c=t+d; return struct.pack('>I',len(d))+c+struct.pack('>I',zlib.crc32(c)&0xffffffff)
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b''))
n=0
for line in sys.stdin:
    line=line.strip()
    if not line.startswith('{'): continue
    d=json.loads(line)
    write_png(f"build/shots/{d['id']}.png", d['size'], d.get('h', d['size']), base64.b64decode(d['data']))
    print('build/shots/'+d['id']+'.png'); n+=1
