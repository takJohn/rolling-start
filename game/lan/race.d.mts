import type {SpeedwayTrack} from '../src/track';
import type {AIPackManager} from '../src/ai';
import type {InputState,PlayerCarPhysics,TransmissionMode} from '../src/physics';
export type Driver={paint:number;name:string;gear:TransmissionMode;grid:number;retired:boolean;input:InputState;impact:number;lapStart:number};
import type {King} from '../src/king';
export class Race {
 readonly track:SpeedwayTrack;
 readonly king?:King;
 readonly proxyStart:number;
 constructor(drivers:Driver[],course:number,mirror:boolean,world:{track:SpeedwayTrack;pack:AIPackManager;king?:King});
 drivers:Driver[];
 players:PlayerCarPhysics[];
 field:{totalDistance:number}[];
 finish:Map<number,number>;
 time:number;
 limit:number;
 done:boolean;
 tick():void;
 snapshot(i:number):{numbers:string[],order:number[]};
}
