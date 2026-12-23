import { MPS_TO_MPH } from './physics';

const key = 'rollingstart.speedUnit';
let metric = false;
try { metric = localStorage.getItem(key) === 'KM/H'; } catch { /* Private browsing */ }

export const speedUnit = () => metric ? 'KM/H' : 'MPH';
export const displaySpeed = (mps: number) => Math.round(mps * (metric ? 3.6 : MPS_TO_MPH));
export function toggleUnits() {
  metric = !metric;
  try { localStorage.setItem(key, speedUnit()); } catch { /* Session only */ }
}
