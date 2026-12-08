# Controller mapping: Duik pseudo-effects -> EffectCraft expression controls

Sources: `REA/ffx-inventory-full.json` (72 effects, 1025 parameters), `REA/ffx-decode-report.md`,
`REA/ec-expression-controls.md`, `REA/pseudo-access-points.md`.
All counts below are computed from the inventory, not estimated.

Terminology: a **PE parameter** is one entry in a pseudo-effect's `params` array. Each becomes its
own native expression-control effect, because EffectCraft expression controls are one control per
effect and have no Group container.

## 1. PE parameter type -> EffectCraft control

| PE type | Count | EffectCraft control | Native matchName | Mapping | Notes / evidence |
|---|---:|---|---|---|---|
| `slider` | 294 | Slider Control | `ADBE Slider Control` | direct | `setValue(number)`; `.value =` is ignored on effect params |
| `angle` | 43 | Angle Control | `ADBE Angle Control` | direct | degrees; scalar type 6417 |
| `angle (hidden)` | 207 | Angle Control | `ADBE Angle Control` | direct, hidden helper | binary-only helper params (`pard` tag `0x0E`, inferred); name with a `_` prefix and place last; not part of Duik's control spec |
| `checkbox` | 67 | Checkbox Control | `ADBE Checkbox Control` | direct | `setValue(true)` / `setValue(1)` both read `1` |
| `color` | 28 | Color Control | `ADBE Color Control` | direct, value conversion | inventory stores 0-255 `{red,green,blue}`; EC/AE colors are 0-1 floats -> `[r/255,g/255,b/255]` |
| `point` | 26 | Point Control | `ADBE Point Control` | direct, value conversion | `{x,y}` -> `[x,y]`; type 6415 |
| `point3d` | 12 | 3D Point Control | `ADBE Point3D Control` | direct, value conversion | `{x,y,z}` -> `[x,y,z]`; type 6414 |
| `popup` | 43 | Dropdown Menu Control | `ADBE Dropdown Control` | direct, needs item setup | `options` is `a\|b\|c`; JSX index is 1-based, engine `editDropdown` values are 0-based; labels are not exposed to JSX |
| `layer` | 26 | Layer Control | `ADBE Layer Control` | direct | Layer param takes a layer index; Layer Source (index 2) is read-only; inventory default `false` = no layer |
| `group` | 127 | *(no control)* | - | naming prefix | EC has no Group control. Use the group label as a prefix on the following parameter names. `endgroup` markers were dropped by the decoder, so only a flat "nearest preceding group" prefix is recoverable; exact nesting requires re-decoding with `endgroup` retained |
| `text` | 80 | **UNMAPPED** | - | **UNMAPPED** | EC exposes no text/string control. These are labels or expression data (e.g. `Values`, `Lengths`, `Coordinates`, `dim: true`). Keep them in the registry as read-only metadata, or render as a disabled Slider placeholder |
| `master` | 72 | *(not a control)* | - | skip | one per effect (index 0000); it is the pseudo-effect root, inferred, not user-facing |
| `unknown` | 0 | **UNMAPPED** | - | **UNMAPPED** | none present: the decode report records 0 unknown params |

Totals: 1025 parameters = 294+43+207+67+28+26+12+43+26+127+80+72. Of these, 207+
72 are non-user-facing helpers/roots, leaving 746 user-facing parameters - exactly the
"certain" count in the decode report.

Known EC gaps to record in the registry (not blocking the type mapping): Slider/Angle
`min`, `max`, `precision` and `percent` are not exposed by the EC scripting API, so the
inventory's `vmin/vmax/smin/smax/precision/percent` can only be stored as metadata for UI hints.

## 2. Naming convention for the native replacement

For a PE parameter with `matchName` `Pseudo/<name>-<NNNN>`, label `<P>` and effect display name `<E>`:

* **Effect name** = `<E>` (the pseudo-effect display name), e.g. `Controller`.
  If the name already exists on the layer, suffix it (`Controller 2`, ...) in the same spirit as
  `DuAELayer.newUniqueEffectName`. Names are a human convenience only; duplicates are expected
  because each parameter is a separate effect.
* **Parameter name** = `<P>` (the `.ffx` parameter label). Rename the control's single parameter
  when the host allows a writable `Property.name`; otherwise address it by index `1` and expose
  `<P>` through the registry. (Layer Control keeps its built-in `Layer` / `Layer Source` names.)
* **Stable id** = slug(effect base matchName) + `"."` + `<NNNN>`, where the base is the matchName
  with the trailing `-NNNN` removed and the leading `Pseudo/` dropped, lowercased, with every run
  of non-alphanumerics replaced by `-`.
  Example: `Pseudo/DUIK ctrl angle-0003` -> base `duik-ctrl-angle` -> id `duik-ctrl-angle.0003`.
  Another: `Pseudo/DUIK Ctrl v03-0006` -> `duik-ctrl-v03.0006`.
