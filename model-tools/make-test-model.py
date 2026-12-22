"""試しモデル確認スクリプト。
使い方: blender-headless.sh --python make-test-model.py

手順:
1. skeleton-template.glb の骨格を読み込む
2. 箱・球の部品で人型を作る。各部品は「骨の頭→次の骨の頭」の区間で作り、
   対応する骨に100%ウェイトで結び付ける
   (Blender取り込み後の骨の尾(tail)は実位置とずれるため使わない)
3. combat-clips.glb のクリップを骨名対応(mixamorig:接頭辞)で移す
4. test-model.glb として書き出す(アニメーション込み)
5. 静止ポーズとクリップ中盤ポーズを Cycles で撮影し PNG を残す
"""
import bpy
import os
from mathutils import Vector

HOME = os.path.expanduser("~")
TEMPLATE = HOME + "/workspace/fighting-game/model-tools/skeleton-template.glb"
CLIPS = HOME + "/workspace/fighting-game/web/assets/models/combat-clips.glb"
OUT_GLB = HOME + "/workspace/fighting-game/model-tools/test-model.glb"
OUT_REST = HOME + "/workspace/fighting-game/model-tools/test-model-rest.png"
OUT_POSE = HOME + "/workspace/fighting-game/model-tools/test-model-kick.png"
CLIP_NAME = "Roundhouse Kick"
POSE_BONE = "mixamorig:RightUpLeg"

bpy.ops.wm.read_factory_settings(use_empty=True)

# --- 1. 骨格テンプレート読み込み ---
bpy.ops.import_scene.gltf(filepath=TEMPLATE)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
arm.name = "TestArmature"
bpy.context.view_layer.update()
print("bones:", len(arm.data.bones))
P = "mixamorig:"

def head(name):
    return arm.matrix_world @ arm.data.bones[P + name].head_local

def make_box(p1, p2, w, bone_name, mat):
    """p1-p2 の区間を軸とする箱メッシュを作り、骨に全ウェイトで結ぶ。"""
    p1, p2 = Vector(p1), Vector(p2)
    axis = p2 - p1
    axis.normalize()
    up = Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((0, 1, 0))
    side = axis.cross(up).normalized()
    up2 = side.cross(axis).normalized()
    hw = w / 2.0
    corners = []
    for t in (p1, p2):
        for s, u in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            corners.append(t + side * (s * hw) + up2 * (u * hw))
    faces = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2),
             (2, 6, 7, 3), (3, 7, 4, 0)]
    mesh = bpy.data.meshes.new(bone_name + "Mesh")
    mesh.from_pydata(corners, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(bone_name.replace(P, "") + "Part", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(mesh.vertices))), 1.0, 'REPLACE')
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm
    obj.parent = arm
    obj.matrix_parent_inverse = arm.matrix_world.inverted()
    return obj

def make_sphere(center, r, bone_name, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=Vector(center))
    obj = bpy.context.active_object
    obj.name = bone_name.replace(P, "") + "Part"
    obj.data.materials.append(mat)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm
    obj.parent = arm
    obj.matrix_parent_inverse = arm.matrix_world.inverted()
    return obj

def make_mat(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*color, 1.0)
    return m

mat_body = make_mat("Body", (0.2, 0.45, 0.9))
mat_limb = make_mat("Limb", (0.9, 0.5, 0.2))
mat_head = make_mat("Head", (0.95, 0.8, 0.6))

# --- 2. 部品で人型を組む(区間は骨の頭→次の骨の頭) ---
make_box(head("Hips"), head("Spine"), 0.30, P + "Hips", mat_body)
make_box(head("Spine"), head("Spine2"), 0.32, P + "Spine", mat_body)
make_box(head("Spine2"), head("Neck"), 0.34, P + "Spine2", mat_body)
make_sphere(head("Head") + Vector((0, 0, 0.11)), 0.13, P + "Head", mat_head)
for side in ("Left", "Right"):
    make_box(head(side + "Arm"), head(side + "ForeArm"), 0.10, P + side + "Arm", mat_limb)
    make_box(head(side + "ForeArm"), head(side + "Hand"), 0.09, P + side + "ForeArm", mat_limb)
    hand_dir = (head(side + "Hand") - head(side + "ForeArm")).normalized()
    make_box(head(side + "Hand"), head(side + "Hand") + hand_dir * 0.09, 0.08, P + side + "Hand", mat_body)
    make_box(head(side + "UpLeg"), head(side + "Leg"), 0.15, P + side + "UpLeg", mat_limb)
    make_box(head(side + "Leg"), head(side + "Foot"), 0.12, P + side + "Leg", mat_limb)
    make_box(head(side + "Foot"), head(side + "ToeBase"), 0.09, P + side + "Foot", mat_body)

