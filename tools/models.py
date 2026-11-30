# Cuts a large GLB for phones: blender -b -P models.py -- in.glb out.glb triangles texture-size [preview.png]
import bpy,sys,os,math
from mathutils import Vector
f,out,tris,size=sys.argv[sys.argv.index('--')+1:][:4]; tris=int(tris); size=int(size); pv=sys.argv[-1] if sys.argv[-1].endswith('.png') else None
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
o=next(o for o in bpy.data.objects if o.type=='MESH'); bpy.context.view_layer.objects.active=o; o.select_set(True); me=o.data
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
for r in (400000,tris):
  if len(me.polygons)>r:
    m=o.modifiers.new('d','DECIMATE'); m.ratio=r/len(me.polygons); bpy.ops.object.modifier_apply(modifier='d')
for p in me.polygons: p.use_smooth=True
# Keep only the color picture; the surface is matte.
mat=me.materials[0]; nt=mat.node_tree; bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
for i in bs.inputs:
  if i.name!='Base Color':
    for l in list(i.links): nt.links.remove(l)
bs.inputs['Metallic'].default_value=0; bs.inputs['Roughness'].default_value=.95
n=bs.inputs['Base Color'].links[0].from_node
while n.type!='TEX_IMAGE': n=next(i.links[0].from_node for i in n.inputs if i.links)
n.image.scale(size,size); n.image.pack()
try: me.attributes.remove(me.attributes['custom_normal'])
except Exception: pass
print('TRIS',len(me.polygons),[round(v,3) for v in o.dimensions])
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=80,use_selection=True)
if pv:
  sc=bpy.context.scene
  try: sc.render.engine='BLENDER_EEVEE'
  except TypeError: sc.render.engine='BLENDER_EEVEE_NEXT'
  wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; next(x for x in wd.node_tree.nodes if x.type=='BACKGROUND').inputs[0].default_value=(.9,.9,.9,1)
  cam=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cam); sc.collection.objects.link(c); sc.camera=c; cam.type='ORTHO'; cam.ortho_scale=2.3; sc.render.resolution_x=sc.render.resolution_y=420; sc.view_settings.view_transform='Standard'
  for k,d in enumerate([(0,-1,.15),(1,-.1,.15),(.5,-.8,.9)]):
    v=Vector(d).normalized(); c.location=v*5; c.rotation_euler=v.to_track_quat('Z','Y').to_euler(); sc.render.filepath=pv[:-4]+f'_{k}.png'; bpy.ops.render.render(write_still=True)