* **Human key** (for logs/UI) = `<effect display name> / <parameter label>`, e.g. `Controller / Flip`.
* Native effect `matchName` stays `ADBE Slider Control` etc. after renaming (per the EC tests), so
  the stable id cannot live in the native matchName. Store the id in a layer marker registry
  (e.g. tag `EC_CONTROLLER_MAP`, JSON `{version, effects:{id:{effectIndex,paramIndex,effectName,paramName}}}`)
  - marker tags are already a Duik data choke point (`pseudo-access-points.md` section 4).

Resolution order is therefore: **id (registry) -> unique name -> real pseudo-effect**.

## 3. Per-pseudo-effect readiness

Definitions used in the table:

* **Params** = inventory params excluding `master` (includes group/text/hidden).
* **Mapped** = has a native control or a naming-prefix mapping (slider, angle, hidden angle,
  checkbox, color, point, point3d, popup, layer, group).
* **UNMAPPED** = `text` parameters only.
* **Hidden** = `angle (hidden)` helper count.
* **Tier**: `simple` = no UNMAPPED, params <= 8, no layer/point3d/color/point; `medium` = no
  UNMAPPED, params <= 20, at most 4 layer/point3d/color/point; `hard` = anything else.

Sorted easiest-first (tier, then UNMAPPED, then params).

