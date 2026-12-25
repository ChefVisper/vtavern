import { useLayoutEffect, useRef, useState } from "react";
import { Crosshair, Minus, Plus } from "lucide-react";
import {
  distance,
  key,
  terrain,
  wide,
  type World,
  type Point,
  type Prop,
} from "./world";

// Draw only the visible 16px cells. No per-tile DOM or continuous render loop.
function draw(
  c: CanvasRenderingContext2D,
  w: World,
  center: Point,
  s: number,
  grid: boolean,
  sprite: string,
  portrait?: HTMLImageElement,
) {
  const cols = c.canvas.width / s,
    rows = c.canvas.height / s;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#0b1a15";
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.imageSmoothingEnabled = false;
  const rect = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) => {
    c.fillStyle = color;
    c.fillRect(x, y, width, height);
  };
  function origin(p: Point) {
    c.setTransform(
      s / 16,
      0,
      0,
      s / 16,
      Math.round((p.x - center.x + cols / 2 - 0.5) * s),
      Math.round((p.y - center.y + rows / 2 - 0.5) * s),
    );
  }
  function object({ item, open }: Prop) {
    const dark = "#382827",
      wood = "#9b5c39",
      gold = "#efb967",
      ink = "#152a21";
    const size = wide(item) ? 32 : 16;
    rect(1, 11, size - 2, 4, "#111b1a66");
    switch (item) {
      case "Stone wall":
      case "Timber wall":
        rect(0, 0, 16, 16, item === "Stone wall" ? "#434948" : "#54352a");
        for (let i = 0; i < 3; i++)
          rect(
            0,
            i * 5,
            15,
            4,
            item === "Stone wall" ? "#8e9384" : i === 0 ? "#d99355" : "#935634",
          );
        rect(7, 5, 1, 4, dark);
        rect(0, 0, 16, 1, "#fff3");
        break;
      case "Pine":
      case "Bush":
      case "Hedge": {
        const pine = item === "Pine";
        rect(6, 8, 4, 7, "#5b3d26");
        for (let i = 0; i < 3; i++) {
          const y = (pine ? 9 : 11) - 4 * i,
            x = pine ? 1 + i * 2 : item === "Hedge" ? 0 : 1 + i;
          rect(x, y, 16 - 2 * x, 5, ink);
          rect(
            x + 1,
            y - 1,
            14 - 2 * x,
            4,
            ["#195038", "#23673b", "#41944b"][i],
          );
          rect(x + 1, y - 1, 4, 1, "#82b753");
        }
        break;
      }
      case "Rock":
        rect(2, 6, 12, 7, "#434f4c");
        rect(4, 4, 8, 7, "#838675");
        rect(5, 4, 5, 2, "#abb19b");
        break;
      case "Flowers":
        for (let i = 0; i < 3; i++) {
          rect(3 + i * 4, 7 + (i % 2) * 3, 1, 5, "#6da143");
          rect(
            2 + i * 4,
            5 + (i % 2) * 3,
            3,
            3,
            i === 1 ? "#fffba8" : "#f4a4a0",
          );
        }
        break;
      case "Lantern":
      case "Campfire":
        rect(2, 12, 12, 2, dark);
        rect(6, 4, 4, 9, wood);
        rect(1, 1, 14, 13, "#ffad3440");
        rect(4, 4, 8, 7, "#e97921");
        rect(5, 3, 6, 6, "#ffca41");
        rect(7, 5, 3, 5, "#fff8af");
        if (item === "Lantern") rect(3, 2, 10, 2, dark);
        else rect(7, 0, 2, 4, gold);
        break;
      case "Gate":
      case "Door":
        rect(0, 0, 2, 16, dark);
        rect(14, 0, 2, 16, dark);
        if (!open) {
          rect(2, 1, 12, 14, item === "Door" ? wood : "#71776c");
          for (let y = 2; y < 14; y += 5) rect(2, y, 12, 1, dark);
          rect(10, 8, 2, 2, gold);
        } else rect(2, 1, 2, 12, wood);
        break;
      case "Bookcase":
      case "Wardrobe":
        rect(1, 1, 14, 14, dark);
        rect(2, 2, 12, 12, wood);
        if (item === "Wardrobe") {
          rect(7, 2, 1, 12, dark);
          rect(6, 8, 4, 1, gold);
        } else
          for (let i = 0; i < 2; i++) {
            rect(2, 7 + i * 6, 12, 1, dark);
            for (let j = 0; j < 4; j++)
              rect(
                j * 3 + 2,
                2 + i * 6,
                2,
                5,
                ["#a13930", gold, "#709b78", "#577282"][(j + i) % 4],
              );
          }
        break;
      case "Chest":
        rect(1, open ? 1 : 5, 14, open ? 13 : 9, dark);
        rect(2, open ? 2 : 5, 12, 4, wood);
        rect(2, 10, 12, 3, wood);
        rect(7, 8, 2, 3, gold);
        break;
      default:
        rect(2, 5, size - 4, 9, dark);
        rect(1, 3, size - 2, 9, wood);
        rect(2, 3, size - 4, 1, "#e49e5e");
        if (item === "Chair" || item === "Sofa")
          rect(2, 1, size - 4, 5, item === "Chair" ? "#683921" : "#a2453a");
        if (item === "Bed") {
          rect(2, 3, 28, 9, "#943d32");
          rect(3, 4, 6, 7, "#fff2cd");
        }
        if (item === "Table") {
          rect(6, 5, 4, 4, "#e0b881");
          rect(7, 5, 2, 2, dark);
          rect(20, 6, 6, 4, "#abcfad");
        }
    }
  }
  const items: Array<[Point, Prop]> = [];
  for (
    let y = Math.max(0, Math.floor(center.y - rows / 2) - 1);
    y < Math.min(w.height, center.y + rows / 2 + 1);
    y++
  ) {
    for (
      let x = Math.max(0, Math.floor(center.x - cols / 2) - 2);
      x < Math.min(w.width, center.x + cols / 2 + 1);
      x++
    ) {
      const p = { x, y },
        t = terrain(w, p),
        n = (x * 73 + y * 139 + x * y * 47) % 53;
      origin(p);
      rect(
        0,
        0,
        16,
        16,
        {
          Grass: n % 3 ? "#397644" : "#387141",
          Oak: n % 2 ? "#a3754c" : "#a67550",
          Stone: "#777f71",
          Path: "#c09b60",
          Water: "#226965",
          Void: "#0b1a15",
        }[t],
      );
      if (t === "Oak")
        for (let i = 0; i < 4; i++) {
          rect(0, 4 * i, 16, 1, "#73452e5e");
          rect((i * 7 + n) % 16, 4 * i, 1, 4, "#73452e55");
        }
      if (t === "Grass" || t === "Path")
        for (let i = 0; i < 3; i++)
          rect(
            (n + 5 * i) % 14,
            (n * 3 + i * 8) % 14,
            2,
            1,
            i ? "#14201833" : "#f3e67940",
          );
      if (t === "Water") rect(n % 10, (n % 12) + 2, 5, 1, "#55b5a3");
      if (grid) {
        rect(0, 0, 16, 0.5, "#122a2755");
        rect(0, 0, 0.5, 16, "#122a2755");
      }
      if (distance(w.player, p) === 1 && !grid) rect(0, 0, 16, 16, "#fffaad14");
      const prop = w.props[key(p)];
      if (prop && !prop.root) items.push([p, prop]);
    }
  }
  for (const [p, prop] of items) {
    origin(p);
    object(prop);
  }
  for (const side of ["player", "ai"] as const) {
    const player = side === "player",
      color = player ? "#8bffc6" : "#ffb567",
      coat = player
        ? ((
            { Ranger: "#228560", Mage: "#845ab6", Knight: "#758f9e" } as Record<
              string,
              string
            >
          )[sprite] ?? "#228560")
        : "#c86832";
    origin(w[side]);
    rect(0, 0, 16, 16, player ? "#1ec67577" : "#f1903877");
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.strokeRect(0.5, 0.5, 15, 15);
    if (player && portrait) {
      c.drawImage(portrait, 1, 1, 14, 14);
      continue;
    }
    rect(4, 10, 8, 5, "#202523");
    rect(3, 8, 10, 5, coat);
    rect(3, 3, 10, 6, "#392a22");
    rect(5, 4, 7, 5, "#ffce93");
    rect(6, 6, 1, 2, "#2e2924");
    rect(10, 6, 1, 2, "#2e2924");
    rect(4, 2, 8, 3, coat);
    rect(5, 1, 5, 1, color);
    rect(4, 10, 8, 1, color);
    if (player && sprite === "Mage") rect(1, 4, 14, 1, "#563c79");
  }
}
export function Board({
  world,
  sprite,
  building,
  grid = false,
  size,
  select,
  panOnly,
}: {
  world: World;
  sprite: string;
  building: boolean;
  grid?: boolean;
  size: number;
  select: (p: Point, erase: boolean) => void;
  panOnly: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [offset, setOffset] = useState<Point | null>(null);
  const center = offset ?? world.player;
  const [zoom, setZoom] = useState(size);
  const drag = useRef<{
    x: number;
    y: number;
    center: Point;
    moved: boolean;
  } | null>(null);
  const [portrait, setPortrait] = useState<HTMLImageElement>();
  useLayoutEffect(() => {
    setZoom(size);
  }, [size]);
  useLayoutEffect(() => {
    setPortrait(undefined);
    if (!sprite.startsWith("data:image/")) return;
    const img = new Image();
    img.onload = () => setPortrait(img);
    img.src = sprite;
    return () => {
      img.onload = null;
    };
  }, [sprite]);
  useLayoutEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d", { alpha: false })!;
    const render = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      draw(ctx, world, center, zoom, building || grid, sprite, portrait);
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [world, center, zoom, building, grid, sprite, portrait]);
  useLayoutEffect(() => {
    setOffset(null);
  }, [world.player]);
  function pick(x: number, y: number, erase: boolean) {
    const r = ref.current!.getBoundingClientRect();
    select(
      {
        x: Math.round(center.x + (x - r.left - r.width / 2) / zoom),
        y: Math.round(center.y + (y - r.top - r.height / 2) / zoom),
      },
      erase,
    );
  }
  return (
    <div className="board">
      <canvas
        ref={ref}
        aria-label="World map"
        onContextMenu={(e) => {
          e.preventDefault();
          if (
            building &&
            !(
              "pointerType" in e.nativeEvent &&
              e.nativeEvent.pointerType === "touch"
            )
          )
            pick(e.clientX, e.clientY, true);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, center, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!d.moved && Math.hypot(dx, dy) < 7) return;
          d.moved = true;
          setOffset({
            x: Math.min(world.width - 1, Math.max(0, d.center.x - dx / zoom)),
            y: Math.min(world.height - 1, Math.max(0, d.center.y - dy / zoom)),
          });
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerUp={(e) => {
          if (e.button === 0 && drag.current && !drag.current.moved && !panOnly)
            pick(e.clientX, e.clientY, false);
          drag.current = null;
        }}
      />
      <div className="zoom-tools">
        <button
          aria-label="Zoom out"
          disabled={zoom <= 16}
          onClick={() => setZoom(zoom - 8)}
        >
          <Minus />
        </button>
        <button aria-label="Center player" onClick={() => setOffset(null)}>
          <Crosshair />
        </button>
        <button
          aria-label="Zoom in"
          disabled={zoom >= 80}
          onClick={() => setZoom(zoom + 8)}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}
