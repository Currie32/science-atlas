// Diseases are off the site (owner, 14 Dec 2026 and 1 Jan 2027: "take it off the site, but keep the data and code").
// Nothing is deleted: the disease layers, texts and sources stay in the level packages and in src/knowledge, and this one
// switch hides them as the app starts. Set it to true to bring back the Layer bar, the Diseases list on the cards and the texts.
// The bake, the tests and the generated indexes read the places as they are written, so they do not depend on the switch.
export const SHOW_DISEASES = false;

// works that are cited only for what a disease does
const DISEASE_SOURCES = new Set([
  'baloyannis-2006', 'braak-braak-1991', 'eftekharzadeh-2018', 'fitzpatrick-2017', 'frost-2014', 'frost-2016', 'grundke-iqbal-1986',
  'hirai-2001', 'hyman-1984', 'lindwall-cole-1984', 'shankar-2008', 'snyder-2005', 'stokin-2005', 'wang-2009', 'west-1994',
]);
const keepSource = s => !DISEASE_SOURCES.has(typeof s === 'string' ? s : s.id);

// sentences about a disease inside a text that stays; `to` is what stands there instead
const CUTS = [
  { from: ", and one of the first regions affected in Alzheimer's disease.", to: '.' },
  { from: " and is affected early in Alzheimer's disease.", to: '.' },
  { from: " It is among the first places where Alzheimer's tau tangles appear.", to: '' },
  { from: " In the Alzheimer's layer the inner membrane is drawn as five narrow, branching tubes pushed into the nucleus.", to: '' },
  { from: " In the Alzheimer's layer it is thinner and broken, and lines the tubes (Frost 2016).", to: '' },
];
const cut = text => CUTS.reduce((t, c) => t.replace(c.from, c.to), text);

// the one tour stop that is about a disease as much as about the healthy brain. Its labels keep their order: their pins count them.
const STEPS = {
  'hippocampus/memory': {
    title: 'Why it matters: memory',
    text: 'New memories depend on this loop: after both hippocampi were removed, the patient H.M. could no longer form lasting new memories. Click a part for its card.',
    labels: ['entorhinal cortex:\nthe way in', 'CA1: the way out'],
  },
};
// the title of a tour stop, for the links to it from the stops before and after
export const stepTitle = (id, title) => (!SHOW_DISEASES && STEPS[id]?.title) || title;

// a part whose only source was a disease paper
const PART_SOURCES = { 'brain/entorhinal': { id: 'witter-2007', cite: 'Witter 2007' } };

// Each of these changes the object it is given, and doing it twice changes nothing more.
export function hideInPlace(place) {
  delete place.layers;
  if (place.legend) place.legend = { ...place.legend, items: place.legend.items.filter(([, text]) => !text.includes("(Alzheimer's layer)")) };
  if (!place.timeline) return place;
  place.timeline = { ...place.timeline, steps: place.timeline.steps.map(({ ad, focusOnAd, ...s }) => {   // eslint-disable-line no-unused-vars
    const own = STEPS[`${place.id}/${s.id}`];
    return {
      ...s,
      ...(own && { title: own.title, text: own.text, labels: s.labels.map((l, i) => ({ ...l, text: own.labels[i] })) }),
      ...(s.sources && { sources: s.sources.filter(keepSource) }),
      ...(s.sourceIds && { sourceIds: s.sourceIds.filter(keepSource) }),
    };
  }) };
  return place;
}

export function hideInPart(placeId, part) {
  if (part.text) part.text = cut(part.text);
  if (part.sources) {
    const left = part.sources.filter(keepSource), own = PART_SOURCES[`${placeId}/${part.id}`];
    part.sources = left.length || !own ? left : [own];
  }
  return part;
}
