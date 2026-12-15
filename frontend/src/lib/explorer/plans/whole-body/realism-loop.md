# The body realism loop (standing plan)

The owner (15 Dec 2026, chat): "Update the plan and handoff to continue trying to make the body look realistic" (`docs/DECISIONS.md`, 2026-12-15). Earlier (14 Dec): "The body still isn't very realistic ... You should verify work more before calling it done." So making `#body` look like a real adult man is ongoing work, not a list of steps that ends. It runs before the chest organs (6e) and keeps running until a review finds nothing a person would call unrealistic from any direction.

## How each coordinator run uses this plan
1. **Finish the queued body steps first**, in queue order: 6s5b feet and ankles, 6s6 head, 6s7 face. Their plans have the details.
2. **When none is queued (or a run has time for one more step), do a whole-body review** (coordinator, about 20 minutes):
   - Shoot `#body` from `main` with `frontend/scripts/shoot-body.mjs`, all views. Add views to its table so that every region is seen from at least three sides: head and face, neck, shoulders, upper arm, elbow, forearm, wrist and hand, chest, belly, back, hips and buttocks, thigh, knee, calf, ankle and foot. Also take the whole body from the front, back, both sides and the four three-quarter views, and the default view.
   - Look at every shot yourself. Compare each region with the surface anatomy of a lean adult man (atlas photos and drawings, from memory of real anatomy; no image is copied into the repo).
   - Write the dated findings at the top of the "Review log" below: each fault in one line, the region, the shot it shows in, how bad it is (a person would notice at the default view / up close / only in a close-up). Commit the plan.
3. **Turn the worst one to three faults into small steps**: one plan each, `plans/whole-body/6s<n>-<region>.md` (next free number after 6s7: 6s8, 6s9, ...), the same form as `6s4-torso.md` (what is wrong, what to build, files, acceptance with before/after shots from at least six directions and one line per shot of what still looks wrong, numbers checked, rules). Add each to `tracker.json` `queue` before `p6-e`, then run them as usual.
4. **Review rule for every body step**: look at the shots yourself before merging; send the worker back while it still looks wrong (twice at most in one run, then merge it if it is better than what is live and say what is still wrong, or leave it on its branch). A merged improvement is not "done": its remaining faults go into the review log.

## Rules for every realism step
- Realistic from the first build (`docs/REALISM.md`); own geometry; true size (`docs/SCALES.md`); figures from ANSUR II (`figures/body.json`) or a Crossref-checked source; proportions with no source are marked "shape" in the code.
- One skin mesh: body steps that change `kit/body.js` or `levels/body/skin.js` run one at a time.
- **The skin stays see-through** (owner, 15 Dec: "Keep the skin see through"), with the brain and cord visible inside. Steps may tune its tone, rim and the light so the body's form reads better, but never make it solid or hide what is inside. The body's shape must read through form, silhouette and shading, not by an opaque skin.
- Package size: body data under 400 KB; skin triangles under the test's limit (raise the limit only with a reason in the plan).