| .ffx | Name | Params | Mapped | UNMAPPED | Hidden | Tier |
|---|---|---:|---:|---:|---:|---|
| pe_quick_connector.ffx | Connector | 1 | 1 | 0 | 0 | simple |
| pe_2dimensions_angle.ffx | Angle | 2 | 2 | 0 | 0 | simple |
| pe_2dimensions_scale.ffx | Scale | 2 | 2 | 0 | 0 | simple |
| pe_2dimensions.ffx | Point | 2 | 2 | 0 | 0 | simple |
| pe_bezier_ik.ffx | Bezier IK | 2 | 2 | 0 | 0 | simple |
| pe_bone_data_light.ffx | Bone Data | 2 | 2 | 0 | 0 | simple |
| pe_1d_connector.ffx | Connector | 3 | 3 | 0 | 0 | simple |
| pe_3dimensions_angle.ffx | Angle | 3 | 3 | 0 | 0 | simple |
| pe_3dimensions_scale.ffx | Scale | 3 | 3 | 0 | 0 | simple |
| pe_3dimensions.ffx | Point | 3 | 3 | 0 | 0 | simple |
| pe_digi_footRoll.ffx | Foot roll | 3 | 3 | 0 | 0 | simple |
| pe_path.ffx | Path Constraint | 3 | 3 | 0 | 0 | simple |
| pe_2d_connector.ffx | Connector | 4 | 4 | 0 | 0 | simple |
| pe_3d_connector.ffx | Connector | 4 | 4 | 0 | 0 | simple |
| pe_color_connector.ffx | Connector | 4 | 4 | 0 | 0 | simple |
| pe_color.ffx | Color | 4 | 4 | 0 | 0 | simple |
| pe_effector_map.ffx | Effector Map | 4 | 4 | 0 | 0 | simple |
| pe_footRoll.ffx | Foot roll | 4 | 4 | 0 | 0 | simple |
| pe_wheel.ffx | Wheel | 4 | 4 | 0 | 0 | simple |
| pe_1d_random.ffx | Random | 7 | 7 | 0 | 1 | simple |
| pe_effector.ffx | Effector | 7 | 7 | 0 | 1 | simple |
| pe_fin.ffx | Fin | 7 | 7 | 0 | 1 | simple |
| pe_audio_connector.ffx | Audio Connector settings | 8 | 8 | 0 | 1 | simple |
| pe_multi_random.ffx | Random | 8 | 8 | 0 | 1 | simple |
| pe_posPin.ffx | Pin | 2 | 2 | 0 | 0 | medium |
| pe_bone.ffx | Bone | 3 | 3 | 0 | 0 | medium |
| pe_pin.ffx | Pin | 3 | 3 | 0 | 0 | medium |
| pe_2d_random.ffx | Random | 7 | 7 | 0 | 1 | medium |
| pe_3d_random.ffx | Random | 7 | 7 | 0 | 1 | medium |
| pe_bezier_ik_curve.ffx | Bezier IK | 7 | 7 | 0 | 1 | medium |
| pe_bezier_ik_layer.ffx | Bezier IK | 7 | 7 | 0 | 1 | medium |
| pe_1d_wiggle.ffx | Wiggle | 9 | 9 | 0 | 1 | medium |
| pe_color_wiggle.ffx | Wiggle | 10 | 10 | 0 | 1 | medium |
| pe_looper.ffx | Looper | 10 | 10 | 0 | 2 | medium |
| pe_multi_wiggle.ffx | Wiggle | 10 | 10 | 0 | 1 | medium |
| pe_bone_envelop.ffx | Bone Envelop | 11 | 11 | 0 | 2 | medium |
| pe_controller.ffx | Controller | 13 | 13 | 0 | 2 | medium |
| pe_2d_wiggle.ffx | Wiggle | 15 | 15 | 0 | 3 | medium |
| pe_bone_data.ffx | Bone Data | 15 | 15 | 0 | 3 | medium |
| pe_paint_rig.ffx | Paint Rig | 15 | 15 | 0 | 3 | medium |
| pe_1layer_ik.ffx | IK | 18 | 18 | 0 | 4 | medium |
| pe_3d_wiggle.ffx | Wiggle | 19 | 19 | 0 | 4 | medium |
| pe_pathPin.ffx | Pin | 10 | 10 | 0 | 2 | hard |
| pe_1d_list.ffx | List | 23 | 23 | 0 | 6 | hard |
| pe_2d_list.ffx | List | 23 | 23 | 0 | 6 | hard |
| pe_3d_list.ffx | List | 23 | 23 | 0 | 6 | hard |
| pe_expose_transform.ffx | Expose Transform | 25 | 25 | 0 | 4 | hard |
| pe_color_list.ffx | List | 28 | 28 | 0 | 6 | hard |
| pe_interpolator.ffx | Interpolator | 34 | 34 | 0 | 6 | hard |
| pe_key_morph.ffx | Key Morph | 8 | 7 | 1 | 2 | hard |
| pe_fk.ffx | FK Overlap | 13 | 11 | 2 | 3 | hard |
| pe_1d_swink.ffx | Swink | 14 | 12 | 2 | 3 | hard |
| pe_2d_swink.ffx | 2D Swink | 14 | 12 | 2 | 3 | hard |
| pe_3d_swink.ffx | 3D Swink | 14 | 12 | 2 | 3 | hard |
| pe_bone_noodle.ffx | Bone Noodle | 16 | 14 | 2 | 4 | hard |
| pe_color_swink.ffx | Color Swink | 16 | 14 | 2 | 3 | hard |
| pe_motion_trail.ffx | Motion trail | 23 | 21 | 2 | 4 | hard |
| pe_wing.ffx | Wing | 29 | 27 | 2 | 7 | hard |
| pe_feather.ffx | Feather | 10 | 7 | 3 | 4 | hard |
| pe_key_morph_k.ffx | Key | 11 | 8 | 3 | 4 | hard |
| pe_orientation.ffx | Orientation constraint | 11 | 8 | 3 | 4 | hard |
| pe_position.ffx | Position constraint | 11 | 8 | 3 | 4 | hard |
| pe_controller_angle.ffx | Angle | 16 | 13 | 3 | 5 | hard |
| pe_controller_slider.ffx | Slider | 16 | 13 | 3 | 5 | hard |
| pe_parent.ffx | Parent constraint | 16 | 13 | 3 | 5 | hard |
| pe_controller_2dslider.ffx | Slider | 18 | 15 | 3 | 5 | hard |
| pe_camera_behaviour.ffx | Camera Behaviour | 32 | 29 | 3 | 8 | hard |
| pe_2layer_ik.ffx | IK | 72 | 68 | 4 | 14 | hard |
| pe_shoulder.ffx | Shoulder position | 14 | 8 | 6 | 6 | hard |
| pe_2d_camera.ffx | 2D Camera | 43 | 37 | 6 | 11 | hard |
| pe_xsheet.ffx | X-sheet | 19 | 11 | 8 | 8 | hard |
| pe_kleaner.ffx | Kleaner | 76 | 64 | 12 | 21 | hard |

Tier totals: 24 simple, 18 medium, 30 hard. 49 of 72 effects have zero UNMAPPED parameters.

## 4. Accessor contract for the engine patch

The shim replaces direct `layer.effect(peMatchName)` use in `RigForge.Controller.getEffectProp`
(44685-44714), `setSide` (45366-45383), `bake` (44721-44769) and the constraint/rig call sites
listed in `pseudo-access-points.md`.

```
resolve(layer, peMatchName, paramNameOrIndex) -> Property | null
create(layer, peMatchName) -> { created: Entry[], unmapped: Entry[], registry: Map }
```

### `resolve`

1. **Normalize.** Strip a trailing `-\d{4}` from `peMatchName`; look up the inventory entry by exact
   `effectMatchName` (case-sensitive; 72 unique entries).
