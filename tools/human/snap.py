# Refines DTW word times: a word after punctuation starts where the speaker's pause ends; other words keep their DTW position between those anchors; nothing starts inside a pause.
import sys,json,re,numpy as np,soundfile as sf
D=sys.argv[1]; T=json.load(open(sys.argv[2])); src=open(sys.argv[3]).read(); OUT=sys.argv[4]
stories=[' '.join(re.findall(r"'([^']*)'",m)).split() for m in re.findall(r"story:\[(.*?)\] \}",src,re.S)]
res=[]
for si,n in enumerate(['ooxor','tiat','aapo','moomat']):
  a,sr=sf.read(f'{D}/{n}.wav'); f=int(.01*sr); db=20*np.log10(np.array([np.sqrt((a[k:k+f]**2).mean()+1e-12) for k in range(0,len(a)-f,f)]))
  thr=np.percentile(db,5)+14; q=db<thr; P=[];k=0
  while k<len(q):
    if q[k]:
      j=k
      while j<len(q) and q[j]: j+=1
      if j-k>=8: P.append((k*.01,j*.01))
      k=j
    else: k+=1
  speech0=P[0][1] if P and P[0][0]==0 else 0
  ws=stories[si]; t=np.array(T[si],float); anc={0:speech0-.02}; used=set()
  for i in range(1,len(ws)):
    if re.search(r'[.,;:”!?]$',ws[i-1]) or ws[i]=='-' or ws[i-1]=='-':
      c=[(abs(t[i]-e),e,pi) for pi,(s,e) in enumerate(P) if abs(t[i]-e)<.6 and pi not in used and e>max(anc.values())+.05]
      if c: d,e,pi=min(c); anc[i]=e-.02; used.add(pi)
  # longer pauses inside a sentence are also gaps between words
  for pi,(s,e) in enumerate(P):
    if pi in used or e-s<.15 or s==0: continue
    i=int(np.argmin(abs(t-e)))
    if abs(t[i]-e)<.25 and i not in anc and all((k<i)==(anc[k]<e) for k in anc): anc[i]=e-.02; used.add(pi)
  keys=sorted(anc); keys_t=[anc[k] for k in keys]; new=t.copy()
  # piecewise: shift each segment between anchors linearly so anchors land exactly
  ends=keys+[len(ws)]; end_t=keys_t+[len(a)/sr]
  for (k0,a0),(k1,a1) in zip(zip(keys,keys_t),zip(ends[1:],end_t[1:])):
    s0=t[k0]; s1=t[k1] if k1<len(ws) else max(t[-1]+.4,len(a)/sr)
    for i in range(k0,k1): new[i]=a0+(t[i]-s0)*(a1-a0)/max(s1-s0,1e-3)
  # nothing starts inside a pause: move to its end
  for i in range(len(ws)):
    for s,e in P:
      if s<new[i]<e-.04: new[i]=e-.02
  new=np.maximum.accumulate(np.round(new,2)); res.append([float(x) for x in new])
  print(n,'anchors',len(anc),'of',sum(1 for i in range(1,len(ws)) if re.search(r'[.,;:”!?]$',ws[i-1])),'punctuation boundaries; pauses',len(P))
json.dump(res,open(OUT,'w'))
