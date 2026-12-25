import { openDB, type DBSchema } from "idb";
import {
  starterWorld,
  newHero,
  type Capsule,
  type Turn,
  type Character,
  type World,
} from "./world";
export type Summary = {
  id: string;
  worldId: string;
  name: string;
  hero: string;
  turn: number;
  updated: number;
};
interface TavernDB extends DBSchema {
  worlds: { key: string; value: World };
  characters: { key: string; value: Character };
  games: { key: string; value: Capsule };
  summaries: { key: string; value: Summary };
  turns: { key: [string, number]; value: Turn };
}
const db = openDB<TavernDB>("vtavern-adventures", 1, {
  upgrade(d) {
    const worlds = d.createObjectStore("worlds", { keyPath: "id" }),
      heroes = d.createObjectStore("characters", { keyPath: "id" });
    d.createObjectStore("games", { keyPath: "id" });
    d.createObjectStore("summaries", { keyPath: "id" });
    d.createObjectStore("turns", { keyPath: ["id", "turn"] });
    worlds.add(starterWorld());
    heroes.add({
      ...newHero(),
      id: "arden",
      name: "Arden",
      bio: "A ranger who knows the old roads through the forest.",
    });
  },
});
export async function catalog() {
  const d = await db;
  const [worlds, characters, saves] = await Promise.all([
    d.getAll("worlds"),
    d.getAll("characters"),
    d.getAll("summaries"),
  ]);
  return {
    worlds: worlds.sort((a, b) => b.created - a.created),
    characters: characters.sort((a, b) => b.created - a.created),
    saves: saves.sort((a, b) => b.updated - a.updated),
  };
}
export const saveWorld = async (w: World) => (await db).put("worlds", w);
export const saveHero = async (h: Character) => (await db).put("characters", h);
export const loadGame = async (id: string) => (await db).get("games", id);
export async function saveGame(c: Capsule, t?: Turn) {
  const tx = (await db).transaction(
    ["games", "summaries", "turns"],
    "readwrite",
  );
  const { id, turn, world, hero, updated } = c;
  const writes: Promise<unknown>[] = [
    tx.objectStore("games").put(c),
    tx.objectStore("summaries").put({
      id,
      worldId: world.id,
      name: world.name,
      hero: hero.name,
      turn,
      updated,
    }),
    tx.done,
  ];
  if (t) writes.push(tx.objectStore("turns").add(t));
  await Promise.all(writes);
}
const range = (id: string, from: number, to: number) =>
  IDBKeyRange.bound([id, from], [id, to]);
export const readLog = async (id: string, from = 1, to = Infinity) =>
  (await db).getAll("turns", range(id, from, to));
export async function removeEntry(
  type: "games" | "worlds" | "characters",
  id: string,
) {
  const d = await db;
  if (type !== "games") return d.delete(type, id);
  const tx = d.transaction(["games", "summaries", "turns"], "readwrite");
  await Promise.all([
    tx.objectStore("games").delete(id),
    tx.objectStore("summaries").delete(id),
    tx.objectStore("turns").delete(range(id, 1, Infinity)),
    tx.done,
  ]);
}
