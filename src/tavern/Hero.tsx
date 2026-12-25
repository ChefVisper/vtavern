import { useState } from "react";
import { X, Check, Upload, Shield, Leaf, WandSparkles } from "lucide-react";
import { type Character } from "./world";
import { mapCharacterCard } from "../generation/characterImport";

export function Hero({
  hero,
  save,
  close,
  editing,
}: {
  hero: Character;
  save: (h: Character) => Promise<void>;
  close: () => void;
  editing: boolean;
}) {
  const [h, set] = useState(hero),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  async function upload(f: File, card: boolean) {
    fail("");
    setBusy(true);
    try {
      if (f.size > 4 * 1024 * 1024) throw Error("Choose a file under 4 MB.");
      if (card) {
        const { result } = mapCharacterCard(JSON.parse(await f.text()));
        set({
          ...h,
          companion: result.title,
          persona: result.memory,
          greeting: result.startingText,
        });
      } else {
        const img = await createImageBitmap(f, {
          resizeWidth: 64,
          resizeHeight: 64,
          resizeQuality: "pixelated",
        });
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        canvas.getContext("2d")!.drawImage(img, 0, 0);
        img.close();
        set({ ...h, sprite: canvas.toDataURL() });
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not read this file.");
    } finally {
      setBusy(false);
    }
  }
  function picker(card: boolean) {
    return (
      <label className="pick-file">
        <Upload />
        {card ? "Import companion JSON" : "Upload sprite"}
        <input
          type="file"
          disabled={busy}
          accept={card ? ".json" : "image/png,image/jpeg,image/webp"}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file, card);
            e.target.value = "";
          }}
        />
      </label>
    );
  }
  return (
    <div className="overlay">
      <section className="box compact" role="dialog" aria-label="Character">
        <div className="bar">
          <h2>{editing ? "Edit character" : "Create character"}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        <div className="inside">
          <label className="field">
            Character name
            <input
              maxLength={80}
              value={h.name}
              onChange={(e) => set({ ...h, name: e.target.value })}
            />
          </label>
          <label className="field">
            Description
            <textarea
              rows={2}
              maxLength={4000}
              value={h.bio}
              onChange={(e) => set({ ...h, bio: e.target.value })}
            />
          </label>
          <h3>Player sprite</h3>
          <div className="tools">
            {(
              [
                ["Ranger", Leaf],
                ["Mage", WandSparkles],
                ["Knight", Shield],
              ] as const
            ).map(([name, Icon]) => (
              <button
                key={name}
                aria-pressed={h.sprite === name}
                onClick={() => set({ ...h, sprite: name })}
              >
                <Icon />
                {name}
              </button>
            ))}
            {h.sprite.startsWith("data:") && (
              <img width="36" height="36" src={h.sprite} alt="Custom sprite" />
            )}
            {picker(false)}
          </div>
          <h3>Companion</h3>
          <label className="field">
            Companion name
            <input
              maxLength={150}
              value={h.companion}
              onChange={(e) => set({ ...h, companion: e.target.value })}
            />
          </label>
          <label className="field">
            Persona
            <textarea
              rows={3}
              value={h.persona}
              onChange={(e) => set({ ...h, persona: e.target.value })}
            />
          </label>
          <label className="field">
            Greeting
            <textarea
              rows={2}
              value={h.greeting}
              onChange={(e) => set({ ...h, greeting: e.target.value })}
            />
          </label>
          {picker(true)}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="foot">
          <button
            className="cta"
            disabled={busy || !h.name.trim() || !h.companion.trim()}
            onClick={async () => {
              setBusy(true);
              try {
                await save({
                  ...h,
                  name: h.name.trim(),
                  companion: h.companion.trim(),
                });
              } catch {
                fail("Could not save the character. Check storage space.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Check />
            Save character
          </button>
        </div>
      </section>
    </div>
  );
}
