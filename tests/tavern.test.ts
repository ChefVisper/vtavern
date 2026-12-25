import { describe, it, expect } from "vitest";
import {
  blankWorld,
  paint,
  canStand,
  moves,
  playerAction,
  toggle,
  offline,
  resizeWorld,
  starterWorld,
  free,
} from "../src/tavern/world";

describe("vTavern board", () => {
  it("creates a playable 32x32 starter map without sharing mutable state", () => {
    const a = starterWorld(),
      b = starterWorld();
    expect(a.width).toBe(32);
    expect(canStand(a, a.player)).toBe(true);
    expect(canStand(a, a.ai)).toBe(true);
    a.props["15,19"].open = true;
    expect(b.props["15,19"].open).toBeUndefined();
  });
  it("supports wide objects and erasing either half without overwrites", () => {
    const w = blankWorld(),
      a = paint(w, { x: 3, y: 3 }, "Bed");
    expect(free(a, { x: 4, y: 3 })).toBe(false);
    expect(paint(a, { x: 4, y: 3 }, "Pine")).toBe(a);
    expect(paint(a, { x: 4, y: 3 }, "Erase")).toEqual(w);
    expect(paint(w, { x: 31, y: 1 }, "Table")).toBe(w);
    expect(paint(w, { x: 14, y: 16 }, "Sofa")).toBe(w);
  });
  it("validates dimensions and relocates spawns on an empty map", () => {
    const w = resizeWorld(blankWorld(), 4, 5);
    expect(w.ai).not.toEqual(w.player);
    expect(canStand(w, w.player)).toBe(true);
    expect(canStand(w, w.ai)).toBe(true);
    expect(() => resizeWorld(starterWorld(), 8, 8)).toThrow();
    expect(() => resizeWorld(w, 20.5, 9)).toThrow();
  });
  it("checks moves, opens and closes adjacent doors, and blocks water", () => {
    const p = { x: 16, y: 16 };
    const w = paint(blankWorld(), p, "Door");
    expect(canStand(w, p)).toBe(false);
    const opened = playerAction(w, p).world;
    expect(canStand(opened, p)).toBe(true);
    expect(playerAction(opened, p).world.player).toEqual(p);
    expect(canStand(toggle(opened, p, opened.props["16,16"]).world, p)).toBe(
      false,
    );
    expect(() => playerAction(paint(blankWorld(), p, "Water"), p)).toThrow();
    expect(() => playerAction(w, { x: 21, y: 16 })).toThrow();
    expect(paint(w, w.ai, "Void")).toBe(w);
    expect(paint(w, w.player, "Stone wall")).toBe(w);
  });
  it("enforces gesture range, one-step companion movement and walkable tiles", () => {
    const w = blankWorld();
    expect(playerAction(w, w.ai).action).toContain("waves");
    const { ai } = offline(w, "Hello", 0);
    expect(moves(w)).toContainEqual(ai);
    expect(playerAction({ ...w, ai }, ai).action).toContain("handshake");
    expect(() =>
      playerAction({ ...w, ai: { x: 22, y: 16 } }, { x: 22, y: 16 }),
    ).toThrow();
    expect(moves(paint(w, ai, "Void"))).not.toContainEqual(ai);
    expect(moves({ ...w, ai })).not.toContainEqual(w.player);
  });
});
