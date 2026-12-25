import { useEffect, useState } from "react";
import { ConnectionPanel } from "../components/GenerationSettings";
import { useStore } from "../store";
import {
  credentialId,
  readCredentials,
  saveCredentials,
} from "../storage/credentials";
import { defaults, type Settings as Sampling } from "../types";
import { Maximize, X } from "lucide-react";

export const original = {
  online: false,
  size: 40,
  grid: false,
  build: "b",
  wait: " ",
  up: "w",
  left: "a",
  down: "s",
  right: "d",
  text: "#eef7ed",
  emphasis: "#a0b2a7",
  speech: "#8ee8a8",
  response: "#93ceff",
};
export type Options = typeof original;
export function preferences(): Options {
  try {
    return {
      ...original,
      ...JSON.parse(localStorage.getItem("vtavern-ui") || "{}"),
    };
  } catch {
    return { ...original };
  }
}
const controls = ["build", "wait", "up", "left", "down", "right"] as const;
const colors = ["text", "emphasis", "speech", "response"] as const;
const sliders = [
  ["temperature", "Temperature", 0, 2, 0.01],
  ["top_p", "Top P", 0, 1, 0.01],
  ["top_k", "Top K", 0, 200, 1],
  ["rep_pen", "Repetition penalty", 1, 2, 0.01],
  ["min_p", "Min P", 0, 1, 0.01],
  ["frequency_penalty", "Frequency penalty", -2, 2, 0.01],
  ["presence_penalty", "Presence penalty", -2, 2, 0.01],
  ["top_a", "Top A", 0, 1, 0.01],
] as const;
function AI() {
  const { stories, current, init, patch, ready, saveError } = useStore();
  const [keys, setKeys] = useState(readCredentials);
  const [status, setStatus] = useState("");
  useEffect(() => {
    void init();
    return () => {
      void useStore.getState().flush();
    };
  }, [init]);
  const story = stories.find((s) => s.id === current);
  if (!ready || !story) return <p>Opening connection settings…</p>;
  const id = credentialId(story.connection),
    s = story.settings;
  function change(name: keyof Sampling, n: number) {
    patch({ settings: { ...s, [name]: n } });
  }
  return (
    <>
      <p>
        Shared with the writing desk. For Claude, choose OpenRouter and select a
        Claude model.
      </p>
      <ConnectionPanel
        story={story}
        patch={patch}
        apiKey={keys[id] ?? ""}
        setKey={(key) => {
          const next = { ...keys, [id]: key };
          try {
            saveCredentials(next);
            setKeys(next);
          } catch {
            setStatus("This browser cannot store credentials.");
          }
        }}
        onStatus={setStatus}
      />
      <p role="status">{saveError || status}</p>
      <h3>Sampling</h3>
      {sliders.map(([name, label, min, max, step]) => {
        const value = s[name] ?? defaults[name] ?? 0;
        if (
          ["frequency_penalty", "presence_penalty"].includes(name) &&
          !["chat", "openrouter"].includes(story.connection.kind)
        )
          return null;
        if (name === "top_a" && story.connection.kind !== "openrouter")
          return null;
        if (
          story.connection.kind === "chat" &&
          ![
            "temperature",
            "top_p",
            "frequency_penalty",
            "presence_penalty",
          ].includes(name)
        )
          return null;
        return (
          <div className="slider-line" key={name}>
            <span>{label}</span>
            <input
              type="range"
              aria-label={label + " slider"}
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => change(name, +e.target.value)}
            />
            <input
              aria-label={label}
              key={value}
              type="number"
              defaultValue={value}
              min={min}
              max={max}
              step={step}
              onBlur={(e) => {
                const el = e.currentTarget;
                if (el.value && el.validity.valid) change(name, +el.value);
                else el.value = String(value);
              }}
            />
          </div>
        );
      })}
    </>
  );
}
export function Settings({
  options: o,
  update,
  close,
  initial = "AI",
}: {
  options: Options;
  update: (o: Options) => void;
  close: () => void;
  initial?: string;
}) {
  const [tab, setTab] = useState(initial);
  const [error, setError] = useState("");
  return (
    <div className="overlay">
      <section className="box compact" role="dialog" aria-label="Settings">
        <div className="bar">
          <h2>Settings</h2>
          <button aria-label="Close settings" onClick={close}>
            <X />
          </button>
        </div>
        <div className="tabs">
          {["AI", "Game", "Video", "Chat"].map((x) => (
            <button
              key={x}
              aria-pressed={tab === x}
              onClick={() => {
                setTab(x);
                setError("");
              }}
            >
              {x}
            </button>
          ))}
        </div>
        <div className="inside">
          {tab === "AI" && (
            <>
              <label className="toggle">
                <span>AI companion · one request per turn</span>
                <input
                  type="checkbox"
                  checked={o.online}
                  onChange={(e) => update({ ...o, online: e.target.checked })}
                />
              </label>
              <p>
                Off uses simple offline actions. When enabled, the provider
                receives character details, positions, scene and recent turns.
              </p>
              <AI />
            </>
          )}
          {tab === "Game" && (
            <>
              <h3>Keyboard shortcuts</h3>
              <p>
                Focus a key and press its replacement. Arrow keys also move.
              </p>
              {controls.map((k) => (
                <label className="binding" key={k}>
                  {k}
                  <input
                    readOnly
                    aria-label={"Key for " + k}
                    value={o[k] === " " ? "Space" : o[k].toUpperCase()}
                    onKeyDown={(e) => {
                      if (
                        e.key.length !== 1 ||
                        e.metaKey ||
                        e.altKey ||
                        e.ctrlKey
                      )
                        return;
                      e.preventDefault();
                      const key = e.key.toLowerCase();
                      if (controls.some((x) => x !== k && o[x] === key))
                        return setError("That key is already assigned.");
                      update({ ...o, [k]: key });
                      setError("");
                    }}
                  />
                </label>
              ))}
              <button
                onClick={() => {
                  update({
                    ...o,
                    ...Object.fromEntries(
                      controls.map((k) => [k, original[k]]),
                    ),
                  });
                  setError("");
                }}
              >
                Reset shortcuts
              </button>
            </>
          )}
          {tab === "Video" && (
            <>
              <label className="field">
                Tile size
                <select
                  value={o.size}
                  onChange={(e) => update({ ...o, size: +e.target.value })}
                >
                  {[24, 32, 40, 48, 56, 64].map((n) => (
                    <option key={n} value={n}>
                      {n} px
                    </option>
                  ))}
                </select>
              </label>
              <label className="toggle">
                Show grid while playing
                <input
                  type="checkbox"
                  checked={o.grid}
                  onChange={(e) => update({ ...o, grid: e.target.checked })}
                />
              </label>
              <button
                onClick={async () => {
                  try {
                    if (document.fullscreenElement)
                      await document.exitFullscreen();
                    else await document.documentElement.requestFullscreen();
                  } catch {
                    setError("Fullscreen is unavailable in this browser.");
                  }
                }}
              >
                <Maximize />
                Toggle fullscreen
              </button>
            </>
          )}
          {tab === "Chat" &&
            colors.map((k) => (
              <label key={k} className="binding">
                {k}
                <input
                  type="color"
                  aria-label={k}
                  value={o[k]}
                  onChange={(e) => update({ ...o, [k]: e.target.value })}
                />
              </label>
            ))}
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
    </div>
  );
}
