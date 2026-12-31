// Shared blueprint geometry data. FloorPlan, FeaturePoints, NeuralNet, and
// Building all read from this so the visual throughline holds: the wall
// segments you scan become the corners the network learns become the walls
// that rise. Coordinates live in the XZ plane (Y is up); the floorplan sits
// on the ground plane and rotates -90° X to lay flat when needed.

/** Shared world-space anchor elevation matching FloorPlan, FeaturePoints, NeuralNet, Building, and People. */
export const STAGE_BASE_Y = -0.52;

export interface WallSeg {
  x1: number; z1: number;
  x2: number; z2: number;
}

// Outline + a few interior walls forming ~4 rooms.
export const WALLS: WallSeg[] = [
  // outer rectangle
  { x1: -1.6, z1: -1.0, x2:  1.6, z2: -1.0 },
  { x1:  1.6, z1: -1.0, x2:  1.6, z2:  1.0 },
  { x1:  1.6, z1:  1.0, x2: -1.6, z2:  1.0 },
  { x1: -1.6, z1:  1.0, x2: -1.6, z2: -1.0 },
  // vertical interior wall with door gap
  { x1: 0.0, z1: -1.0, x2: 0.0, z2: -0.25 },
  { x1: 0.0, z1:  0.15, x2: 0.0, z2: 1.0 },
  // horizontal interior wall with door gap
  { x1: -1.6, z1: 0.0, x2: -0.5, z2: 0.0 },
  { x1: -0.15, z1: 0.0, x2: 0.0, z2: 0.0 },
  { x1: 0.0, z1: 0.2, x2: 0.75, z2: 0.2 },
  { x1: 1.05, z1: 0.2, x2: 1.6, z2: 0.2 },
];

// Door openings (drawn as short arcs on the plan).
export const DOORS: Array<{ x: number; z: number; rot: number }> = [
  { x: 0.0, z: -0.05, rot: 0 },
  { x: -0.32, z: 0.0, rot: Math.PI / 2 },
  { x: 0.9, z: 0.2, rot: 0 },
];

// Feature points — corners, wall/wall intersections, door edges.
// Ordered spatially left→right so the scan pass lights them sequentially.
export const FEATURE_POINTS: Array<{ x: number; y: number; z: number }> = (() => {
  const raw = [
    // outer corners
    [-1.6, 0, -1.0], [1.6, 0, -1.0], [1.6, 0, 1.0], [-1.6, 0, 1.0],
    // interior wall endpoints / intersections
    [0.0, 0, -1.0], [0.0, 0, -0.25], [0.0, 0, 0.15], [0.0, 0, 1.0],
    [-1.6, 0, 0.0], [-0.5, 0, 0.0], [-0.15, 0, 0.0],
    [0.0, 0, 0.0], [0.0, 0, 0.2],
    [0.75, 0, 0.2], [1.05, 0, 0.2], [1.6, 0, 0.2],
  ] as const;
  return raw
    .slice()
    .sort((a, b) => a[0] - b[0])
    .map(([x, y, z]) => ({ x, y, z }));
})();

// Rooms with center + size, for lighting + furniture placement.
export const ROOMS: Array<{ cx: number; cz: number; sx: number; sz: number; label: string }> = [
  { cx: -0.8, cz: -0.5, sx: 1.6, sz: 1.0, label: "LOBBY" },
  { cx:  0.8, cz: -0.6, sx: 1.6, sz: 0.8, label: "OFFICE A" },
  { cx: -0.8, cz:  0.5, sx: 1.6, sz: 1.0, label: "MEETING" },
  { cx:  0.8, cz:  0.6, sx: 1.6, sz: 0.8, label: "OFFICE B" },
];
