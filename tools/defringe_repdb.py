import cv2, numpy as np, sys
def fix(rgb):
    h,w=rgb.shape[:2]
    bgc=np.median(np.array([rgb[0,0],rgb[0,-1],rgb[-1,0],rgb[-1,-1]]),axis=0)
    d=np.abs(rgb.astype(int)-bgc).sum(2)
    cand=(d<=18).astype(np.uint8)
    n,lab=cv2.connectedComponents(cand,connectivity=4)
    keep=set(lab[0,:])|set(lab[-1,:])|set(lab[:,0])|set(lab[:,-1]); keep.discard(0)
    bg=np.isin(lab,list(keep))
    k=np.ones((3,3),np.uint8)
    near=cv2.dilate(bg.astype(np.uint8),k,iterations=1).astype(bool)&~bg
    src=rgb.copy(); src[bg]=255
    dark=cv2.erode(src,k,iterations=1)
    out=rgb.copy(); out[near]=dark[near]
    edge=cv2.dilate(bg.astype(np.uint8),k).astype(bool)&~bg
    out[edge]=((out[edge].astype(int)+bgc)//2).astype(np.uint8)
    return out,bg
if __name__=='__main__':
    from PIL import Image
    im=np.array(Image.open(sys.argv[1]).convert('RGB'))
    o,_=fix(im); Image.fromarray(o).save(sys.argv[2])
