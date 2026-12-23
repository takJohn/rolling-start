// Offsets in qubodup's Cannon Shot. Leave headroom before the transient
// for MP3 decoder padding and the gain envelope. Keep the outdoor decay.
export const reports = [0.11, 6.35] as const;
export const reportLength = 3.25;

export function canSalute(phase: string, practice: boolean,
  player: {lap:number; totalLaps:number; s:number}, gate: number) {
  return phase === 'racing' && !practice && player.lap === player.totalLaps &&
    player.s >= gate - 165 && player.s < gate;
}
