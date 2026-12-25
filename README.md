# vTavern 0.2

A turn-based pixel RPG with local saves, playable offline or with an optional language model. The interface, starter casts and generated NPC dialogue are in English. The old writing desk and the separate classic game are retired.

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

For subsequent updates, use the folder containing your main checkout, stop the server, then run:

```sh
git pull --ff-only origin main
node server.mjs
```

## Play

- **Worlds** is the first map-pin icon on small screens. Ember Inn preserves the original three regions. Willow House is a separate single region with a furnished home, two bedrooms, sitting room, living room, kitchen, bathroom, en suite, WC, entry, hallway and balcony. Its mini map includes room destinations. Select one and press Continue to finish a long walk.
- Tap open ground to move. A step or opening a door costs one action point. Contact requires a cardinal neighbor. A chair is a valid seat but cannot be crossed on the way to a different tile. Each character gets a turn. Tap the turn number to reorder them. Use Space to wait, WASD or the arrows to move, and B to build.
- Select a character or mention their name. Use double quotes for speech. **You open your arms. "Alice, come hug me."** combines an action with dialogue. Asterisks around an action are optional. The two small buttons above the input wrap selected text. Spoken lines use each speaker’s color.
- Local narration supports common actions such as **I walk to Alice**, **I sit down** and **I walk to the kitchen**. Freeform gestures and other actions become observed story events. The engine only moves a piece when it recognizes a supported action. Local responses are limited to scripts and simple intent matching. Try telling Alice **"There’s something in your hair."**
- **Characters → Mind** lets you change seven directional relationship values from 0 to 100 with sliders or numbers. Each direction has its own lock. A model can propose a change of at most five points per dimension for its own character toward a perceived person. Hugs and conversations also have local effects.
- **Outfit** has separate upper and lower layers and underwear. Add items under **Catalog**. **Build** groups objects by structure, floors, furniture, kitchen, bath, decor and outdoors. Select an item and tap a tile. Undo is available until you finish building.
- The notebook icon in **Scene log** opens story notes. Notes are shared with model-driven NPCs in that world. Use **Memory → Pinned facts** for a character’s private context. Each actor keeps up to 32 observations and 96 longer-lived facts. The prompt includes up to 12 recent observations and eight facts ranked by relevance and recency. Pin critical details to keep them in context. Model recall and interpretation can still vary.

## Model connections

Open **Settings**, choose a provider, enter a key if needed, then click **Fetch models** or enter a model ID. Enable AI turns and save. Connections last for the tab session. Changing the provider or endpoint clears the current key. Use trusted endpoints that allow direct browser requests. The default is local mode.

The vChat adapters were ported for OpenRouter, NanoGPT, OpenAI, Gemini, Groq, Mistral, DeepSeek, Together AI, KoboldCpp, AI Horde, custom chat and text completions. Availability depends on endpoint, account, model and browser CORS. OpenRouter and NanoGPT have an optional Thinking effort control for supported models. Only the response for the scene is used. The app does not store provider reasoning.

The default budget is one generated NPC response per turn. The addressed NPC gets priority. Remaining characters can keep moving and acting locally. Auto-fill buttons can make additional calls. Status suggestions are checked every three local turns by default, and setting zero disables new automatic effects. A provider may charge for usage. Model calls transmit the relevant character profile, visible scene, memories and notes. AI Horde jobs may be processed by third-party workers. Never include sensitive personal information. Stop cancels an uncommitted turn. Failed generation falls back to local behavior.

Read the [English roleplay prompt](game/prompt.js) and [source notes](PROMPT-SOURCES.md).

## Storage and tests

Each world autosaves in the current browser profile and origin. Keep the same browser, host and port when updating. Existing inn saves upgrade in place, preserving progress, custom data and earlier dialogue. Reset affects the selected world. Clearing site data removes local progress. There is no cloud sync.

```sh
npm test
# Optional browser tests
npm ci
npx playwright install chromium
npm run test:browser
```

The browser checks use port 5174 by default and accept CHROMIUM_PATH for a local Chromium executable. Provider traffic is mocked in the tests. Game code runs directly from game/. Pixel art is drawn locally. See [Lucide license](game/LICENSE-lucide.txt) and [third-party notices](THIRD_PARTY_NOTICES.txt).
