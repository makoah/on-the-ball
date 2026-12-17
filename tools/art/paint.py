import cv2,numpy as np,sys
def kuwa(im,r):
    f=im.astype(np.float32);k=r+1;out=None;best=None
    for ax,ay in((r,r),(0,r),(r,0),(0,0)):
        m=cv2.blur(f,(k,k),anchor=(ax,ay));v=(cv2.blur(f*f,(k,k),anchor=(ax,ay))-m*m).sum(2)
        if best is None:best,out=v,m
        else:q=v<best;out=np.where(q[...,None],m,out);best=np.where(q,v,best)
    return out
def paint(i,o,r=3,sat=1.12,con=1.06,q=84,grain=3,size=None,mix=.25):
    im=cv2.imread(i,cv2.IMREAD_UNCHANGED);a=im[...,3] if im.shape[2]==4 else None;im=im[...,:3]
    if size:im=cv2.resize(im,size,interpolation=cv2.INTER_AREA);a=None if a is None else cv2.resize(a,size,interpolation=cv2.INTER_AREA)
    f=kuwa(im,r)*(1-mix)+im*mix;l=f.mean(2,keepdims=True);f=l+(f-l)*sat;f=(f-128)*con+128;f+=np.random.default_rng(1).normal(0,grain,f.shape[:2])[...,None];f=np.clip(f,0,255).astype(np.uint8)
    if a is not None and o.endswith(('png','webp')):cv2.imwrite(o,np.dstack([f,a]),[cv2.IMWRITE_WEBP_QUALITY,90])
    else:cv2.imwrite(o,f,[cv2.IMWRITE_JPEG_QUALITY,q])
