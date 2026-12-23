/* ─────────────────────────────────────────────────────────────────────────
   IN EVERY UNIVERSE, IT'S YOU — everything personal lives in this file.

   Edit freely. No rebuild needed: save, refresh the page.

   • Each universe has ONE home shot: public/universes/<id>.jpg
     A planet only appears in the observatory once its image exists,
     so there are never dead ends. (In draft mode, a missing one shows a
     note telling you which file to add.)
   • Set `draft: false` before you send it.
   • A line break inside a message = a new line on screen.
   • Your first letter is saved in references/content-v1-backup.js.
   ───────────────────────────────────────────────────────────────────────── */

window.UNIVERSE = {
  draft: false,

  from: 'Priyanshu',

  // ── Chapter 00 ── the dark, before anything
  opening: [
    'Hey, my love.',
    'Ever since we watched that movie,\nthere’s something I’ve been thinking about.',
    'What if there really are infinite universes?',
    'Infinite versions of you.\nInfinite versions of me.',
    'Do you think we’d still find each other?',
  ],
  openingAfter: 'Let’s find out.',
  gateLine: 'Somewhere out there,\nthere are a million versions of us.',

  // ── The universes ──
  // image: the home shot · note: the handwritten line on its album page
  // sky [top, horizon] / ground / lights colour the flight down through its clouds.
  // particles: snow | embers | stardust | dust | none
  universes: [
    {
      id: 'humans', number: '001', name: 'Our Little Apartment', being: 'If we were humans',
      image: 'universes/humans.jpg', sky: ['#0d1a33', '#3a4a6e'], ground: '#cdd6e4', lights: '#ffb36a', particles: 'snow',
      message: 'If we were humans,\nI’d love you in the kitchen,\nin the living room,\nand in all the little moments in between.',
      note: 'Flour on your nose. Food off my plate. Home.',
    },
    {
      id: 'dogs', number: '002', name: 'One Extremely Comfortable Sofa', being: 'If we were dogs',
      image: 'universes/dogs.jpg', sky: ['#101828', '#4a5266'], ground: '#dfe5ec', lights: '#ffb36a', particles: 'snow',
      message: 'If we were dogs,\nI’d still follow you everywhere.\n\nEven to the other room.\nEspecially to the other room.',
      note: 'Found the comfiest spot on the sofa. It was you.',
    },
    {
      id: 'hamsters', number: '003', name: 'The Tiniest Home in the Multiverse', being: 'If we were hamsters',
      image: 'universes/hamsters.jpg', sky: ['#1e140c', '#6b4a2e'], ground: '#3a2816', lights: '#ffcf8a', particles: 'dust',
      message: 'If we were hamsters,\nI’d give you the bigger half.\n\nEven if you’d already eaten yours.',
      note: 'The bigger half. Always.',
    },
    {
      id: 'pandas', number: '004', name: 'Our Exceptionally Unproductive Life', being: 'If we were pandas',
      image: 'universes/pandas.jpg', sky: ['#24303a', '#a8b4b0'], ground: '#d8e2d6', lights: '#ffd28a', particles: 'snow',
      message: 'If we were pandas,\nI’d spend my entire life eating, sleeping\nand cuddling you.\n\nWhich, honestly, is already the dream.',
      note: 'You on top of me. Dumplings out of reach. Worth it.',
    },
    {
      id: 'heroes', number: '005', name: 'Saving the World Was the Easy Part', being: 'If we were superheroes',
      image: 'universes/heroes.jpg', sky: ['#070b1c', '#2a2050'], ground: '#0a0f22', lights: '#7fc8ff', particles: 'none',
      message: 'If we were superheroes,\nI’d save the world with you.\n\nAnd then come home\nand make you Maggi at 2 AM.',
      note: 'City saved. Maggi made. Noodles stolen.',
    },
    {
      id: 'teddy', number: '006', name: 'Somebody’s Favourite Two Plushies', being: 'If we were teddy bears',
      image: 'universes/teddy.jpg', sky: ['#1b1226', '#5a3a4a'], ground: '#2a1c22', lights: '#ffc27a', particles: 'dust',
      message: 'If we were teddy bears,\nyou could squish me as much as you wanted.\n\nI’d probably complain a little, though.',
      note: 'Squish away. (Complaining quietly.)',
    },
    {
      id: 'dragons', number: '007', name: 'A Very Soft Spot', being: 'If we were dragons',
      image: 'universes/dragons.jpg', sky: ['#1a1030', '#c06a3a'], ground: '#2a2030', lights: '#ff9a4a', particles: 'embers',
      message: 'If we were dragons,\nI’d protect you from everything.\n\nExcept maybe my cooking.',
      note: 'I burnt it. You laughed. Still counts as dinner.',
    },
    {
      id: 'robots', number: '008', name: 'Two Machines Who Fell in Love', being: 'If we were robots',
      image: 'universes/robots.jpg', sky: ['#0c141c', '#3a5a6a'], ground: '#0e1820', lights: '#9fe0ff', particles: 'dust',
      message: 'If we were machines,\ncompletely built out of wires and code,\n\nI’d still find a way\nto feel something for you.',
      note: '2% battery. Worth every minute of talking.',
    },
    {
      id: 'celestial', number: '009', name: 'The Creators of Universes', being: 'If we were celestial beings',
      image: 'universes/celestial.jpg', sky: ['#05040f', '#2a1a4a'], ground: '#06051a', lights: '#ffe0a8', particles: 'stardust',
      message: 'If we were celestial beings,\nwith the power to create entire universes,\n\nI’d probably spend most of my time\nmaking little things for you.',
      note: 'Made you a solar system. You rearranged it. Better.',
    },
    {
      id: 'time', number: '010', name: 'A Love Beyond Time', being: 'If we were gods of time and space',
      image: 'universes/time.jpg', sky: ['#120a1e', '#6a4a7a'], ground: '#140c22', lights: '#ffd7a0', particles: 'stardust',
      message: 'If I could stop time,\nI’d stop it somewhere between\nyour laugh and your next breath.\n\nJust to stay there a little longer.',
      note: 'Every biscuit you stole, I rewound. Every one.',
    },
    {
      id: 'penguins', number: '011', name: 'A Home at the End of the World', being: 'If we were penguins',
      image: 'universes/penguins.jpg', sky: ['#06121e', '#1f5a5a'], ground: '#dbe8ee', lights: '#ffd090', particles: 'snow',
      message: 'If we were penguins,\nI’d search the entire world\nfor the perfect little pebble.\n\nAnd then probably get you another one tomorrow.',
      note: 'Pebble no. 1 of forever.',
    },
    {
      id: 'old', number: '012', name: 'My Favourite Possibility', being: 'If we grew old together',
      image: 'universes/old.jpg', sky: ['#2a1a2a', '#e0a070'], ground: '#3a2a22', lights: '#ffc070', particles: 'dust',
      message: 'And if we grew old together…\n\nThis is the one universe\nI don’t want to just imagine.\n\nI want to live it with you.',
      note: 'Still teasing you. Still holding your hand.',
    },
  ],

  // ── Earth ∞ — Home ──
  homeLines: [
    'But out of all the universes\nI could’ve existed in…',
    'Somehow, I got this one.',
  ],

  // Optional extra real photos that drift past after the clouds, before the album.
  // { src: 'memories/01.jpg', caption: 'optional' }
  memories: [],

  // ── The album ── one page per universe (its home shot + its note), then this:
  albumTitle: 'Every version of us',
  realPhoto: 'memories/us.jpg',
  realPhotoLine: 'Out of all the things\nwe could’ve been…\n\nI’m so glad\nI get to be yours.',

  // ── The last words ── one string per paragraph.
  letter: [
    'Maybe somewhere we’re superheroes.\nMaybe somewhere we’re two little hamsters.\nMaybe somewhere we hold entire galaxies in our hands.',
    'But right here,\nin this tiny corner of this enormous universe,\nI get to hold yours.',
    'And that’s enough for me.',
    'Merry Christmas & Happy New Year, my love.',
  ],
  letterClose: ['I love you in every universe.'],
  signOff: 'Always yours,',

  // Optional: a voice note played softly under the last words. e.g. 'audio/voice-note.m4a'
  voiceNote: '',
};
