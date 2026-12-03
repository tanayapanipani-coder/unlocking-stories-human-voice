# Smooths creaky phrase endings and short pitch squeaks with Praat's PSOLA, only inside those spots.
import numpy as np,soundfile as sf,parselmouth as pm,json
from parselmouth.praat import call
from scipy.ndimage import median_filter
REP={}
for n in ['ooxor','tiat','aapo','moomat']:
  a,sr=sf.read(f'in/{n}.wav'); s=pm.Sound(a,sr)
  p=s.to_pitch_ac(time_step=.005,pitch_floor=60,pitch_ceiling=500); f0=p.selected_array['frequency']; tt=p.xs(); v=f0>0; med=np.median(f0[v])
  sm=f0.copy(); 
  # reference contour: median over 60 ms of voiced frames
  idx=np.where(v)[0]; ref=np.full(len(f0),np.nan); ref[idx]=median_filter(f0[idx],size=13,mode='nearest')
  bad=np.zeros(len(f0),bool)
  bad|=v&(f0<.62*med)                                  # creak
  bad|=v&(np.abs(12*np.log2(np.where(v,f0,1)/np.where(v,np.nan_to_num(ref,nan=1),1)))>3)  # squeak
  # group into regions
  regs=[];i=0
  while i<len(bad):
    if bad[i]:
      j=i
      while j<len(bad) and (bad[j] or (j+1<len(bad) and bad[j+1]) or (j+2<len(bad) and bad[j+2])): j+=1
      regs.append([tt[i]-.02,tt[min(j,len(tt)-1)]+.02]); i=j
    else: i+=1
  regs=[r for r in regs if r[1]-r[0]>=.045]
  out=a.copy(); done=[]
  for t0,t1 in regs:
    w0,w1=max(0,t0-.25),min(len(a)/sr,t1+.25); seg=pm.Sound(a[int(w0*sr):int(w1*sr)],sr)
    man=call(seg,"To Manipulation",.005,60,500); pt=call(man,"Extract pitch tier")
    # good pitch just before (and after) the bad stretch
    gb=[x for t,x in zip(tt,f0) if t0-.12<t<t0 and x>=.62*med and x>0]; ga=[x for t,x in zip(tt,f0) if t1<t<t1+.12 and x>=.62*med and x>0]
    if not gb and not ga: continue
    f_start=np.median(gb[-4:]) if gb else np.median(ga[:4]); f_end=np.median(ga[:4]) if ga else f_start*2**(-1.5/12)
    f_end=float(np.clip(f_end,f_start*2**(-3/12),f_start*2**(3/12)))
    call(pt,"Remove points between",t0-w0,t1-w0)
    for k in np.linspace(0,1,8): call(pt,"Add point",t0-w0+k*(t1-t0),float(f_start+(f_end-f_start)*k))
    call([pt,man],"Replace pitch tier"); r=call(man,"Get resynthesis (overlap-add)").values[0]
    # splice back with 15 ms crossfades
    k0,k1=int(t0*sr)-int(w0*sr),int(t1*sr)-int(w0*sr); fd=int(.015*sr); k0=max(fd,k0); k1=min(len(r)-fd,k1)
    g=np.zeros(len(r)); g[k0:k1]=1; g[k0-fd:k0]=np.linspace(0,1,fd); g[k1:k1+fd]=np.linspace(1,0,fd)
    base=int(w0*sr); o=out[base:base+len(r)]; out[base:base+len(r)]=o*(1-g)+r[:len(o)]*g; done.append((round(t0,2),round(t1,2),round(f_start),round(f_end)))
  sf.write(f'fix/{n}.wav',out,sr); REP[n]=done; print(n,len(done),'spots smoothed, e.g.',done[:6])
json.dump(REP,open('fix/spots.json','w'))
