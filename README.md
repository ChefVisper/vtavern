# vTavern 0.11.1

[Versioned roadmap and implementation notes in Turkish](TODO.md)

A turn-based pixel RPG with local saves and an AI provider for character turns. The interface, starter casts and generated NPC dialogue are in English. The old writing desk and the separate classic game are retired.

## Run on Android

Use Termux with Node.js 22 or newer. No build or npm install is needed to play.

```sh
pkg install git nodejs-lts
cd ~
git clone --depth 1 https://github.com/ChefVisper/vtavern.git
cd vtavern
node server.mjs
```

Open [vTavern](http://127.0.0.1:5173/) on the same device. Leave the server running. On a computer, use the same Git and Node commands. The server listens on loopback only.

If you used the first preview in **~/vtavern-hearth**, stop the old server with Ctrl+C. That shallow clone may only track the preview branch. Fetch main explicitly and switch once.

```sh
cd ~/vtavern-hearth
git fetch origin main:refs/remotes/origin/main
git switch -c main origin/main
node server.mjs
```

For subsequent updates, use the folder containing your main checkout, stop the server, then run these commands.

```sh
git pull --ff-only origin main
node server.mjs
```

## Switch between V1 and V2

Select **Settings → General → AI system** and save. V1 Classic is the default and uses the existing Master Prompt, raw template and per-save response count. V2 Director has independent prompt blocks and scheduling. Switching back keeps your V2 data. The engine choice, profiles, provider and model parameters are device-wide. Character details, private records, activities and items belong to the current game or starting design. You can keep an existing save.

## Play, write and see the scene

**Settings → General → RP mode** changes what the reader can see. The default is **Omniscient**. **Make main character** pins the person called “you” in English narration, even when you control someone else. Dialogue can use ordinary pronouns. After a perspective change the next prompt identifies the previous protagonist by name in earlier actions. The original journal stays intact. Only the speaker’s own example dialogue is supplied. An explicit speaker label belonging to a different visible character stops the turn so you can retry.

| Mode | Reader | Controlled character |
| --- | --- | --- |
| Omniscient | Recorded scenes and enabled V2 thoughts, with full character panels | Personal observations and knowledge |
| Live | Witnessed dialogue and actions, own thoughts and changes, visible tiles and outfits | Same personal evidence |
| God | Same unrestricted panels as Omniscient | Extra information about other characters and recent scenes when completing the character’s draft |

God knowledge is temporary prompt context. Changing control does not copy private records into another person's memory. Other NPCs always draw from their own observations. Older saves cannot recover events that were never recorded. Live filters the game interface. The world editor and local save data still contain the world.

- In the chat dropdown select **Play** for regular commands or **User · Alice** to write an event as Alice. Authored prose follows sight and hearing without moving the token or changing control. Use the usual game controls for physical moves.
- Type a prefix such as `She suddenly...` and press **Continue**. Or open a message with the pencil and press **Continue**. Review, edit and send or save. Each press requests a plain-text AI draft. Earlier single-field JSON continuations are also accepted. A draft can choose actions for your character just this once. To allow an additional player response during ordinary turns, enable **Let NPC replies also write my character’s response**. This is off by default. English prose safeguards cannot identify every possible phrasing.
- Plain actions appear in gray italics, `*emphasis or sounds*` in white and quoted dialogue in the speaker's color.
- Open your character and choose **Self actions**. Try **Brushing Teeth**, then add another activity. The active count opens individual end controls. Distinct activities have no fixed count limit. A shared activity still needs its distance and partner. The action picker also offers **Self**.
- **Clothing lore** is rebuilt from equipped items with each scene request. **Light** lists layers from outside in. An asterisk marks an exposed inner garment. **Full** gives slots, visibility and descriptions. An observer gets only visible clothing. Mark a visible inner layer in the outfit editor.

## V2 values and AI decisions

In **Characters → Mind**, choose **Custom needs**, **Custom DNA** or **Custom feelings** for the selected relationship. Define a name, behavioral meaning, endpoints and starting score, or describe an idea and use **Draft with AI**. Review before saving. A **Global definition** shares its meaning and starting score across stories on this device. Current values and switches remain individual. Choose the entry again to edit it.

| Value | Effect on the next decision |
| --- | --- |
| Needs | Every enabled pressure is sent, ranked highest first. 65 outranks 64. With an urgency threshold of 65 only the former qualifies for urgent local action. Similar scores may produce the same model choice. Built-in relief uses game actions. Custom pressure can grow by game hour and change by up to 5 per model decision. |
| Personality DNA | Enabled numeric scores and behavioral cues reach the model. Built-in modifiers account for selected perks, mood and conditions. Each axis can be excluded from AI decisions. |
| Feelings | Attitudes are directional. AI sees this person's enabled values for perceived people and can suggest changes for visible partners. Locks protect the relationship. Each AI delta is limited to ±5 and values stay between 0 and 100. |
| Memories | Importance raises recall priority. Confidence indicates belief. A striking rumor can be memorable and doubtful. Recency, matching words, location and available tokens also affect inclusion. |
| Intentions | Long is a persistent principle. The model may change short plans or abandon them while keeping that principle. |
| Private thoughts | Edit, disable or remove individual thoughts. The latest enabled thought can inform the character's next decision. Other characters cannot hear it. |

**Mind → V2** contains current values, memories, intentions and thoughts. The latter three have editable AI drafts. **Changes** in chat lists up to 120 recent updates with old and new scores. Causes include manual edits, time, actions and the model's explanation for a relationship change. **Settings → Prompts → Preview** and the V2 inspector show what was sent outside Live mode. These features use your selected model. Generated text and explanations can be mistaken.

### V2 quick start

1. Open **Settings → V2**. Choose **Balanced** and press **Apply**. The profile replaces the current draft. To preserve edits first give the draft a unique name and choose **Save copy**. Save Settings to persist changes. Cancel discards all draft changes, including deleted profiles.
2. In **Prompt manager**, use the checkboxes to disable individual blocks, arrows to change order and pencils to edit. Add your own instructions with **Custom block**. Core control and output rules stay fixed. Variables such as `{{char}}`, `{{heard_events}}` and `{{needs}}` expand in the scene message, after filtering. Preview the selected character in **Prompts** without making a request.
3. In **Behavior & realism**, choose how much dialogue and description you want. For a relaxed story try **Casual**. **Novel** favors rich prose. **Simulation** enables local routines and multi-turn cooking. **Fast** favors direct interactions with a shorter output cap. Choose **Needs & rates** to pause any of ten needs or adjust rates separately. The clock controls elapsed time.
4. Open **Characters → Mind → V2** to edit eight personality scores, current needs, short-term goal, hidden motive, hourly schedule, private memories and inventory. A routine can span midnight. Set a destination for automatic room travel. The optional local routine switch lets idle NPCs act on high needs. A three-stage cooking job advances on quiet turns in reach of the oven. With inventory enabled and room in the bag, it produces a meal. Give an item to an adjacent character or consume your own food or drink.
5. Use **AI Inspector** to review up to 16 recent decisions in the current session. Compare perception, sent request, parsed scene fields, delivery and state changes. It shows elapsed request time and reported usage when available. Saving with recording off clears the inspector. It can contain private fictional thoughts and memories. Connection headers and provider reasoning are excluded.

### Location and map context

V1 and V2 read the acting character’s tile before applying the next command. At Willow House, walking south from (45, 33) takes you from **Hall** to **Doorway** at (45, 34) and then **Bathroom** at (45, 35). The route can continue toward the center after you enter. The position of a visible person is reported separately. Hearing someone alone never supplies their location.

In **Settings → V2 → Prompt manager** you can edit, reorder or disable four map layers. Enabled layers supply their data automatically. Templates are optional and use the filtered records that fit the request.

| Layer | What the model gets | Template variables |
| --- | --- | --- |
| Location & zones | Region, current area, tile, doorway sides, visible people's areas and a room travel flag. Activity details controls the route. Room names remain available for travel. The guide describes the current built-in area and user labels. | `{{region}}`, `{{zone}}` or `{{location}}`, `{{position}}`, `{{doorway}}`, `{{travel}}`, `{{rooms}}`, `{{room_guide}}` |
| Items & furniture | Visible props, tile references, distance, reach and available verbs. Inventory handles carried items separately. | `{{items}}` |
| Ground blocks | Terrain underfoot and changes on adjacent visible tiles by compass direction. | `{{blocks}}` |
| Structure blocks | Nearby walls, windows, railings, wall lamps and doors with open or closed state and connected areas. | `{{structures}}` |

**Visual context** gates the three visible layers. The shared `objects` list prioritizes nearby usable fixtures and limits passive detail to six Manhattan steps. Turning off Location & zones omits map labels and named room commands from the prompt. Dialogue, memories and enabled activities may still mention places. Outside Live, **Settings → Prompts → Preview** shows the exact data for a selected character.

**Continue** uses the current room for a draft. When extending an earlier message, it uses the room saved with that message, when available to the writer. Older messages with no saved place receive no inferred location. Live writing for another person uses only shared visible props and omits their route.

### Waiting for a reply

**Settings → V2 → Performance & token budgets → AI on empty End Turn** is on by default, including existing V2 profiles. When you end a turn without acting, a selected NPC gets priority after pending conversations. With Everyone selected, normal rotation continues. If nobody is due, one eligible NPC can continue the scene even in Economy. This can add one paid response to an otherwise idle turn. Switch it off to restore the previous scheduling behavior.

Response and token budgets still apply. Set Background / turn to at least 1. If independent initiative is off, select an awake character. Selecting a character does not give them knowledge about you. A notification distinguishes a local wait from an AI turn where nothing reached your character.

### How V2 controls cost and knowledge

- **Economy** prioritizes player messages and shared interactions. **Hybrid** adds reactions to relevant sounds and periodic idle decisions. **Full AI** considers every eligible NPC in the active region. Increase both the response and background limits to run more NPCs. Defaults allow one response per turn. Each additional response can incur charges.
- **Performance & token budgets** sets input and output ceilings per request, a separate total per turn, recent history and memory allowances, background slots and parallelism. Zero total disables the extra turn cap. Each reservation uses estimated input plus maximum output. Deferred requests wait for a later turn. If one request exceeds the entire turn allowance, increase that allowance. A provider compatibility retry can still occur. Estimates vary by tokenizer.
- At parallelism 1, actors can react to earlier actions. Higher values group decisions from a common snapshot and apply validated commands in order. NPCs can continue accepted routes without another request. The player can stop an unfinished round.
- Perception switches control prompt evidence. They do not erase past events or change the map overlay. Memories distinguish episodes, knowledge, beliefs, secrets, rumors, promises and suspicions. A speaker can flag a spoken rumor. Only actual listeners receive the spoken claim. Model reliability varies. Keep private details out of shared cards, global notes and public speech.
- V2 weather uses three-hour periods or a fixed override. Optional weather discomfort accelerates discomfort in rain, storms or snow outside labeled rooms. For immersion without additional pressure, leave weather on and weather discomfort off.

## Main menu and saves

- Choose **Ember Inn** or **Willow House**. **New game** creates a named save at turn one. **Continue** opens the latest save for the selected world. Select any row in **Saved games** to return to an earlier story. Use **Worlds** in the game header to go back to this menu.
- To replay the house, select **Willow House → New game**, give the new story a name and start. The old story keeps its turn, dialogue, relationships, buildings, equipment, catalog and character memories.
- **New world** creates a separate design from an empty 64 × 64 meadow, the original house or the original inn and village. You can enter your own opening scene. It becomes the first log entry and an editable story note.
- **Build**, **Characters**, **Catalog** and **Story** in the main menu edit the starting design for future games. Use the mini map to edit another region. Select **New character** or **Generate with AI** to review and add cast members. **Set position** lets you tap a starting tile. **Start as** changes who you control at the beginning. Use **Main menu** to finish editing.
- Inside a running game, changes belong to that save unless you explicitly share a catalog entry. Each save has independent progress, undo history and chat drafts. Model connections and generation preferences are shared.

## Play

- **Worlds** is the first map-pin icon on small screens. Ember Inn preserves the original three regions. Willow House is a separate single region with a furnished home, two bedrooms, sitting room, living room, kitchen, bathroom, en suite, WC, entry, hallway and balcony. Its mini map includes room destinations. Select one to walk toward its center. Spend the remaining AP, end your turn, then press Continue to resume a longer route.
- Tap open ground to move. Each of eight directions costs 1 AP per step. Chat, doors and other interactions are free once in reach. **Settings → General → Max AP per turn** sets the base movement budget per character in this save. The default is 6. Enter a positive whole number. Existing spending stays with each person when you switch control or edit the limit. Sleep and injury still affect movement. Only **End turn** advances the clock and NPCs, even at zero AP. Hugs require a cardinal neighbor. Catalog actions have their own ranges. A chair is a valid seat but cannot be crossed on the way to a different tile. Open **Clock → Turn order** to reorder characters. Use Space to wait, WASD or the arrows to move, Q/E/Z/C for diagonals and B to build. Solid corners block diagonals. People can swap when a route is blocked or you select Move here / swap.
- Select a character or mention their name. Use double quotes for speech. Write gestures and movement directly. Use paired asterisks for emphasis or sound, as in `You tap the door twice. *Knock, knock.* "Alice?"` Recognized sounds use hearing. Other highlighted details follow sight. Only plain actions can issue movement commands. Spoken lines use each speaker’s color.
- **Run explicit actions typed in Play chat** is enabled by default. Disable it in General to write without triggering local movement. With it enabled, gestures such as “I tilt my head toward Alice” stay in chat. Incomplete routes keep your original line without presenting the attempted action to NPCs as an accomplished fact. Local narration supports direct actions such as **I walk to Alice**, **I sit down** and **I walk to the kitchen**. Freeform gestures and other actions become observed story events. The engine only moves a piece when it recognizes a supported action. Try telling Alice **"There’s something in your hair."**
- **Characters → Mind** lets you change seven directional relationship values from 0 to 100 with sliders or numbers. Each direction has its own lock. A model can propose a change of at most five points per dimension for its own character toward a perceived person. Hugs and conversations also have local effects.
- **Build** groups objects by structure, floors, furniture, kitchen, bath, decor and outdoors. Pick a size in **Footprint** and rotate with the arrow or **R**. Green shows a clear footprint. Red indicates a conflict and prevents partial placement. Hover and click with a mouse. On touch screens, tap once to preview and again to place, or press **Place**. Drag to pan.
- Walls, sofas, benches and other matching pieces join along both axes. Use the eraser on any tile of a newly placed multi-tile furnishing to remove the whole piece. **Undo** restores it in one step. Individual pieces, walls, hedges, rails and floors remain separately editable.
- Use the pin labeled **Label** and tap a tile inside a room with walls and at least one door. Edit its name and activities there. Open doors still mark the boundary. Broken enclosures disable the custom label until repaired. Room names appear in Build, the mini map destination list and optionally on the map.
- The notebook icon in **Scene log** opens story notes. Notes are shared with model-driven NPCs in that world. Use **Memory → Pinned facts** for a character’s private context. Each actor keeps up to 32 observations and 96 longer-lived facts. The prompt includes up to 12 recent observations and eight facts ranked by relevance and recency. Pin critical details to keep them in context. Model recall and interpretation can still vary.

## Character cards, perspective and time

- **Characters → Card** holds identity, age, measurements, description, personality, mannerisms and dialogue examples. The include switch controls the description sent to the model. The second switch shares the full card with characters who can see that person. Previously saved cards start unshared to preserve private descriptions. A character’s own traits and pinned memories remain separate. Keep secrets in **Memory**.
- **Make main character** pins the second-person perspective. For example, pin Katie to have Alice refer to Katie as “you” in narration. **Control** changes whose actions you enter. Unpin to follow the controlled character again.
- **Teleport** places someone on an unoccupied tile in the displayed region. Pan or zoom before tapping. Cancel with the X or Escape. A teleport stops travel and shared actions, costs 0 AP and can be undone.
- Tap the direction button to face one of eight directions for 0 AP. A step turns you toward the last tile you moved to. Vision combines close awareness and a forward cone by default. A rear view filters common English and Turkish facial cues, including smiles. Hearing remains independent. Describe gestures and speech in separate fragments for best results.
- Open the notebook for **Author’s note**, **Global memory** and **Clock**. Global memory holds the setting and history for every model-driven character in the current story. Edit **Story** on the main menu to set initial values for future games. Global memory and author notes stay in place through undo.
- Tap the turn counter to set the day, local time and minutes per completed turn (0 to pause). The scene light changes with time of day. This does not refill AP or expire effects.

## Status effects

Open **Characters → Overview → Status effects** and choose an effect. **Infinite** freezes its remaining turns for that character. The ∞ marker stays visible until you remove the effect or turn the switch off to resume its timer. Rest and washing only clear timed effects. Both AI modes receive the active effect and its duration.

In **Catalog → Status effects**, the same switch sets the default for future applications, including AI suggestions. Existing characters keep their current timers.

## Wardrobe and character behavior

Open **Characters → Outfit**. The paper doll previews the equipped layers. Select one of the twelve slots to review, equip or remove a piece. Hover or focus a slot for a description on desktop. The book opens Clothing, the lock protects automatic changes and **Fill** matches available pieces to the character description. The 48 starter items provide four cuts per slot. **Catalog → Clothing → Appearance** changes the cut and **Color** changes its dye for everyone wearing the piece. Try on an item before saving. **Equip** updates the world immediately. Existing saves keep their equipped pieces.

The model receives the names, slots and descriptions of its own outfit. It sees only other people's visible layers. A coat covers both tops. Trousers cover lower layers. Base layers become visible when nothing covers them. Use **Visible even under another layer** to expose details. Uncovered areas use the character’s plain skin tone on the map and in Outfit. The **Visible** and **Covered** indicators follow the same rules. A heard voice alone reveals no clothing or position.

Each NPC receives its own attitude toward each visible person and identified speaker. Friendship informs warmth, trust informs disclosure, respect informs whose advice carries weight, attraction influences interest, fear influences personal space, resentment influences conflict and familiarity informs shared references. Opposing feelings can coexist. These are cues for the model.

## Global catalog

- In **Catalog → Perks**, **Status effects**, **Clothing** or **Actions**, create or edit an entry, switch on **Global** and save it. A Global badge identifies shared entries. Existing and new games load the shared definition in this browser profile. Reopen a game to see changes made in another tab.
- **Global by default** preselects sharing for new entries in all four catalogs. The default starts off. You can override it per entry, including when saving an AI draft. Shared clothing uses a fixed slot. Create a new entry to change a shared slot.
- Changing a global definition affects all worlds that use it. Per-character assignments, tiers, timers and active interactions stay with their story. Switching sharing off keeps a local entry where edited. Other saves restore their own definitions, retaining a local copy for an assigned perk, effect or worn garment where needed. A separate local entry with a matching name takes precedence. No save files need to be reset.

## Shared spaces

- **Settings → Vision** offers Everything, Classic and Advanced. Everything reveals the active region. Classic keeps the 10-step forward half-plane with the original obstacles. Advanced is the starting mode, including for saves without a vision preference. Awake characters see the square around their tile (radius 2, up to 25 tiles including the center) and a 100° cone extending 12 tiles in their facing direction. Change the radius from 0 to 8, length from 1 to 32 and angle from 15° to 180°. Advanced blocks sight through walls, closed doors and wall lamps, including inside the close square. For the previous walls-only behavior, turn off **Closed doors and wall lamps block sight**. Windows and open doors still allow a view. Movement and physical interaction still follow their own collision and range rules.
- **Show vision area on map** highlights the close square in green, other visible tiles in blue and unseen tiles in navy. Pick any local viewer or combine all local NPCs. Enabling one overlay switches off the other overlay. Both senses continue to work.
- A heard voice can prompt a reply or a turn toward the speaker. A person facing away can still be present without revealing their expression. Missing or unavailable commands fall back to waiting while preserving valid narrative and existing travel. A model can also return plain scene prose without issuing a command. Invalid JSON fragments and service failures still report an error.
- **Settings → Hearing** offers Everything, Classic (default) and Advanced. Everything delivers speech across regions. Other regions keep their turns paused. Classic uses distance and direct sight. Advanced routes sound along the least muffled path through open space, around corners and through barriers. Closing a door reduces the chance of hearing. Seeing a gesture is separate from hearing a line.
- **Hearing multiplier** scales Classic range and Advanced sound propagation from 0× to 3×. Advanced mode has separate loss controls for walls and closed doors. Open doors let sound pass. **Defaults** restores 1×, 17 and 14. Everything ignores attenuation.
- Enable **Show hearing area on map** and select one character or all local NPCs. Green means certain, yellow through red means progressively less likely and navy means silent. The combined view uses the highest individual probability. The game rolls once per listener per spoken line. A listener can choose silence.
- Try **"Alice, let's go to the kitchen."** and leave the bathroom before pressing End turn. Her knowledge of the invitation persists. Accepted tasks move independently of the speaker. NPCs continue walking and pursuing their own plans outside your view. The engine matches room names and description words in English and Turkish. A model can infer broader associations.
- Select a free bed and choose **Lie down** to occupy that tile. Stand from the character panel or walk away. Mirrors, desks, plants, ovens and clocks also have contextual actions.
- Tap doors, chairs, tables, beds, wash fixtures, bookcases, drink sources, lights or TVs to see contextual actions. The route can bring you into reach. A blocked seat or sealed room may require changing the layout.
- In a character's overview, choose **Control** to play them where they stand, including in another region. Switching preserves AP already spent. Choose **Remove** to delete any other character from this world. To remove your current character, switch to another first.

## Interrupting plans and sharing actions

- Select Alice, send **"Go to the bathroom"** and end the turn. Before she gets there, try **"Come back"**, **"Geri gel"** or **"Stop here"** within hearing range. An accepted change replaces the old route before another step. The model can also cancel or redirect a trip on its own turn. An unheard command does not interrupt it.
### Action catalog

Choose **Catalog → Actions** or open a character and choose **Actions**. Use an existing entry, add one manually, or describe a new one with **Generate with AI**. Each entry has a name, description, color, duration and optional comma-separated chat triggers such as `play catch` or `parmak güreşi`.

**Min distance** and **Max distance** set the inclusive limits in whole tiles. Set both to 5 to require exactly five tiles. The minimum starts at 0 and the maximum must allow at least one tile between partners. **Self** actions ignore distance. Older saves keep the original intervals of 0–3, 4–6 or 7–10 tiles. Editing a catalog entry changes future actions. An ongoing action or approach keeps its original limits.

Distance is the sum of the horizontal and vertical differences. A diagonal step still costs 1 AP. Participants must have a clear line of sight in the same region. The acting character can approach or step back into range. If you run out of AP on the way, end the turn and choose **Continue** to resume. A blocked attempt is recorded as failed.

- **Instant** actions finish once in range. The scene log records the result and the character overview shows the recent outcome.
- **Continuous** actions show the partner and shared turn count in the upper-left card. Try `Alice ile parmak güreşi yapıyorsun`. Approaching counts as zero turns. Being too close or too far, a blocked line of interaction, leaving the region, falling asleep or pressing **End** stops the activity.
- For an uncatalogued activity, try `I play chess with Alice.` and press **End turn**. The model can select an existing action by ID or propose a new one in its normal reply. Recognition of free-form text depends on the model. These are roleplay interactions. A chess action has no separate board or automated winner.
- **Catalog → Actions → Discovered** holds unsaved proposals in this story. Choose **Use** to repeat one, or open it to edit the rules and **Save to catalog**. Check **Also add to future games in this world** to add a new entry to the starting catalog too. Existing playthroughs keep their own copy.

## Scene tools

- Scene log arrows or Ctrl+Z / Ctrl+Y away from text fields undo and redo up to 30 recent changes per save. This includes building, room tags, control, character state, movement and chat. Catalog definitions, shared notes and preferences stay current. A smaller reload buffer is kept in tab storage where available. A new action after undo replaces the future.
- **Regenerate last turn** replays the most recent completed round from just before End turn. It keeps player inputs and replaces that round's outcome. It can incur new provider charges. Stop cancels the pending result.
- A pencil next to a message lets you edit the whole message in one field or delete the message. Delivered copies and pending replies update by event ID. This preserves past movement, completed actions and relationship changes. Use Undo for a physical rewind. Dismiss a map notification by swiping to either side or tapping it.
- Ctrl+Up can rewind to edit your last message. Unsent drafts are kept per save and character in the same tab. Ctrl+Enter ends a turn. The notebook offers scene pace, tone and a one-round cue, consumed by a successful AI generation. Pacing and tone affect model writing only.

## Model connections

Open **Settings**, choose a provider, enter a key if needed, then click **Fetch models** or enter a model ID. Save the settings. The model, provider, endpoint and key persist across worlds and browser restarts on the same origin. Changing the provider or endpoint clears the key field. Use trusted endpoints that allow browser requests. **Forget connection** clears the stored connection.

The app stores the key encrypted in IndexedDB with a non-extractable browser key, outside game saves, history and prompt previews. Scripts running on the same origin or someone with access to your browser profile can still use the connection. Use a trusted device and the same localhost address and port. If the browser blocks persistent storage, the app displays a warning.

The vChat adapters were ported for OpenRouter, NanoGPT, OpenAI, Gemini, Groq, Mistral, DeepSeek, Together AI, KoboldCpp, AI Horde, custom chat and text completions. Availability depends on endpoint, account, model and browser CORS. Thinking controls follow the selected adapter and model. Only the response for the scene is used. The app does not store provider reasoning.

The default budget is one generated NPC response per turn. The addressed NPC gets priority. Characters outside the budget may continue their accepted routes. New instructions wait for their next model turn. Auto-fill buttons can make additional calls. Status suggestions are checked every three local turns by default, and setting zero disables new automatic effects. A provider may charge for usage. Model calls transmit the relevant character profile, visible scene, memories and notes. AI Horde jobs may be processed by third-party workers. Never include sensitive personal information. Stop cancels an uncommitted turn. If generation fails, a dialog displays the error code where available. The round stays uncommitted, including the clock, AP and status timers. Try again may submit fresh requests for earlier characters in that round.

### V1 prompt and shared generation controls

**Settings → Prompts → Reply length** offers **Brief** (20–45 words), **Detailed** (55–100, default) and **Immersive** (100–170). The ranges guide engaged replies. Model behavior and output limits still apply. Uninvolved NPCs can stay silent. Replies can alternate gestures and dialogue in order, such as `She checks the clasp. “Where did you find this?” She turns it over.` The engine handles movement and contact separately. Older act/say responses are supported too.

The Master Prompt asks for a physical beat or game command first. A character may spend the turn acting silently. An incidental observer may stay out of an exchange. Under **Settings → Prompts**, edit the system message and raw input template. Keep one `{{scene}}` placeholder and the structured action contract. **Use compact system** loads a shorter alternative for limited context windows. **Restore defaults** resets both editors. Save to apply changes. **Preview** assembles a selected NPC's request from the current form and snapshot without calling a provider. **Last sent** shows the last NPC request body for this save during the current page session. It excludes connection headers but may include private memories and notes.

**Settings → Parameters** controls Max context and output, sampling, penalties, seed and stop sequences. Options vary by adapter. Fields show the suggested values. Clearing one restores its suggestion. Use **Reset parameters** to clear earlier manual overrides. After updating, **Fetch models** again and save to use any model-specific parameter list and token caps published by the provider.

The suggested starting point for ordinary chat is 12,288 context tokens, 1,024 output tokens, temperature 0.8 and neutral extra samplers. Gemini and non-thinking DeepSeek start at 1.0. Some reasoning models omit sampling controls entirely. Neutral extras are omitted to reduce parameter conflicts. Top K 0 and seed −1 mean no explicit restriction or seed. Native adapters have smaller budgets. These are tunable starting points. The provider and model can impose tighter limits.

**Thinking effort** offers Auto, None, Min, Low, Medium, High and Max. Auto leaves the choice to the provider. The effective request level appears under the selector. Models with mandatory thinking can map None to their lowest supported level. Higher levels reserve more output space, especially with fixed Gemini 2.5 thinking budgets. Manual values override suggestions up to published caps. Check **Preview** for the exact request body before spending credits. For a recoverable HTTP 400 or 422 rejection, the adapter can try one corrected request. It can omit an unsupported parameter or shorten optional context for an input-length error. On a generic Gemini invalid argument, it can drop optional sampling and reasoning fields for that request. The saved settings remain unchanged. Authentication, quota and network errors do not trigger a retry. **Last sent** reflects the corrected request when used.

Max context reserves output first. The input estimate uses UTF-8 byte length, so a provider's tokenizer may differ. The app trims less relevant context before making a request, keeping the current request, active interaction and route intact. If the minimum payload still cannot fit, try the compact system, lower output or increase context. Custom templates and parameters persist across worlds in this browser.

### AI catalog drafts

Choose **Catalog → Perks / Status effects / Clothing / Actions → Generate with AI**. Describe an idea in your preferred language. Generating a draft uses your configured model and may incur charges. The request includes your idea and the expected format, without the roleplay scene. Review the English draft, edit the name, color, description and tiers, duration or slot as applicable. **Revise idea** lets you try again. Only **Save to catalog** adds an entry.

Read the [English roleplay prompt](game/prompt.js) and [source notes](PROMPT-SOURCES.md).

## Storage and tests

World designs and named saves autosave locally in your current browser profile. Keep the same browser, host and port when updating. Pre-0.5 inn and house saves appear as **Original save** under their respective worlds. Starting a new game leaves those saves intact. Clearing site data removes local progress. There is no cloud sync.

```sh
npm test
# Optional browser tests
npm ci
npx playwright install chromium
npm run test:browser
```

The browser checks use port 5174 by default and accept CHROMIUM_PATH for a local Chromium executable. Provider traffic is mocked in the tests. Game code runs directly from game/. Pixel art is drawn and cached locally. Every tile and clothing icon is 32 × 32 pixels. Characters share a 32 × 46 sprite between the map and Outfit and occupy one cell. See [Lucide license](game/LICENSE-lucide.txt) and [third-party notices](THIRD_PARTY_NOTICES.txt).