## Known faults (seed list from the 14 to 15 Dec reviews; update as steps merge)
- **Feet and ankles** (after 6s5b, merged 15 Dec, `body.96b9e6dc8b`): the ring round the lower leg is fixed (it was the foot's far bound, a step at y 13.5), the top view and toes read as a foot. Still: from the outside the foot is long and a little wedge-like with a near-vertical heel back; no relief over the instep (tendons, metatarsal heads) or the lateral wall (5th metatarsal base, peroneal groove); nails almost invisible (a 0.09 cm plate on the 0.25 cm grid, one skin colour); the Achilles and its hollows faint, so the back of the ankle is a smooth column; the lower leg a near-straight pipe (no calf-to-ankle shape).
- **Head** (after 6s6, merged 15 Dec, `body.a55683c99f`): the brain is a measured adult man's (Xiang 2019, 13.71 cm wide) at both levels; the skull and scalp are built outward from it with sourced coverings (about 1.5 cm a side) and rounded; no loaf, no nape seam. Still: the dome is 16.7 cm wide against ANSUR's 15.43 (the sourced coverings and ANSUR disagree; no euryon covering source found), so it is a little bulb-like over the face from the front and back; no temporal fullness (temporalis unsourced); the head looks large over a thin neck (ratio about 1.3, ANSUR 1.22); a tiny dark notch at the top back of the dome in `profile` (not traced); the CSF layer (2 mm) is a modelling figure, not a measurement.
- **Face** (6s7): a blob with a nose bump in profile; no eyes or lids, no mouth; the chin melts into the neck.
- **Neck**: long and thick from the side; no line under the jaw (6s7 checks it).
- **Torso** (after 6s4): relief faint under the see-through skin; mild V taper (the waist figure is larger than the chest figure; check the ANSUR definitions); a faint line at the neck base; a small step at one hip.
- **Arms** (after 6s8, merged 15 Dec, `body.14b3616acc`): read as arms from the front, back and inner side (biceps, triceps, olecranon, forearm masses, flat wrist; wrist ticks gone). Still: from the side the upper arm is near-uniform in depth (biceps and triceps only mild swells); the deltoid is one smooth cap (heads and V insertion not visible); a faint short scratch where the ulnar furrow ends about 6 cm below the olecranon; a few flipped triangles (normals against the field, about 5 in the upper body, also on main before 6s8) show as tiny dark specks at the shoulder top (`nape`, `shoulderback`) and below the elbow (`elbowinnerb`); not fixed by `ERROR` or grid shift, cause not found (maybe `orient()` in `skin.js`).
- **Hands** (after 6s5): no palm creases; the finger creases read as dark scratches; the nails are flat plates; the fingertips faceted at the 0.25 cm grid.
- **Not yet reviewed closely**: shoulders and deltoids, upper arms (biceps, triceps), elbows, forearms, thighs (quadriceps, inner thigh), knees (kneecap and its hollows), calves, buttocks from the side, the genital region (keep it anatomically plain and modest, as an anatomy atlas does).
- **The look of the skin**: one flat orange-pink tone with a soft light, so 0.5 to 1.5 cm of relief barely shows. Real skin varies in tone (redder at the knuckles, knees, elbows, face; paler on the inner arm) and shows form under a key light. The skin stays see-through (owner, 15 Dec); tone and light may still be tuned within that.

## Review log
(Newest first. Each entry: date, run, the shots folder, the ranked faults, the steps made from them.)

### 15 Dec 2026, scheduled run (body `body.96b9e6dc8b`, after 6s5b)
Shots: `.claude/worktrees/checks/shots/review-1215/r-<view>.png` (56 views, 1100x820, `detail: low`; git-ignored). New review views in `shoot-body.mjs`: `sider`, `front3qr`, `back3ql`, `headback`, `headtop`, `shoulder*`, `arm*`, `thigh*`, `hips`, `knee*`, `calf*`. Ranked faults (D = seen at the default view, C = up close, X = only in a close-up):
1. D. **Arms are round pipes** from shoulder to wrist: no deltoid cap, biceps, triceps, elbow or forearm shape (`front`, `back`, `armfront`, `armside`, `armback`). → **6s8**.
2. D. **Legs are tubes**: conical thigh, a hard kink at the knee with no kneecap, a straight-pipe lower leg with no calf belly (`thighfront`, `kneefront`, `kneeside`, `kneeback`, `calfside`, `calfback`). → **6s9**.
3. D. **Head and face** (loaf cranium, blob face): 6s6 and 6s7, waiting on question `head-sources`.
4. D. **A hard line across the shoulders** over the collarbones and round the top of the back, like a seam (`front`, `chest`, `shoulder`, `neckbase`, `axilla`). → **6s10**.
5. C. **Shoulder blades are rectangular raised plates** with a rim (`backclose`, `back`, `shoulderback`). → **6s10**.
6. C. **The navel is a raised knob**, not a hollow (`abdomen`, `thighfront`). → 6s10 if small.
7. C. A faint mottled band across the lower legs (`kneefront`, `calfside`, `calfback`). → 6s9 investigates.
8. X. Small dark tick marks at the wrists (`backlow`, `thighfront`, `armback`). → 6s8.
9. C. In profile the abdomen's rectus pads stand out as stacked steps (`sideclose`). Not yet a step.
10. C. Thumb short and stubby from the back; finger creases dark; fingertips faceted (`handback`, `handpalm`, `handtips`). Not yet a step.
11. C. The spinal cord shows as a dark line through the chest from the front (inside the see-through skin; `front`, `chest`). The owner keeps the skin see-through; a deeper or softer cord colour could be tuned. Not yet a step.
