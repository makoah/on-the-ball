from paint import paint
import json,cv2
O='out/';P='/home/claude/aftrap/public/art/'
for n in('day','day_full','night','night_full'):paint(O+n+'.png',P+n+'.jpg',r=2,sat=1.15,con=1.08,q=85)
paint(O+'dress.png',P+'dress.jpg',r=2,q=84);paint(O+'desk.png',P+'desk.jpg',r=3,con=.9,q=80);paint(O+'title.jpg',P+'title.jpg',r=2,q=82,size=(1280,720))
im=cv2.imread(O+'clip.png',-1);ys,xs=(im[...,3]>8).nonzero();cv2.imwrite(O+'clipc.png',im[ys.min():ys.max()+1,xs.min():xs.max()+1]);paint(O+'clipc.png',P+'clip.webp',r=2,grain=2)
h=json.load(open(O+'hot.json'));b=h.pop('bekers')
for k in h:x,y,w,q=h[k];r=min(100,x+w);x=max(0,x);h[k]=[round(x,1),y,round(r-x,1),q]
f='/home/claude/aftrap/src/client/office.ts';s=open(f).read();import re
s=re.sub(r'(ROOM: .*? = ).*;',lambda m:'ROOM: Record<string, Spot> = '+json.dumps(h)+';',s,count=1);s=re.sub(r'(CUPS: Spot\[\] = ).*;',lambda m:m[1]+json.dumps(b)+';',s);open(f,'w').write(s)
