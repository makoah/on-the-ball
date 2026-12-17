from PIL import Image,ImageDraw,ImageFont
im=Image.new('RGB',(480,360),(4,6,12));d=ImageDraw.Draw(im);f=ImageFont.load_default(26);d.rectangle((14,14,466,62),fill=(24,50,210));d.text((24,20),'STAND  819',fill=(255,235,70),font=f)
import random;random.seed(1)
for i,c in enumerate([(255,255,255),(80,235,255),(255,255,255),(90,255,110),(255,255,255),(255,235,80),(255,255,255),(255,110,110)]):
    y=78+i*34;d.text((24,y),f'{i+1}',fill=c,font=f);d.rectangle((62,y+9,62+random.randint(120,220),y+24),fill=c);d.text((400,y),str(28-i*2),fill=(255,235,70),font=f)
im.save('out/ttx.png')
im=Image.new('RGB',(700,900),(222,214,194));d=ImageDraw.Draw(im);f=ImageFont.load_default(64);d.text((40,30),'De Voetbalbode',fill=(20,18,16),font=f);d.line((30,120,670,120),fill=(20,18,16),width=5);d.rectangle((40,220,400,500),fill=(120,115,100));d.ellipse((190,290,280,380),fill=(225,220,205))
d.text((40,140),'ZATERDAG VOETBAL',fill=(20,18,16),font=ImageFont.load_default(48))
for c in range(2):
    for r in range(34):
        x=40+c*320 if r>0 else 0;y=520+r*11 if c==0 else 220+r*19
        if y<880:d.rectangle((x if c==0 else 420,y,(x if c==0 else 420)+(350 if c==0 else 240)-random.randint(0,60),y+5),fill=(95,90,80))
im.save('out/krant.png')
