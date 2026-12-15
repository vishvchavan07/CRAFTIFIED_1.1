"""Run in a fresh background Blender process. Render transparent shop shells only.
Usage: blender -b --factory-startup -P scripts/bake-quarter.py -- /path/to/output
The door, photo, weather, canopy and name stay interactive in the browser.
"""
import bpy, math, sys, random
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1])
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=36
s.cycles.max_bounces=6
s.cycles.diffuse_bounces=3
s.cycles.glossy_bounces=3
s.cycles.use_denoising=True
s.render.film_transparent=True
s.render.resolution_x=864
s.render.resolution_y=1072
s.render.resolution_percentage=100
s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX'
s.world=bpy.data.worlds.new('Skylight')
s.world.color=(.68,.74,.85)
angle=.24
bpy.ops.object.camera_add()
cam=s.camera=bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=268
cam.data.clip_end=2000
cam.rotation_euler=(math.pi/2-angle,0,0)
cam.location=(108,-700*math.cos(angle),700*math.sin(angle))
bpy.ops.object.light_add(type='SUN')
sun=bpy.context.object
sun.rotation_euler=Vector((.7,1,-1.45)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=5
sun.data.angle=.14
sun.data.color=(1,.82,.62)
def finish(name,c,texture=False,rough=.62,metal=0.0,coat=0.0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    tree=mat.node_tree
    shader=tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*c,1)
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if 'Coat Weight' in shader.inputs:
        shader.inputs['Coat Weight'].default_value=coat
    if texture:
        coords=tree.nodes.new('ShaderNodeTexCoord')
        noise=tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=.48
        noise.inputs['Detail'].default_value=7
        noise.inputs['Roughness'].default_value=.62
        tree.links.new(coords.outputs['Object'],noise.inputs['Vector'])
        bump=tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.48
        bump.inputs['Distance'].default_value=.9
        tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        tree.links.new(bump.outputs[0],shader.inputs['Normal'])
        ramp=tree.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color=(max(.08,rough-.14),)*3+(1,)
        ramp.color_ramp.elements[1].color=(min(.98,rough+.14),)*3+(1,)
        tree.links.new(noise.outputs['Fac'],ramp.inputs['Fac'])
        tree.links.new(ramp.outputs['Color'],shader.inputs['Roughness'])
    return mat
sand=finish('sandstone',(.83,.62,.41),True,rough=.74)
timber=finish('teak',(.101,.046,.026),True,rough=.46,coat=.18)
glass=finish('glass',(.034,.056,.064),False,rough=.06,metal=.12,coat=.9)
metal=finish('iron',(.026,.019,.017),True,rough=.38,metal=.82)
roof=[finish('tile',(.33+i*.042,.08+i*.019,.04+i*.012),True,rough=.68) for i in range(5)]
def cube(x,y,w,h,d,depth,mat):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,d,(134-y)/math.cos(angle)))
    ob=bpy.context.object
    ob.dimensions=(w,depth,h/math.cos(angle))
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ob.data.materials.append(mat)
    edge=ob.modifiers.new('worn edge','BEVEL')
    edge.width=min(.6,min(w,h,depth)*.16)
    edge.segments=2
    return ob
for k,color in enumerate([(.72,.32,.17),(.32,.46,.38),(.78,.57,.34)]):
    random.seed(k)
    stucco=finish('pigmented plaster',color,True)
    trim=finish('paint',[(.14,.032,.04),(.023,.09,.085),(.15,.064,.031)][k])
    top=[32,22,39][k]
    cube(108,(top+246)/2,207,246-top,22,44,stucco)
    for y,w,d,h,m in [(249,215,24,5,sand),(244,212,17,5,timber),(101,214,15,4,sand),(97,210,11,3,trim),(top,215,19,5,sand),(top+5,212,8,3,timber)]:
        cube(108,y,w,h,-d/2,d,m)
    if k!=1:
        for j in range(25):
            tile=cube(6+j*8.5,top-8,8.5,4,11,45,random.choice(roof))
            tile.rotation_euler.x=.44
    else:
        for y,w in [(16,114),(10,88)]:
            cube(108,y,w,8,4,16,stucco)
            cube(108,y-4,w+6,2,4,21,sand)
    for x in (12,204):
        cube(x,68,12,60,-2,4,sand)
        for y in range(42,96,9):cube(x,y,14,7,-4,4,stucco)
    for x in [47,108,169]:
        cube(x,68,38,49,-2,6,timber)
        cube(x,68,32,43,-6,3,glass)
        for i in (-1,1):
            cube(x+i*19,68,4,47,-7,6,sand)
            cube(x+i*8,68,1,44,-8,3,timber)
            for y in range(49,90,4):cube(x+i*24,y,7,3,-6,5,trim)
        for y in (54,67,80):cube(x,y,33,1.3,-8,3,timber)
        cube(x,68,2,44,-8,3,timber)
        cube(x,43,47,4,-8,16,sand)
        cube(x,91,50,4,-8,18,sand)
        if k!=2:
            for i in range(-5,6):cube(x+i*4,80,1,17,-15,1,metal)
            cube(x,71,46,2,-15,2,metal)
        else:
            for i in (-1,1):
                cube(x+i*9,85,12,8,-12,10,roof[1])
                for j in range(9):
                    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(2,5),location=(x+i*9+random.uniform(-6,6),-12,57+random.uniform(-2,2)))
                    bpy.context.object.data.materials.append(trim)
    cube(108,173,198,138,-2,4,trim)
    for x in [13,131,201]:
        cube(x,181,9,119,-7,9,timber)
        for y in (135,224,239):cube(x,y,13,6,-9,14,sand)
    cube(72,189,108,86,-6,4,timber)
    for y in [146,231]:cube(73,y,115,5,-11,16,sand)
    cube(108,120,202,3,-9,13,sand)
    s.render.filepath=str(out/f'facade-{k}.png')
    bpy.ops.render.render(write_still=True)
    for ob in list(s.objects):
        if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
