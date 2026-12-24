// FIG: the body's measured figures, a copy of knowledge/figures/body.json (ANSUR II, 4082 men, source `gordon-2014`; other sources noted beside each).
// Units: cm, or degrees for the angles (ANGLES: they do not scale with the stature). Numbers marked "shape" elsewhere are the artist's choices.
// Tests: figures.test.js (the copy is exact, every figure names a source or says it has none).

export const ANGLES = new Set(['armAbduction', 'nasofrontalAngle', 'nasolabialAngle', 'labiomentalAngle', 'mentocervicalAngle']);   // degrees: they do not scale with the stature
export const FIG = {
  stature: 175.62, cervicaleHeight: 151.73, acromialHeight: 144.07, suprasternaleHeight: 143.86, chestHeight: 129.11,
  waistHeight: 105.65, iliocristaleHeight: 106.16, trochanterionHeight: 90.09, crotchHeight: 84.59, kneeHeight: 49.17, ankleHeight: 7.29,
  biacromialBreadth: 41.57, bideltoidBreadth: 51.04, chestBreadth: 28.94, chestDepth: 25.38, chestCircumference: 105.9, nippleFromMidline: 11.8, waistBreadth: 32.64, waistDepth: 23.78, waistCircumference: 94.1,
  hipBreadth: 34.57, buttockDepth: 24.58, headLength: 19.95, headBreadth: 15.43, bizygomaticBreadth: 14.26, tragionTopOfHead: 13.11,
  neckCircumference: 39.76, upperThighCircumference: 62.51, lowerThighCircumference: 40.93, calfCircumference: 39.23, ankleCircumference: 22.93,
  bicepsCircumference: 35.81, forearmCircumference: 31.01, wristCircumference: 17.59,
  upperArmLength: 33.52, forearmLength: 26.79, handLength: 19.33, handBreadth: 8.83, footLength: 27.12, footBreadth: 10.19, bimalleolarBreadth: 7.48,
  mentonSellionLength: 12.26, vertexToEye: 11.38, headHeight: 23.64,
  // the face (step 6s7): ANSUR II columns, then the means of Caucasian men from a meta-analysis of photogrammetric studies (wen-2015, Table 2; mm in the paper)
  interpupillaryBreadth: 6.40, earLength: 6.42, earBreadth: 3.61, earProtrusion: 2.32, bitragionChinArc: 33.17, bitragionSubmandibularArc: 31.57,
  noseWidth: 3.79, noseTipSubnasale: 2.11, noseBridgeLength: 4.98, noseAlaTip: 3.52, mouthWidth: 4.82, upperLipHeight: 2.16, lowerFaceHeight: 6.94, noseHeight: 5.11, noseTipProtrusion: 1.26, tragionNasion: 12.17, tragionExocanthion: 8.38, intercanthalWidth: 3.3, outercanthalWidth: 8.89, palpebralFissureLength: 2.86,
  nasofrontalAngle: 137.9, nasolabialAngle: 100.1, labiomentalAngle: 128.6, mentocervicalAngle: 94.3,
  // the men's brain, in vivo MRI (xiang-2019, Table 1): the brain's width as built is brainWidthBuilt (below), its length and height are within 1 SD of these means
  brainWidth: 13.71, brainLength: 17.82, brainHeight: 11.95,
  // step 6s50: the areola (beer-2001) and the fingernails (li-2025), painted on the skin (skinColours, at the end)
  areolaWidth: 2.7, areolaHeight: 2.0, nailWidthIndex: 1.0, nailLengthIndex: 1.22, nailWidthMiddle: 1.03, nailLengthMiddle: 1.18, nailWidthRing: 0.96, nailLengthRing: 1.16,
  // step 6s34: the values built where the sources' means do not fit together (plans/whole-body/6s34-brain-width.md): the brain's width and the parietal bone at the side, each its mean less about 1 to 2 SD
  brainWidthBuilt: 12.8, skullThicknessParietalSide: 0.56,
  // the coverings of the brain (step 6s6): the scalp, the skull by bone, and the dura, arachnoid and CSF between the skull and the brain
  scalpThickness: 0.553, scalpThicknessSide: 0.8, skullThicknessFrontal: 0.772, skullThicknessParietal: 0.748, skullThicknessTemporal: 0.477,
  skullThicknessOccipital: 0.878, subarachnoidGap: 0.2,
  // no source (see figures/body.json, noSource)
  armAbduction: 15,
};
