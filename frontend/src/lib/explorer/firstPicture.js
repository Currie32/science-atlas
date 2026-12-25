// The still picture of the body that index.html shows before the script has run (scripts/first-picture-plugin.mjs, step perf-5). It lies
// under the explorer: the live canvas fades in over it, which is exact all the way (the picture and the live view are the same), and then
// the picture is removed.
const FADE_MS = 200;

// fade: the live body has drawn its first frame; no fade: the picture does not belong on the page any more (an error, another level,
// the reader moved the camera)
export function hideFirstPicture({ fade = false } = {}) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const remove = () => { document.getElementById('bx-first')?.remove(); root.classList.remove('bx-first-on', 'bx-first-go'); };
  if (!document.getElementById('bx-first')) return;
  if (!fade) { remove(); return; }
  if (root.classList.contains('bx-first-go')) return;
  root.classList.add('bx-first-go');
  setTimeout(remove, FADE_MS + 50);
}
