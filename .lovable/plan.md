# Readability Pass — Product-Reveal Rebalance

**Preserved unchanged:** scroll timeline, single `<Canvas>`, `CameraRig` easing/choreography, 5 acts / 20 beats order, `Stage` lighting + atmosphere, transition logic, and `ParticleProtagonist` as a continuous presence across the entire experience.

**What changes:** each scene gains a real, recognizable hero object rendered as proper 3D or premium HTML. The protagonist particle system is retuned to *wrap, emerge from, and dissolve into* those objects instead of standing in for them. Attractor targets for scenes with a hero object become **surface shells** around that object, so particles hug it rather than replace it.

---

## 1. New file structure (additive only)

```text
src/components/three/
  ParticleProtagonist.tsx        (kept, minor: opacity + size envelope per beat)
  attractors.ts                  (kept; new "shell" attractors added)
  hero/                          (NEW — real objects, one file per scene)
    Phone.tsx                    Scenes 2 (phoneRise, phoneDock, floorPlan)
    FloorPlan.tsx                Scene 3 (floorPlan, phoneScan, featureDetect)
    ScanBeam.tsx                 Scene 3 beam from Phone → FloorPlan
    FeaturePoints.tsx            Scene 3→4 bridge: persistent detected points
    NeuralNet.tsx                Scene 4 (nnGenerate, nnToTwin) — built FROM FeaturePoints
    Building.tsx                 Scene 5 (buildingReveal): walls extrude from FloorPlan lines
    People.tsx                   Scene 5 (peopleWalk): stylized figures on paths
    CameraFeeds.tsx              Scenes 7–8: multi-view frustums + feed planes
    LockOn.tsx                   Scene 9 (locateTarget): amber reticle (kept as-is visually)
  HeroDirector.tsx               (NEW) mounts/fades hero objects by beat range
src/components/overlay/          (NEW — premium HTML surfaces, split from Overlay.tsx)
  SearchSurface.tsx              Scene 6 upgrade
  ReasoningPipeline.tsx          Scene 7 staged pipeline
  ReidBoard.tsx                  Scene 8 multi-cam + match confirmation
  ResultPanel.tsx                Scene 10 result hierarchy
```

`Overlay.tsx` keeps beat routing and simply mounts the new overlay components. `Scene3D.tsx` mounts `<HeroDirector />` alongside `<ParticleProtagonist />` — the protagonist stays exactly where it is in the tree.

## 2. Hero object per scene

Every hero object mounts once, is toggled visible only inside its beat range with a short fade-in/out (opacity + micro-scale, ~250 ms), and stays in world space that matches the existing camera choreography — no camera changes.

- **Scene 2 — Phone (`phoneRise`, `phoneDock`, `floorPlan`):** Procedural premium smartphone built from `RoundedBox` (chassis), inset screen plane with subtle emissive UI, camera bump, hairline bezel. Rises + rotates on its established path. Solid and lit throughout. Particles emit from its silhouette and trail behind during motion.
- **Scene 3 — Floor plan (`phoneScan`, `featureDetect`):** A real blueprint plane. Walls, rooms, doors, and furniture icons drawn to an offscreen canvas texture (crisp lines, blueprint palette) mapped onto a `PlaneGeometry`. Room labels included. `ScanBeam` is a thin volumetric cone anchored to the Phone's top edge, sweeping across the plane; the intersection line glows.
- **Feature points:** deterministic point set placed on wall corners, wall/wall intersections, and door openings of the same blueprint. They light up sequentially as the scan crosses them. This exact point set is exported and reused by `NeuralNet` and `Building`.
- **Scene 4 — Neural net (`nnGenerate`, `nnToTwin`):** Nodes initialize at the feature-point positions, then multiply outward and connect with animated edges. No reset to generic cloud — the first frame of this scene must be visually continuous with the last frame of Scene 3.
- **Scene 5 — Building (`buildingReveal`):** Walls extrude upward directly from the blueprint's wall lines (same geometry source as `FloorPlan`), floors extrude as slabs, room lights turn on sequentially, low-poly furniture pops into rooms. All timed to the beat's local progress.
- **Scene 5 — People (`peopleWalk`):** ~8 stylized capsule figures with head + body silhouettes walking along precomputed spline paths through corridors.
- **Scenes 7–8 — Camera feeds:** 3–4 camera frustums placed around the building with attached feed planes showing a stylized figure. During `reid`, a highlight ring travels between feeds to signify identity handoff, ending with a check-mark lock on one feed.
- **Scene 9 — Lock-on:** kept exactly as designed (amber reticle over the located figure).

## 3. Particle protagonist retuning

Same system, same file, same continuous presence. Only the target attractors and per-beat envelope change:

- New attractors in `attractors.ts` are **surface shells** sampled from the corresponding hero geometry: `phoneShell`, `blueprintDust`, `featurePoints` (real coords), `wallShell`, `roomVolume`, `feedFrustumEdges`. Existing generic attractors (`phone`, `voxels`, `motes`, …) are remapped to these shells so nothing else needs to change.
- Per-beat opacity + size envelope table so particles recede (opacity ~0.35, size −30 %) whenever a hero object is on-screen, and swell back (opacity 1, size baseline) during pure transition beats (`nnGenerate`, `scrollBridge`, `vectorSearch`). Envelope read in `useFrame`, no new state.
- Color mood, turbulence, and morph mechanics untouched.

## 4. Overlay upgrades (Scenes 6, 7, 8, 10)

Same routing in `Overlay.tsx`, same fade-in choreography, richer surfaces:

- **SearchSurface:** framed glass container, hairline stroke, soft outer glow, left AI mark, prompt label, animated caret, right-side ⌘K chip and submit affordance. Consistent with existing tokens (`border-foreground/15`, `bg-background/40`, `backdrop-blur-xl`).
- **ReasoningPipeline:** horizontal 5-stage stepper (Natural Language → Understanding → Searching → Re-ID → Target Found). Active stage highlighted; completed stages checked; connector line fills between stages driven by beat-local progress. One clear visual beat per stage.
- **ReidBoard:** 3 camera tiles with the same subject, an animated identity thread linking them, per-tile similarity bar, and an explicit "MATCH CONFIRMED" state on the winning tile.
- **ResultPanel:** hierarchy — headline "Person Found", then Location · Camera · Timestamp · Confidence · Trajectory (mini sparkline), consistent typography and spacing with the rest of the site.

## 5. Wiring

- `HeroDirector` subscribes to `globalProgress` the same way `ParticleProtagonist` does, computes each hero object's local progress from its owning beat range, and passes it down as a prop. No re-renders on scroll — visibility and transforms mutate refs inside `useFrame`.
- Hero objects mount lazily via `React.lazy` grouped by act, matching the existing lazy strategy.
- No changes to `CameraRig`, `Stage`, `useScrollProgress`, `timeline.ts` beat ranges, or `Experience.tsx` scroll spacer.

## 6. Acceptance check (2–3 second recognition)

For each scene, a first-time viewer landing mid-beat should be able to name what they see: "a phone", "a floor plan being scanned", "detected corners becoming a network", "a building rising from the plan with people walking", "a search bar", "a reasoning pipeline", "the same person across cameras", "the located result". Verified via Playwright screenshots at the midpoint of each beat after implementation.

## 7. Out of scope

No changes to: timeline durations, act count, camera moves, post-processing stack, fog/bloom values, transition boundaries, `ParticleProtagonist` core simulation, or `Experience`/scroll rig.
