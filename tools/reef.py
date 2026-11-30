import bpy,sys,os,numpy as np
from mathutils import Vector
f,out=[a for a in sys.argv if a.endswith('.glb')]; D=os.path.dirname(os.path.abspath(__file__)); fish='fish' in os.path.basename(out)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
o=next(o for o in bpy.data.objects if o.type=='MESH'); bpy.context.view_layer.objects.active=o; o.select_set(True)
for r in ((200000,2800) if fish else (600000,46000)):
  m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,r/len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
me=o.data
for p in me.polygons: p.use_smooth=True
mat=me.materials[0]; nt=mat.node_tree; bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
def src(inp):
  l=bs.inputs[inp].links; n=l[0].from_node if l else None
  while n and n.type!='TEX_IMAGE': n=next((i.links[0].from_node for i in n.inputs if i.links),None)
  return n.image if n else None
img=src('Base Color'); print('BASE',img.name,tuple(img.size)); W,H=img.size
if not fish:
  px=np.empty(W*H*4,np.float32); img.pixels.foreach_get(px); px=px.reshape(H,W,4)[::4,::4,:3]; h,w=px.shape[:2]
  nl=len(me.loops); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); vi=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',vi)
  c=px[np.clip((uv[:,1]%1*h).astype(int),0,h-1),np.clip((uv[:,0]%1*w).astype(int),0,w-1)]; n=len(me.vertices); cnt=np.bincount(vi,minlength=n).clip(1); col=np.stack([np.bincount(vi,c[:,k],n)/cnt for k in range(3)],1)
  co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); co=np.array([(o.matrix_world@Vector(v))[:] for v in co])
  mx,mn=col.max(1),col.min(1); d=np.maximum(mx-mn,1e-5); r,g,b=col.T; hue=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60; sat=d/np.maximum(mx,1e-5)
  kelp=((hue>22)&(hue<75)&(sat>.5)&(mx>.1)).astype(float); pink=(((hue>335)|(hue<16))&(sat>.22)&(mx>.35)).astype(float); teal=((hue>140)&(hue<205)&(sat>.28)&(mx>.12)).astype(float)
  e=np.empty(len(me.edges)*2,np.int32); me.edges.foreach_get('vertices',e); e=e.reshape(-1,2)
  def sm(x,k):
    for _ in range(k):
      s=np.bincount(e[:,0],x[e[:,1]],n)+np.bincount(e[:,1],x[e[:,0]],n); dg=np.bincount(e.ravel(),minlength=n).clip(1); x=.5*x+.5*s/dg
    return x
  # strong kelp color is the seed; it spreads along the surface into paler, darker or browner leaf, but not into grey rock
  loose=((hue>8)&(hue<100)&(sat>.27)).astype(float); k=kelp*(sm(kelp,2)>.3)
  def grow(x,m,it):
    for _ in range(it):
      y=x.copy(); np.maximum.at(y,e[:,0],x[e[:,1]]); np.maximum.at(y,e[:,1],x[e[:,0]]); x=np.maximum(x,y*m)
    return x
  open_=((co[:,0]<np.interp(co[:,2],[-.95,-.45,-.3,0,.4,1],[-9,-9,.02,.1,.18,.45]))&(co[:,2]>-.42)).astype(float); up=(co[:,2]>.52).astype(float)
  k=grow(k,np.maximum(loose*(sm(k,6)>.12),0),5); k=grow(k,np.maximum(open_,up*(sat>.2)),14)
  for _ in range(3): k=(sm(k,2)>.42).astype(float)
  kelp=np.clip(sm(k,5)*1.15,0,1)
  # the big anemone: densest pink/teal cluster in the lower left front
  an=(pink+teal)>0; pts=co[an&(co[:,0]>-.45)&(co[:,0]<.2)&(co[:,2]>-.8)&(co[:,2]<-.25)]; ctr=np.median(pts,0); print('ANEM centre',ctr.round(3),'n',len(pts),'spread',pts.std(0).round(3))
  dist=np.linalg.norm(co-ctr,axis=1); anem=np.clip(sm(an.astype(float),2),0,1)*np.clip(1-(dist-.17)/.08,0,1)*np.clip((ctr[1]+.06-co[:,1])/.14,0,1)
  left=co[:,0]<np.interp(co[:,2],[-.9,-.2,.3,1],[.12,.22,.2,.1]); base=np.where(left,-.42,-.6); stemx=np.where(left,-.02,.33); w=np.clip((co[:,2]-base)/1.25+np.maximum(0,abs(co[:,0]-stemx)-.08)*.55,0,1)*kelp; w=sm(w,9)*np.clip(kelp*6,0,1)
  for nm,v in (('_KELP',w),('_ANEM',anem)): a=me.attributes.new(nm,'FLOAT','POINT'); a.data.foreach_set('value',v.astype(np.float32))
  print('KELP verts',(w>.05).sum(),'max',w.max().round(2),'ANEM',(anem>.1).sum(),'of',n)
  # check picture: red = kelp weight, blue = anemone
  vc=me.color_attributes.new('chk','FLOAT_COLOR','POINT'); vc.data.foreach_set('color',np.stack([w,np.zeros(n)+.12,anem,np.ones(n)],1).astype(np.float32).ravel())
  m2=bpy.data.materials.new('chk'); m2.use_nodes=True; t=m2.node_tree; at=t.nodes.new('ShaderNodeVertexColor'); at.layer_name='chk'; b2=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); t.links.new(at.outputs[0],b2.inputs['Base Color'])
  sc=bpy.context.scene
  try: sc.render.engine='BLENDER_EEVEE'
  except TypeError: sc.render.engine='BLENDER_EEVEE_NEXT'
  wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; next(x for x in wd.node_tree.nodes if x.type=='BACKGROUND').inputs[0].default_value=(1,1,1,1); cam=bpy.data.cameras.new('c'); cob=bpy.data.objects.new('c',cam); sc.collection.objects.link(cob); sc.camera=cob; cam.type='ORTHO'; cam.ortho_scale=2.1; cob.location=(0,-5,0); cob.rotation_euler=(1.5708,0,0); sc.render.resolution_x=sc.render.resolution_y=560; sc.view_settings.view_transform='Standard'
  sc.render.filepath=D+'/tex.png'; bpy.ops.render.render(write_still=True); me.materials[0]=m2; sc.render.filepath=D+'/chk.png'; bpy.ops.render.render(write_still=True); me.materials[0]=mat; me.color_attributes.remove(me.color_attributes['chk']); bpy.data.objects.remove(cob)
size=512 if fish else 1024
for i in bpy.data.images:
  if i.size[0] and i.type=='IMAGE': i.scale(size,size); i.pack()
print('TRIS',sum(len(p.vertices)-2 for p in me.polygons),[round(v,3) for v in o.dimensions])
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=82,export_attributes=True,use_selection=False)
