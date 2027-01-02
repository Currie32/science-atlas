// The left femur (step sk-1): the numbers a bone generator takes, each with its source, unit and range. Lengths in mm, angles in degrees.
// `source` is an id in knowledge/sources.json; `estimate: true` marks our own figure (no source read), with why in `note`.
// Right side: the same row mirrored. Tests: ../rows.test.js.
const n = (v, unit, range, source, note) => ({ v, unit, range, ...(source ? { source } : { estimate: true }), ...(note ? { note } : {}) });

export default {
  id: 'femur', side: 'left',
  numbers: {
    maxLength: n(480, 'mm', [455, 505], 'simon-2023', 'the formula of Trotter and Gleser (1952), as given there, turned round for the body\'s stature 175.62 cm (gordon-2014)'),
    headDiameter: n(49.4, 'mm', [44.4, 54.4], 'torimitsu-2024', 'vertical head diameter, Western Australian men'),
    neckDiameter: n(33.9, 'mm', [29.3, 38.5], 'torimitsu-2024', 'smallest top-to-bottom diameter of the neck'),
    upperEpiphysealLength: n(104.2, 'mm', [93, 115], 'torimitsu-2024', 'most medial point of the head to the outer side of the femur, along the neck\'s axis: sets the neck\'s length'),
    neckShaftAngle: n(129.2, 'deg', [117, 141], 'toogood-2009'),
    anteversion: n(9.7, 'deg', [0, 28], 'toogood-2009', 'the neck turned forward of the line across the condyles'),
    bowRadius: n(990, 'mm', [564, 1416], 'thiesen-2018', 'the shaft\'s forward bow, men'),
    bicondylarWidth: n(85.0, 'mm', [75.2, 94.8], 'cavaignac-2017'),
    medialCondyleDepth: n(66.7, 'mm', [58.3, 75.1], 'cavaignac-2017'),
    lateralCondyleDepth: n(65.2, 'mm', [56.4, 74], 'cavaignac-2017'),
    // No table of the shaft's sections, the notch, the trochanters or the cartilage was read: estimates until a source is found.
    shaftWidthSubtrochanteric: n(34, 'mm', [30, 39], null, 'side to side, 80 % of the length from the knee end'),
    shaftDepthSubtrochanteric: n(29, 'mm', [25, 33], null, 'front to back, there'),
    shaftWidth65: n(29, 'mm', [25, 34], null, 'at 65 %'),
    shaftDepth65: n(29, 'mm', [25, 34], null),
    shaftWidthMid: n(28, 'mm', [25, 33], null, 'at 50 %'),
    shaftDepthMid: n(31, 'mm', [27, 36], null, 'with the linea aspera'),
    shaftWidth35: n(32, 'mm', [28, 37], null, 'at 35 %'),
    shaftDepth35: n(30, 'mm', [26, 35], null),
    shaftWidthSupracondylar: n(42, 'mm', [36, 50], null, 'at 20 %'),
    shaftDepthSupracondylar: n(32, 'mm', [27, 38], null),
    notchWidth: n(21, 'mm', [16, 26], null, 'the intercondylar notch'),
    notchDepth: n(28, 'mm', [22, 33], null),
    headCartilage: n(2, 'mm', [1, 3], null),
    condyleCartilage: n(2.4, 'mm', [1.5, 3.5], null),
  },
};
