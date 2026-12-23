import {poster} from './coursePosters';
import {scopedMark} from './courseMarks';
import {circuitIcon} from './circuitPicker';
import type {Circuit} from './track';
import './postcard.css';

export function routeDrawing(root:HTMLElement,course:Circuit){
  root.innerHTML=circuitIcon(course);
  const line=root.querySelector('path')!;
  const stroke=line.cloneNode() as SVGPathElement;
  line.setAttribute('stroke','#061334');
  line.setAttribute('stroke-width',String(Number(line.getAttribute('stroke-width'))*1.65));
  stroke.classList.add('trace');
  stroke.setAttribute('pathLength','1');
  stroke.setAttribute('stroke-linecap','round');
  line.after(stroke);
  const runner=stroke.cloneNode() as SVGPathElement;
  runner.setAttribute('class','runner');
  runner.setAttribute('stroke','white');
  runner.setAttribute('stroke-width',String(Number(stroke.getAttribute('stroke-width'))*.65));
  stroke.after(runner);
}

// Course building is synchronous. Paint the destination before the existing
// double requestAnimationFrame, and remove it as soon as the tour is ready.
export function loadingPoster(course:Circuit){
  return poster(course.id)+'<div class="poster-mark">'+scopedMark(course.id,course.name,'loading')+
    '</div><div class="poster-wait" role="status">Loading <i></i><i></i><i></i></div>';
}
