// The systems of a place (skeleton, organs, ...): "Show", the skin's switch, then one switch a system. Only there when the place has
// systems (lib/explorer/engine/systems.js). Same place and style as the Look bar (under it where a place has both).
export default function SystemBar({ systems, skin, error, below, onSkin, onSystem }) {
  return (
    <div className={`bx-card bx-layers bx-systems${below ? ' below' : ''}`} role="group" aria-label="Show">
      <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginRight: 2 }}>Show</span>
      <button type="button" className={`bx-seg${skin ? ' on' : ''}`} aria-pressed={skin} onClick={() => onSkin(!skin)}>Skin</button>
      {systems.map(s => (
        <button key={s.id} type="button" className={`bx-seg${s.on ? ' on' : ''}${s.loading ? ' wait' : ''}`} aria-pressed={s.on} aria-busy={s.loading || undefined}
          onClick={() => onSystem(s.id, !s.on)}>{s.label}</button>
      ))}
      {error && <span role="status" style={{ flexBasis: '100%', textAlign: 'center', fontSize: '0.74rem', color: '#8a2b1e' }}>{error} could not be loaded. Tap it to try again.</span>}
    </div>
  );
}
