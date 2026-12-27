// The numbers of the page's layout that two things need: the page itself (App.jsx, pages/BodyExplorer.jsx) and the first picture of the
// body, which is in index.html before any script (scripts/first-picture-plugin.mjs). No imports: the Vite config reads it too.
export const HEADER_H = 48;                              // the site header, px
export const ROOT_MIN_H = 460;                           // the explorer is never shorter than this, px
export const NARROW_MAX = 700;                           // at this width and below the panel is a bottom sheet and the 3D stage is the full width
export const SHEET_H = 46;                               // the closed bottom sheet, px: the 3D stage ends above it (step mob-7)
export const PANEL_SPACE = 'min(364px,calc(38vw + 24px))';   // the space the panel takes to the right of the stage above NARROW_MAX
export const STAGE_BG_TOP = '#f4f1ec', STAGE_BG_BOTTOM = '#d8d2c8';   // behind the 3D view, top to bottom (the engine draws the same gradient)
export const STAGE_BG = `linear-gradient(${STAGE_BG_TOP},${STAGE_BG_BOTTOM})`;
