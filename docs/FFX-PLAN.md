# .FFX compatibility plan for EffectCraft

Status: research done, plan proposed. Author: REA study of Duik 17.1.21.

## Why .ffx is the key

Duik does not build bones and controllers from plain layers. It builds them from
**pseudo-effects**: After Effects `.ffx` presets that define a custom effect with
named parameters (sliders, angles, colours, popups, checkboxes) and expressions that
drive the rig. Duik's JS then reads and writes those parameters
(`layer.effect("Controller")("Rotation")`, `Duik.Controller.getEffectProp`, ...).

Without pseudo-effects there are no controllers, so IK, bones, constraints and
automation cannot work.

## Evidence gathered

- Duik ships 72 pseudo-effect `.ffx` files (extracted at runtime to
  `...\RxLaboratory\AdobeScripts\DuESF\pe\`, 2-28 KB each).
- They are valid AE binary presets: header `RIFX`, chunk `FaFXhead`, `LIST`, `bescbeso`,
  `tdmn` (parameter match names), `pard`/`pdnm` (names, defaults, ranges), `Utf8`
  (expressions).
- EffectCraft's `anim.applyPreset` consumes `.ecpreset`, which is **JSON**
  (`{"effectcraftAnimationPreset": 4, "effects": [{"children": [{"name": ..., "ui": {...}, "value": {...}}]}]}`).
- Applying an AE `.ffx` therefore fails with `not a preset: expected value at line 1 column 1`
  (the JSON parser receives binary RIFX).
- EffectCraft has no `ffx` or `pseudo` command (`effectcraft-cli commands --filter ffx/pseudo` is empty).
- EffectCraft does implement After Effects effects and Expression Controls, so the
  *parameters* a pseudo-effect exposes have native equivalents.

## The three possible paths

### A. Duik-side shim (JS only, no host change) - recommended to start
Use the `.ffx` files as a specification, not as something to apply:
1. Parse each `.ffx` offline into an inventory: effect name, parameters, types, defaults, ranges.
2. When Duik asks for a pseudo-effect, create the equivalent **native expression-control
   effects** on the controller layer (Slider, Angle, Checkbox, Color, Point, Dropdown),
   named after the pseudo-effect and its parameters.
3. Patch Duik's accessor layer (`Duik.Controller.getEffectProp`, `create`, `pseudoEffect`,
   and `effect(...)` lookups) to resolve through that mapping.

Pros: all work stays in the plugin, testable in the GUI and headless, no Rust.
Cons: touches many Duik call sites; the pseudo-effect UI becomes standard AE controls;
pseudo-effect expressions embedded in `.ffx` must be re-created too.

### B. Host support in EffectCraft (Rust)
Implement `.ffx` parsing and pseudo-effect rendering inside EffectCraft
(open source, MIT/Apache-2.0). Then Duik's `layer.applyPreset(ffx)` works unchanged.

Pros: one implementation, benefits every AE pseudo-effect script, original UI preserved.
Cons: needs a Rust toolchain, building and testing EffectCraft itself; larger and slower;
must be contributed upstream or carried as a patch.

### C. Convert `.ffx` to `.ecpreset`
Only viable for presets made of native effects (e.g. Duik's `preset_null.ffx`,
`preset_magic.ffx`). Pseudo-effects have no native equivalent, so C cannot replace A or B.
It is a useful sub-task for the non-pseudo presets.

## Recommendation

Start with **A**, because it needs no host changes and produces a working Duik sooner.
Keep **B** as the long-term option if the user wants native fidelity.
Use **C** for the few standard-effect presets.

## Phases (path A)

### Phase 0 - Research (done)
- Formats confirmed; pseudo-effects located; accessor surface identified.

### Phase 1 - .ffx inventory (1-2 days)
- Write a RIFX parser (PowerShell/Python/JS) that walks chunks and emits JSON.
- Output: `REA/ffx-inventory.json` with every pseudo-effect and its parameter list.
- Acceptance: all 72 files parse; parameter counts and types match the names used in Duik code.

### Phase 2 - Native controller model (2-4 days)
- Define the controller representation: a null layer with one native expression-control
  effect per pseudo-effect parameter, stable names derived from the inventory.
- Implement create/read/write helpers.
- Acceptance: a rotation controller created on a test layer exposes the same named values
  Duik expects, and Duik's own accessor can read them.

### Phase 3 - Duik accessor shim (1-2 weeks)
- Route `Duik.Controller.getEffectProp`, controller creation, pseudo-effect presets and
  any direct `effect(...)` lookups through the resolver, with a fallback to real pseudo-effects
  when the host supports them.
- Acceptance: `Duik.Controller.fromLayers(Type.ROTATION)` succeeds; Bake/Extract work.

### Phase 4 - Rigging tools (weeks, iterative)
- Validate Bones (arm/leg/spine/tail), IK/FK, constraints, automation one by one.
- Acceptance: an arm rig builds, animates and bakes in EffectCraft 0.26.0.

## Risks

- Some pseudo-effects carry expressions inside the `.ffx`; those must be re-created from the
  parsed data, not just the parameters.
- Duik's code may rely on pseudo-effect internals (match names, effect indices) beyond the
  accessor layer; each will need a shim.
- EffectCraft's AE API coverage may differ in details (property naming, selection), as seen
  with ScriptUI; expect iteration.
- Host changes (path B) can be invalidated by EffectCraft updates.

## Decision points

1. After Phase 1: does the inventory show a clean parameter model for most pseudo-effects?
2. After Phase 2: does a native controller round-trip through Duik's accessor?
3. Then choose: continue the shim, or switch to host support (B).

## Findings from subagent work

- `.ffx` chunk structure parsed (72 files, 2338 parameters). See `ffx-inventory.json`.
- EffectCraft expression controls (see `ec-expression-controls.md`):
  - add with `layer.property('Effects').addProperty('Slider Control')` (name or matchName);
    `layer.effect.add(...)` is not implemented.
  - supported: Slider, Angle, Checkbox, Color, Point, 3D Point, Layer, Dropdown Menu.
  - set values with `setValue(...)` (direct `.value =` is ignored on effect params).
  - effects can be renamed (`fx.name = 'Controller'`) and addressed by name afterwards.
  - expressions work on effect parameters; bad expressions silently evaluate to 0 (`expr.errors`).
  - dropdowns expose a 1-based index in JSX; labels live in the engine.

## Immediate next step

Finish the inventory decode (parameter names/types/defaults) and the pseudo-effect access-point
survey, then build the native controller model from those two results.
