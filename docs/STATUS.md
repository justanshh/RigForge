# Duik -> EffectCraft port - status

_Consolidated from the REA study documents, specs and test harnesses. Last updated: 2026-12-08._
_Anything not backed by a document or a test harness is marked **unverified** rather than assumed._

## 1. Summary

This project ports RxLaboratory **Duik 17.1.21** (a ~18 MB ExtendScript/AE framework, studied in
`REA/README.md`) to run inside **EffectCraft 0.26.0**, which implements the AE scripting API but
not AE `.ffx` pseudo-effects. The approach is to keep Duik's engine in a single bundle
(`REA/RigForge.jsx`, renamed `RigForge.*`) and replace each pseudo-effect with **native expression
controls** (Slider, Angle, Checkbox, Color, Point, 3D Point, Layer, Dropdown) resolved through a
registry instead of by name. The `.ffx` binaries were decoded into `ffx-inventory-full.json`
(72 effects, 1025 parameters) and mapped in `controller-mapping.md`. The compact panel UI
(`compact-ui.jsx`) currently exposes Bones, Controllers, Constraints, Automation, Animation and Tools
tabs; the core rig (bones, controllers, IK/FK, constraints, pins, bake, path) is ported and covered
by headless tests. Larger feature areas (OCO wizard, camera rigs, X-sheet, walk cycle, libraries,
settings, notes) remain partial or not started.

## 2. Final review results (2026-12-08)

Re-run on 2026-12-08 against the current engine source in this folder. The host was very slow,
so only the build gate, the installed panel and the broadest/newer suites were re-run; the rest
are listed as not re-run rather than assumed green.

| Check | Result | Evidence |
|---|---|---|
| `build-panel.ps1` (no `-Install`) | PASS | `node --check OK`; bundle 1,82,15,766 chars; bundle contains the icons block (`var w16_bone = new DuBinary`), the compact UI, and the log statictext guard disabled. |
| Installed panel, `effectcraft-cli script "%APPDATA%\EffectCraft\Scripts\ScriptUI Panels\RigForge.jsx" --demo` | PASS | exit 0; `buildUI returned` x1; `buildUI ERROR` 0, `layout failed` 0, `INIT ERROR` 0, `TOP-LEVEL ERROR` 0 in the full log. |
| `build-test.ps1` (rotation) | PASS (smoke) | exit 0; `TEST rotation ctrl: [object ShapeLayer]`; no `TEST rotation ERR`. This PoC has no explicit PASS token. |
| `build-test-controllers.ps1` | PASS | 10/10 types PASS: ANGLE, SLIDER, DOUBLE_SLIDER, X_POSITION, Y_POSITION, POSITION, TRANSFORM, ROTATION, NULL, AE_NULL. |
| `build-test-crop.ps1` | PASS | `TEST CROP PASS`. |
| `build-test-searchreplace.ps1` | PASS | `TEST SEARCHREPLACE PASS`. |
| `build-test-libs.ps1` | PASS | `TEST LIBS PASS`. |

Not re-run in this review (no recorded prior result in this document): `build-test-arm`,
`build-test-bones`, `build-test-bonevisual`, `build-test-ik`, `build-test-parent`,
`build-test-connector`, `build-test-constraints`, `build-test-locators`, `build-test-expose`,
`build-test-automation`, `build-test-pins`, `build-test-bake`, `build-test-path`,
`build-test-sequence`, `build-test-frame`, `build-test-rename`. The harnesses exist and should be
run on a less loaded host before release.

`compact-ui.jsx` static review: no log output (`rfLog` / `console` / `alert` / `writeln` are
absent; the only statictexts are labels, the title and the status line). The Tools-tab buttons go
through `rfAddToolButton`, which checks `rfAvailable()` and disables the button when the engine
function is missing. The toolbar action buttons (bones/controllers/constraints/automation/
animation) call engine methods directly, but every click runs inside `rfRun`'s try/catch + undo
group, so a missing function reports `failed: ...` in the status line instead of throwing.

Remaining blocked / unverified:

- **Path-constraint expression sampling** - shape/path values driven by expressions are read
  through the host; some vector-property behaviours are unverified.
- **Cel animation** - blocked on Paint-effect support (`ADBE Paint`), which is unverified on this
  host.

## 3. Feature matrix

