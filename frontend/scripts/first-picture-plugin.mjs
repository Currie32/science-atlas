// The first picture of the body in index.html (step perf-5): a Vite plugin that puts the still picture, its styles and two small scripts
// into the page, so that the body is on the screen with the first paint, before the explorer's script. The picture and its box in body cm
// come from scripts/make-first-picture.mjs (src/assets/first-body.webp and .json); the layout numbers from src/lib/explorer/pageLayout.js.
// Only for a visit that opens on the body (no #level or #body, and no tour). The page takes it away when the live body has drawn its first
// frame (src/lib/explorer/firstPicture.js).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEADER_H, ROOT_MIN_H, NARROW_MAX, SHEET_H, PANEL_SPACE, STAGE_BG } from '../src/lib/explorer/pageLayout.js';

const FRONTEND = resolve(fileURLToPath(import.meta.url), '../..');
const IMAGE = 'src/assets/first-body.webp', DATA = 'src/assets/first-body.json';

// The canvas waits at opacity .01, not 0: a canvas that is not shown at all is not held back by the screen, so the engine's frames pile up on
// the GPU and land as one long block when the fade starts (seen on the phone setting: a 1.7 s block after the body seemed ready).
// The box of the stage, and the picture in it. The engine's default view is scaled by the stage's size only: one centimetre at the target is
// min(stage height / visibleCm, stage width / fitWidthCm) pixels (labels.js defaultPose), and the view's middle is the stage's middle.
export function pictureCss({ box, view }) {
  const n = v => String(Math.round(v * 1000) / 1000);
  return `#bx-first{display:none}
html.bx-first-on #bx-first{display:block}
#bx-first>div{position:absolute;top:${HEADER_H}px;left:0;height:calc(100vh - ${HEADER_H}px);height:calc(100dvh - ${HEADER_H}px);min-height:${ROOT_MIN_H}px;z-index:-1;pointer-events:none}
#bx-first .bx-first-bg{right:0;background:${STAGE_BG}}
#bx-first .bx-first-stage{right:${PANEL_SPACE};container-type:size;overflow:hidden}
@media (max-width:${NARROW_MAX}px){#bx-first .bx-first-stage{right:0;height:calc(100vh - ${HEADER_H + SHEET_H}px);height:calc(100dvh - ${HEADER_H + SHEET_H}px);min-height:${ROOT_MIN_H - SHEET_H}px}}
#bx-first img{position:absolute;--cm:min(calc(100cqh / ${n(view.visibleCm)}),calc(100cqw / ${n(view.fitWidthCm)}));left:calc(50cqw + var(--cm) * ${n(box.x)});top:calc(50cqh - var(--cm) * ${n(box.y)});width:calc(var(--cm) * ${n(box.width)});height:calc(var(--cm) * ${n(box.height)});max-width:none}
html.bx-first-on .bx-root{background:transparent}
html.bx-first-on .bx-canvas{opacity:.01}
html.bx-first-on.bx-first-go .bx-canvas{opacity:1;transition:opacity .2s linear}`;
}

// Runs in the head, before the stylesheet: only a visit that opens on the body gets the picture, fetched at once. A script that fails to load
// takes it away, so it is never left on an empty page.
export const headScript = url => `(function(){var h=location.hash.replace('#','').split('&');if((h[0]&&h[0]!=='body')||/&tour=/.test(location.hash))return;var d=document.documentElement;d.classList.add('bx-first-on');var l=document.createElement('link');l.rel='preload';l.as='image';l.href='${url}';l.setAttribute('fetchpriority','high');document.head.appendChild(l);addEventListener('error',function(e){if(e.target&&e.target.tagName==='SCRIPT'){d.classList.remove('bx-first-on');var x=document.getElementById('bx-first');if(x)x.remove()}},true)})();`;

const markup = url => `<div id="bx-first" aria-hidden="true"><div class="bx-first-bg"></div><div class="bx-first-stage"><img alt="" elementtiming="bx-first" draggable="false" data-src="${url}"></div></div>
<script>(function(){var x=document.getElementById('bx-first');if(!document.documentElement.classList.contains('bx-first-on')){x.remove();return}var i=x.querySelector('img');i.src=i.getAttribute('data-src')})()</script>`;

export default function firstPicture() {
  let build = false, base = '/';
  const data = () => JSON.parse(readFileSync(resolve(FRONTEND, DATA), 'utf8'));
  const bytes = () => readFileSync(resolve(FRONTEND, IMAGE));
  const file = () => `assets/first-body-${createHash('sha256').update(bytes()).digest('hex').slice(0, 8)}.webp`;
  return {
    name: 'first-picture',
    configResolved(config) { build = config.command === 'build'; base = config.base; },
    buildStart() { if (build) this.emitFile({ type: 'asset', fileName: file(), source: bytes() }); },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const url = base + (build ? file() : IMAGE);
        // after the viewport line: the charset stays first and the script comes before the stylesheet, which would hold it back
        const head = `\n    <style>\n${pictureCss(data())}\n    </style>\n    <script>${headScript(url)}</script>`;
        const out = html.replace(/<meta name="viewport"[^>]*>/, m => m + head).replace('<div id="root"></div>', m => `${markup(url)}\n    ${m}`);
        if (!out.includes('id="bx-first"') || !out.includes('.bx-first-stage')) throw new Error('first-picture: index.html no longer has the viewport line and <div id="root"></div>');
        return out;
      },
    },
  };
}
