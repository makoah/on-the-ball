import json,numpy as np,re
from scipy.spatial.transform import Rotation as R
B=json.load(open('out/body.json'))['bones'];N=[b['n'] for b in B];J=np.array([b['j'] for b in B]);P=[b['p'] for b in B]
MAP=dict(hips='Hips',spine='Spine',chest='Spine1',neck='Neck1',head='Head')
for s,S in(('L','Left'),('R','Right')):
    for a,b in(('sh','Shoulder'),('arm','Arm'),('fore','ForeArm'),('hand','Hand'),('thigh','UpLeg'),('shin','Leg'),('foot','Foot'),('toe','ToeBase')): MAP[a+s]=S+b
def bvh(f):
    L=open(f).read().split('\n');st=[];nm=[];off=[];par=[];ch=[];i=0;end=False
    while not L[i].startswith('MOTION'):
        w=L[i].split()
        if w and w[0] in('ROOT','JOINT'): nm.append(w[1]);par.append(st[-1] if st else -1);st.append(len(nm)-1)
        elif w and w[0]=='End': end=True;st.append(-9)
        elif w and w[0]=='OFFSET':
            if st and st[-1]==-9: pass
            else: off.append([float(x) for x in w[1:4]])
        elif w and w[0]=='CHANNELS': ch.append(int(w[1]))
        elif w and w[0]=='}': st.pop()
        i+=1
    M=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()])
    G=[];k=0;root=M[:,:3]
    for j in range(len(nm)):
        if ch[j]==6: k+=3
        r=R.from_euler('ZYX',M[:,k:k+3],degrees=True);k+=3
        G.append(r if par[j]<0 else G[par[j]]*r)
    return nm,np.array(off),par,G,root
def arc(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);d=a@b;s=np.linalg.norm(c)
    return R.identity() if s<1e-6 else R.from_rotvec(c/s*np.arctan2(s,d))
CH={'thighL':'shinL','shinL':'footL','footL':'toeL','armL':'foreL','foreL':'handL','neck':'head','shL':'armL'}
CH.update({k[:-1]+'R' if k[-1]=='L' else k:(v[:-1]+'R' if v[-1]=='L' else v) for k,v in list(CH.items())})
def clip(f,step=4):
    nm,off,par,G,root=bvh(f'dl/{f}.bvh');D=[]
    for n in N:
        j=nm.index(MAP[n]);A=R.identity()
        if n in CH and n not in('neck','shL','shR','footL','footR'):
            a=J[N.index(CH[n])]-J[N.index(n)];b=off[nm.index(MAP[CH[n]])];A=arc(a,b)
        if n in('handL','handR'): # volg de onderarm
            pn='fore'+n[-1];a=J[N.index(n)]-J[N.index(pn)];b=off[nm.index(MAP[n])];A=arc(a,b)
        D.append(G[j]*A)
    D=[d[1:][::step] for d in D]   # beeld 0 is de T-houding
    ll=np.linalg.norm(off[nm.index('LeftLeg')])+np.linalg.norm(off[nm.index('LeftFoot')]);mine=np.linalg.norm(J[N.index('shinL')]-J[N.index('thighL')])+np.linalg.norm(J[N.index('footL')]-J[N.index('shinL')])
    return D,root[1:][::step]*mine/ll
def fk(D,root):
    T=len(root);p=np.zeros((T,len(N),3));p[:,0]=root
    for i in range(1,len(N)): p[:,i]=p[:,P[i]]+D[P[i]].apply(J[i]-J[P[i]])
    return p
if __name__=='__main__':
    for f in ['09_01','09_04','02_03','10_01','10_02','10_03','10_05','10_06','11_01','16_01','16_03','16_05','16_08','13_39','10_04']:
        D,r=clip(f);p=fk(D,r);v=np.linalg.norm(np.diff(p,axis=0),axis=2)*30
        fl,fr=N.index('toeL'),N.index('toeR');hd=r[-1]-r[0]
        print(f,len(r),'floor',p[:,[fl,fr],1].min().round(2),'hips y',r[:,1].min().round(2),r[:,1].max().round(2),'move',hd.round(1),'R max',v[:,fr].max().round(1),'@',v[:,fr].argmax(),'L max',v[:,fl].max().round(1),'@',v[:,fl].argmax(),'spd',np.round(np.linalg.norm(np.diff(r[:,[0,2]],axis=0),axis=1).mean()*30,1))
