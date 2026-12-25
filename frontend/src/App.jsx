import { lazy, Suspense } from 'react';
import { hideFirstPicture } from './lib/explorer/firstPicture';
import { HEADER_H } from './lib/explorer/pageLayout';

// (a script that does not load leaves a blank page: the still picture of the body must not stay on it)
const BodyExplorer = lazy(() => import('./pages/BodyExplorer').catch(e => { hideFirstPicture(); throw e; }));

const HEADER_STYLE = {
  height: HEADER_H,
  display: 'flex',
  alignItems: 'center',
  gap: 16,
  padding: '0 16px',
  background: 'var(--color-surface)',
  borderBottom: '1px solid var(--color-border)',
};

// The tracker is a separate page built into dist/tracker by the build (postbuild), so the live site serves it at /tracker/.
// The dev server does not build it (every path shows the explorer), so there the link goes to the live one.
const TRACKER_URL = import.meta.env.DEV ? 'https://science-atlas-32.web.app/tracker/' : '/tracker/';
const LINK_STYLE = { color: 'var(--color-accent)', fontSize: 14, fontWeight: 500 };

// No router: every path (/, /explore, /science/explore, ...) shows the same page, so old links keep working.
export default function App() {
  return (
    <>
      <header style={HEADER_STYLE}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, whiteSpace: 'nowrap' }}>Science Atlas</span>
        <span style={{ flex: 1, minWidth: 0, color: 'var(--color-text-muted)', fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          Explore the human body, from organs to molecules
        </span>
        <a href={TRACKER_URL} style={LINK_STYLE}>Progress</a>
        <a href="https://github.com/Currie32/science-atlas" target="_blank" rel="noreferrer" style={LINK_STYLE}>GitHub</a>
      </header>
      <main>
        <Suspense fallback={<div style={{ padding: '2rem' }}>Loading the explorer…</div>}>
          <BodyExplorer />
        </Suspense>
      </main>
    </>
  );
}
