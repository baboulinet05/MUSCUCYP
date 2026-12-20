# Recolorage des illustrations RepDB (7.5.2) : refait depuis les originaux (git show 619e16f^:<fichier>)
# avec une table de correspondance de couleurs apprise sur les anciennes images (/tmp/fix/lut.pkl, non versionnée).
# Script conservé à titre de trace ; non relancé par la CI.
import cv2, numpy as np, sys, pickle
from PIL import Image
sys.path.insert(0,'/tmp/fix')
from rebuild import orig
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
S=2
L=lambda a:0.299*a[...,0]+0.587*a[...,1]+0.114*a[...,2]
X,Y=pickle.load(open('/tmp/fix/lut.pkl','rb'))
TR=cKDTree(X.astype(np.float32))
def cmap(img):
    flat=img.reshape(-1,3); u,inv=np.unique(flat,axis=0,return_inverse=True)
    dist,ix=TR.query(u.astype(np.float32),k=12)
    out=np.median(Y[ix],axis=1)
    return out[inv.reshape(-1)].reshape(img.shape).astype(np.uint8)
def render(O,pbg=(14,16,17),tol=14,dark=0.58):
    k=np.ones((3,3),np.uint8)
    obg=np.median(np.array([O[0,0],O[0,-1],O[-1,0],O[-1,-1]]),axis=0)
    d=np.abs(O.astype(int)-obg).sum(2).astype(np.float32)
    n,lab,st,_=cv2.connectedComponentsWithStats((d<=tol).astype(np.uint8),connectivity=4)
    edge=set(lab[0,:])|set(lab[-1,:])|set(lab[:,0])|set(lab[:,-1]); edge.discard(0)
    keep=[i for i in range(1,n) if i in edge or st[i,cv2.CC_STAT_AREA]>=60]
    bgm=np.isin(lab,keep)
    fg=cv2.morphologyEx((~bgm).astype(np.uint8),cv2.MORPH_OPEN,k)
    ol=((L(O)<42)&(fg>0)).astype(np.uint8)
    core=cv2.erode(fg,k,iterations=2).astype(bool)
    near=cv2.dilate(ol,k,iterations=1).astype(bool)
    good=core&~near
    C=cmap(O)
    Oi=O.astype(int); Ci=C.astype(int)
    bad=(Oi[...,0]>Oi[...,2]+6)&(Ci[...,0]>Ci[...,1]+35)
    g=np.clip(L(O),0,255); gr=np.stack([g,g+3,g+10],-1).clip(0,255).astype(np.uint8)
    C=np.where(bad[...,None],gr,C)
    Cm=cv2.medianBlur(C,3)
    C=np.where((np.abs(C.astype(int)-Cm).sum(2)>40)[...,None],Cm,C)
    idx=ndi.distance_transform_edt(~good,return_distances=False,return_indices=True)
    Fe=C[idx[0],idx[1]]          # bord : couleur de l'intérieur voisin, sans liseré
    Fe=np.where(good[...,None],C,Fe)
    # trait d'origine : on le garde, mais en gris foncé net
    h,w=fg.shape
    A=cv2.GaussianBlur(cv2.GaussianBlur(cv2.erode(fg,k).astype(np.float32),(0,0),1.5),(0,0),0.8)
    A3=cv2.resize(A,(w*S,h*S),interpolation=cv2.INTER_CUBIC)
    t=np.clip((A3-0.5)/0.5+0.5,0,1); A3=t*t*(3-2*t)
    F3=cv2.resize(Fe,(w*S,h*S),interpolation=cv2.INTER_CUBIC)
    # le trait est pris tel quel dans l'original (agrandi), assombri
    Ol=np.clip((55-L(O).astype(np.float32))/32,0,1)*(fg>0)
    Ol=cv2.resize(Ol.astype(np.float32),(w*S,h*S),interpolation=cv2.INTER_CUBIC).clip(0,1)[...,None]
    gl=L(F3).astype(np.float32)[...,None]
    lc=0.5*F3.astype(np.float32)+0.5*np.repeat(gl,3,2)
    F3=(F3*(1-Ol)+lc*dark*Ol).clip(0,255).astype(np.uint8)
    bl=cv2.GaussianBlur(F3,(0,0),1.0); F3=np.clip(F3.astype(np.int16)+0.4*(F3.astype(np.int16)-bl),0,255).astype(np.uint8)
    pb=np.array(pbg,np.float32)
    return (F3*A3[...,None]+pb*(1-A3[...,None])).astype(np.uint8)
if __name__=='__main__':
    r=sys.argv[1];Image.fromarray(render(orig(r))).save(sys.argv[2],'WEBP',quality=90,method=4)