# --- 3. クリップを移す ---
before = set(o.name for o in bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=CLIPS)
src_action = next((a for a in bpy.data.actions
                   if a.name == CLIP_NAME or a.name.startswith(CLIP_NAME + "_")), None)
assert src_action, f"action {CLIP_NAME} not found: {[a.name for a in bpy.data.actions]}"
print("src action:", src_action.name, "frame_range:", tuple(src_action.frame_range))

new_action = bpy.data.actions.new(CLIP_NAME + "_on_template")
for fc in src_action.fcurves:
    if 'pose.bones["' in fc.data_path:
        bone = fc.data_path.split('"')[1]
        new_path = fc.data_path.replace(f'"{bone}"', f'"{P}{bone}"')
    else:
        new_path = fc.data_path
    nfc = new_action.fcurves.new(new_path, index=fc.array_index,
                                 action_group=fc.group.name if fc.group else "")
    nfc.keyframe_points.add(count=len(fc.keyframe_points))
    for i, kp in enumerate(fc.keyframe_points):
        nkp = nfc.keyframe_points[i]
        nkp.co = kp.co
        nkp.handle_left = kp.handle_left
        nkp.handle_right = kp.handle_right
        nkp.interpolation = kp.interpolation
    nfc.update()
print("transferred fcurves:", len(new_action.fcurves))

# クリップ側のオブジェクトと、移した以外のアクションを消す
for obj in list(bpy.data.objects):
    if obj.name not in before:
        bpy.data.objects.remove(obj, do_unlink=True)
for act in list(bpy.data.actions):
    if act != new_action:
        bpy.data.actions.remove(act)

# --- 4. GLB書き出し(アニメーション込み) ---
arm.animation_data_create().action = new_action
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB',
                          export_skins=True, export_animations=True,
                          export_animation_mode='ACTIONS')
print("WROTE", OUT_GLB)

# --- 5. 撮影 ---
scene = bpy.context.scene
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
gp = bpy.context.active_object
gp.data.materials.append(make_mat("Ground", (0.25, 0.25, 0.28)))
bpy.ops.object.light_add(type='SUN', location=(2, -3, 4))
bpy.ops.object.camera_add(location=(1.5, -3.4, 1.3))
cam = bpy.context.active_object
cam.rotation_euler = (Vector((0, 0, 0.9)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.render.resolution_x = 480
scene.render.resolution_y = 640

# 静止ポーズ(ポーズを明示的にリセットしてから撮影)
arm.animation_data.action = None
for pb in arm.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.rotation_euler = (0, 0, 0)
    pb.location = (0, 0, 0)
    pb.scale = (1, 1, 1)
bpy.context.scene.frame_set(1)
bpy.context.view_layer.update()
scene.render.filepath = OUT_REST
bpy.ops.render.render(write_still=True)
print("WROTE", OUT_REST)

# クリップ中盤のポーズ
arm.animation_data_create().action = new_action
f0, f1 = new_action.frame_range
frame = int(f0 + (f1 - f0) * 0.45)
bpy.context.scene.frame_set(frame)
bpy.context.view_layer.update()
pb = arm.pose.bones[POSE_BONE]
print("POSE CHECK frame", frame, POSE_BONE, "rotation:",
      tuple(round(v, 3) for v in pb.rotation_quaternion))
scene.render.filepath = OUT_POSE
bpy.ops.render.render(write_still=True)
print("WROTE", OUT_POSE)
