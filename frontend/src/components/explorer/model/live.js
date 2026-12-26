// What the model says at the timeline moment now: voltage, gates, conductances and the four currents of the
// membrane equation, at the recording electrode. Everything is read from the same Hodgkin-Huxley cable that
// drives the 3D scene (worked out once by the level's bake, read back by the level's model.js), so the numbers
// match the picture. The panel opens only on the "Action potential" level, whose build sets the model; if the
// level is not built, liveAt gives the model's resting state (its t = 0, from the same equations) and traces()
// gives empty curves, so nothing breaks and nothing is made up.
import { apModel } from '../../../lib/explorer/levels/actionPotential/model.js';
import { HH, V_REST, steadyState } from '../../../lib/explorer/models/hh.js';

const at = (arr, f) => { const i = Math.min(arr.length - 2, Math.max(0, Math.floor(f))), u = Math.min(1, Math.max(0, f - i)); return arr[i] + (arr[i + 1] - arr[i]) * u; };

const currents = (ms, V, gNa, gK, m, h, n, cap) => {
  const INa = gNa * (V - HH.ENa), IK = gK * (V - HH.EK), IL = HH.gL * (V - HH.EL);
  return { ms, V, gNa, gK, gL: HH.gL, m, h, n, INa, IK, IL, cap, Iext: cap + INa + IK + IL };
};
const resting = () => {
  const { m, h, n } = steadyState(V_REST);
  return currents(0, V_REST, HH.gNa * m ** 3 * h, HH.gK * n ** 4, m, h, n, 0);
};
const EMPTY = { t: [], V: [], gNa: [], gK: [], m: [], h: [], n: [] };

export function liveAt(timelineT) {
  const M = apModel();
  if (!M) return resting();
  const tr = M.traces, ms = M.msAt(timelineT), SD = M.sd, f = ms / SD;
  const V = at(tr.V, f), dV = (at(tr.V, f + 1) - at(tr.V, Math.max(0, f - 1))) / (2 * SD);
  return currents(ms, V, at(tr.gNa, f), at(tr.gK, f), at(tr.m, f), at(tr.h, f), at(tr.n, f), HH.Cm * dV);
}

// the whole traces (for drawing): t in ms, V, gNa, gK
export const traces = () => apModel()?.traces ?? EMPTY;
