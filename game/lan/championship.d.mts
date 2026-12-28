import type {Race,Driver} from './race.mjs';
export class LanChampionship {
 completed:number;
 table:{paint:number;number:string;name:string;human:boolean;total:number;place:number;earned:number}[];
 grid(drivers:Driver[]):void;
 score(race:Race):void;
}
export const rounds:number;
