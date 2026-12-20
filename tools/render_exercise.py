"""Run with Blender on an authored, reviewed scene. Export to a review folder."""
import argparse
import sys
from pathlib import Path

import bpy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--first", type=int, required=True)
    parser.add_argument("--last", type=int, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if args.first < 1 or args.last <= args.first:
        parser.error("Provide the inclusive bounds of one complete movement cycle.")
    output = args.out.resolve()
    for part in output.parts:
        if part.lower() == "media":
            parser.error("Use a review directory outside the app media tree.")
    output.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    if not scene.camera:
        parser.error("Set the scene camera after checking framing over the full cycle.")
    colors = {"Mannequin": (0.32, 0.34, 0.37, 1),
              "Muscles principaux": (0.64, 0.025, 0.032, 1),
              "Fond": (0.018, 0.021, 0.025, 1)}
    for name, color in colors.items():
        material = bpy.data.materials.get(name)
        shader = next((node for node in material.node_tree.nodes
                       if node.type == "BSDF_PRINCIPLED"), None) if material and material.node_tree else None
        if not shader:
            parser.error(f"Missing material with Principled BSDF: {name}")
        shader.inputs["Base Color"].default_value = color
    scene.render.resolution_x = 480
    scene.render.resolution_y = 480
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.render.fps_base = 1
    scene.render.image_settings.file_format = "PNG"
    scene.frame_start = args.first
    scene.frame_end = args.last
    scene.render.filepath = str(output / "frame-")
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    main()
