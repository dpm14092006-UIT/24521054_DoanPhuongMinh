const squads = [
  { id: 'te', players: ['Clories', 'Sapauu', 'Himass', 'TanVuu'] },
  { id: 'ces', players: ['YmCud', 'Haine', 'Levis', 'Huy'] },
  { id: 'ge', players: ['Noodlem', 'Kna', 'Junnn', 'Roy'] },
  { id: 'agg', players: ['Tee', 'Neyoo', 'Vico', 'Dante'] },
];

const weapons = ['M416', 'AKM', 'AWM', 'Beryl M762', 'Mk12', 'UMP45'];
const victims = ['Rin', 'Mito', 'June', 'Kaze', 'Dusk', 'Khoa', 'Binh', 'Mika'];

/** Creates a stable, local-only feed large enough to demonstrate virtualization. */
export function createMockKillEvents(count = 10_000, now = Date.now()) {
  return Array.from({ length: count }, (_, index) => {
    const squad = squads[index % squads.length];
    const otherSquad = squads[(index + 1 + Math.floor(index / 4)) % squads.length];
    const killer = squad.players[(index * 3) % squad.players.length];

    return {
      id: `kill-${index + 1}`,
      timestampMs: now - index * 8_000,
      killerSquadId: squad.id,
      killerName: killer,
      victimName: victims[(index * 5) % victims.length],
      victimSquadId: otherSquad.id,
      weapon: weapons[(index * 7) % weapons.length],
    };
  });
}

export const MOCK_KILL_EVENTS = createMockKillEvents();
