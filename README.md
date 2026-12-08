# RigForge

**Status: Beta** (17.1.21-beta) - Rigging and animation tools for [EffectCraft](https://effectcraft.org), ported from Duik.

RigForge brings Duik's rigging toolkit to EffectCraft 0.26.0+ as a dockable ScriptUI panel:
bones, controllers, IK, constraints, automation, animation tools, libraries and a
Duik Angela-style interface.

## Files

```
RigForge.jsx         the Duik engine panel (install this)
RigForgeNative.jsx   independent lightweight panel (no Duik engine needed)
README.md
LICENSE
```

## Install

1. Copy `RigForge.jsx` to
   `%APPDATA%\EffectCraft\Scripts\ScriptUI Panels\` (Windows),
   `~/Library/Application Support/EffectCraft/Scripts/ScriptUI Panels/` (macOS), or
   `~/.config/effectcraft/Scripts/ScriptUI Panels/` (Linux).
   Or use **File > Scripts > Install ScriptUI Panel…** inside EffectCraft.
2. Enable **Settings > Scripting & Expressions > Allow Scripts to Write Files and Access Network**.
3. Open **Window > RigForge.jsx**.

`RigForgeNative.jsx` is a standalone alternative: controllers, bones, two-bone/one-layer IK,
bone chains, wiggle/spring/loop/bake and animation copy/paste, without the Duik engine.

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

## Credits and copyright

RigForge is a port of **Duik** by Nicolas Dufresne and contributors (RxLaboratory),
and uses the DuESF, DuAEF, DuAE, DuGR, DuIO and DuSan frameworks from the Duik distribution.

- Duik and the Duduf frameworks: Copyright (c) 2008-2026 Nicolas Dufresne and contributors, RxLaboratory - GPLv3.
- RigForge port modifications and additions: Copyright (c) 2026 Ansh.
- EffectCraft: by the ArtCraft project, MIT OR Apache-2.0. RigForge is not affiliated with or endorsed by ArtCraft.

## License

GNU General Public License v3 (see `LICENSE`), because the work is derived from Duik.
There is no warranty.

**Beta**: expect rough edges. Back up important projects.
