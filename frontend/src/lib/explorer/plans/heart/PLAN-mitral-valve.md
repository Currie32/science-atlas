# The mitral valve

Owner, 28 December 2026: "Add to the top of the plan the mitral valve". Queue item `mitral-valve`. Written by the coordinator, 29 December 2026. Paths are relative to `src/lib/explorer/`.

## What it is and what it hangs in (decided here, as `docs/DECISIONS.md` leaves it to this plan)
- A **level of its own**, "The mitral valve" (id `mitralValve`): the ring, the two leaflets, the cords and the two papillary muscles, in the opened left side of the heart, about 8 cm in view, at true size (1 unit = 1 mm).
- It hangs on **`body`**, at the heart's true place, once a simple but real outer heart is drawn there (the heart's part of step 6e, taken forward as step 4). When the heart slice (`heart`) is built, the valve moves under it; its id and links stay.
- Until then it is `detached` (reached only by its link), as `body` was in 6c1.
- No disease layer (paused).

## Steps (one agent each)
1. **`mv-1`: the valve itself**, a pure generator `kit/heart/mitral.js` and a detached level that shows it, still, partly open. [Plan](mv-1-valve.md). Built in four rounds and merged on 29 December ([1b](mv-1b-close-up.md), [1c](mv-1c-relief.md), [1d](mv-1d-one-surface.md)); the camera stays 25 mm or more from it until `mv-5`.
2. **`mv-2`: what it sits in** ([plan](mv-2-opened-heart.md)): the opened left ventricle's wall with its meshwork of muscle ridges, the floor of the left atrium, the curtain to the aortic valve. The papillary muscles grow out of that wall. Built 30 December with its second round, [mv-2b](mv-2b-real-surfaces.md).
3. **`mv-3`: the beat** ([plan](mv-3-beat.md), in two steps): opening and closing with the pressures, the papillary muscles tightening as the ventricle does, the ring changing size (Henry 2022); four steps, labels, cards.
4. **`mv-4`: the outer heart in the body**, at its place in the chest (6e's rules: sourced size and position, nothing pokes through the skin), with the way down to the valve; the level stops being detached.
5. **`mv-5`: closer**: the camera's reach back to a few millimetres (what shows there: "Still not right" in [mv-1d](mv-1d-one-surface.md)), the leaflet's layers at its cut edge, collagen in the cords.

## Numbers checked (29 December 2026)
Living adults win over fixed hearts where both exist (the visitor sees a living heart; formalin shrinks tissue). Our body is a man, so the men's means are used.

| What | Value | Source |
|---|---|---|
| Ring, front to back / side to side | 34 ± 4 / 38 mm (in the paper the SD of the second is misprinted) | Henry 2022, 378 men, 3D echo |
| Ring, length round / height of the saddle | 122 ± 14 / 8.9 ± 2.4 mm | Henry 2022 |
| Ring, bend between its front and back halves | 141 ± 17 degrees | Henry 2022 |
| Leaflet length, anterior / posterior (middle) | 27 ± 3 / 16 ± 4 mm | Henry 2022 |
| Leaflet area, anterior / posterior | 7.3 ± 1.8 / 6.4 ± 1.8 cm² | Henry 2022 |
| Closed: depth of the meeting line under the ring | 10.1 ± 2.8 mm | Henry 2022 |
| Leaflet thickness, ages 20 to 59, anterior / posterior | 1.60 / 1.13 mm (the abstract does not say if at the closing edge; the closing edge is thicker than the clear zone) | Sahasakul 1988, abstract only |
| Distance between the two fibrous corners of the ring | 25.2 ± 3.5 mm | Barry 2023, 31 fixed hearts |
| Cords, length: A1, A2, A3 / P1, P2, P3 / front, back commissure | 17.5, 19.4, 17.6 / 13.3, 14.5, 13.3 / 13.2, 15.0 mm | Barry 2023 |
| Main cords, count | A 3.0, 3.4, 3.0; P 2.8, 3.6, 3.2 | Barry 2023 |
| Cords from the anterolateral / posteromedial muscle | 11.7 ± 2.2 / 9.6 ± 2.0 | Barry 2023 |
| Papillary muscles, length; heads | 30.9 ± 7.2 and 30.0 ± 8.8 mm; 1.7 and 1.5 | Barry 2023 |
| Muscle head to ring | 21.9 ± 7.3 and 21.0 ± 5.4 mm | Barry 2023 |
| Cord diameter, marginal / basal / strut | 0.57 / 0.78 / 1.27 mm | Zuo 2016, table C (its table A has shifted labels) |
| Kinds of cord and where they go | commissural, rough zone (each splits in about three before the leaflet), two strut cords, basal (posterior leaflet only) | Lam 1970 |
| Zones of the leaflets | anterior rough and clear; posterior rough, clear and basal; posterior has three scallops | Ranganathan 1970 |

They fit together: with the meeting line 10 mm under the ring, the muscle heads 22 mm under it and about 12 mm to each side, a cord to the middle of the anterior edge is 15 to 20 mm.

Crossref-verified on 29 December: 10.1016/j.echo.2022.02.010 (Henry, 35:738-751.e1), 10.1016/0002-9149(88)90971-x (Sahasakul, 62:424-430), 10.1161/01.cir.41.3.449 (Lam, 41:449-458), 10.1161/01.cir.41.3.459 (Ranganathan, 41:459-467), 10.1016/j.jmbbm.2016.05.034 (Zuo, 62:607-618). Still to verify: Barry 2023, 10.1186/s13019-023-02232-2 (Crossref did not answer for it; read as PMC10105398). Full texts read: Henry (PMC10257802), Barry, Zuo (PMC5058331); the other three as abstracts or summaries only.

## Realism
Compare against photographs of an opened human left ventricle and of the valve seen from the atrium. It must show: ivory, slightly see-through leaflets with a thicker, bumpy edge; an uneven edge, deep clefts between the scallops; cords that are cream-white, glistening, of many thicknesses, branching like roots and never evenly spaced; blunt, ridged, red-brown muscles with several heads, their tips whitening where the cords leave.
