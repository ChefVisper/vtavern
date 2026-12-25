import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Globe2,
  Plus,
  UserRound,
  Play,
  Pencil,
  Trash2,
  X,
  History,
  Check,
} from "lucide-react";
import { uid, type Story } from "../types";
import { Hero } from "./Hero";
import { Settings, preferences, type Options } from "./Settings";
import {
  blankWorld,
  newHero,
  type Capsule,
  type World,
  type Character,
  type Turn,
} from "./world";
import {
  removeEntry,
  catalog,
  saveWorld,
  saveHero,
  saveGame,
  readLog,
  loadGame,
} from "./library";
import { Playfield } from "./Playfield";
import "./tavern.css";

type Catalog = Awaited<ReturnType<typeof catalog>>;
const when = (n: number) =>
  new Date(n).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
type Props = {
  route: string;
  go: (route: string) => void;
  scene?: Pick<Story, "title" | "text" | "memory">;
};
export default function Tavern({ route, go, scene }: Props) {
  const [options, setOptions] = useState(preferences);
  const [list, setList] = useState<Catalog>();
  const [selected, setSelected] = useState({ worlds: "", characters: "" });
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<World>();
  const [hero, setHero] = useState<Character>();
  const [current, setCurrent] = useState<{ game: Capsule; log: Turn[] }>();
  function update(o: Options) {
    try {
      localStorage.setItem("vtavern-ui", JSON.stringify(o));
      setOptions(o);
    } catch {
      fail("Preferences could not be saved. Check your browser storage.");
    }
  }
  async function refresh() {
    const data = await catalog();
    setList(data);
    setSelected((s) => ({
      worlds:
        data.worlds.find((w) => w.id === s.worlds)?.id ||
        data.worlds[0]?.id ||
        "",
      characters:
        data.characters.find((h) => h.id === s.characters)?.id ||
        data.characters[0]?.id ||
        "",
    }));
  }
  useEffect(() => {
    let active = true;
    fail("");
    setEditing(undefined);
    setHero(undefined);
    setCurrent(undefined);
    async function load() {
      if (route.startsWith("play/")) {
        const game = await loadGame(route.slice(5));
        if (!game) throw Error("Save not found.");
        const log = await readLog(game.id, Math.max(1, game.turn - 39));
        if (active) setCurrent({ game, log });
      } else if (route !== "settings") await refresh();
    }
    void load().catch((e) => {
      if (active) fail(e.message || "Storage unavailable.");
    });
    return () => {
      active = false;
    };
  }, [route]);
  const home = () => go("home");
  function back() {
    if (editing) setEditing(undefined);
    else if (hero) setHero(undefined);
    else home();
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      await work();
    } catch (e) {
      fail(
        e instanceof Error ? e.message : "Could not save. Check your storage.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(type: "games" | "worlds" | "characters", id: string) {
    if (
      confirm(
        type === "games"
          ? "Delete this saved game and all its turns?"
          : "Delete this template? Existing games will keep their own copy.",
      )
    )
      await run(async () => {
        await removeEntry(type, id);
        await refresh();
      });
  }
  function create(type: "worlds" | "characters") {
    if (type === "worlds") setEditing(blankWorld());
    else setHero(newHero());
  }
  async function done(type: "worlds" | "characters", id: string) {
    setSelected((prev) => ({ ...prev, [type]: id }));
    await refresh();
    back();
  }
  const w = list?.worlds.find((w) => w.id === selected.worlds);
  const h = list?.characters.find((h) => h.id === selected.characters);
  function start() {
    if (!w || !h) return;
    void run(async () => {
      const game = {
        id: uid(),
        world: w,
        hero: h,
        updated: Date.now(),
        turn: 0,
        scene: scene?.text ?? "",
        memory: scene?.memory.content ?? "",
      };
      await saveGame(game);
      go("play/" + game.id);
    });
  }
  const turnsByWorld = new Map<string, number>();
  for (const save of list?.saves ?? [])
    turnsByWorld.set(
      save.worldId,
      (turnsByWorld.get(save.worldId) ?? 0) + save.turn,
    );
  function column(type: "worlds" | "characters") {
    const isWorld = type === "worlds",
      Icon = isWorld ? Globe2 : UserRound,
      title = isWorld ? "world" : "character";
    return (
      <section className="picker">
        <div className="bar">
          <h3>Select {title}</h3>
          <button aria-label={"Create " + title} onClick={() => create(type)}>
            <Plus />
          </button>
        </div>
        {list?.[type].map((entry) => {
          const active = entry.id === selected[type];
          const turns = turnsByWorld.get(entry.id) ?? 0;
          return (
            <div
              className={"choice " + (active ? "chosen" : "")}
              key={entry.id}
            >
              <button
                className="choose"
                aria-pressed={active}
                onClick={() => setSelected({ ...selected, [type]: entry.id })}
              >
                <span className="badge">
                  <Icon />
                </span>
                <span>
                  <b>{entry.name}</b>
                  <small>
                    {when(entry.created)}
                    {isWorld ? " · " + turns + " turns" : ""}
                  </small>
                </span>
                {active && <Check />}
              </button>
              <button
                aria-label={"Edit " + entry.name}
                onClick={() =>
                  "props" in entry ? setEditing(entry) : setHero(entry)
                }
              >
                <Pencil />
              </button>
              <button
                aria-label={"Delete " + entry.name}
                onClick={() => void remove(type, entry.id)}
              >
                <Trash2 />
              </button>
            </div>
          );
        })}
        {!list?.[type].length && (
          <button onClick={() => create(type)}>
            <Plus />
            Create {title}
          </button>
        )}
      </section>
    );
  }
  const play = route.startsWith("play/");
  return (
    <main className="tavern">
      {route === "settings" ? (
        <Settings options={options} update={update} close={home} />
      ) : hero ? (
        <Hero
          hero={hero}
          editing={!!list?.characters.some((i) => i.id === hero.id)}
          close={back}
          save={async (h) => {
            await saveHero(h);
            await done("characters", h.id);
          }}
        />
      ) : editing ? (
        <Playfield
          key={editing.id}
          template={editing}
          close={back}
          save={async (world) => {
            await saveWorld(world);
            await done("worlds", world.id);
          }}
          options={options}
          update={update}
          go={go}
        />
      ) : play && current?.game.id === route.slice(5) ? (
        <Playfield
          key={current.game.id}
          initial={current.game}
          history={current.log}
          close={home}
          options={options}
          update={update}
          go={go}
        />
      ) : (
        <section className="box">
          <div className="bar">
            <button aria-label="Main menu" onClick={home}>
              <ArrowLeft />
            </button>
            <h2>
              {route === "continue"
                ? "Continue"
                : route === "create"
                  ? "Create"
                  : scene
                    ? "Play this scene"
                    : "Start an adventure"}
            </h2>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="inside">
            {play || !list ? (
              !error && <p>Loading…</p>
            ) : route === "create" ? (
              <div className="create-cards">
                <button onClick={() => create("worlds")}>
                  <Globe2 />
                  Create world
                </button>
                <button onClick={() => create("characters")}>
                  <UserRound />
                  Create character
                </button>
                <button onClick={home}>
                  <X />
                  Exit
                </button>
              </div>
            ) : route === "continue" ? (
              <>
                {list.saves.length === 0 && (
                  <div className="empty">
                    <History />
                    <h3>No saved games yet</h3>
                    <p>Start an adventure to save your first turn.</p>
                    <button className="cta" onClick={() => go("start")}>
                      <Play />
                      Start
                    </button>
                  </div>
                )}
                {list.saves.map((g) => (
                  <div className="choice" key={g.id}>
                    <button
                      className="choose"
                      onClick={() => go("play/" + g.id)}
                    >
                      <span className="badge">
                        <Globe2 />
                      </span>
                      <span>
                        <b>
                          {g.name} · {g.hero}
                        </b>
                        <small>
                          Turn {g.turn + 1} ·{" "}
                          {new Date(g.updated).toLocaleString()}
                        </small>
                      </span>
                      <Play />
                    </button>
                    <button
                      aria-label={"Delete save " + g.name}
                      onClick={() => void remove("games", g.id)}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </>
            ) : (
              <>
                {scene && (
                  <p>
                    Starting from “{scene.title}”. This uses a copy of enabled
                    memory and the latest passage.
                  </p>
                )}
                <div className="pair">
                  {column("worlds")}
                  {column("characters")}
                </div>
                {h && (
                  <p className="pair-info">
                    Playing as <b>{h.name}</b> with <b>{h.companion}</b> ·{" "}
                    {options.online ? "AI companion" : "Offline companion"}
                  </p>
                )}
              </>
            )}
          </div>
          {["start", "scene"].includes(route) && (
            <div className="foot">
              <button className="leave" onClick={home}>
                Exit
              </button>
              <button
                className="cta"
                onClick={start}
                disabled={!w || !h || busy}
              >
                <Play />
                Start game
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
