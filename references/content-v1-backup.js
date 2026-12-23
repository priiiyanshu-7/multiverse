/* ─────────────────────────────────────────────────────────────────────────
   IN EVERY UNIVERSE, IT'S YOU — everything personal lives in this file.

   Edit freely. No rebuild needed: save, refresh the page.

   • Lines inside [[double brackets]] are blanks for you to fill.
     While `draft: true` they show up so you can see where they go.
     Set `draft: false` before you send it and any blank you left is hidden.
   • Photos go in /public/memories/ (jpg, png or webp). Videos (mp4) work too.
   • A line break inside a message = a new line on screen.
   ───────────────────────────────────────────────────────────────────────── */

window.UNIVERSE = {
  draft: true,

  // Who it's from. Her name is optional: leave it empty and the site says "my love".
  from: 'Priyanshu',
  herName: '',

  // ── Chapter 00 ── the dark, before anything
  opening: [
    'Hey, my love.',
    'Ever since we watched that movie,\nthere’s something I’ve been thinking about.',
    'What if there really are infinite universes?',
    'Infinite versions of you.\nInfinite versions of me.',
    'Do you think we’d still find each other?',
  ],
  openingAfter: 'Let’s find out.',

  // Shown when the gate opens for the first time.
  gateLine: 'Somewhere out there,\nthere are a million versions of us.',

  // ── The universes ──
  // `number` can be a date that means something (e.g. 1402 for 14 Feb).
  // `ready: false` = still being built; it shows in the observatory but can't be entered yet.
  // `opens: '2027-01-01'` (optional) = locked until that date; the observatory shows "Opens 1 January".
  //   Use it to make the gift keep unfolding: a new universe every week of the new year.
  universes: [
    {
      id: 'humans', number: '001', name: 'Somewhere Familiar', being: 'If we were human', ready: false,
      message: 'If we were human,\nI’d still find a thousand little excuses\nto spend five more minutes with you.',
    },
    {
      id: 'teddy', number: '024', name: 'The Softest Place', being: 'If we were teddy bears', ready: false,
      message: 'If we were teddy bears,\nI’d probably spend my entire existence\nbeing squished by you.\n\nAnd honestly,\nthat sounds like a pretty good life.',
    },
    {
      id: 'aliens', number: '077', name: 'Beyond Our Stars', being: 'If we were aliens', ready: false,
      message: 'If we were aliens,\non a planet where no language existed,\n\nI’d still find a way\nto tell you I love you.',
    },
    {
      id: 'pandas', number: '143', name: 'A Little Bit Wild', being: 'If we were pandas', ready: false,
      message: 'If we were pandas,\nwe’d eat, sleep, annoy each other,\nand do absolutely nothing together.\n\nSo basically,\nwe’d be pretty much the same.',
    },
    {
      id: 'ocean', number: '222', name: 'Beneath the Blue', being: 'If we lived beneath the ocean', ready: false,
      message: 'If we lived somewhere beneath the ocean,\nwith a million miles of blue between us,\n\nI’d swim every single one\nto get back to you.',
    },
    {
      id: 'magic', number: '404', name: 'Made of Magic', being: 'If we were magical creatures', ready: false,
      message: 'If magic were real,\nand I could have anything in the world,\n\nI’d still wish for you.',
    },
    {
      id: 'tiny', number: '728', name: 'Little Things', being: 'If we were impossibly small', ready: false,
      message: 'If we were the smallest things\nin the entire universe,\n\nyou’d still be my whole world.',
    },
    {
      id: 'stars', number: '909', name: 'Written in Light', being: 'If we were stars', ready: true,
      intro: 'In this one,\nthere’s nothing left of us\nbut light.',
      hint: 'Hold anywhere to bend space',
      message: 'And if we were nothing\nbut two points of light,\n\nin an infinite, expanding universe,\n\nI’d spend eternity\nfinding my way into your orbit.',
    },
    {
      id: 'old', number: '2071', name: 'The Long Way Round', being: 'If we got to grow old', ready: false,
      message: 'This is the only universe\nI don’t want to just imagine.\n\nI want to grow into it with you.',
    },
  ],

  // ── Earth ∞ — Home ──
  homeLines: [
    'But out of all the universes\nI could’ve existed in…',
    'Somehow, I got this one.',
  ],
  homeAfterPhotos: 'The one where I actually met you.',

  // Optional: a short clip that takes over after the clouds — flying down
  // over your city, toward a place that's yours. e.g. 'memories/descent.mp4'
  homeDescent: '',

  // Your real photos, in the order they should drift past.
  // { src: 'memories/01.jpg', caption: 'optional, small, handwritten-feeling' }
  // Videos: { src: 'memories/clip.mp4', video: true }
  memories: [],

  // ── The letter ── one string per paragraph. Edit as much as you like.
  letter: [
    'My love,',
    'I don’t know how many universes exist.',
    'I don’t know if somewhere out there we’re two aliens trying to learn each other’s language, two teddy bears on somebody’s bed, or two little stars taking forever to find each other.',
    'But I like to believe that somewhere, in every version of everything, there’s a little bit of us.',
    'Maybe we meet differently. Maybe we look different. Maybe we have completely different stories.',
    'But somehow, it’s always you.',
    'And if someone offered me the chance to travel through every universe, live a thousand different lives and become anything I wanted to be…',
    'I’d still come back to this one.',
    'Because this is the one where I know what your laugh sounds like. Where I get to hold your hand. Where I get to annoy you over absolutely nothing. Where I get to love you for real.',
    'And as another year comes to an end, I don’t want to wish for a different life. I just want more of this one, with you.',
    'More little dates. More stupid arguments. More adventures. More ordinary Tuesdays. More memories that only the two of us understand.',
    'Merry Christmas and Happy New Year, my love.',
  ],
  letterClose: ['In every lifetime.', 'In every form.', 'In every universe.', 'It’s you.'],
  signOff: 'Always yours,',

  // ── The last secret ──
  favouriteQuestion: 'Would you like to see my favourite universe?',
  // One ordinary, candid photo of the two of you. e.g. 'memories/favourite.jpg'
  favouritePhoto: '',
  favouriteCaption: 'This one.',

  // Optional: a voice note played softly under the letter. e.g. 'audio/voice-note.m4a'
  voiceNote: '',
};
