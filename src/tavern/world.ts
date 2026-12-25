import { uid } from "../types";

export const palette = {
  Walls: ["Stone wall", "Timber wall", "Hedge"],
  Doors: ["Door", "Gate"],
  Furniture: ["Chair", "Table", "Bed", "Sofa", "Chest", "Bookcase", "Wardrobe"],
  Lights: ["Lantern", "Campfire"],
  Floor: ["Grass", "Oak", "Stone", "Path", "Water", "Void"],
  Nature: ["Pine", "Bush", "Flowers", "Rock"],
  System: ["Player", "AI", "Tile"],
} as const;
export type Brush =
  (typeof palette)[keyof typeof palette][number] | "Erase" | "Pan";
export type Floor = (typeof palette.Floor)[number];
type Item = Exclude<Brush, Floor | "Pan" | "Erase" | "Player" | "AI" | "Tile">;
export type Point = { x: number; y: number };
export type Prop = { item: Item; open?: boolean; root?: string };
export type World = {
  id: string;
  created: number;
  name: string;
  width: number;
  height: number;
  player: Point;
  ai: Point;
  floor: Record<string, Floor>;
  props: Record<string, Prop>;
};
export type Character = {
  id: string;
  created: number;
  name: string;
  bio: string;
  sprite: string;
  companion: string;
  persona: string;
  greeting: string;
};
export type Capsule = {
  id: string;
  world: World;
  hero: Character;
  turn: number;
  updated: number;
  scene: string;
  memory: string;
};
export type Turn = { id: string; turn: number; action: string; reply: string };
export const key = (p: Point) => p.x + "," + p.y;
export const distance = (a: Point, b: Point) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const inside = (w: World, p: Point) =>
  p.x >= 0 && p.y >= 0 && p.x < w.width && p.y < w.height;
export const terrain = (w: World, p: Point) => w.floor[key(p)] ?? "Grass";
export const canStand = (w: World, p: Point) => {
  const prop = w.props[key(p)];
  return (
    inside(w, p) &&
    !["Water", "Void"].includes(terrain(w, p)) &&
    (!prop || prop.item === "Flowers" || (isDoor(prop.item) && !!prop.open))
  );
};
export const isDoor = (item: string) => item === "Door" || item === "Gate";
export const wide = (item: string) => ["Sofa", "Table", "Bed"].includes(item);
export const free = (w: World, p: Point) =>
  canStand(w, p) && distance(w.player, p) > 0 && distance(w.ai, p) > 0;
export function blankWorld(): World {
  return {
    id: uid(),
    created: Date.now(),
    name: "",
    width: 32,
    height: 32,
    player: { x: 15, y: 16 },
    ai: { x: 17, y: 16 },
    floor: {},
    props: {},
  };
}
export const newHero = (): Character => ({
  id: uid(),
  created: Date.now(),
  name: "",
  bio: "",
  sprite: "Ranger",
  companion: "Rowan",
  persona: "A traveling cartographer who is looking for a vanished village.",
  greeting:
    '*unrolls a map* "The path ends here. The village should be just beyond these trees."',
});

