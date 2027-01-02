// The third lumbar vertebra (step sk-1): the numbers a bone generator takes, each with its source, unit and range. Lengths in mm, angles in degrees.
// `source` is an id in knowledge/sources.json; `estimate: true` marks our own figure (no source read), with why in `note`.
// Symmetric: paired numbers are for one side and mirrored. Tests: ../rows.test.js.
const n = (v, unit, range, source, note) => ({ v, unit, range, ...(source ? { source } : { estimate: true }), ...(note ? { note } : {}) });

// a number that only drives the drawing: our estimate, not measured back
const shape = (v, unit, range, note) => ({ ...n(v, unit, range, null, note), shape: true });

export default {
  id: 'l3', side: 'mid',
  numbers: {
    // the body
    upperPlateDepth: n(33.17, 'mm', [29, 38], 'bonczar-2024'),
    upperPlateWidth: n(44.82, 'mm', [39, 51], 'bonczar-2024'),
    lowerPlateDepth: n(33.76, 'mm', [29, 39], 'bonczar-2024'),
    lowerPlateWidth: n(49.12, 'mm', [43, 55], 'bonczar-2024'),
    anteriorHeight: n(25.9, 'mm', [23, 30], 'bonczar-2024', 'men'),
    posteriorHeight: n(26.67, 'mm', [23, 30], 'bonczar-2024'),
    // the canal and the pedicles
    canalWidth: n(22.62, 'mm', [20, 26], 'bonczar-2024'),
    canalDepth: n(14.69, 'mm', [12, 18], 'bonczar-2024'),
    interpedicularDistance: n(24.51, 'mm', [21, 28], 'bonczar-2024', 'men'),
    pedicleWidth: n(9.71, 'mm', [7, 13], 'bonczar-2024'),
    pedicleHeight: n(14.52, 'mm', [12, 17], 'bonczar-2024'),
    pedicleTransverseAngle: n(14, 'deg', [8, 21], 'verma-2023', 'toward the midline going forward; 12 in digilli-ayas-2026 (levels pooled), which the L3 figure outranks'),
    pedicleSagittalAngle: n(4.6, 'deg', [0, 10], 'verma-2023'),
    // lamina and processes
    laminaHeight: n(20.2, 'mm', [16, 26], 'digilli-ayas-2026', 'lumbar levels pooled'),
    laminaThickness: n(4.2, 'mm', [3, 7], 'digilli-ayas-2026', 'lumbar levels pooled'),
    spinousLength: n(65.67, 'mm', [55, 75], 'bonczar-2024', 'not defined in the source; we read it as from the middle of the body to the tip (front to tip then about 82 mm)'),
    spinousHeight: n(25.45, 'mm', [19, 32], 'cai-2015', 'men'),
    spinousThickness: n(6.12, 'mm', [4, 9], 'cai-2015', 'upper edge'),
    transverseSpan: n(83.59, 'mm', [75, 97], 'bonczar-2024', 'tip to tip'),
    transverseHeight: n(10, 'mm', [6, 12], null, 'no source read'),
    transverseThickness: n(5.2, 'mm', [4, 8], null, 'no source read'),
    // the facets (definitions: masharawi-2007, Table 1)
    superiorFacetLength: n(15.2, 'mm', [11, 20], 'masharawi-2007', 'top to bottom, mean of left and right'),
    superiorFacetWidth: n(14.0, 'mm', [10, 18], 'masharawi-2007'),
    superiorFacetDepth: n(3.0, 'mm', [1, 5], 'masharawi-2007', 'hollow'),
    inferiorFacetLength: n(15.2, 'mm', [11, 20], 'masharawi-2007'),
    inferiorFacetWidth: n(12.5, 'mm', [9, 16], 'masharawi-2007'),
    inferiorFacetConvexity: n(1.8, 'mm', [0, 4], 'masharawi-2007'),
    superiorInterfacetWidth: n(30.2, 'mm', [24, 37], 'masharawi-2007', 'frontal view, between the top borders of the two superior facets'),
    inferiorInterfacetWidth: n(30.1, 'mm', [20, 40], 'masharawi-2007', 'between the lower borders of the two inferior facets'),
    interfacetHeight: n(44.8, 'mm', [37, 53], 'masharawi-2007', 'top of the superior to bottom of the inferior facet, same side'),
    facetTransverseAngle: n(41, 'deg', [25, 60], 'kou-2022', 'to the midsagittal plane, seen from above'),
    // the drawing's own numbers (no source read)
    waist: shape(3.2, 'mm', [1.5, 5], 'how far the body\'s sides and front are drawn in at mid height'),
    endPlateSink: shape(1.3, 'mm', [0.5, 2.5], 'how far the end plates lie below their rims'),
    transverseSweep: shape(14, 'deg', [0, 30], 'how far the transverse processes are turned back'),
    facetCartilage: n(1.4, 'mm', [0.8, 2.2], null, 'cartilage on each joint face'),
    // the neighbour
    discHeightBelow: n(11.6, 'mm', [9, 15], 'zhou-2000', 'L3/4: the gap to L4'),
  },
};
