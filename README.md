# RigForge

**Status: Beta** · Rigging and animation tools for [EffectCraft](https://effectcraft.org), ported from Duik.

RigForge brings Duik's rigging toolkit to EffectCraft 0.26.0+ as a dockable ScriptUI panel:
bones, controllers, IK, constraints, automation, animation tools, libraries and a
Duik Angela-style interface.

## Install

1. Copy `dist/RigForge.jsx` to
   `%APPDATA%\EffectCraft\Scripts\ScriptUI Panels\` (Windows),
   `~/Library/Application Support/EffectCraft/Scripts/ScriptUI Panels/` (macOS), or
   `~/.config/effectcraft/Scripts/ScriptUI Panels/` (Linux).
   Or use **File ▸ Scripts ▸ Install ScriptUI Panel…** inside EffectCraft.
2. Enable **Settings ▸ Scripting & Expressions ▸ Allow Scripts to Write Files and Access Network**.
3. Open **Window ▸ RigForge.jsx**.

`dist/RigForgeNative.jsx` is an independent, lightweight panel (controllers, bones,
two-bone/one-layer IK, bone chains, wiggle/spring/loop/bake, animation copy/paste) that
does not need the Duik engine.

## What is inside

| Area | Status |
|---|---|
| Controllers (10 types, icons, options) | working |
| Bones: Arm, Leg, Spine, Tail + visuals/envelops | working |
| IK: 1, 2, 3-layer, 1+2, 2+1, Bezier, FK/IK switch | working (simplified solvers) |
| Constraints: parent, connector, position/orientation, locators, expose | working |
| Automation: wiggle, looper, kleaner, motion trail, X-Sheet, walk | working (simplified) |
| OCO engine import/build, script editor, animation/script libraries | working |
| Camera rig, 2D camera | working (simplified) |
| Cel animation | blocked (EffectCraft has no `ADBE Paint`) |

See `docs/STATUS.md` for the detailed matrix.

## Repository layout

```
dist/   installable panels (RigForge.jsx, RigForgeNative.jsx)
src/    engine.jsx (patched Duik engine), compact-ui.jsx, build-panel.ps1
docs/   STATUS.md, FFX-PLAN.md, controller-mapping.md
```

Build the panel:

```powershell
powershell -ExecutionPolicy Bypass -File src\build-panel.ps1            # build + syntax check
powershell -ExecutionPolicy Bypass -File src\build-panel.ps1 -Install   # also install into EffectCraft
```

## Credits and license

RigForge is a port of **Duik** by Nicolas Dufresne and contributors (RxLaboratory).
It uses the DuESF, DuAEF, DuGR, DuIO and DuSan frameworks from the Duik distribution.
EffectCraft is by the ArtCraft project.

The project is licensed under the **GNU GPL v3** (see `LICENSE`), because it is derived
from Duik. See `NOTICE.md` for the full copyright attribution.

**Beta**: expect rough edges. Back up important projects.
