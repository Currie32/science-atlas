# Step 6s60: the elbow from behind (body level)

Planned by the coordinator, 1 January 2027, from whole-body review 10 ([realism-loop.md](realism-loop.md), fault 4), for after 6s59. A small skin step: shape only.

## What is wrong now
Behind the elbow the olecranon is a button stuck on a tube: the skin steps out 1.0 cm within 2 cm of the arm's length and is back 2 cm lower. It shows as two pale spots from behind at whole-body distance (`back`, `backlow`, `elbowback`, `elbowclose`). Above it a hooked ridge; in front the fossa is faint (known fault "Arms, outline").

## What a real one looks like (straight, hanging arm)
The tip of the olecranon lies about level with the two epicondyles, nearer the inner one. It is the lower end of the flat triceps tendon and the upper end of the ulna's edge, so it has a slope above and a long soft ridge below, never a rim all round. On its inner side lies the groove of the ulnar nerve, on its outer side a shallow dimple over the radius's head. Loose skin over it makes one or two soft cross folds.

## Numbers checked
| What | Value | Source |
|---|---|---|
| Width over the two epicondyles | 7.18 ± 1.07 cm by hand (mixed group) | 10.3390/bioengineering12070717, read as PMC12292516; use a men's figure if one is found |
| Olecranon now | `kit/body/arm.js`, the solid "the olecranon": half sizes 1.6, 1.8, 1.9, blend 0.7, 0.8 cm below the elbow's centre | |
| How far it stands out, straight arm | no source found: our estimate, at most 0.5 cm over the line from the tendon to the ulna's edge | |

Measure at the start: our width over the epicondyles, and the outline behind the elbow every 0.5 cm from 8 cm above to 8 cm below. Skin room: about 380 triangles under the phone limit, so no new tier. The elbow has no reference photograph: look for one open-licence entry (`docs/CHECKS.md`, "Reference photos and review grids").

## What to build
1. The olecranon longer along the arm and lower, its blend wide above (into the tendon's plate) and below (into the ulna's ridge), set a little toward the inner side.
2. The groove on its inner side and the dimple on its outer side, soft.
3. The hooked ridge above it gone: find which solid makes it (the tendon's plate or the brachialis).
4. The cubital fossa in front a little clearer, if the girth tests allow it.

## Files it may touch
`kit/body/arm.js` and its test, `levels/body/skin.test.js`, `skin-scan.baseline.json` / `.allow.json`, `src/knowledge/references/body-photos.json` and `sources.json`, `levels/levels.json`, `src/assets/first-body.*`, this plan.

## Acceptance
Grids before and after of the elbow, upper arm, forearm and whole-body regions in both looks; from behind at whole-body distance no pale spot; a test of the outline behind the elbow (largest step-out within 2 cm of length; the present shape must fail it); the scan with no new hot spot; the body's phone limits; related tests, eslint, labels of `body` at 1100x820. Look at the first shape from behind before any fine work.

## Rules
The brief rules. One extra round of your own at most.

## What was done (1 January 2027)
- `kit/body/arm.js`: the olecranon ellipsoid replaced by one tube from the triceps tendon down the ulna's edge (tip a little inward, about 0.4 cm proud of the line from tendon to ulna; before 0.99 cm out within 2 cm, now 0.26 or less), a soft furrow for the ulnar nerve (a tube carve, as an ellipsoid made a crease), a shallow dimple over the radial head, the tendon plate longer in a wide blend, both brachialis solids longer (their knobs were the "hooked ridge"), the fossa narrower and a little deeper, the loft at the elbow 3.75 wide (was 3.9).
- Width over the epicondyles (skin): 8.6 to 8.9 cm, about as before; the calipers' 7.18 (mixed group, pressed) is 1.4 cm less, and no men's figure was found, so the width was not changed.
- The 6s57 outline test (mesh, no corner over 11 degrees) moves with the simplifier's triangles: the brachialis width and the loft width were chosen to keep it (turns 8.6 and 9.9 degrees). A later arm step should expect this.
- No open-licence reference photograph of a straight elbow was found (Europe PMC figure searches), so none was added.
- Not built: the one or two soft cross folds (they need finer triangles than the elbow has).