Status legend: **native** = native replacement implemented and a headless harness exists;
**partial** = some of it works, rest missing; **blocked** = waiting on a host capability;
**not started** = no implementation yet. Test results were not re-run for this document, so
"suite" means the harness exists, not that it passed on the current bundle.

| Feature | Status | Test suite | Notes |
|---|---|---|---|
| Engine load / init | native | all `build-test-*.ps1` | `RigForge.jsx` loads headlessly via `effectcraft-cli script ... --demo`. |
| Panel UI (ScriptUI) | partial | `build-panel.ps1` (build only) | 6 tabs: Bones, Controllers, Constraints, Automation, Animation, Tools. No library/notes/layer-manager/settings UI. |
| 10 controller types | native | `build-test-controllers.ps1` | ANGLE, SLIDER, DOUBLE_SLIDER, X_POSITION, Y_POSITION, POSITION, TRANSFORM, ROTATION, NULL, AE_NULL. Each has Controller, Icon/Anchor Color/Size/Opacity, Controller Flip. |
| Bones + visuals | native | `build-test-bones.ps1`, `build-test-bonevisual.ps1`, `build-test-arm.ps1` | Native bone shape + Bone Data/Size/Color/Opacity/Envelop/Noodle effects (`rfCreateNativeBoneEffects`). |
| IK variants | native | `build-test-ik.ps1` | two-layer, one-layer, combined ONE_TWO / TWO_ONE / THREE, bezier IK, bezier FK. |
| FK/IK switch | native | `build-test-ik.ps1` | `IK / FK` effect; `snapIK`, `snapFK`, `switchIKFK`. |
| Parent constraint | native | `build-test-parent.ps1` | |
| Connector | native | `build-test-connector.ps1` | 1D/2D/3D/color/audio/quick connector families exist in the engine. |
| Position / orientation constraints | native | `build-test-constraints.ps1` | |
| Locators | native | `build-test-locators.ps1` | Start/follow/bake. |
| Expose transform | native | `build-test-expose.ps1` | |
| Automation (wiggle, looper, kleaner) | partial | `build-test-automation.ps1` | Native fallbacks for wiggle/looper/kleaner. Walk, motion trail, X-sheet, cel are not ported. |
| Pins | native | `build-test-pins.ps1` | |
| Bake | native | `build-test-bake.ps1` | Armature data + controller bake. |
| Path constraint | native | `build-test-path.ps1` | |
| Sequence / sequence keys | native | `build-test-sequence.ps1` | Also covers time remap. |
| Frame guides | native | `build-test-frame.ps1` | Native replacement for `duframe.ffx` (guide layer + shapes). |
| Crop precompositions | native | `build-test-crop.ps1` | Comp resize + anchor/mask re-offset. |
| Search / replace expressions | native | `build-test-searchreplace.ps1` | |
| Rename / unique names | partial | none dedicated | Engine helpers (`DuAELayer.rename`, `newUniqueLayerName`) present; not wired to a tab. Unverified. |
| Settings / Help / About | not started | none | Spec in `spec-library-settings.md` §1.6. |
| Notes | not started | none | XMP expected unavailable; sidecar fallback needed. |
| Layer manager | not started | none | Spec in `spec-library-settings.md` §1.5. |
| X-sheet | not started | none | Spec in `spec-animation.md` §3; depends on marker/Timewarp. |
| Motion trail | not started | none | Spec in `spec-animation.md` §2; `pe_motion_trail` still pseudo. |
| Walk / run cycle | not started | none | Spec in `spec-animation.md` §1; two presets + foot/IK. |
| OCO / metarig wizard | partial | none | OCO engine present in bundle but tab disabled; 21 metarigs and wizard UI live in `Duik OCO.jsx` (`spec-oco.md`). |
| Animation library | not started | none | Spec in `spec-library-settings.md` §1.1. |
| Script library / editor | not started | none | Spec in `spec-library-settings.md` §1.2-1.3. |
| Camera rigs | partial | `build-test-frame.ps1` | Framing guides done; 3D camera rig and 2D camera not started (`spec-camera-tools.md`). |
| Cel animation | not started | none | Blocked on Paint-effect support, which is unverified (`spec-animation.md` §4). |

## 4. Known host limitations

