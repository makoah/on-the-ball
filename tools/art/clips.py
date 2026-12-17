import numpy as np,json
from motion import *
blob=bytearray();meta={}
def put(a):
    while len(blob)%4: blob.append(0)
    o=len(blob);blob.extend(a.tobytes());return o
def save(name,f,a,b,loop=0,hit=None):
    D,r=clip(f);loc=[]
    for i in range(len(N)): loc.append((D[i] if P[i]<0 else D[P[i]].inv()*D[i]).as_quat())
    Q=np.stack(loc,1)                      # beeld, bot, xyzw
    for t in range(1,len(Q)): s=np.sign((Q[t]*Q[t-1]).sum(1));s[s==0]=1;Q[t]*=s[:,None]
    p=fk(D,r);fy=np.percentile(np.minimum(p[:,N.index('toeL'),1],p[:,N.index('toeR'),1]),4)-.02
    r=r.copy();r[:,1]-=fy
    q=Q[a:b].copy();rr=r[a:b].copy();spd=0
    if loop:
        n=b-a;spd=(r[b,2]-r[a,2])/n*30
        rr[:,2]-=r[a,2]+np.arange(n)*spd/30;rr[:,0]-=rr[:,0].mean()
        K=4
        for k in range(K):
            w=(k+1)/(K+1)
            s=np.sign((Q[a-K+k]*q[n-K+k]).sum(1))[:,None]
            q[n-K+k]=q[n-K+k]*(1-w)+Q[a-K+k]*s*w;rr[n-K+k,1]=rr[n-K+k,1]*(1-w)+r[a-K+k,1]*w
            rr[n-K+k,2]=rr[n-K+k,2]*(1-w)+(r[a-K+k,2]-(r[a,2]-(K-k)*spd/30))*w
        q/=np.linalg.norm(q,axis=2,keepdims=True)
    elif hit is not None:
        foot=p[hit,N.index('toeR')]; rr[:,0]-=foot[0];rr[:,2]-=foot[2]
    else: rr[:,0]-=rr[0,0];rr[:,2]-=rr[0,2]
    meta[name]=dict(n=b-a,q=put(np.round(q*32767).astype(np.int16)),r=put(np.round(rr*4000).astype(np.int16)),speed=round(float(spd),2),hit=(hit-a) if hit else 0)
    print(name,meta[name],rr[:,1].min().round(2),rr[:,1].max().round(2))
save('run','09_01',10,30,1);save('jog','02_03',18,40,1);save('walk','10_04',60,95,1)
save('kick0','10_03',8,62,hit=33);save('kick1','10_06',72,136,hit=102);save('kick2','11_01',70,140,hit=100)
save('jump','13_39',20,75);save('stand','16_01',0,2)
json.dump(meta,open('out/clips.json','w'));open('out/clips.bin','wb').write(blob);print(len(blob))
