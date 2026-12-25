import { memo, useState, useEffect, useRef, useLayoutEffect } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Settings as Gear,
  Hammer,
  Send,
  UserRound,
  Save,
  Feather,
  Hand,
  Eraser,
  Hourglass,
  Check,
  Footprints,
  DoorOpen,
  MessageCircle,
  Square,
  X,
  Layers,
  HeartHandshake,
  Move,
  Bot,
  User,
  Grid2x2,
} from "lucide-react";
import { Board } from "./Board";
import { Hero } from "./Hero";
import { Settings, type Options } from "./Settings";
import {
  distance,
  key,
  isDoor,
  paint,
  palette,
  offline,
  playerAction,
  resizeWorld,
  toggle,
  type Brush,
  type Capsule,
  type World,
  type Turn,
  type Point,
} from "./world";
import { saveGame, readLog } from "./library";
import { companion, toDesk } from "./ai";

type Props = {
  initial?: Capsule;
  history?: Turn[];
  template?: World;
  options: Options;
  update: (o: Options) => void;
  go: (route: string) => void;
  close: () => void;
  save?: (w: World) => Promise<void>;
};
const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Check your browser storage.";
const Message = memo(function Message({
  text,
  o,
  ai = false,
}: {
  text: string;
  o: Options;
  ai?: boolean;
}) {
  return (
    <div className="message" style={{ color: o.text }}>
      {text.split(/(\*[^*\n]+\*|"[^"\n]+"|“[^”\n]+”)/g).map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : part.startsWith("*") ? (
          <em key={i} style={{ color: o.emphasis }}>
            {part.slice(1, -1)}
          </em>
        ) : (
          <span key={i} style={{ color: ai ? o.response : o.speech }}>
            {part}
          </span>
        ),
      )}
    </div>
  );
});
const icons = { Player: User, AI: Bot, Tile: Grid2x2 };
export function Playfield({
  initial,
  history = [],
  template,
  options: o,
  update,
  go,
  close,
  save,
}: Props) {
  const [game, setGame] = useState(initial);
  const [w, setWorld] = useState((template ?? initial?.world)!);
  const [changed, dirty] = useState(false);
  const [log, setLog] = useState(history);
  const [building, setBuild] = useState(!!template);
  const [panel, setPanel] = useState(true);
  const [tab, setTab] = useState<keyof typeof palette>(
    template ? "System" : "Walls",
  );
  const [brush, setBrush] = useState<Brush>("Pan");
  const [error, fail] = useState("");
  const [dialog, setDialog] = useState("");
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [dimensions, setDimensions] = useState({
    width: String(w.width),
    height: String(w.height),
  });
  const request = useRef<AbortController | null>(null);
  const chat = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  const [old, setOld] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const oldest = old[0]?.turn ?? log[0]?.turn ?? 1;
  const [pending, setPending] = useState(false);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  useLayoutEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [game?.turn, panel, building]);
  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail("");
    try {
      await work();
    } catch (e) {
      fail(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function commit(next: Capsule, t?: Turn) {
    const saved = { ...next, updated: Date.now() };
    await saveGame(saved, t);
    setGame(saved);
    setWorld(saved.world);
    dirty(false);
    if (t) {
      setLog((prev) => [...prev.slice(-39), t]);
      setOld([]);
    }
  }
  function doTurn(world: World, action: string, sent = false) {
    if (!game || building || busy || dialog) return;
    void run(async () => {
      const control = new AbortController();
      request.current = control;
      setPending(o.online);
      try {
        const result = o.online
          ? await companion({ ...game, world }, log, action, control.signal)
          : offline(world, action, game.turn);
        control.signal.throwIfAborted();
        const turn = game.turn + 1;
        setPending(false);
        await commit(
          { ...game, world: { ...world, ai: result.ai }, turn },
          { id: game.id, turn, action, reply: result.reply },
        );
        if (sent) setInput("");
      } catch (e) {
        if (!control.signal.aborted) throw e;
      } finally {
        request.current = null;
        setPending(false);
      }
    });
  }
  function select(p: Point, erase = false) {
    if (busy || dialog) return;
    fail("");
    if (building) {
      const next = paint(w, p, erase ? "Erase" : brush);
      if (next !== w) {
        setWorld(next);
        dirty(true);
      } else if (!erase && brush !== "Erase" && brush !== "Pan")
        fail(
          "Use an empty, walkable tile. Large furniture needs two free tiles.",
        );
      return;
    }
    try {
      const result = playerAction(w, p);
      doTurn(result.world, result.action);
    } catch (e) {
      fail(errorMessage(e));
    }
  }
  function toggleBuild() {
    if (busy) return;
    fail("");
    if (building && game && changed) {
      void run(async () => {
        await commit({ ...game, world: w });
        setBuild(false);
      });
    } else setBuild(!building);
    setBrush("Pan");
  }
  function applySize() {
    try {
      const next = resizeWorld(w, +dimensions.width, +dimensions.height);
      setWorld(next);
      dirty(true);
      fail("");
      return next;
    } catch (e) {
      fail(errorMessage(e));
    }
  }
  function leave() {
    if (!busy && (!changed || confirm("Discard unsaved map edits?"))) close();
  }
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        busy ||
        dialog ||
        e.repeat ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const k = e.key.toLowerCase();
      if (k === o.build) {
        e.preventDefault();
        toggleBuild();
        return;
      }
      if (!game || building) return;
      if (k === " " && e.target instanceof HTMLButtonElement) return;
      const dir =
        k === o.up || k === "arrowup"
          ? [0, -1]
          : k === o.left || k === "arrowleft"
            ? [-1, 0]
            : k === o.down || k === "arrowdown"
              ? [0, 1]
              : k === o.right || k === "arrowright"
                ? [1, 0]
                : k === o.wait
                  ? [0, 0]
                  : null;
      if (dir) {
        e.preventDefault();
        select({ x: w.player.x + dir[0], y: w.player.y + dir[1] });
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  const nearby: Point[] = [];
  for (let x = w.player.x - 1; x <= w.player.x + 1; x++)
    for (let y = w.player.y - 1; y <= w.player.y + 1; y++) {
      const p = { x, y },
        prop = w.props[key(p)];
      if (
        distance(w.player, p) === 1 &&
        distance(w.ai, p) > 0 &&
        prop?.open &&
        isDoor(prop.item)
      )
        nearby.push(p);
    }
  const range = distance(w.player, w.ai);
  const openPanel = panel && (!building || !!template);
  const historyRows = old.concat(log);
  const header = game?.hero;
  const editable = !!template;
  return (
    <div className="playfield">
      <header className="play-head">
        <button onClick={leave} disabled={busy} aria-label="Leave map">
          <ArrowLeft />
        </button>
        <button
          aria-pressed={building}
          disabled={busy}
          onClick={toggleBuild}
          title={"Build (" + o.build.toUpperCase() + ")"}
          aria-label={building ? "Finish building" : "Build"}
        >
          {building ? <Check /> : <Hammer />}
          <span>{building ? "Done" : "Build"}</span>
        </button>
        <div className="map-name">
          <b>{w.name || "New world"}</b>
          <small>
            {game ? "Turn " + (game.turn + 1) : w.width + " × " + w.height} ·{" "}
            {changed
              ? "Unsaved"
              : game
                ? o.online
                  ? "AI"
                  : "Offline"
                : "World editor"}
          </small>
        </div>
        {game && (
          <button
            title="Copy game to writing desk"
            aria-label="Copy game to writing desk"
            disabled={busy || building}
            onClick={() =>
              void run(async () => {
                await toDesk(game, await readLog(game.id));
                go("write");
              })
            }
          >
            <Feather />
            <span>Write</span>
          </button>
        )}
        <button
          title="Settings"
          aria-label="Settings"
          disabled={busy}
          onClick={() => setDialog("AI")}
        >
          <Gear />
        </button>
        {(!building || editable) && (
          <button
            aria-label={openPanel ? "Hide panel" : "Show panel"}
            onClick={() => setPanel(!panel)}
          >
            {openPanel ? (
              <ChevronRight />
            ) : game ? (
              <MessageCircle />
            ) : (
              <ChevronLeft />
            )}
          </button>
        )}
      </header>
      <div className="field-body">
        <section className="map">
          <Board
            world={w}
            sprite={header?.sprite ?? "Ranger"}
            building={building}
            grid={o.grid}
            size={o.size}
            select={select}
            panOnly={building && brush === "Pan"}
          />
          {error && (
            <div role="alert" className="map-error">
              {error}
              <button aria-label="Dismiss" onClick={() => fail("")}>
                <X />
              </button>
            </div>
          )}
          {pending && (
            <button
              className="cancel-turn"
              onClick={() => request.current?.abort()}
            >
              <Square />
              Stop turn
            </button>
          )}
          {game && !building && (
            <div className="actions">
              <button disabled={busy} onClick={() => select(w.player)}>
                <Hourglass />
                Wait
              </button>
              <button disabled={busy || range > 6} onClick={() => select(w.ai)}>
                {range === 1 ? (
                  <>
                    <HeartHandshake />
                    Handshake
                  </>
                ) : (
                  <>
                    <Hand />
                    Wave
                  </>
                )}
              </button>
              {nearby.map((p) => (
                <button
                  key={key(p)}
                  disabled={busy}
                  title={key(p)}
                  onClick={() => {
                    const a = toggle(w, p, w.props[key(p)]);
                    doTurn(a.world, a.action);
                  }}
                >
                  <DoorOpen />
                  Close {key(p)}
                </button>
              ))}
              <small>
                <Footprints />
                {key(w.player)}
              </small>
            </div>
          )}
          {building && (
            <div className="build-tools">
              <div className="scroller">
                {(Object.keys(palette) as (keyof typeof palette)[])
                  .filter((k) => editable || k !== "System")
                  .map((k) => (
                    <button
                      key={k}
                      aria-pressed={tab === k}
                      onClick={() => {
                        setTab(k);
                        setBrush("Pan");
                        fail("");
                      }}
                    >
                      {k}
                    </button>
                  ))}
              </div>
              <div className="scroller">
                <button
                  aria-pressed={brush === "Pan"}
                  onClick={() => setBrush("Pan")}
                >
                  <Move />
                  Pan
                </button>
                <button
                  aria-pressed={brush === "Erase"}
                  onClick={() => setBrush("Erase")}
                >
                  <Eraser />
                  Erase
                </button>
                {palette[tab].map((name) => {
                  const Icon = icons[name as keyof typeof icons] ?? Layers;
                  return (
                    <button
                      key={name}
                      aria-pressed={brush === name}
                      onClick={() => setBrush(name)}
                    >
                      <Icon />
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
        {openPanel && template && (
          <aside className="build-side">
            <h3>Build menu</h3>
            <label className="field">
              World name
              <input
                value={w.name}
                maxLength={80}
                onChange={(e) => {
                  setWorld({ ...w, name: e.target.value });
                  dirty(true);
                }}
              />
            </label>
            <div className="dimensions">
              {(["width", "height"] as const).map((k) => (
                <label className="field" key={k}>
                  {k === "width" ? "Width" : "Height"}
                  <input
                    type="number"
                    value={dimensions[k]}
                    onChange={(e) => {
                      setDimensions({ ...dimensions, [k]: e.target.value });
                      dirty(true);
                    }}
                  />
                </label>
              ))}
              <button onClick={applySize}>Resize</button>
            </div>
            <p className="hint">
              Drag to pan. Select a tool and tap to place. Erase removes an
              object first, then the floor. System sets spawn points.
            </p>
            <div className="tools">
              <button className="leave" onClick={leave}>
                Exit
              </button>
              <button
                className="cta"
                disabled={busy || !w.name.trim()}
                onClick={() => {
                  const next = applySize();
                  if (next && save)
                    void run(() => save({ ...next, name: next.name.trim() }));
                }}
              >
                <Save />
                Save world
              </button>
            </div>
          </aside>
        )}
        {openPanel && game && header && (
          <aside className="chat-side">
            <div className="bar">
              <h3>Chat</h3>
              <button
                disabled={busy}
                title="Character management"
                aria-label="Character management"
                onClick={() => setDialog("hero")}
              >
                <UserRound />
                {header.companion}
              </button>
              <button
                aria-label="Chat settings"
                title="Chat settings"
                onClick={() => setDialog("Chat")}
              >
                <BookOpen />
              </button>
            </div>
            <div className="log" ref={chat} aria-live="polite">
              {oldest > 1 ? (
                <button
                  disabled={loading}
                  onClick={async () => {
                    setLoading(true);
                    const top = chat.current?.scrollHeight ?? 0;
                    try {
                      const earlier = await readLog(
                        game.id,
                        Math.max(1, oldest - 40),
                        oldest - 1,
                      );
                      setOld([...earlier, ...old]);
                      requestAnimationFrame(() => {
                        if (chat.current)
                          chat.current.scrollTop =
                            chat.current.scrollHeight - top;
                      });
                    } catch (e) {
                      fail(errorMessage(e));
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  Earlier turns
                </button>
              ) : (
                <>
                  {game.scene && (
                    <details>
                      <summary>Opening scene</summary>
                      <p>{game.scene}</p>
                    </details>
                  )}
                  {header.greeting && (
                    <>
                      <b>{header.companion}</b>
                      <Message text={header.greeting} o={o} ai />
                    </>
                  )}
                  <small>Turn 1 started</small>
                </>
              )}
              {historyRows.map((t) => (
                <div key={t.turn}>
                  <b className="you">{header.name}</b>
                  <Message text={t.action} o={o} />
                  <b>{header.companion}</b>
                  <Message text={t.reply} o={o} ai />
                  <small>
                    Turn {t.turn} ended · Turn {t.turn + 1} started
                  </small>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (input.trim()) doTurn(w, input.trim(), true);
              }}
            >
              <textarea
                rows={1}
                aria-label="Message"
                placeholder={
                  o.online
                    ? "Message " + header.companion + "…"
                    : "Message · offline mode"
                }
                maxLength={4000}
                value={input}
                disabled={busy}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <button
                aria-label="Send"
                className="cta"
                disabled={!input.trim() || busy}
              >
                <Send />
              </button>
            </form>
          </aside>
        )}
      </div>
      {dialog === "hero" && game ? (
        <Hero
          hero={game.hero}
          editing
          close={() => setDialog("")}
          save={async (hero) => {
            await commit({ ...game, hero });
            setDialog("");
          }}
        />
      ) : (
        dialog && (
          <Settings
            options={o}
            update={update}
            initial={dialog}
            close={() => setDialog("")}
          />
        )
      )}
    </div>
  );
}
