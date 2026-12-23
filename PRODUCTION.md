# In Every Universe, It's You — production bible

A playable love letter. Built in real time with WebGL. Every pixel is generated live, and every sound is synthesised, so the core experience ships with **zero external assets**. Your photos, your words and (later) generated character footage are layered on top.

---

## 0 · Status (v2, 23 Dec evening): "actually take me into our lives"

| Piece | State |
|---|---|
| Opening, gate, observatory | Kept from v1 |
| **Inside every universe** (`src/chapters/home.js`) | **New.** Tap a planet → fly in → through its clouds → a night landscape of towns, roads and a river → fall toward one light → it becomes a fogged window → through the frame → she wipes the glass → the two of you. She can look around (drag or tilt); the line arrives when she's ready; she leaves when she taps. Snow, embers, stardust or lamplight dust drift in front depending on the world |
| Home shots, 8 of 12 | **Done**, generated from your photo (`public/universes/`): humans, dogs, hamsters, pandas, superheroes, teddy bears, celestial, grew old |
| Home shots, 4 of 12 | **You make these** with `references/CHATGPT-PROMPTS.md`: dragons, robots, time, penguins. A planet stays hidden until its image exists, so there are no dead ends |
| Observatory | 12 worlds. A visited world carries a tiny photo of its home on a golden orbit |
| Ending | Alignment → the path → Earth → clouds → **the album** (one page per life, each with a handwritten note) → your real photo → "Out of all the things…" → the closing words |
| Removed | "Still forming", opening dates, the stars mini-game (`stars.js` kept on disk, unused), the favourite-photo secret (the album's last page does that job now) |

Test any world directly: `?at=world&id=pandas`. Album and closing words: `?at=letter`.

---

## 1 · Run, edit, test, ship

```bash
cd ~/Desktop/"In Every Universe"
npm run dev            # http://localhost:5173, plus a Network URL to open on the S24 on the same Wi-Fi
npm run build          # → dist/  (upload this folder anywhere static)
```

- **Everything personal lives in `public/content.js`**: every line on screen, the letter, the universe names and numbers, photos, the favourite photo, the voice note. Save and refresh; no rebuild needed in dev. After `npm run build`, `dist/content.js` is still a plain editable file.
- **Photos:** put them in `public/memories/` and list them in `memories: [...]` in the order they should drift past. Portrait or square photos work best. Keep each under ~600 KB (long edge 1600 px is plenty).
- **Draft mode** (`draft: true`): placeholder frames show where photos go. **Set `draft: false` before sending.** Empty blanks then hide themselves.
- **Shortcuts for testing** (add to the URL): `?at=gate`, `?at=observatory`, `?at=stars`, `?at=finale`, `?at=letter`, and `&reset` to forget progress. `&fast` speeds up the holds (testing only).
- **Her progress is saved** on her phone. Coming back offers *Return to the observatory*, and after the ending, *Read the letter again*.
- **Hosting:** any static host. Simplest is to drag `dist/` onto Netlify Drop for a private link. The page already tells search engines not to index it; just don’t post the link anywhere public.

---

## 2 · What I need from you, in priority order

1. **Photos for Home** (8–20): ordinary, candid, blurry ones included. Screenshots of chats count. → `public/memories/`
2. **One favourite photo** for the final secret, as ordinary as possible. → `favouritePhoto`
3. **Read the letter in `content.js` and make it yours.** I kept your words and only tidied the rhythm. It should sound like you, not like a film.
4. **Dates that mean something** to use as universe numbers (e.g. the day you met → `0314`). They'll read as mysterious designations; only she'll know.
5. **Her name**, if you want it anywhere (optional; "my love" works).
6. *(Optional)* **A voice note** (20–60 s, recorded somewhere quiet) → `voiceNote`. It plays softly under the letter.
7. *(For the next universes)* **2–3 reference photos of each of you**: face front, three-quarter, full body. Plus anything she always wears, carries, or does.

---

## 3 · Creative direction

**The idea, in one line.** The universe is the setting; she is the story. Every chapter is the same event in a different body: two separate lights, and her hand bringing them together.

**Where I departed from the brief, and why**

- **She causes every meeting.** Nothing advances on a button. Her held finger brings the two lights together, wakes the gate, and bends space between two stars. By the end she has physically done the thing the letter says.
- **The motif is completed by her.** The three-note phrase (A · E · C♯, "you · and · me") plays its first note when she starts holding, its second halfway, and its last at the moment the lights touch. She plays our song without knowing it.
- **Stars was built first, not Humans.** It's the only universe that needs no character assets, so it could be finished properly now. It's also the emotional peak, so it sets the quality bar for everything after it.
- **The observatory is a dome around her, not a path.** She stands at the centre and the worlds hang at different depths around her. The view gently settles on the nearest world so she never stares at empty space.
- **Little Things is a Christmas ornament.** The brief suggested an ornament as a transition. Instead it became the world itself: a glass bauble hanging on a thread from somewhere off-screen, with a whole Earth inside.
- **The ending is a path, not a montage.** Every world she visited falls into line on one golden thread. The camera travels it, past every version of you, to the most ordinary planet at the end.
- **No HUD, no coordinates, no "13.8 billion years".** Time passing is shown by a galaxy forming behind the stars, never stated.

**The mythology of the gate (The Threshold).** An armillary gate older than light. Five machined rings of dark, lathe-turned titanium. Three broken outer arcs are the ruins of rings that once existed. An accretion disc of dust crosses it at a slant, and that slant is what gives it scale. At its heart is an obsidian mirror that becomes a window. **Its glyphs use only two kinds of stroke: a bar and a dot. Him and her.** Even the light it reflects is two long blades, amber on the left and ocean blue on the right. Nobody will notice on a first visit, which is the point.

**The recurring detail (second-visit rewards).**

| Where | How "the two of us" appears |
|---|---|
| First screen | Two seeds of light, amber and blue, swaying |
| Sound button | Two dots that pulse, out of phase |
| Chapter 00 | The two lights themselves, with their trails |
| The gate | Bar and dot glyphs; amber and blue reflections in every surface |
| The ornament world | Amber and blue window reflections on the glass |
| Earth 909 | The two stars |
| The letter | The two lights, finally resting, orbiting each other above "My love," |

Amber (`#ffb36a`) is always him. Ocean blue (`#6cc6ff`) is always her. Champagne (`#e8d2a2`) is what happens when they meet.

---

## 4 · Storyboard

| # | She sees | She hears | She does | It responds | Camera | Out |
|---|---|---|---|---|---|---|
| 0 | Black. Two small swaying seeds. "Headphones on. Lights low. Touch the light." | Nothing | Taps the light | Sound wakes; the screen dissolves | — | Fade |
| 00a | A distant point of light. "Hey, my love." | Wind, a low A drone | — | Stars are born a few at a time | Static, breathing | — |
| 00b | Lines arrive word by word out of blur. Two lights appear and wander with trails | Two bells | — | Nebula fades up | Slow push toward the far light | — |
| 00c | "Do you think we'd still find each other?" · *Touch and hold* | Silence | **Holds** | The lights drift closer; release and they drift apart. Notes A, then E | Still | — |
| 00d | They touch: a ripple through space-time, a flash. They become one champagne light that sinks into the dark | C♯, a deep ripple | — | Silence, then the gate catches light out of the black | Dolly toward the gate | — |
| 01a | The gate. "Let's find out." · *Hold to open it* | Bowed metal, sub-bass | **Holds** | Rings spin up and tilt, glyphs ignite from the top, dust is pulled inward, space lenses; release and it all decays | Creeps forward with her charge | — |
| 01b | The portal irises open: multiple Earths inside, through liquid glass. "Somewhere out there, there are a million versions of us." | The floor drops out (sub fall), an open-fifth choir, the motif high | — | Rings at full speed | Pushes in until the gate fills the frame | Warp + white wash *through* the portal |
| 02 | The observatory: worlds suspended around her. *Drag to look around · Tap a world* | A pad and space wind | Drags, taps | Each world sings its own bell note; the name appears like a film title | Flies to the world; parallax with the phone | Tap again → dive into the atmosphere |
| 909a | Two stars at opposite corners. "In this one, there's nothing left of us but light." A galaxy slowly forming | Low pad | — | Stars drift on separate paths | Breathing | — |
| 909b | *Hold anywhere to bend space* | A sub-bass well under her finger | **Holds** | Space lenses at her finger and both stars fall toward it. *(If she struggles, after ~35 s the universe quietly helps)* | — | — |
| 909c | Capture → they spiral into orbit, trails braiding | A bell each time they pass | — | The orbit tightens, the pair rises to centre | — | — |
| 909d | Their light overlaps and the whole nebula lights up from within in its own violet and indigo | Choir + motif, fortissimo | — | — | — | — |
| 909e | **Complete silence.** Then the words beneath the pair | One piano note | — | — | — | Pull back until the pair is a single point → it *is* the twin-star world in the observatory, now with a golden orbit |
| ∞a | All worlds fall into line along a golden thread running up the frame; Earth at the end. "But out of all the universes I could've existed in…" | A bell motif | — | The thread draws itself | Rises high above the path | — |
| ∞b | "Somehow, I got this one." | A long whoosh | — | — | Travels the path past every world | Dive into Earth's atmosphere |
| ∞c | Clouds rushing, then slowing; day turns to dusk. Your photos drift toward her one by one | Wind; a sparse piano phrase | — | — | — | Dusk deepens |
| ∞d | "The one where I actually met you." | Piano | — | — | — | Night falls; the two lights return |
| L | The letter, paragraph by paragraph as she scrolls; the two lights resting together above it | Piano (and your voice, if added) | Scrolls | — | — | — |
| ♥ | "Would you like to see my favourite universe?" → your photo → **This one.** | The motif, an octave up, on piano | Taps | — | — | Rests there |

---

## 5 · Production bible

**Colour.** Obsidian `#020206`, midnight navy, cosmic indigo, ocean blue `#6cc6ff` (her), warm amber `#ffb36a` (him), champagne `#e8d2a2` (together), ivory `#f2ebdf` for type. Every universe may own a palette, but the grade stays the same everywhere: ACES filmic, soft vignette, a whisper of grain, a touch of chromatic aberration at the edges.

**Typography.** *Instrument Serif Italic* for everything said to her, appearing word by word out of blur. *Instrument Serif Roman* for world names (film-title weight). *Satoshi Medium*, small caps, wide tracking, for designations and quiet hints. Nothing else. Type never sits on a card or panel.

**Camera.** Always physically motivated: dolly, push, pull, fall. No cuts inside a chapter. Every exit is a scale or material transition (through a portal, into an atmosphere, a pair of stars shrinking into a single point) — never a fade to black. The phone's tilt adds a few degrees of parallax everywhere.

**Motion.** Slow in, slow out (`sine.inOut`, `power3.inOut`). The only fast moments are the warps. Lines arrive over ~2 s and leave over ~1.3 s.

**Materials.** Lathe-turned titanium with clearcoat (the gate); hand-made iridescent glass (the ornament); knitted wool with seams and running stitches (Earth 024); bioluminescent veins (077); sun granulation and limb darkening (the stars). Light comes from lighting, not glow: bloom only catches what's genuinely bright.

**Sound.** One motif, many voices. Glass bell (void), bowed metal (gate), choir pad (stars), music box (teddy, planned), light-pulse synth (aliens, planned), plain close piano (home and letter). Silence is used deliberately twice: after the lights touch, and after the stars meet.

---

## 6 · Character system (replaceable until photos arrive)

Until real likenesses exist, **identity is carried by colour and behaviour, not faces**, which is also what makes the stars chapter work.

Rules every universe must follow once characters exist:
- **Him:** a warm amber accent (scarf, light, markings, glow).
- **Her:** an ocean-blue accent, plus a tulip somewhere in frame.
- **One gesture repeats in every world:** one of you reaches first, and the other leans their head onto a shoulder. *Tell me which of you reaches first.*
- **Same seating order everywhere** (whoever sits on the left always sits on the left).
- Translate, don't paste: eye shape, smile and hair silhouette carry across species. Faces are never pasted on.

When you send photos I'll write a one-page character sheet per universe (bear, panda, alien, sea creature, spirit, tiny beings, old couple) from the same measurements.

---

## 7 · The remaining universes (designed, ready to build)

| Universe | Interaction (matches the physics of the world) | Build approach | Needs from you |
|---|---|---|---|
| **222 Beneath the Blue** | Her finger is the current; she guides one glowing creature until the other senses it, and their trails braid | **Fully real-time** (particles + water shader). Buildable now without assets | — |
| **077 Beyond Our Stars** | She touches a glowing organism; a wave of light crosses the forest to the other; they talk in pulses that become the motif | **Mostly real-time** (forest silhouettes, bioluminescence); characters as **two generated stills animated with light, not warped** | Photos (for likeness cues) |
| **404 Made of Magic** | She brings two small magics together (warmth + light); thousands of tulips bloom across the valley and reveal the two spirits | **Real-time** tulip field and chain reaction; the two creatures as a **generated transparent loop** | Photos |
| **024 The Softest Place** | She pulls the blanket corner to reveal the two of you cuddled underneath | **Hybrid**: one pre-rendered loop per state (under the blanket / revealed); the reveal is her drag scrubbing the video | Photos + asset generation (§9) |
| **143 A Little Bit Wild** | She shakes the bamboo; snow lands on one panda; the other comes over | **Hybrid**: 3 short clips (idle → snowfall → comes closer); real-time falling snow on top | Asset generation |
| **001 Somewhere Familiar** | She wipes condensation off a café window to reveal the two of you inside | **Hybrid**: one interior loop + a real-time fog-wipe shader over it (the wipe is the magic) | Photos + generation |
| **728 Little Things** | She turns a giant book page; a tiny home is hidden between the pages | **Hybrid**: page-turn in 3D, interior as a generated loop | Generation |
| **2071 The Long Way Round** | No interaction. Just sit with them: a balcony, chai, a small argument, an old photo of you two beside them | **Pre-rendered** clip with your real photo composited in | A real photo of the two of you + generation |

**Exits (one per world, never a fade):** the bear's glass eye reflects the cosmos → 024 · a firefly rises and becomes a star → 404 · a water droplet becomes the planet → 222 · an alien flower opens into a portal → 077 · the café window's reflection becomes the night sky → 001 · the ornament's reflection shows the observatory → 728.

**Also planned:** the hidden panda in the ocean world; your anniversary as the gate's coordinates; a constellation of your initials in the letter's sky; a keepsake poster of "every version of us" (generated in the browser, saveable); and a 31 December variant where the stars behind the letter write 2027.

---

## 8 · Technical architecture

- **Stack:** Vite + Three.js r188 (WebGL 2) + GSAP. No framework; there's no UI to manage, only scenes.
- **Engine** (`src/engine.js`): one renderer, one post chain, any number of scenes; chapters register update callbacks and swap the active scene.
- **Post chain** (`src/gl/post.js`): Render → **Space pass** (softened gravitational lensing, space-time ripple, radial warp) → selective Unreal bloom (high threshold) → **Film pass** (CA, vignette, grain, light wash, fade) → tone mapping.
- **Chapters** (`src/chapters/`): `cosmos.js` (00 + 01), `observatory.js`, `stars.js` (909), `finale.js` (∞, memories, letter). New universes follow `stars.js`: export `play(u)`, resolve when done, mark visited.
- **Worlds** (`src/gl/planets.js`): one planet shader compiled per world type with `#define TYPE`, so phones only pay for the branch they use. Separate atmosphere shell; the stars and ornament are special builds.
- **The portal** shows a live render-to-texture of the observatory from where she'll arrive, so it's true continuity, not a picture.
- **Performance:** nebula skies are **baked once** into equirect textures at load. Adaptive pixel ratio steps down if frames run slow. 2× MSAA on phones. Measured on an M2 at S24 resolution (360×780 @3×): every chapter has a p90 frame time of 14 ms or less, observatory median ~140 fps. **Untested on a real S24. Please open the Network URL on it before Christmas.**
- **Rendering per moment:** everything you can see today is real-time. The planned hybrid universes play pre-rendered character loops *inside* real-time scenes, with real-time particles, fog and light on top so the seam doesn't show.
- **Reduced motion:** warps and smears off, shorter holds, gentler text.
- **Audio:** Web Audio, unlocked by her first tap; a mute control sits bottom-right (the two dots).

---

## 9 · Asset inventory and production prompts

Status key: ✅ in place · 🟡 temporary (works, could be better) · ⬜ needed

| File | For | Status |
|---|---|---|
| `public/memories/*.jpg` | Home | ⬜ you |
| `favouritePhoto` | The last secret | ⬜ you |
| `voiceNote` | Under the letter | ⬜ optional |
| `audio/score-*.mp3` | Replace synth beds with recorded stems | 🟡 optional |
| `u024-blanket-*.mp4` | Teddy world | ⬜ generate |
| `u143-*.mp4` | Pandas | ⬜ generate |
| `u001-cafe-loop.mp4` | Humans | ⬜ generate |
| `u2071-balcony.mp4` | Old couple | ⬜ generate |
| `memories/descent.mp4` | Optional: clouds → your city | ⬜ optional |

**Rules for every generated video:** 9:16, 1080×1920, 24 fps, ≥ 8 s, seamless loop where marked, **no camera shake, no cuts, no text, no watermark**. H.264 MP4 under 8 MB (I'll re-encode). Use your reference photos as image references for likeness. Exports with an alpha channel (ProRes 4444 or WebM VP9) are better where marked.

**Shared negative prompt:** *cartoon, 2D, anime, plastic toy look, uncanny face, extra limbs, deformed hands, morphing, flicker, text, logo, watermark, oversaturated, HDR halos, lens flare spam, pink-purple gradient, hearts, cheesy*.

---

**`u024-blanket-hidden.mp4` / `u024-blanket-revealed.mp4`: The Softest Place**
- *Subject:* Two plush toys under a Christmas tree on Christmas Eve. **Him:** brown mohair teddy bear, slightly messy tuft of fur on the head, a thin amber knitted scarf. **Her:** small panda plush with an ocean-blue knitted scarf, a tiny felt tulip stitched to one ear. Embroidered eyes; his are slightly wider apart. *(Adjust details to match your photos.)*
- *Art direction:* premium miniature filmmaking, like a stop-motion feature lit by a cinematographer. Real fabric: individual fibres, stitched seams, fabric compression where they touch.
- *Composition:* portrait, low angle at toy height, the two plushies in the lower third; an enormous blurred Christmas tree and fairy lights filling the top.
- *Lens:* macro 65 mm equivalent, f/2.0, shallow depth of field.
- *Lighting:* warm fairy-light bokeh (amber), cool moonlight rim from a window (blue), soft and low-key.
- *Clip A, "hidden":* a thick cream knitted blanket covers both shapes; it gently rises and falls as if breathing. Seamless loop, 8 s.
- *Clip B, "revealed":* the same framing with the blanket pulled back off to the right. The panda is snuggled into the bear's side, the bear's arm around her; the bear slowly squeezes, the fabric compresses, then they settle. 8 s; start frame = the end of the blanket pull.
- *Integration:* her drag on the blanket corner scrubs from A into B. Real-time snow-dust motes and fairy-light flicker are layered over it in WebGL.

**`u143-idle.mp4`, `u143-snow.mp4`, `u143-closer.mp4`: A Little Bit Wild**
- *Subject:* two giant pandas in a snowy bamboo forest. **Him** halfway up a bamboo stalk, dramatically failing to climb; **her** sitting below, eating, utterly unbothered. A blue ribbon on her wrist; an amber leaf stuck to his head.
- *Style:* cinematic wildlife documentary, like a nature series, with comic timing.
- *Lens / light:* 200 mm telephoto compression, f/2.8; soft low winter sun backlighting the fur, falling snow.
- *Clips:* idle loop (8 s) → snow drops from the branch onto him, he freezes, shakes it off (6 s) → she ambles over and leans against him, and they sit (8 s; ends on a hold that can loop).
- *Integration:* her shake gesture triggers clip 2; real-time snow particles fall over everything.

**`u001-cafe-loop.mp4`: Somewhere Familiar**
- *Subject:* the two of you (from reference photos), seated by a café window on a snowy winter evening, two coffees steaming, sharing one book. He's making her laugh. Her: something ocean-blue. Him: an amber knit.
- *Composition:* shot from outside through the window glass, portrait; warm interior and a cold blue street reflected faintly on the glass.
- *Lens / light:* 50 mm, f/1.8; tungsten practicals inside, blue hour outside, Christmas lights reflected on the wet street.
- *Movement:* small, real, human: laughter, a hand reaching across. 10 s seamless loop.
- *Integration:* a real-time condensation and fog shader covers the frame; her finger wipes it away.

**`u2071-balcony.mp4`: The Long Way Round**
- *Subject:* an elderly couple who are clearly the two of you at about 80, on a small balcony at golden hour, sharing chai in steel cups and playfully arguing about something tiny. On the table, an old printed photo of the two of you as you are now. *(Composite your real photo into the frame afterwards; I'll do it in the scene.)*
- *Lens / light:* 35 mm, f/2.8, low warm sun, potted plants, distant city.
- *Movement:* 12 s, one unbroken shot, slow push-in. Ends on her laughing and resting her head on his shoulder.
- *Integration:* plays inside a warm real-time frame; the photo on the table is your real one.

**`memories/descent.mp4` (optional): the descent home**
- Aerial: through clouds at dusk, down over your city, toward one place that's yours (where you met, or your street). 9:16, 10–14 s, slow, no cuts. If you can film it from a plane window or a high building, that's even better than generated footage: real beats perfect here.

**Score stems (optional):** the motif is **A4 · E5 · C♯5**, slow (about 0.9 s apart, the last note held). If you or a musician friend record (1) the motif on a real piano, close-miked, three takes; (2) a 60 s ambient pad in A major; and (3) a music-box version for the teddy world, I'll swap them in for the synth.

---

## 10 · Recommended plan

- **For Christmas (25 Dec):** ship what exists. Add your photos, your favourite photo and your final letter, then set `draft: false`. She gets a complete arc: the dark → the gate → the observatory → the stars → home → the letter.
- **Make the locked worlds a feature, not a gap:** set `opens` dates (e.g. one per week from 1 January). The observatory shows "Opens 1 January" under each world, and the gift keeps unfolding into the new year.
- **Next to build:** Beneath the Blue (no assets needed) → Made of Magic → Beyond Our Stars → the hybrid worlds as your generated footage arrives → The Long Way Round last, right before Home.
