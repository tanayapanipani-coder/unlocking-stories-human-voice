import sys,os,re,json,wave,subprocess,numpy as np
H_=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H_)
import w as C, p as T   # argv: kokoro dir, out dir, app dir
OUT,APP=sys.argv[2:4]
SR=24000; sil=lambda s:np.zeros(int(SR*s),np.float32)
def save(n,a):
  w=wave.open(f'{OUT}/{n}.wav','wb'); w.setparams((1,2,SR,0,'NONE','')); w.writeframes((np.clip(a/abs(a).max()*.9,-1,1)*32767).astype('<i2').tobytes()); w.close()
  subprocess.run(['afconvert','-f','m4af','-d','aac','-b','64000',f'{OUT}/{n}.wav',f'{APP}/assets/audio/{n}.m4a'],check=True)
def silences(a):
  e=C.env(a); q=e<.05; r=[];k=0
  while k<len(q):
    if q[k]:
      j=k
      while j<len(q) and q[j]: j+=1
      if j-k>=5 and k>8 and j<len(q)-8: r.append((k*240,j*240))
      k=j
    else: k+=1
  return r
def sentence(s,speed):
  ws=s.split(); a=C.syn(T.ph(s),C.H,speed); i=np.where(abs(a)>.012)[0]; a=a[max(0,i[0]-480):i[-1]+1200]
  wt=lambda w:len(re.sub(r'\W','',w))+1.5+(3 if re.search(r'\d',w) else 0)
  cum=np.cumsum([0]+[wt(w) for w in ws]); exp=cum/cum[-1]*len(a); gaps=silences(a); anchors=[(0,0)]; used=set(); cuts=[]
  for k,x in enumerate(ws[:-1]):
    nxt=ws[k+1]; kind='long' if x[-1] in ':;' or x=='-' or nxt=='-' or re.match(r'-\w',nxt) else 'short' if x[-1]==',' or x.endswith(',”') else None
    if x=='-' or not kind: continue
    c=[(abs((g[0]+g[1])/2-exp[k+1]),g) for g in gaps if g not in used and g[0]>anchors[-1][1]]
    if c and min(c)[0]<SR*.5:
      g=min(c)[1]; used.add(g); m=(g[0]+g[1])//2; anchors.append((k+1,m)); cuts.append((m,.24 if kind=='long' else .13))
  anchors.append((len(ws),len(a))); t=[]
  for (k0,s0),(k1,s1) in zip(anchors,anchors[1:]):
    for k in range(k0,k1): t.append(s0+(s1-s0)*(cum[k]-cum[k0])/(cum[k1]-cum[k0]))
  out=[];last=0;add=0;shift=np.zeros(len(t))
  for m,d in cuts: out+=[a[last:m],sil(d)]; last=m; shift[[i for i,x in enumerate(t) if x>=m-1]]+=d*SR
  out.append(a[last:]); return np.concatenate(out),[(x+y)/SR for x,y in zip(t,shift)],len(cuts)
src=open(APP+'/data.js').read(); TM=[]
for n,m in zip(['ooxor','tiat','aapo','moomat'],re.findall(r"story:\[(.*?)\] \}",src,re.S)):
  paras=re.findall(r"'([^']*)'",m); buf=[sil(.35)]; pos=len(buf[0]); words=[]; nc=0; q=0
  for pi,para in enumerate(paras):
    ss=re.findall(r'.+?[.!?][”"]?(?=\s|$)',para)
    for si,s in enumerate(ss):
      first=pi==0 and si==0; L=len(s.split()); sp=.88 if first else .9 if L>26 else .93 if L<14 else .91
      a,t,c=sentence(s.strip(),sp); nc+=c; words+=[round(pos/SR+x,2) for x in t]; gap=sil(1.05 if si==len(ss)-1 and pi<len(paras)-1 else .7 if L>26 else .52); buf+=[a,gap]; pos+=len(a)+len(gap)
  assert len(words)==len(' '.join(paras).split()) and all(b>=a for a,b in zip(words,words[1:])),n
  a=np.concatenate(buf); save(n,a); TM.append(words); print(n,round(len(a)/SR,1),'s',len(words),'words',round(len(words)/len(a)*SR*60),'wpm',nc,'clause pauses')
open(APP+'/timings.js','w').write('// Start second of every story word, made with the recordings in assets/audio.\nexport const TIMINGS = '+json.dumps(TM)+';\n')
a=C.word('tˈiʔˌɑt',C.H,.8)[0]; e=C.env(a); k=np.where(e>.03)[0]; a=a[:(k[-1]+3)*240].copy(); e=C.env(a); N=len(e); lo=int(N*.3); m=(lo+int(np.argmin(e[lo:int(N*.6)])))*240+120; g=np.ones(len(a)); h=840; f=240
g[m-h:m+h]=0; g[m-h-f:m-h]=np.linspace(1,0,f); g[m+h:m+h+f]=np.linspace(0,1,f); a=a*g; save('word-tiat',np.concatenate([sil(.05),a,sil(.2)])); print('ti’at',round(len(a)/24),'ms',C.show(a)); print('OOV',T.OOV)
