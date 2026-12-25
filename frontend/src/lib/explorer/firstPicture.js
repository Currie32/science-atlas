// The still picture of the body that index.html shows before the script has run (scripts/first-picture-plugin.mjs, step perf-5). It lies
// under the explorer: the live canvas fades in over it, which is exact all the way (the picture and the live view are the same), and then
// the picture is removed.
const FALLBACK_MS = 5000;   // if the fade never reports its end

// fade: the live body has drawn its first frame; no fade: the picture does not belong on the page any more (an error, another level,
// the reader moved the camera)
export function hideFirstPicture({ fade = false } = {}) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const remove = () => { document.getElementById('bx-first')?.remove(); root.classList.remove('bx-first-on', 'bx-first-go'); };
  if (!document.getElementById('bx-first')) return;
  if (!fade) { remove(); return; }
  if (root.classList.contains('bx-first-go')) return;
  // The picture goes when the fade has ended, not after a time: on a slow machine the fade can start much later than it is asked for
  // (the next frames keep the page busy), and a timer would take the picture away while the canvas was still faint.
  const done = e => { if (e && !(e.target.classList?.contains('bx-canvas') && e.propertyName === 'opacity')) return; clearTimeout(timer); removeEventListener('transitionend', done, true); remove(); };
  const timer = setTimeout(done, FALLBACK_MS);
  addEventListener('transitionend', done, true);
  root.classList.add('bx-first-go');
}
