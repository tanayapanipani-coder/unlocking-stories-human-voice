# Word timings for a new recording, by lining it up (DTW on MFCCs) with the existing recording of the same text, whose word times are known.
import sys,json,re,numpy as np,soundfile as sf
from scipy.fft import dct
H=sys.argv[1]; SRC=sys.argv[2]; HOP=.01
def mfcc(a,sr):
  n=int(.025*sr); h=int(HOP*sr); a=np.append(a[0],a[1:]-.97*a[:-1]); fr=np.lib.stride_tricks.sliding_window_view(np.pad(a,(0,n)),n)[::h]*np.hamming(n)
  P=np.abs(np.fft.rfft(fr,512))**2; mel=lambda f:2595*np.log10(1+f/700); imel=lambda m:700*(10**(m/2595)-1)
  pts=imel(np.linspace(mel(80),mel(7600),42)); b=np.floor(513*pts/sr).astype(int); fb=np.zeros((40,257))
  for i in range(40):
    l,c,r=b[i],b[i+1],b[i+2]; fb[i,l:c]=(np.arange(l,c)-l)/max(c-l,1); fb[i,c:r]=(r-np.arange(c,r))/max(r-c,1)
  E=np.log(P@fb.T+1e-8); M=dct(E,norm='ortho')[:,1:14]; e=E.mean(1,keepdims=True)
  d=np.gradient(M,axis=0); X=np.hstack([M,d,e]); return (X-X.mean(0))/(X.std(0)+1e-8), E.max(1)
def dtw(A,B,band=.12):
  n,m=len(A),len(B); C=np.full((n+1,m+1),np.inf); C[0,0]=0; w=int(max(n,m)*band)+abs(n-m)
  for i in range(1,n+1):
    c=int(i*m/n); lo,hi=max(1,c-w),min(m,c+w)
    d=np.linalg.norm(B[lo-1:hi]-A[i-1],axis=1)
    up=C[i-1,lo:hi+1]; diag=C[i-1,lo-1:hi]; row=np.minimum(up,diag)+d
    for j in range(1,len(row)): row[j]=min(row[j],row[j-1]+d[j]) if True else 0
    C[i,lo:hi+1]=row
  i,j=n,m; path=[(i-1,j-1)]
  while i>1 or j>1:
    k=np.argmin([C[i-1,j-1],C[i-1,j],C[i,j-1]]); i,j=(i-1,j-1) if k==0 else (i-1,j) if k==1 else (i,j-1); path.append((i-1,j-1))
  return np.array(path[::-1])
T=json.loads(open(SRC+'/timings.js').read().split('= ',1)[1].rstrip().rstrip(';'))
out=[]
for si,n in enumerate(['ooxor','tiat','aapo','moomat']):
  ra,sr=sf.read(f'ref/{n}.wav'); ha,_=sf.read(f'{H}/{n}.wav'); A,ea=mfcc(ra,sr); B,eb=mfcc(ha,sr)
  p=dtw(A,B); mp=np.zeros(len(A))
  for i,j in p: mp[i]=j   # last matched human frame for each reference frame
  # first matched human frame per reference frame is better for word starts
  first=np.full(len(A),-1)
  for i,j in p:
    if first[i]<0: first[i]=j
  t=[round(float(first[min(len(A)-1,int(x/HOP))])*HOP,2) for x in T[si]]
  t=list(np.maximum.accumulate(t)); out.append([float(x) for x in t])
  print(n,'words',len(t),'first',t[:3],'last',t[-2:],'human length',round(len(ha)/sr,2))
json.dump(out,open(f'{H}/timings.json','w'))