export function paint(w: World, p: Point, brush: Brush): World {
  if (!inside(w, p) || brush === "Pan") return w;
  const k = key(p),
    prop = w.props[k],
    occupied = !distance(w.player, p) || !distance(w.ai, p);
  if (brush === "Erase") {
    if (prop) {
      const props = { ...w.props },
        root = prop.root || k;
      delete props[root];
      if (wide(prop.item)) {
        const [x, y] = root.split(",").map(Number);
        delete props[key({ x: x + 1, y })];
      }
      return { ...w, props };
    }
    if (!w.floor[k]) return w;
    const floor = { ...w.floor };
    delete floor[k];
    return { ...w, floor };
  }
  if (brush === "Player" || brush === "AI") {
    if (!free(w, p)) return w;
    return { ...w, [brush === "Player" ? "player" : "ai"]: p };
  }
  if (
    brush === "Tile" ||
    (palette.Floor as readonly string[]).includes(brush)
  ) {
    if ((brush === "Water" || brush === "Void") && (occupied || prop)) return w;
    const floor = { ...w.floor };
    if (brush === "Tile" || brush === "Grass") delete floor[k];
    else floor[k] = brush as Floor;
    return { ...w, floor };
  }
  if (prop || !free(w, p)) return w;
  const item = brush as Item,
    props = { ...w.props, [k]: { item } };
  if (wide(item)) {
    const next = { x: p.x + 1, y: p.y };
    if (!free(w, next) || w.props[key(next)]) return w;
    props[key(next)] = { item, root: k };
  }
  return { ...w, props };
}
export function resizeWorld(w: World, width: number, height: number): World {
  if (![width, height].every((n) => Number.isInteger(n) && n >= 4 && n <= 256))
    throw Error("Use whole numbers from 4 to 256.");
  const result = { ...w, width, height };
  // Never silently trim a populated map.
  for (const coord of [...Object.keys(w.props), ...Object.keys(w.floor)]) {
    const [x, y] = coord.split(",").map(Number);
    if (!inside(result, { x, y }))
      throw Error("Clear the tiles outside the new bounds first.");
  }
  for (const side of ["player", "ai"] as const) {
    if (inside(result, result[side])) continue;
    const candidates = Array.from({ length: width * height }, (_, i) => ({
      x: i % width,
      y: Math.floor(i / width),
    }));
    const center = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
    const spawn = free(result, center)
      ? center
      : candidates.find((p) => free(result, p));
    if (!spawn) throw Error("Leave room for both characters.");
    result[side] = spawn;
  }
  return result;
}
export function starterWorld() {
  const w = blankWorld();
  w.id = "greenway";
  w.name = "Greenway Inn";
  const place = (x: number, y: number, item: Item) =>
    (w.props[key({ x, y })] = { item });
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const k = key({ x, y }),
        n = (x * 257 + y * 103 + x * y * 53) % 179;
      if (x >= 10 && x <= 21 && y >= 10 && y <= 19) {
        w.floor[k] = "Oak";
        if (x === 10 || x === 21 || y === 10 || y === 19)
          place(x, y, "Timber wall");
      } else if (x === 15 || x === 16 || y === 23) w.floor[k] = "Path";
      else if (x < 5 + Math.round(1.5 * Math.sin(y * 0.5)))
        w.floor[k] = "Water";
      else if (n < 32) place(x, y, "Pine");
      else if (n < 45) place(x, y, "Flowers");
      else if (n < 53) place(x, y, "Bush");
    }
  for (const x of [15, 16]) place(x, 19, "Door");
  for (const x of [11, 20]) for (const y of [11, 18]) place(x, y, "Lantern");
  for (const x of [12, 13, 14, 18, 19]) place(x, 11, "Bookcase");
  place(11, 15, "Chest");
  place(20, 15, "Wardrobe");
  place(16, 11, "Campfire");
  for (const x of [12, 18]) {
    place(x, 13, "Chair");
    place(x + 1, 15, "Chair");
    place(x, 17, "Chair");
  }
  let result = w;
  for (const x of [12, 18])
    for (const y of [14, 16]) result = paint(result, { x, y }, "Table");
  return result;
}
export function playerAction(
  w: World,
  p: Point,
): { world: World; action: string } {
  const d = distance(w.player, p),
    prop = w.props[key(p)];
  if (!inside(w, p)) throw Error("That is outside the map.");
  if (d === 0) return { world: w, action: "*waits*" };
  if (distance(w.ai, p) === 0) {
    if (d > 6) throw Error("Move within six tiles to wave.");
    return { world: w, action: d === 1 ? "*offers a handshake*" : "*waves*" };
  }
  if (d > 1) throw Error("Tap a neighboring tile to move or interact.");
  if (prop && isDoor(prop.item) && !prop.open) return toggle(w, p, prop);
  if (prop?.item === "Chest") return toggle(w, p, prop);
  if (
    prop &&
    ["Sofa", "Chair", "Bed", "Bookcase", "Wardrobe", "Table"].includes(
      prop.item,
    )
  )
    return {
      world: w,
      action:
        "*" +
        (
          {
            Sofa: "rests on the sofa",
            Chair: "takes a seat",
            Bed: "rests by the bed",
            Bookcase: "browses the books",
            Wardrobe: "checks the wardrobe",
            Table: "looks over the table",
          } as Record<string, string>
        )[prop.item] +
        "*",
    };
  if (!free(w, p)) throw Error("That tile is blocked.");
  return { world: { ...w, player: p }, action: "*moves to (" + key(p) + ")*" };
}
export function toggle(w: World, p: Point, prop: Prop) {
  if (distance(w.player, p) !== 1 || !distance(w.ai, p))
    throw Error("Stand next to the unoccupied tile.");
  return {
    world: {
      ...w,
      props: { ...w.props, [key(p)]: { ...prop, open: !prop.open } },
    },
    action:
      "*" +
      (prop.open ? "closes" : "opens") +
      " the " +
      prop.item.toLowerCase() +
      "*",
  };
}
export function moves(w: World) {
  const options = [w.ai];
  for (let y = w.ai.y - 1; y <= w.ai.y + 1; y++)
    for (let x = w.ai.x - 1; x <= w.ai.x + 1; x++)
      if (free(w, { x, y })) options.push({ x, y });
  return options;
}
export function offline(w: World, action: string, turn: number) {
  const ai = moves(w).reduce((best, p) =>
    distance(p, w.player) < distance(best, w.player) ? p : best,
  );
  const reply =
    action === "*offers a handshake*"
      ? "*shakes your hand*"
      : action === "*waves*"
        ? "*waves back*"
        : distance(ai, w.ai)
          ? "*steps closer*"
          : action.startsWith("*")
            ? "*looks around*"
            : ["*listens closely*", "*nods thoughtfully*", "*smiles*"][
                turn % 3
              ];
  return { ai, reply };
}
