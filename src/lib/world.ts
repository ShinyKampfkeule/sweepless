export const SECTOR_SIZE = 10;
export const MINE_COUNT = 15;

export type Position = {
  x: number;
  y: number;
};

export function normalizeSeed(seed: number): number {
  return (Number.isFinite(seed) ? seed : 0) >>> 0;
}

export function parseSeed(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const seed = Number(value.trim());
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
  return seed >>> 0;
}

export function sectorOf(position: number): number {
  return Math.floor(position / SECTOR_SIZE);
}

export function chebyshevRing(position: Position): number {
  return Math.max(
    Math.abs(sectorOf(position.x)),
    Math.abs(sectorOf(position.y)),
  );
}

export function mineDensity(seed: number, position: Position): number {
  const ring = chebyshevRing(position);
  if (ring <= 4) return 10;

  return Math.min(25, 10 + Math.ceil((ring - 4) / 5));
}

function hashCell(seed: number, position: Position): number {
  let value = normalizeSeed(seed);
  value ^= Math.imul(position.x, 0x45d9f3b) ^ Math.imul(position.y, 0x27d4eb2d);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return (value ^ (value >>> 16)) >>> 0;
}

export function isMine(
  seed: number,
  position: Position,
  safeStart: Position | null,
): boolean {
  if (
    safeStart &&
    position.x === safeStart.x &&
    position.y === safeStart.y
  ) {
    return false;
  }

  const density = mineDensity(seed, position);
  return (hashCell(seed, position) % 100) < density;
}

export function countNeighborMines(
  seed: number,
  position: Position,
  safeStart: Position | null,
): number {
  let count = 0;
  for (let yOffset = -1; yOffset <= 1; yOffset += 1) {
    for (let xOffset = -1; xOffset <= 1; xOffset += 1) {
      if (xOffset === 0 && yOffset === 0) continue;
      if (
        isMine(
          seed,
          { x: position.x + xOffset, y: position.y + yOffset },
          safeStart,
        )
      ) {
        count += 1;
      }
    }
  }
  return count;
}

export function positionKey(position: Position): string {
  return `${position.x},${position.y}`;
}
