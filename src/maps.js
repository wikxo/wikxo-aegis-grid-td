export const TILE_SIZE = 48;
export const COLS = 20;
export const ROWS = 12;

export const TILE_BUILD = 0;
export const TILE_PATH = 1;
export const TILE_BLOCKED = 2;

export const MAPS = [
  {
    id: 0,
    name: 'Neon Serpentine',
    difficulty: 'Standard • Winding Corridor',
    waypoints: [
      { c: 0, r: 2 },
      { c: 5, r: 2 },
      { c: 5, r: 9 },
      { c: 10, r: 9 },
      { c: 10, r: 2 },
      { c: 15, r: 2 },
      { c: 15, r: 9 },
      { c: 19, r: 9 }
    ],
    obstacles: [
      { c: 2, r: 6 }, { c: 2, r: 7 },
      { c: 7, r: 5 }, { c: 8, r: 5 },
      { c: 12, r: 6 }, { c: 13, r: 6 },
      { c: 17, r: 4 }, { c: 17, r: 5 }
    ]
  },
  {
    id: 1,
    name: 'Cyber Spiral',
    difficulty: 'Intermediate • Inner Core Loop',
    waypoints: [
      { c: 0, r: 1 },
      { c: 17, r: 1 },
      { c: 17, r: 10 },
      { c: 3, r: 10 },
      { c: 3, r: 4 },
      { c: 13, r: 4 },
      { c: 13, r: 7 },
      { c: 8, r: 7 }
    ],
    obstacles: [
      { c: 6, r: 2 }, { c: 11, r: 2 },
      { c: 15, r: 6 }, { c: 5, r: 8 }
    ]
  },
  {
    id: 2,
    name: ' Blitz Conduit',
    difficulty: 'Hard • Rapid Direct Switchback',
    waypoints: [
      { c: 0, r: 5 },
      { c: 6, r: 5 },
      { c: 6, r: 2 },
      { c: 13, r: 2 },
      { c: 13, r: 9 },
      { c: 19, r: 9 }
    ],
    obstacles: [
      { c: 3, r: 2 }, { c: 3, r: 8 },
      { c: 9, r: 5 }, { c: 10, r: 6 },
      { c: 16, r: 4 }, { c: 16, r: 5 }
    ]
  }
];

export function buildMapGrid(mapDef) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE_BUILD));

  // Rasterize orthogonal path segments between waypoints
  for (let i = 0; i < mapDef.waypoints.length - 1; i++) {
    const a = mapDef.waypoints[i];
    const b = mapDef.waypoints[i + 1];

    const dc = Math.sign(b.c - a.c);
    const dr = Math.sign(b.r - a.r);

    let c = a.c;
    let r = a.r;
    grid[r][c] = TILE_PATH;

    while (c !== b.c || r !== b.r) {
      c += dc;
      r += dr;
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        grid[r][c] = TILE_PATH;
      }
    }
  }

  // Stamp decorative non-buildable obstacle pylons
  for (const obs of mapDef.obstacles) {
    if (grid[obs.r] && grid[obs.r][obs.c] === TILE_BUILD) {
      grid[obs.r][obs.c] = TILE_BLOCKED;
    }
  }

  const pixelWaypoints = mapDef.waypoints.map(wp => ({
    x: wp.c * TILE_SIZE + TILE_SIZE / 2,
    y: wp.r * TILE_SIZE + TILE_SIZE / 2
  }));

  return { grid, pixelWaypoints };
}
