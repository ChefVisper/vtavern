import { providers } from "../providers";
import { storage } from "../storage/stories";
import { readCredentials, credentialId } from "../storage/credentials";
import { tokenEstimate, totalOutput } from "../generation/thinking";
import {
  key,
  moves,
  distance,
  type Capsule,
  type Turn,
  type World,
} from "./world";
import { useStore } from "../store";
import { newStory } from "../types";

export function parseReply(raw: string, w: World) {
  const cleaned = raw
    .trim()
    .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
    .replace(/\s*\x60\x60\x60$/, "");
  const result = JSON.parse(cleaned);
  if (
    typeof result?.reply !== "string" ||
    !result.reply.trim() ||
    result.reply.length > 8000
  )
    throw Error("The companion did not return a valid reply.");
  const ai = moves(w).find((p) => key(p) === result.move) ?? w.ai;
  return { ai, reply: result.reply.trim() };
}
export async function companion(
  c: Capsule,
  log: Turn[],
  action: string,
  signal: AbortSignal,
) {
  const state = useStore.getState();
  const prefs =
    state.stories.find((s) => s.id === state.current) ??
    (await storage.pref("writing-preferences")) ??
    newStory();
  const connection = prefs.connection as ReturnType<
    typeof newStory
  >["connection"];
  const settings = {
    ...prefs.settings,
    streaming: false,
    stops: "",
    thinkingMaxTokens: prefs.settings.thinking
      ? prefs.settings.thinkingMaxTokens
      : 0,
  };
  const w = c.world,
    h = c.hero;
  const situation = {
    location: w.name,
    memory: c.memory,
    player: h.name,
    background: h.bio,
    companion: h.companion,
    persona: h.persona,
    playerTile: key(w.player),
    companionTile: key(w.ai),
    distance: distance(w.player, w.ai),
    legalMoves: moves(w).map(key),
    action,
  };
  const instruction =
    'Play the companion only. Reply in the language of the player. Use *actions* and "speech". Touch requires distance 1, gestures at most 6. Choose one legal destination or remain still. Output only JSON {"reply":"your response","move":"x,y"}.';
  const head = instruction + "\n" + JSON.stringify(situation);
  const limit = settings.context - totalOutput(settings) - 100;
  if (tokenEstimate(head) > limit)
    throw Error("Raise Max context or shorten character descriptions.");
  let context = "";
  for (const text of [
    ...log
      .slice(-12)
      .reverse()
      .map(
        (t) => h.name + ": " + t.action + "\n" + h.companion + ": " + t.reply,
      ),
    h.greeting,
    c.scene,
  ]) {
    if (tokenEstimate(head + context + text) > limit) break;
    context = text + "\n" + context;
  }
  const raw = await providers[connection.kind].generate({
    purpose: "game",
    prompt: "Prior scene:\n" + context + "\n" + head,
    connection,
    settings,
    key: readCredentials()[credentialId(connection)] || "",
    signal,
    onToken: () => {},
  });
  signal.throwIfAborted();
  try {
    return parseReply(raw, w);
  } catch {
    throw Error(
      "The model returned invalid turn JSON. Retry or switch to offline mode.",
    );
  }
}
export async function toDesk(c: Capsule, turns: Turn[]) {
  await useStore.getState().init();
  const story = newStory();
  const h = c.hero;
  story.title = c.world.name + " · " + h.name + " · " + c.turn;
  story.text = [
    c.scene,
    h.greeting && h.companion + ": " + h.greeting,
    ...turns.map(
      (t) => h.name + ": " + t.action + "\n" + h.companion + ": " + t.reply,
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
  story.memory.content = [
    c.memory,
    c.world.name,
    h.name + " — " + h.bio,
    h.companion + " — " + h.persona,
  ]
    .filter(Boolean)
    .join("\n");
  useStore.getState().add(story);
  await useStore.getState().flush();
  if (useStore.getState().saveError) throw Error(useStore.getState().saveError);
}
