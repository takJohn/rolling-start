import { MathUtils } from 'three';
import type { Circuit } from './track';
import { buildFort } from './fort';

export const cairn: Circuit = {
  id:'cairn', recordId:'cairn-v5', name:'Fort Cairn', difficulty:'Intermediate', laps:6, samples:1440,
  lateSun:[.93,.36,.35],
  gridSpacing:14,
  fieldPace:{AT:2.05,MT:2.92,variation:.16,linkedPenalty:2.4},
  // Pace in m/s, blended by qualifying order. No lap or player rank gates.
  frontPack:{straight:.42,corner:1.55,qualifying:.53,compression:.9},
  linkedBends:.57, practiceReversal:2150,
  switchback:{brake:2020,apex:2095,exit:2150,apexSpeed:66},
  route(section) {
    // Ridge, decreasing-radius sweep around the keep and the gatehouse.
    section(0,-70,0,-145,0,-220);
    // Feed a 110-degree constant-radius drift into a straight gate exit.
    section(0,-340,111,-409.27,220.38,-449.08);
    section(265.76,-465.60,316.34,-458.94,355.89,-431.24);
    section(395.5,-403.5,419,-358.3,419,-310);
    section(419,-166,452,-82,452,90);
    // Open out on the far shore before turning uphill into the pines.
    section(452,203,540,229,540,335);
    section(540,435,457,505,363,505);
    // Round the headland, unload the steering, then turn into the hollow.
    section(277.95,505,209.0,436.05,209.0,351.0);
    section(209.0,337.00,209.0,323.00,209.0,309.0);
    section(209.0,283.04,187.96,262.0,162.0,262.0);
    section(156.67,262.0,151.33,262.0,146.0,262.0);
    // Tighten the middle of the last right, rewarding a patient exit from the left.
    section(53.0,262.0,0,189.0,0,116.0);
    section(0,77.33,0,38.67,0,0);
  },
  smoothRadius:21,
  // Height and banking are independent. The grade only levels off at the
  // bridge and the ridge, never at a banking control point mid-corner.
  altitude:s=>45*(1-MathUtils.smootherstep(s,160,950)+MathUtils.smootherstep(s,1340,2380)),
  profile:[[0,0,0],[.075,0,0],[.14,0,-.13],[.265,0,-.21],
    [.30,0,-.23],[.356,0,0],[.46,0,0],[.507,0,.075],[.545,0,0],
    [.617,0,-.15],[.745,0,-.175],[.786,0,-.083],
    [.813,0,0],[.84,0,.124],[.867,0,0],[.904,0,-.18],[.955,0,0],[1,0,0]],
  gallery:[1300,1540], tunnel:[.378,.3915], checkpoint:.462, practice:[1770,2000,2385], bonuses:[17,20],
  scenery:buildFort,
};
