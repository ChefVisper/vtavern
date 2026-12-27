# NPC prompt and state design

Reviewed December 25, 2026. The executable prompt in [game/prompt.js](game/prompt.js) is original English text. External presets were inspected as reference data. No upstream prompt text, macros, regex packs or extension code is shipped or executed.

## Materials inspected

- dptgreg’s [SillyTavernAI release post](https://www.reddit.com/r/SillyTavernAI/comments/1xlwk7j/new_preset_update_freaky_frankenstein_56_gem4/) links [Freaky Frankenstein 5.6 Internal States Argon](https://www.mediafire.com/file/3es8xaws5bthrgw/Freaky_Frankenstein_5.6_Internal_States_Argon_Edition_%25281%2529.json/file) and [6.0 Micro FrankenWIRE](https://www.mediafire.com/file/rdzuvou7fg8er61/Freaky_Frankenstein_6.0_Micro_FrankenWIRE_%25281%2529.json/file). The retrieved JSON contained 65 and 47 prompt entries respectively. The [later announcement](https://www.reddit.com/r/SillyTavernAI/comments/1yfwnwm/freaky_frankenstein_a_community_built_preset_new/) discussed 5.8 Complete as forthcoming. A newer downloadable release could not be verified.
- Arif-salah’s [Megumin Suite 11.5 announcement](https://www.reddit.com/r/SillyTavernAI/comments/1y3p3gl/megumin_suite_115_bug_fixes_gemini_jb_and_new/) points to the [Megumin Suite repository](https://github.com/Arif-salah/Megumin-Suite/tree/99a3a6d87c4033e68730cfae5ff524260d00fb99). Inspected the V11 Universal JSON (27 prompt entries), memoryCore, npcBank, notebook worker and keyword retrieval. The Universal preset has extension placeholders. Importing the preset alone would leave important fields empty. The upstream project lists CC BY-NC 4.0.
- [SillyTavern group chat documentation](https://docs.sillytavern.app/usage/core-concepts/groupchats/) informed active-speaker isolation. Model discovery and optional thinking settings follow the earlier vChat adapters in this repository, [OpenRouter model listing](https://openrouter.ai/docs/api-reference/list-available-models) and [reasoning controls](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens).

## What changed for a tile engine

The stable system message covers one actor, voice, imperfect knowledge, subtext, personal goals, physical constraints and the permitted JSON output. The varying payload includes only that actor’s perspective, public observations, private memory and room names. A visible object uses its tile reference. The engine validates that reference against what the actor saw. Other fields cannot set an actor’s position.

Freaky Frankenstein’s treatment of limited knowledge, positioning and evolving relationships suggested using engine-checked perception and directional changes. Megumin’s separation of character records, current scene and longer-lived facts suggested distinct history, recall and pinned notes. All storage and retrieval here are local to vTavern. Short lists bound context growth. The model never needs a 4,096-tile dump.

The engine accepts one action intent and optional speech or gesture. Seat reservations, current occupancy, reachable tiles, closed doors and remaining movement are checked at execution time. A long walk retains its goal between turns. Its opening line and relationship change are applied once. Recent facts are fallible and editable pinned context takes priority. No prompt can guarantee every model will remember every event or choose the desired response.
## Version 0.3

Reviewed [Writer’s Block Unlimited v2](https://www.reddit.com/r/SillyTavernAI/comments/1wwkoxh/update_writers_block_unlimited_v2_an_extremely/) and [v5](https://www.reddit.com/r/SillyTavernAI/comments/1yp9jut/preset_writers_block_unlimited_v5_build_your_own/) release discussions. These suggested variable response length and independent control over tone and pacing. vTavern lets the player steer one round without giving the model control of the human character.

The revised prompt connects the hearing result to an actor’s own observations. It separates voices from visible people, gives names and activities of known rooms, asks for a concrete destination on agreement and supports a follow-up goal on arrival. The engine can recognize a short verbal agreement to a clear invitation if the model returns wait. A specific use action must match the verbs currently available for a visible object. Movement and task continuation run locally even outside the camera.

The scene controls draw on the older vChat next-instruction and history features, plus SillyTavern’s [chat editing and alternate replies](https://docs.sillytavern.app/usage/chatting/), [author notes](https://docs.sillytavern.app/usage/core-concepts/authors-note/) and [shortcuts](https://docs.sillytavern.app/usage/hotkeys/). Here a revision rewinds gameplay as well as text, and regeneration replaces a full NPC round.

## Version 0.4

The full and compact prompts share the same action protocol. They distinguish a new destination, recall, cancellation, a sustained pair activity and its end. The model can propose a label and a next move. The game checks visibility, physical adjacency and elapsed turns independently.

The [vChat generation controls](https://github.com/ChefVisper/vchat-writing/blob/main/src/components/GenerationSettings.tsx) and [prompt inspector](https://github.com/ChefVisper/vchat-writing/blob/main/src/components/PromptInspector.tsx) informed the sampling options, shared preferences and template preview. vTavern builds both preview and live requests with the same adapter. Its scene placeholder contains one character's state and observations. Catalog drafts use a separate single-entry format and require review.

## Version 0.5

NPC requests now include the save’s action catalog. The engine gives a chat-trigger match priority in a short context window. A catalog ID resolves to stored duration and distance rules. If the model proposes a new activity, the game validates the target, label, range and duration, then keeps the proposal in that playthrough for review. The prompt distinguishes completed instant events from ongoing turns. Character and catalog generation requests each receive a separate brief without scene history.

## Version 0.6

The revised full and compact prompts request a single ordered reply that can mix multiple gestures and spoken lines. The engine handles sight, hearing, memory and movement separately. Speaker-specific social cues come only from that character’s outgoing relationship. The same visibility rules power the wardrobe and model observations. The prompt inspector includes the selected reply length and the final context after trimming.

## Version 0.7

The scene payload separates worldContext from each named characterDescription. The main character determines narrative perspective, while controlled identifies who enters player actions. The prompt gives an example with Katie as the viewpoint and Alice as the responding actor. The clock, facing, side seen and bed posture come from the current simulation.

A speaker can be heard outside the field of view. Observers who see someone's back receive no matching facial gesture in their event history. This filter uses common English and Turkish expressions. Describing a gesture separately from speech improves the distinction. A spoken claim about a smile can still be heard.

Only the engine resolves tiles, collision and object verbs. A failed model request leaves the draft simulation uncommitted. The prompt inspector can show exactly what the actor received, including the effects of context trimming.

## Version 0.8 · Master Prompt

Reviewed the JSON presets as reference data only. The shipped prompt was written for the vTavern command schema. No external extensions, macros or preset files run in the game.

- [Freaky Frankenstein 5.8 COMPLETE](https://github.com/vanta-jack/silly-assistant/blob/09699019c3b083686a8c0950e62e99444038f71a/ff-5.8/docs/references/Freaky%20Frankenstein%205.8%20COMPLETE.json) by dptgreg, via a community archive. Its modules separate perceived events, autonomous goals, physical detail and speech. vTavern passes only the actor’s observations and marks the difference between a bystander and an addressee.
- [Megumin Suite V11 Universal](https://github.com/Arif-salah/Megumin-Suite/blob/main/Presets/Megumin%20Suite%20V11%20Universal.json) by Arif-salah. Its scene, history, notebook and current-turn slots informed the separation of persistent facts from immediate instructions. The game fills its own fields directly.
- [Writer’s Block Unlimited V5](https://github.com/deiomo/Writer-s-Block-Unlimited/blob/main/WBU%20V5%20Github%20%281%29.json) by deiomo. Its separate pacing, dialogue density and tone options inspired using response length for the whole scene, including silent action.

The new output contract separates a visible beat, optional sound, optional speech and physical follow-through from the actual simulation command. Unquoted prose in a mixed reply is narration, even when the entire response contains no speech. The editor and composer use the same markup. Editing keeps the original audience for each observed channel and never repeats a movement command.
