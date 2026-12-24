# The body realism loop: archive

Moved out of [realism-loop.md](realism-loop.md) on 20 Dec 2026 so each run reads less. Reference only: the live plan, the known faults and the newest review are in realism-loop.md.

## Superseded known-fault entries (moved 20 Dec 2026)
- **Feet and ankles, before 6s13** (after 6s5b, merged 15 Dec, `body.96b9e6dc8b`): the ring round the lower leg is fixed (it was the foot's far bound, a step at y 13.5), the top view and toes read as a foot. Still: from the outside the foot is long and a little wedge-like with a near-vertical heel back; no relief over the instep (tendons, metatarsal heads) or the lateral wall (5th metatarsal base, peroneal groove); nails almost invisible (a 0.09 cm plate on the 0.25 cm grid, one skin colour); the Achilles and its hollows faint, so the back of the ankle is a smooth column; the lower leg a near-straight pipe (no calf-to-ankle shape).
- **Torso** (after 6s4): relief faint under the see-through skin; mild V taper (the waist figure is larger than the chest figure; check the ANSUR definitions); the rectus pads stacked steps in profile (`sideclose`; lowering the belly-band relief `h` 0.22 to 0.25 in `TORSO_RELIEF` would also soften the front's definition: a judgement for a review); "a small step at one hip" not found by 6s11's scan (y 78 to 108, z 0 to 17; the body is symmetric, so it may be a render effect).
- **Hands, before 6s14** (after 6s5): no palm creases; the finger creases read as dark scratches; the nails are flat plates; the fingertips faceted at the 0.25 cm grid.
- **Not yet reviewed closely**: shoulders and deltoids, upper arms (biceps, triceps), elbows, forearms, thighs (quadriceps, inner thigh), knees (kneecap and its hollows), calves, buttocks from the side, the genital region (keep it anatomically plain and modest, as an anatomy atlas does).

## Older reviews (newest first)
### 22 Dec 2026, review 7, evening scheduled run (`main` at `1bd3be1`, after 6s34 to 6s39)
Shots: `.claude/worktrees/checks/shots/r8/` (63 views, `r-` see-through and `s-` solid), region grids in `grid-r/` and `grid-s/`, 20 reference compares in `ref/`, the brain and hippocampus levels in `brain/` and `hip/` (git-ignored). Judged closely: the whole body, the head and face, the brain level; the other region grids were made but not opened (no step touched those regions since review 5).
1. A. **The hippocampus at the brain level** (`brain` step 1; `profile`): a glossy red tube about 2.6 times too long (x -2.1 to 4.1; the subcortical atlas has -0.95 to 2.0), running up into the parietal lobe, inside a see-through temporal lobe with square edges, beside a teal ellipsoid. A person notices at the default view. → **6s40**.
2. A. **The chest is too small round**: from the front the trunk is widest at the waist and hips and the arms hang off a narrow chest (`refFront`, `refBack`; against `maalin-2020` f4front, whose chest is as wide as the hips). Measured on our field (a tape round the convex outline): chest at the nipples 96.2 cm, at y 122 94.5, waist at the navel 97.4. The surveyed chest **breadth** (28.94) and **depth** (25.38) cannot be the skin's whole width: even an ellipse 28.9 by 25.4 is 85 cm round. Two surveys show the same: young Swiss men (PMC5345820, 123 men, scans) have a chest girth of 97.6 with a waist of 81.4 and buttocks of 97.2; Iranian military men (PMC7767597) have a chest girth of 93.6 with a waist of 83.8. The survey's own chest circumference settles it, but its site is blocked from the cloud (question `survey-host`). Then: one step that builds the chest to the circumference, the breadth figure read by its definition, the flank tests of 6s16 redone.
3. B. **The face flat in profile** (`profile`; `marcolin-2026` f11a): the cheek beside the nose as far forward as the lip; the eye only a sliver at the very front of the face, where the reference's lids sit well behind the root of the nose. The upper jaw → **6s41**; the eyes' depth needs a sourced figure first (the cornea or the outer eye corner against the nasion).
4. B. **The brainstem a bent tube** (`brain` step 1, `profile`): no pons, half as wide as the atlas's. → **6s42** (planned, the figures in its plan).
5. C. **The face blotchy in the solid look** (`face`, `face3q`, `profile`): in 6s41, to find the cause first.
6. C. **The head from behind** (`headback`): the sides near vertical into the neck, the ears standing out like handles.
Not worse than before: the whole body's outline from the side, the dome and the occiput (better than review 6).
What became of it (23 Dec): fault 2 → **6s43** (the figures came from a paper that quotes the survey, `hsiao-2023`; the survey's own site is still blocked); fault 3, the eyes → **6s45** (`jayaratne-2014`); the brain's folds → **6s44**.

### 21 Dec 2026, review 6, morning scheduled run (body package of `78f0257`, after 6s32 and 6s29)
Shots: `.claude/worktrees/checks/shots/r7/` (30 views, `r-` see-through and `s-` solid with the brain hidden), region grids in `grid/`, reference compares in `ref/` (19 of 20 references; git-ignored). The `side` view came out blank in one look (retaken twice); `refSide` covers it. Judged from the head, whole-body and hand grids and the head and whole-body compares; the other regions were not reopened (no body step touched them since review 5).
1. B. **The vault a box and the back of the head a wall into the neck** (`profile`, `profiler`, `headback`, `refSide`; against `marcolin-2026` f11a, f11c): the top flat with a corner over the back; from behind the ear down to the shoulders one near-vertical line, no occiput standing out over a nape; the forehead nearly vertical. Seen in profile at the default view's distance. → **6s35** (`6s35-head-profile.md`).
2. B. **The nose small and flat in profile** (`profile`, `profiler`; `marcolin-2026` f11a, f11c): ours barely stands off the face; the reference's has a long bridge and a clear tip well forward of the lips. Up close and in profile. For the face step after 6s35.
3. C. **The face blotchy in the solid look** (`face`, `face3q`, `temple`): dark patches round the eyes and over the cheeks, a darker band from the brow's end to the temple. Up close.
4. C. **The belly and buttocks in profile** less full than the average man's (`refSide`; `maalin-2020` f4side): the surveyed sizes are kept, so this is the shape of the front and back of the trunk at the waist and hips, not their size; check against the circumferences before changing anything.
5. C. **The fingers** (after 6s29): staggered and jointed now; still the nail rims and tips hot in the scan (`handtips`, heat), the knuckle bumps a little regular, the clefts narrow slits against `black-2013` f4a.
6. C. **The crown's outline** a little polygonal from behind after 6s32's coarser simplifying of the rest (`headback`, close): in 6s35's plan (a vault tier if needed).
Not worse than before: the whole body from all eight sides, the hands, the ears (6s32's simplifying made them a little smoother).

### 18 Dec 2026, review 4, third scheduled run (body `body.d241f914c1`, after 6s16 to 6s21)
Shots: `.claude/worktrees/checks/shots/r5/r-<view>.png` (all 105 views of `shoot-body.mjs`, see-through) and `s-<view>.png` (37 views, solid with the brain hidden), looked at in region montages (`m/`; git-ignored). `r-chest3q` came out blank (a shot flake: the same view was fine in the short check; take it again). Ranked faults:
1. D. **No V from the armpits to the waist from behind** (`back`, `backclose`, `backrakeup`): as before; the owner question `body-build`.
2. D. **The front of the abdomen** (`front`, `abdomen`, `chest`, `side3q`, solid views): the rectus a narrow column of small lumps (the pads only z 0.8 to 3.2) with two hard, near-straight lines down to the groin (the panel's outer edge and 6s20's outer strip side by side, running to the pubis); a lump at the front of each hip above the groin. → **6s22**.
3. C. **The face in the solid view** (`s-face`): the eyes torn, jagged hollows, the mouth and cheeks faceted; soft and acceptable through the see-through skin (`face`, `face3q`, `profile`).
4. C. The slot under the crotch still a slit over its top 8 cm (`crotchup`, `s-crotchup`; known after 6s21).
5. C. Facets on the back of the hand (`handback`, `s-handback`) and the toes blocky (`s-toeclose`, `s-footside3q`): known.
6. C. The olecranon a soft knob (`elbowback`, `bellyprofile`) and the knee's soft lines (`kneefront`): known.
Not worse than before: the shoulders after 6s19, the profile after 6s20, the legs and the inner knee after 6s21, the back, the head through the skin.

### 18 Dec 2026, short check, second scheduled run (body `body.d54c781d77`, after 6s16, 6s17 and 6s18)
Shots: `.claude/worktrees/checks/shots/r4/r-<view>.png` (10 views: `front`, `back`, `backrakeup`, `chest`, `chest3q`, `shoulder`, `sideclose`, `crotchup`, `kneeinner`, `handback`; git-ignored). Review 3's list still stands, re-ranked:
1. D. **No V from the armpits to the waist from behind** (`back`, `backrakeup`): the trunk reads as a box, as wide at the waist as under the arms. The cause is the figures: the ANSUR II mean waist (32.64 at the navel) is wider than the mean chest (28.94 at the nipples). An owner decision: question `body-build` in `tracker.json`.
2. C. **The front of the shoulder** a round ball over the chest (`chest`, `chest3q`, `shoulder`): a groove 1.3 cm deep at z 17 inside a knob at z 21 (y 138). → **6s19**.
3. C. **The front in profile** (`sideclose`): the pectoral's lower edge a shelf (the front drops 0.8 cm between y 124 and 123), and the belly at y 109 to 116 stands as far forward as the chest (14.5 against 14.7) with notches at the tendinous intersections (0.3 cm at y 112, 0.2 at y 108). Next profile step.
4. C. The thigh gap a slit (`crotchup`), a notch on the inner knee (`kneeinner`), facets on the back of the hand (`handback`): as in review 3.

### 18 Dec 2026, review 3, scheduled run (body `body.a4625b5472`, after 6s13, 6s14 and 6s15)
Shots: `.claude/worktrees/checks/shots/review-1218/r-<view>.png` (94 views, 1100x820, see-through; git-ignored), looked at in region montages (`m/`). Ranked faults (D = default view, C = up close, X = close-up):
1. D. **The flanks are lumpy**: from behind the trunk's outline runs straight down from the armpit, bulges over the lower ribs (y 113 to 120), has a sharp notch at y 108 to 110 and bulges again at the navel's height before the hip, like soft love handles with a kink (`back`, `backrakeup`, `backclose`); from the side-back the notch is a hard kink in the silhouette with a bump under it (`elbowback`, `elbowinnerb`, `armback`, `hips`); from the front a corner where the flank meets the crest (`abdomen`). No V from the armpit to the waist. → **6s16**.
2. C. **The toes** are separate short pegs with gaps between them from the front and above, the big toe a blunt stub (`footfront`, `foottop`, `toeclose`); worse than "a little pegged". Next foot step.
3. C. **A V-shaped scratch on the back of each elbow** (`elbowback`, `elbowinner`, `backclose`): the ulnar furrow's end, more visible than "faint".
4. C. **Front of the deltoid** still a proud round knob over the chest (`chest`, `chest3q`, `shoulder`).
5. C. **The back of the hand** faceted (`handback`; known, the skin simplifier).
6. C. **Rectus pads** stacked in profile (`sideclose`; known); the thigh gap a narrow slit (`crotchup`; known).
7. C. A small notch on the inner side of the knee (`kneeinner`).
Not worse than before: the head and face (known faults), the legs, the hips after 6s15.

### 15 Dec 2026, scheduled run 2 (body `body.9697109538`, after 6s10 and 6s11)
Shots: `.claude/worktrees/checks/shots/review-1215b/r-<view>.png` (87 views, 1100x820, see-through; git-ignored). Looked at in six montages (whole, head, trunk, arms, legs, feet). Ranked faults (D = default view, C = up close, X = close-up):
1. D. **The lower back has a slot**: the erector muscles are two flat raised bars with hard edges that start and stop abruptly, a U-shaped rim either side of the spine (`back`, `backclose`, `backlow`, `back3q`); the latissimus a plateau with a rim (`back3ql`). → **6s12**.
2. C. **Feet**: long flat wedges with a near-vertical heel (`footouter`, `ownerside`); from the front the toes are a row of separate small pegs on a broad flat plate (`footfront`); from behind the heel is a blocky slab and the far foot shows as a pointed wedge (`footback`, `heelclose`); a hard horizontal line where the leg meets the foot at the ankle top (`foottop`, `footfront`, `ankleouter`). Next foot step (6s13), not yet planned.
3. C. **Hands**: fingers splayed and sausage-like, hooked like a claw at rest (`hand`, `handback`, `handpalm`); a dark speck on a fingertip (`hand`). Not yet a step.
4. C. **Head**: still a little large and bulb-like over the neck from the front and back (`face`, `headback`; known); the eyes low in contrast. Known, waiting for a covering source.
5. C. **Front of the deltoid** a proud round knob over the chest (`chest`, `chest3q`; 6s10's notes).
6. C. **Rectus pads** as stacked steps in profile (`sideclose`; known).
7. C. **Thigh gap** a narrow slit at the top (`crotchup`; 6s11's notes); thighs plain from the front.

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

## Review 5 (moved 21 Dec 2026)
### 19 Dec 2026, review 5, second scheduled run of the day (body `body.1e53dc6abc`, after 6s25 and 6s26)
Shots: `.claude/worktrees/checks/shots/r6/r-<view>.png` (all 115 views, see-through) and `s-<view>.png` (39 views, solid with the brain hidden), region montages in `m/` (git-ignored). Caution for the solid shots: `HIDEBRAIN` hides the brain but not its glow, so the dome is lit orange from inside and the face looks darker than the forehead by contrast, with an edge above the brows (`s-face`, `s-face3qr`, `s-headback`); that is the shot, not the skin's colour (the see-through `r-face` has no such edge). Ranked faults:
1. D. **The face** (`s-face`, `s-profile`, `s-face3q`, `r-face3q`): the lower lip and chin pads, the face narrow under the dome, the jaw's lower edge a ledge in profile and three-quarter (a step from the chin back to the angle, the lower face block-like): 6s27 is building on the first two; the jaw ledge is for the step after it.
2. C. **The Adam's apple** a round knob standing out at the front of the neck (`s-face`, `s-neckbase`, `r-neckbase`, `s-profile`): it reads as a lump low on the neck in these shots (its centre is at stature - 27.1 cm, 3.5 cm under the menton and 4.6 above the notch, so the look may be the camera's angle; measure from the side first). A real one is a soft V-shaped ridge that runs into the neck, plainer in an average man.
3. C. **The fingers** equal parallel tubes from the back (`s-handback`, `r-handback`): the middle three nearly the same length, no knuckle bumps, no taper at the joints; the palm side fingers sausage-like (`s-handpalm`).
4. C. **The toes** a row of round beads from the front (`s-footinner`, `r-footinner`), the heel's back faceted (`s-heelclose`): known.
5. C. The upper arm from the side a lumpy outline (`s-armside`), the slot under the crotch a slit (`r-crotchup`): known.
Not worse than before: the trunk front and back, the hips, the legs, the shoulders; the eyes read as eyes from every face view.
