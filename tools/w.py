import json,sys,numpy as np,onnxruntime as ort
K=sys.argv[1]; V=json.load(open(K+'/tokenizer.json'))['model']['vocab']; s=ort.InferenceSession(K+'/model.onnx'); L=lambda n:np.fromfile(f'{K}/{n}.bin',np.float32).reshape(-1,1,256); H,D=L('af_heart'),L('ef_dora')
R={'heart':H,'mix':.5*H+.5*D}
def syn(p,r,sp): i=[V[c] for c in p]; return s.run(None,{'input_ids':np.array([[0]+i+[0]],np.int64),'style':r[len(i)].astype(np.float32),'speed':np.array([sp],np.float32)})[0].squeeze()
def env(a,f=240): e=np.array([np.sqrt((a[k:k+f]**2).mean()) for k in range(0,len(a)-f,f)]); return e/e.max()
def word(p,r,sp=.8):
  a=syn('ðə wˈɜɹd wi lˈɜɹnd tədˈA ɪz: '+p+'.',r,sp); e=env(a); q=e<.04; runs=[];k=0
  while k<len(q):
    if q[k]:
      j=k
      while j<len(q) and q[j]: j+=1
      runs.append((j-k,k,j)); k=j
    else: k+=1
  inner=[x for x in runs if x[1]>20 and x[2]<len(q)-12]
  n,b,j=max(inner); return a[(j-2)*240:],n*10
def show(a): 
  e=env(a,480); return ''.join('#' if x>.45 else '+' if x>.18 else '-' if x>.04 else '.' for x in e)
if __name__=='__main__':
  for w,ps in {'ooxor':['ˈoːxoɾ','ʔˈoːxoɾ','ˈoːhxoɾ'],'tiat':['tiʔˈɑːt','tˌiʔˈɑːt'],'aapo':['ˈɑːpo','ˈɑːpoʔ'],'moomat':['mˈoːmɑt']}.items():
    for p in ps:
      for n,r in R.items():
        a,g=word(p,r); print(f'{w:7}{p:9}{n:6}gap{g:4} {len(a)/24:.0f}ms',show(a))