- **Expression Shape sampling**: shape/path values driven by expressions are read through the host;
  some vector-property behaviours are unverified.
- **`.ffx` presets cannot be applied**: `anim.applyPreset` expects JSON `.ecpreset`, so AE binary
  RIFX `.ffx` fails (`not a preset: expected value at line 1 column 1`). There is no `ffx` or
  `pseudo` CLI command. Native controls are the workaround (`FFX-PLAN.md`).
- **Folder statics**: patched in the bundle prelude (`RigForge.jsx:24-33,236-256`). `Folder.execute`
  is unverified.
- **ScriptUI layout**: differs from AE; the panel is built from `compact-ui.jsx` and dialogs may
  render differently (`spec-library-settings.md`).
- **`getenv` / `callSystem`**: sandbox-sensitive. External editor and OS integration must degrade
  to built-in alternatives.
- **Pseudo-effect support**: none in EffectCraft. Every pseudo-effect becomes one or more native
  expression controls; `text` parameters (80 of 1025) have no native equivalent and are kept as
  metadata only (`controller-mapping.md` §1).
- **Other unverified host APIs**: `comp.saveFrameToPng`, `comp.comment`, XMP, `app.project.items.addComp`,
  `ADBE Timewarp`, `ADBE Paint`, `$.evalFile`, file/folder dialogs.

## 5. Architecture

- **Single bundle.** `REA/RigForge.jsx` (~68k lines) is the whole engine: DuESF/DuAEF frameworks,
  DuAE API, Duik engine (`Layer`, `Bone`, `Controller`, `Constraint`, `Rig`, `Automation`,
  `Animation`, `Camera`, `Tool`, `Pin`), OCO core, plus a native port layer. The installed panel is
  ~18.2 MB (`%APPDATA%\EffectCraft\Scripts\ScriptUI Panels\RigForge.jsx`).
- **Build pipeline.** `REA/build-panel.ps1` splices head (engine up to the init marker) + icon
  declarations + `REA/compact-ui.jsx` + init block + tail, strips marker logs, disables the debug
  window, writes to `%LOCALAPPDATA%\Temp\opencode\RigForgePanel.jsx`, runs `node --check`, and with
  `-Install` copies to the ScriptUI Panels folder.
- **Test harness pattern.** Each `build-test-<feature>.ps1` builds the same head + compact UI + init
  + a JSX test block, syntax-checks it with `node --check`, then runs
  `effectcraft-cli.exe script <bundle> --demo` against the demo project. Tests log
  `TEST ... PASS/FAIL` lines, which the PowerShell wrapper extracts. `build-test-lib.ps1` is the
  shared `Invoke-RigForgeTest` helper. Test harnesses exist for: controllers, bones, bonevisual,
  arm, ik, constraints, connector, parent, pins, locators, expose, automation, bake, path,
  sequence, frame, crop, searchreplace.
- **Subagent workflow.** Work is split by feature area; each subagent reads the relevant spec and
  REA evidence, owns a narrow set of files, and reports against `REA/STATUS.md`. This document is
  the consolidated hand-off.

## 6. Next steps (priority order)

1. **Re-run the existing harnesses** on the current bundle and record pass/fail here (the matrix
   above is status of implementation, not a verified green run).
2. **Finish the controller/accessor layer**: port `pe_controller` first (validates `create` ->
   registry -> `resolve`), then the top-10 list in `controller-mapping.md` §5.
3. **Settings / language tab** - unblocks persistence and language for every other tab
   (`spec-library-settings.md` §1.6).
4. **Notes and Layer manager** - low host dependency, mostly UI (`spec-library-settings.md` §1.4-1.5).
5. **Animation library, then Script library/editor** (`spec-library-settings.md` §1.1-1.3).
6. **Camera work**: framing guides done; next crop/search-replace/rename/comp-settings, then the
   shared camera expression generator, then 3D and 2D camera rigs (`spec-camera-tools.md` §4).
7. **Animation tools**: sequence done; next time remap, X-sheet, cel (only if Paint exists),
   motion trail, walk (`spec-animation.md` §7).
8. **OCO**: core -> file adapter -> build into comp -> limb authoring -> wizard UI -> one-click rig
   (`spec-oco.md` §4).
9. **Packaging**: keep the installed panel in sync with `build-panel.ps1 -Install`.
