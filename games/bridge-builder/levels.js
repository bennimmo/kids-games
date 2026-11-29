// Bridge Builder – levels. World is 40 wide x 22 tall (metres), y goes UP.
// left / right:  cliff edge [x, top]. The cliffs go off the sides of the screen.
// pillars:       concrete in the water {x, w, top}. Dots on top corners.
// posts:         tall poles on the cliffs for cables {x, top} (stand on the ground below)
// ledges:        extra dots on the cliff face [x, y]
// water:         height of the river
// budget:        money you can spend
// stars:         [spend this or less for 2 stars, for 3 stars]
// vehicles:      what drives across, in order
// materials:     what you can build with
// tip:           shown when the level starts

function make(o) {
  const [lx, ly] = o.left, [rx, ry] = o.right;
  const rocks = [
    { x: -80, y: -2, w: lx + 80, h: ly + 2 },
    { x: rx, y: -2, w: 120 - rx, h: ry + 2 },
  ];
  const anchors = [[lx, ly], [rx, ry], [lx, ly - 2], [rx, ry - 2]];
  (o.pillars || []).forEach(p => {
    rocks.push({ x: p.x, y: -2, w: p.w, h: p.top + 2 });
    anchors.push([p.x, p.top], [p.x + p.w, p.top]);
  });
  (o.posts || []).forEach(p => anchors.push([p.x, p.top]));
  (o.ledges || []).forEach(p => anchors.push(p));
  return {
    water: 4,
    materials: ['road', 'wood'],
    ...o,
    rocks,
    anchors,
    start: [lx - 6, ly],
    flag: Math.min(rx + 6, 38.5),
  };
}

export const LEVELS = [
  make({
    name: 'First Crossing',
    left: [15, 10], right: [25, 10],
    budget: 2600, stars: [2200, 1950],
    vehicles: ['car'],
    tip: 'Drag from a dot to build. Let go anywhere to make a new dot. Pinch to zoom.',
  }),
  make({
    name: 'Two Cars',
    left: [13, 10], right: [27, 10],
    budget: 3500, stars: [3000, 2700],
    vehicles: ['car', 'car'],
    tip: 'Triangles are strong! Squares wobble. Use Delete to take beams away.',
  }),
  make({
    name: 'Van Day',
    left: [14, 11], right: [26, 11],
    budget: 3000, stars: [2550, 2250],
    vehicles: ['van'],
    tip: 'Press Test to see red bits. Red = about to snap.',
  }),
  make({
    name: 'Rock Stop',
    left: [9, 10], right: [31, 10],
    pillars: [{ x: 19, w: 2, top: 10 }],
    budget: 5400, stars: [4700, 4200],
    vehicles: ['car', 'van'],
  }),
  make({
    name: 'Up Hill',
    left: [13, 8], right: [27, 12],
    budget: 4100, stars: [3550, 3150],
    vehicles: ['car', 'car', 'car'],
  }),
  make({
    name: 'Steel Works',
    left: [11, 10], right: [29, 10],
    budget: 7400, stars: [6400, 5800],
    vehicles: ['truck'],
    materials: ['road', 'wood', 'steel'],
    tip: 'Steel is strong and long, but it costs more.',
  }),
  make({
    name: 'Deep Canyon',
    left: [12, 12], right: [28, 12],
    ledges: [[13, 6], [27, 6]],
    water: 2,
    budget: 6900, stars: [6000, 5350],
    vehicles: ['van', 'truck'],
    materials: ['road', 'wood', 'steel'],
    tip: 'You can build from the dots down the cliff too.',
  }),
  make({
    name: 'Hang On',
    left: [10, 9], right: [30, 9],
    posts: [{ x: 9, top: 17 }, { x: 31, top: 17 }],
    budget: 5600, stars: [4900, 4400],
    vehicles: ['car', 'van'],
    materials: ['road', 'wood', 'cable'],
    tip: 'Cables are cheap and long. They can pull but not push.',
  }),
  make({
    name: 'Stepping Stones',
    left: [6, 10], right: [34, 10],
    pillars: [{ x: 14, w: 1, top: 6 }, { x: 25, w: 1, top: 6 }],
    budget: 8500, stars: [7400, 6600],
    vehicles: ['van', 'truck'],
    materials: ['road', 'wood', 'steel'],
  }),
  make({
    name: 'Downhill Run',
    left: [12, 13], right: [28, 8],
    budget: 7000, stars: [6100, 5500],
    vehicles: ['truck', 'car', 'car'],
    materials: ['road', 'wood', 'steel'],
  }),
  make({
    name: 'Big Bus',
    left: [9, 9], right: [31, 9],
    posts: [{ x: 8, top: 18 }, { x: 32, top: 18 }],
    budget: 11000, stars: [9600, 8600],
    vehicles: ['bus'],
    materials: ['road', 'wood', 'steel', 'cable'],
  }),
  make({
    name: 'The Grand Gap',
    left: [4, 10], right: [36, 10],
    pillars: [{ x: 19, w: 2, top: 5 }],
    posts: [{ x: 3, top: 19 }, { x: 37, top: 19 }],
    budget: 14000, stars: [12200, 11000],
    vehicles: ['van', 'truck', 'bus'],
    materials: ['road', 'wood', 'steel', 'cable'],
    tip: 'The last one. Good luck, engineer!',
  }),
];