2. **Resolve the parameter.** If `paramNameOrIndex` is a number it is the `NNNN` suffix of the
   parameter matchName (not an array offset). If it is a string, match `displayName`
   case-insensitively; on duplicates take the first.
3. **Compute the id** (`duik-ctrl-angle.0003` form, section 2).
4. **Registry lookup.** Read the `EC_CONTROLLER_MAP` marker from `layer` and return
   `effects.property(entry.effectIndex).property(entry.paramIndex)`. This is the authoritative path:
   it survives duplicate display names and effect renaming.
5. **Name fallback.** If the id is absent, try `layer.effect(<effect display name>)`; if exactly one
   effect has that name, return its parameter by `<P>` name, else index `1`.
6. **Real pseudo fallback.** If no native control exists and the host still supports the real
   pseudo-effect (`canAddProperty(peMatchName)` or `addProperty` does not throw), return
   `layer.effect(peMatchName).property(paramNameOrIndex)`.
7. Otherwise return `null`; callers treat that as "control absent" (do not throw from a getter).

Additional rules:

* Each native control effect holds one parameter at index `1` (Layer Control also has read-only
  `Layer Source` at index `2`), so `paramIndex` is normally `1`.
* Always use `setValue(...)`, never `.value = ...` (silently ignored on effect parameters).
* `layer.effect(name)` returns the first match when names are duplicated - another reason the
  registry is primary.
* `getEffectProp`'s existing chain (`CONTROLLER -> CONTROLLER_SLIDER -> CONTROLLER_2DSLIDER ->
  CONTROLLER_ANGLE`) maps to `pe_controller`, `pe_controller_slider`, `pe_controller_2dslider`,
  `pe_controller_angle` respectively; `setSide`'s literal `Pseudo/DUIK Ctrl v03` is
  `pe_controller`.

### `create`

1. Look up the inventory entry; throw `UnknownPseudoEffect` if absent.
2. `g = layer.property('ADBE Effect Parade')`.
3. Walk `entry.params` in order, skipping `master`:
   * `group`: push the label onto the prefix (flat; see section 1).
   * `text`: record `{id, status:'unmapped', label}` and create nothing.
   * otherwise `fx = g.addProperty(MAP[type])`, set `fx.name = unique(entry.effectDisplayName)`,
     set the parameter label when writable, and `setValue(convert(default))`.
     For `popup`, configure items with the `editDropdown` engine command (zero-based there,
     one-based in JSX). For `color`, divide the 0-255 channels by 255.
4. Append `{id, effectIndex: fx.propertyIndex, paramIndex: 1, effectName, paramName}` to the
   registry and write `EC_CONTROLLER_MAP` back to the layer marker.
5. Return the manifest. `create` must be idempotent: if the id already exists, return the existing
   entry instead of adding a second control.

Dependencies on EffectCraft: `PropertyGroup.addProperty`, `Layer.effect(name)`,
`PropertyGroup.property(name|index)`, `Property.matchName`, `Property.name` (effect rename),
`Property.setValue`, `Property.expression`, and `MarkerValue.getParameters/setParameters`
- the same AE-only surface already listed in `pseudo-access-points.md` section 5.

## 5. Top 10 pseudo-effects to port first

| # | .ffx | Why |
|---:|---|---|
| 1 | pe_quick_connector.ffx | Smallest possible case: 1 slider, no groups. Proves `create` -> registry -> `resolve` end to end. |
| 2 | pe_2dimensions.ffx | Two sliders; the canonical 2D vector controller used by many rigs. |
| 3 | pe_2dimensions_angle.ffx | Two angle parameters; first test of Angle Control with no hidden helpers. |
| 4 | pe_2dimensions_scale.ffx | Two sliders; validates scale semantics with the same shape as (2). |
| 5 | pe_3dimensions.ffx | Three sliders; exercises 3-value controllers and naming. |
| 6 | pe_3dimensions_angle.ffx | Three angles; pairs with (5) to cover the 3D angle path. |
| 7 | pe_3dimensions_scale.ffx | Three sliders; completes the 2D/3D primitive matrix. |
| 8 | pe_digi_footRoll.ffx | Three plain angles; a real rig behaviour with zero UNMAPPED and no hidden params. |
| 9 | pe_path.ffx | Slider + checkbox mix in only 3 params; first Checkbox Control. |
| 10 | pe_controller.ffx | 13 params, all mapped (2 groups, 2 colors, 1 point, 4 sliders, 1 checkbox, 1 angle, 2 hidden angles). It is the target of the `getEffectProp` / `setSide` patch, so porting it validates the accessor contract on the real Controller pseudo-effect. |

Items 1-9 are all `simple`; item 10 is `medium` but high value. Avoid starting with any effect
containing `text` parameters (23 of 72), since those are the only UNMAPPED type.
