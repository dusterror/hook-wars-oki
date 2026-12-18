"""Cuts sprites from white-background sheets. Usage: cut.py cast|items|bg|cat <image>"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT='public/art/'
def save(im,mask,name,h):
    m=Image.fromarray(mask.astype('uint8')*255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    m=m.filter(ImageFilter.GaussianBlur(2.5)).point(lambda v:max(0,min(255,(v-110)*7)))
    im=im.convert('RGB'); im.putalpha(m); im=im.crop(m.getbbox())
    im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS); im.save(OUT+name+'.webp',quality=88); print(name,im.size)
def region(mask,seed):
    """Connected region of mask at seed, with interior holes filled."""
    p=Image.fromarray(np.pad(mask.astype('uint8')*255,1)).copy(); ImageDraw.floodfill(p,(seed[0]+1,seed[1]+1),100)
    r=Image.fromarray((np.array(p)==100).astype('uint8')*255).copy(); ImageDraw.floodfill(r,(0,0),50)
    return (np.array(r)!=50)[1:-1,1:-1]
def sheet(path,items,cuts=(),keep=()):
    im=Image.open(path).convert('RGB'); a=np.array(im).astype(int)
    cool=a[:,:,2]-a[:,:,0]; bg=(a.min(2)>165)&(cool>=-6)&(cool<48)
    f=Image.fromarray((~bg).astype('uint8')*255).copy(); d=ImageDraw.Draw(f)
    for c in cuts: d.line(c,fill=0,width=3)
    for k in keep: d.ellipse(k,fill=255)
    f=np.array(f)>0
    for name,seed,h in items: save(im.copy(),region(f,seed)&(f if name=='key' else True),name,h)
if __name__=='__main__':
    kind,path=sys.argv[1:3]
    if kind=='bg': Image.open(path).convert('RGB').save(OUT+'bg.webp',quality=84)
    if kind=='cast': sheet(path,[('rival',(250,800),480),('bread',(620,900),260),('fish',(960,550),300),('mushroom',(1250,950),260),('granny',(1650,700),460)],[[(440,560),(441,1000)],[(1395,640),(1421,790),(1424,900)],[(1090,600),(1088,1100)]],[(862,566,912,620),(872,690,1000,900)])
    if kind=='cat':
        im=Image.open(path).convert('RGB').crop((490,1342,980,1895)); a=np.array(im).astype(int); r,g,b=a[:,:,0],a[:,:,1],a[:,:,2]
        save(im,region((r-b>45)&(r>g+22),(230,160)),'cat',560)
    if kind=='items': sheet(path,[(n,(int(x),int(y)),260) for n,x,y in (s.split(',') for s in sys.argv[3:])],[[(765,860),(765,970)]])
