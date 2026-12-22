"""骨格テンプレートGLBを作るスクリプト。
使い方: blender-headless.sh --python make-skeleton-template.py
mannequin-man.glb を読み込み、メッシュを除いて骨格(アーマチュア)だけを
skeleton-template.glb として書き出す。
"""
import bpy
import os

SRC = os.path.expanduser("~/workspace/fighting-game/web/assets/models/mannequin-man.glb")
OUT = os.path.expanduser("~/workspace/fighting-game/model-tools/skeleton-template.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

# メッシュとカメラ等を削除し、アーマチュアだけ残す
for obj in list(bpy.data.objects):
    if obj.type != 'ARMATURE':
        bpy.data.objects.remove(obj, do_unlink=True)

arms = [o for o in bpy.data.objects if o.type == 'ARMATURE']
assert len(arms) == 1, f"armature count = {len(arms)}"
arm = arms[0]
print("TEMPLATE BONES:", len(arm.data.bones))

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_skins=True,
    export_animations=False,
)
print("WROTE", OUT)
