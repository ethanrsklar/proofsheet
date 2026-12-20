// More starting designs, laid out block by block on the grid.
// Positions are column, row, width and height. The grid is 24 columns wide, and column -1 or 24 reaches the edge of the page.
import { newSection } from './sections.js';
import { newBlock } from './grid.js';

const D = (n) => 'demo:' + n;
const at = (x, y, w, h) => ({ x, y, w, h });
const H = (x, y, w, h, words, size = 'l', o) => newBlock('heading', { ...at(x, y, w, h), words, size, ...o });
const T = (x, y, w, h, text, size = 'm', o) => newBlock('text', { ...at(x, y, w, h), body: text.split('\n').map((p) => `<p>${p}</p>`).join(''), size, ...o });
const I = (x, y, w, h, n, o) => newBlock('image', { ...at(x, y, w, h), media: D(n), ...o });
const B = (x, y, w, h, btn, href, o) => newBlock('button', { ...at(x, y, w, h), btn, href, ...o });
const S = (x, y, w, h, shape, tone, o) => newBlock('shape', { ...at(x, y, w, h), shape, tone, on: 'desktop', ...o }); // A shape sits behind something, so phones leave it out.
const L = (x, y, w, tone = 'fg') => newBlock('line', { ...at(x, y, w, 1), tone });
const Q = (x, y, w, h, quote, by, size = 'l', o) => newBlock('quote', { ...at(x, y, w, h), quote, by, size, ...o });
const N = (x, y, w, h, type, extra, o) => newBlock('section', { ...at(x, y, w, h), sec: newSection(type, extra), ...o });
// One section: its style, its grid settings, then its blocks in the order phones show them.
const G = (style, set, ...blocks) => { let my = 0; blocks.forEach((b, i) => { b.ord = i; b.my = my; my += b.mh; }); return newSection('free', { gap: 12, rows: 1, ...set, blocks, style: { width: 'content', ...style } }); };
const page = (id, title, sections, extra = {}) => ({ id, title, slug: id, sections, ...extra });
const item = (parent, title, data, sections = [], n = 1) => ({ id: parent + n, kind: 'item', parent, title, status: 'live', date: `2026-11-${String(28 - n * 4).padStart(2, '0')}T09:00`, data, sections });
const social = [{ type: 'Instagram', url: 'https://instagram.com/' }, { type: 'Email', url: 'you@example.com' }];
const bio = 'Write two or three sentences about who you are and where you work.\nThen add what a client should know before getting in touch.';
const form = (heading, o) => newSection('contact', { heading, text: '<p>Tell me what you have in mind.</p>', ...o });
const note = (t) => [G({ width: 'narrow', padTop: 's' }, {}, T(0, 0, 24, 6, t))];

export const DESIGNS = [
  {
    id: 'overlap', name: 'Overlap', type: ['portfolio'], topic: ['Photography', 'Fashion'], blurb: 'Photographs stacked, overlapped and run off the page',
    doc: {
      title: 'Your Name', theme: { bg: '#f2f3f5', fg: '#101114', accent: '#ff3b1d', accent2: '#101114', tint: '#e2e4e8', heading: 'syne', body: 'dm-sans', headingWeight: 700, tracking: -4, headingScale: 104, btnRadius: 0 },
      header: { layout: 'split', nameSize: 20, transparent: false }, footer: { layout: 'row' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'l' }, {}, I(9, 0, 16, 23, 'cloth'), I(-1, 10, 9, 13, 'arch'), H(0, 2, 18, 8, 'Light\nfirst', 'xxl'), T(0, 24, 9, 3, 'Photography for people who design, build and wear things.', 'l'), B(19, 24, 5, 2, 'See the work', 'page:work')),
          G({ padTop: 'm', padBottom: 'l' }, {}, I(0, 0, 8, 15, 'vessels'), I(6, 9, 10, 12, 'drape'), I(17, 3, 8, 22, 'monoliths'), H(0, 22, 14, 3, 'Three shoots,\none week', 'm'), T(0, 26, 10, 3, 'Say what the pictures were for and who they were made with.')),
          G({ scheme: 'accent', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 16, 5, 'Have a date\nin mind?', 'xl'), B(18, 3, 6, 2, 'Write to me', 'page:contact'))]),
        page('work', 'Work', [G({ padTop: 's' }, {}, H(0, 0, 14, 3, 'Work', 'l'), N(0, 4, 24, 20, 'gallery', { variant: 'masonry', columns: 3, gap: 14, images: ['cloth', 'arch', 'vessels', 'drape', 'monoliths', 'stairs', 'balance', 'colonnade', 'peaks'].map((m) => ({ media: D(m) })) }))]),
        page('about', 'About', [G({}, {}, I(-1, 0, 12, 20, 'ridge'), H(13, 3, 11, 3, 'About', 'l'), T(13, 7, 10, 7, bio))]),
        page('contact', 'Contact', [form('Write to me', { variant: 'split' })])]
    }
  },
  {
    id: 'elevation', name: 'Elevation', type: ['portfolio', 'business'], topic: ['Architecture', 'Design'], blurb: 'Drawing-sheet grid for architects and interiors',
    doc: {
      title: 'Studio Name', theme: { bg: '#d9dcdd', fg: '#1b1f22', accent: '#e8500a', accent2: '#8d979c', tint: '#c9cdcf', heading: 'space-grotesk', body: 'work-sans', headingWeight: 500, tracking: -4, btnRadius: 0, radius: 0 },
      header: { layout: 'left', line: true, nameSize: 18, transparent: false, sub: 'Architecture and interiors' }, footer: { layout: 'columns', nav: true, address: 'Street and number\nCity', email: 'studio@example.com', rule: true }, social,
      pages: [
        page('home', 'Home', [
          G({ fx: 'grid', padTop: 'm', padBottom: 'm' }, {}, H(0, 0, 17, 9, 'Rooms that\nhold the\nafternoon', 'xxl'), T(18, 1, 6, 6, 'A studio of four. Houses, schools and the odd staircase.'), I(0, 11, 24, 18, 'colonnade')),
          G({ padTop: 'm', padBottom: 'l' }, {}, I(0, 0, 11, 16, 'stairs'), T(0, 16, 11, 2, 'House on a slope, 2026', 's'), I(13, 5, 11, 11, 'monoliths'), T(13, 16, 11, 2, 'Primary school, 2025', 's'), L(0, 20, 24), H(0, 22, 8, 2, 'How we work', 'm'), N(8, 22, 16, 10, 'steps', { heading: '', variant: 'list', items: [{ title: 'Walk the site', body: 'Morning and evening, with you.' }, { title: 'Draw it', body: 'Plans, a model and a cost.' }, { title: 'See it built', body: 'We stay until the keys change hands.' }] })),
          G({ scheme: 'inverse', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 14, 5, 'Bring us\na plot', 'xl'), B(19, 2, 5, 2, 'Get in touch', 'page:contact'))]),
        page('projects', 'Projects', [newSection('projects', { heading: 'Projects', variant: 'list', items: [['House on a slope', '2026', 'stairs'], ['Primary school', '2025', 'monoliths'], ['Gallery extension', '2024', 'arch'], ['Cloister', '2023', 'colonnade']].map(([title, meta, m]) => ({ title, meta, media: D(m), href: 'page:contact' })) })]),
        page('contact', 'Contact', [form('Bring us a plot', { variant: 'split', phone: '(000) 000-0000' })])]
    }
  },
  {
    id: 'kiln', name: 'Kiln', type: ['store'], topic: ['Design', 'Food'], blurb: 'A shop for handmade things, with room for the process',
    doc: {
      title: 'Kiln & Co', theme: { bg: '#d5e6df', fg: '#12332b', accent: '#12332b', accent2: '#f0a63a', tint: '#c3d9d0', heading: 'fraunces', body: 'dm-sans', headingWeight: 400, tracking: -3, radius: 10, btnRadius: 40 },
      header: { layout: 'left', nameSize: 26, transparent: false }, footer: { layout: 'columns', scheme: 'inverse', nav: true, hours: 'Studio open\nSaturdays, 10 to 4', links: [{ name: 'Shipping', href: 'page:about' }] }, social,
      bar: { on: true, text: 'The next firing opens on the first of the month', scheme: 'inverse' },
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'm' }, {}, S(11, 0, 13, 21, 'arch', 'accent2'), I(13, 4, 9, 17, 'vessels', { crop: 'arch' }), H(0, 5, 13, 6, 'Made by hand,\nused every day', 'xl'), T(0, 12, 9, 3, 'Small batches of stoneware, glazed and fired here.', 'l'), B(0, 16, 5, 2, 'Visit the shop', 'page:shop')),
          G({ padBottom: 'l' }, {}, H(0, 0, 12, 2, 'Out of the kiln', 'm'), N(0, 3, 24, 12, 'listing', { source: 'shop', variant: 'grid', count: 4, columns: 4, ratio: '4/5' })),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, I(0, 0, 10, 14, 'balance', { turn: -3 }), Q(12, 3, 12, 5, 'The bowl I reach for every morning.', 'A customer', 'xl'))]),
        page('shop', 'Shop', [newSection('listing', { heading: 'Shop', source: 'shop', count: 12, more: true, variant: 'grid', columns: 3, ratio: '1/1' })], { coll: 'store' }),
        item('shop', 'Morning bowl', { price: 38, images: [{ media: D('vessels') }], excerpt: 'Holds one good breakfast.', options: [{ name: 'Glaze', values: 'Moss, Salt, Ink' }], featured: true }, [], 1), item('shop', 'Tall cup', { price: 26, images: [{ media: D('balance') }], excerpt: 'No handle, double walled.' }, [], 2),
        item('shop', 'Serving plate', { price: 64, sale: 52, images: [{ media: D('discs') }], excerpt: 'Wide enough for everyone.' }, [], 3), item('shop', 'Gift card', { kind: 'gift', images: [{ media: D('arch') }], excerpt: 'For the person who has enough bowls.' }, [], 4),
        page('about', 'About', [G({}, {}, H(0, 0, 10, 5, 'One wheel,\none kiln', 'l'), T(0, 6, 9, 8, 'Tell people how the work is made, what it is made from, and how to look after it.\nAdd what you charge for shipping and how long an order takes.'), I(12, 0, 12, 17, 'dunes'))]),
        page('contact', 'Contact', [form('Ask about an order')])]
    }
  },
  {
    id: 'dispatch', name: 'Dispatch', type: ['blog'], topic: ['Writing', 'Community'], blurb: 'A front page for essays, news and a newsletter',
    doc: {
      title: 'The Dispatch', theme: { bg: '#ffffff', fg: '#0c0c0c', accent: '#0a3cff', accent2: '#ff5c39', tint: '#eef1f6', heading: 'newsreader', body: 'source-serif-4', headingWeight: 500, tracking: -3, bodySize: 18, btnRadius: 2 },
      header: { layout: 'center', nameSize: 44, line: true, lineW: 3, sub: 'Essays and field notes, every other Friday', transparent: false, search: true }, footer: { layout: 'center', nav: true }, social,
      pages: [
        page('home', 'Front page', [
          G({ padTop: 'm', padBottom: 'm' }, {}, I(0, 0, 15, 17, 'peaks'), H(16, 0, 8, 7, 'The long way up the mountain', 'l'), T(16, 8, 8, 5, 'Use this space for the one story you want everybody to read.'), B(16, 14, 5, 2, 'Read it', 'page:posts')),
          G({ padTop: 's', padBottom: 'l', line: true }, {}, H(0, 0, 24, 2, 'Latest', 'm'), N(0, 3, 24, 12, 'listing', { source: 'posts', variant: 'grid', count: 3, columns: 3, ratio: '3/2' })),
          G({ scheme: 'accent', padTop: 'm', padBottom: 'm' }, {}, H(0, 0, 11, 4, 'Get the next one by email', 'm'), N(12, 0, 12, 5, 'newsletter', { heading: '', text: '<p>One letter, every other Friday.</p>' }))]),
        page('posts', 'Stories', [newSection('listing', { heading: 'Stories', source: 'posts', count: 12, more: true, variant: 'list', ratio: '3/2' })], { coll: 'blog' }),
        item('posts', 'The long way up the mountain', { image: D('peaks'), author: 'Your Name', excerpt: 'Four days, two maps and one very good sandwich.', cats: 'Travel' }, note('Start with the moment that made you want to write this.\nThen go back and explain how you got there.'), 1),
        item('posts', 'What the tide leaves behind', { image: D('dunes'), author: 'Your Name', excerpt: 'Notes from a winter beach.', cats: 'Nature' }, note('Write the first paragraph here.'), 2), item('posts', 'A room with one window', { image: D('arch'), author: 'Your Name', excerpt: 'On working somewhere small.', cats: 'Work' }, note('Write the first paragraph here.'), 3),
        page('about', 'About', [G({ width: 'narrow' }, {}, H(0, 0, 24, 3, 'About', 'l'), T(0, 4, 24, 7, bio))])]
    }
  },
  {
    id: 'courtyard', name: 'Courtyard', type: ['business', 'booking'], topic: ['Food'], blurb: 'Menu, hours and a table request for a restaurant',
    doc: {
      title: 'Courtyard', theme: { bg: '#0d3a2d', fg: '#ffe3ea', accent: '#ffb3c7', accent2: '#f4d35e', tint: '#134a3a', heading: 'bodoni-moda', body: 'jost', headingWeight: 400, tracking: -2, headingScale: 108, btnRadius: 40, bodySize: 18 },
      header: { layout: 'split', nameSize: 30, cta: 'Book a table', ctaHref: 'page:visit' }, footer: { layout: 'columns', address: 'Street and number\nCity', tel: '(000) 000-0000', hours: 'Tue to Sat, 5 to 11\nSun, 12 to 4', rule: true, scheme: 'accent' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 'm', padBottom: 'l' }, {}, I(6, 0, 12, 24, 'arch', { crop: 'arch', ov: '#0d3a2d', ova: 35, mix: 'multiply' }), H(0, 6, 24, 9, 'Supper under\nthe fig tree', 'xxl', { align: 'center' }), T(6, 26, 12, 2, 'A short menu that changes with the market.', 'l', { align: 'center' })),
          G({ scheme: 'accent', padTop: 'l', padBottom: 'l', edge: 'wave' }, {}, H(0, 0, 9, 5, 'Tonight', 'xl'), T(0, 6, 8, 3, 'Prices and plates change. Ask about what is not written down.'), N(10, 0, 14, 12, 'menu', { body: '# To start\nBread and green oil | 6\nCharred leeks, walnut | 12\n# After\nWhole fish, lemon leaf | 28\nMushroom rice | 21\n# Sweet\nFig tart | 10' })),
          G({ padTop: 'l', padBottom: 'l' }, {}, I(-1, 0, 13, 15, 'bokeh'), I(13, 4, 12, 15, 'balance'), H(0, 16, 12, 3, 'Parties of eight or more', 'm'), T(0, 20, 10, 3, 'Take the long table. Write to us and we will plan the menu with you.'), B(0, 24, 5, 2, 'Plan a party', 'page:visit'))]),
        page('menu', 'Menu', [newSection('menu', { heading: 'Menu', variant: 'two', body: '# To start\nBread and green oil | 6\nCharred leeks, walnut | 12\nRaw beets, sheep cheese | 11\n# After\nWhole fish, lemon leaf | 28\nMushroom rice | 21\nShort rib, plum | 32\n# Sweet\nFig tart | 10\nOlive oil ice cream | 8' })]),
        page('visit', 'Visit', [G({}, {}, H(0, 0, 10, 3, 'Book a table', 'l'), T(0, 4, 9, 6, 'Tue to Sat, 5 to 11\nSun, 12 to 4\nWe keep half the tables for people who walk in.'), N(12, 0, 12, 16, 'contact', { heading: '', text: '', btn: 'Ask for a table', fields: [{ label: 'Name', kind: 'text', required: true }, { label: 'Email', kind: 'email', required: true }, { label: 'Day, time and how many', kind: 'textarea', required: true }] }))])]
    }
  },
  {
    id: 'dock', name: 'Loading Dock', type: ['events'], topic: ['Music', 'Community'], blurb: 'Event listings in type you can read from the street',
    doc: {
      title: 'Loading Dock', theme: { bg: '#ffe600', fg: '#0b0b0b', accent: '#0b0b0b', accent2: '#ff3ea5', tint: '#f5d800', heading: 'big-shoulders', body: 'karla', headingWeight: 800, headingCase: 'uppercase', headingScale: 124, btnRadius: 0, bodySize: 18, motion: 'pop' },
      header: { layout: 'left', nameSize: 32, navCase: 'uppercase', navWeight: '700', transparent: false, active: 'pill' }, footer: { layout: 'big', address: 'The old warehouse\nCity', links: [{ name: 'Getting here', href: 'page:info' }] }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'm' }, {}, H(0, 0, 24, 11, 'Every\nFriday\nuntil late', 'xxl'), I(13, 1, 11, 18, 'neon', { crop: 'circle' }), S(19, 0, 5, 6, 'star', 'accent2', { turn: 12, on: 'all' }), B(0, 15, 6, 2, 'What is on', 'page:events')),
          newSection('marquee', { text: 'Bands, DJs, Film nights, Flea market, Roller disco', size: 'l', mark: 'star', style: { scheme: 'inverse', padTop: 's', padBottom: 's' } }),
          G({ padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 24, 3, 'Coming up', 'l'), N(0, 4, 24, 12, 'listing', { source: 'events', variant: 'lines', count: 6 }))]),
        page('events', 'Events', [newSection('listing', { heading: 'Events', source: 'events', count: 12, more: true, variant: 'lines' })], { coll: 'events' }),
        ...[['Opening party', '01-15T20:00', 'Main room', 'neon'], ['Film on the wall', '01-22T19:30', 'Yard', 'skyline'], ['Flea market', '02-06T10:00', 'Whole building', 'discs']].map(([t, d, v, m], i) => item('events', t, { start: '2027-' + d, end: '2027-' + d.slice(0, 5) + 'T23:30', venue: v, image: D(m), btn: 'Get tickets', href: 'https://example.com/', excerpt: 'Say who is playing and what a ticket costs.' }, [], i + 1)),
        page('info', 'Getting here', [G({}, {}, H(0, 0, 14, 6, 'Ring the\nbig bell', 'xl'), T(0, 8, 10, 6, 'Write how to find the door, where to park and which bus stops outside.\nSay whether the building has a ramp and a lift.', 'l'), I(14, 0, 10, 16, 'stairs'))]),
        page('hire', 'Hire us', [form('Hire the building')])]
    }
  },
  {
    id: 'onelink', name: 'One Link', type: ['onepage'], topic: ['Music', 'Community'], blurb: 'One page of links for a profile or a poster',
    doc: {
      title: 'Your Name', theme: { bg: '#2a12a8', fg: '#f4f0ff', accent: '#c6ff4f', accent2: '#ff6ad5', tint: '#3a21bf', heading: 'unbounded', body: 'outfit', headingWeight: 600, tracking: -4, radius: 24, btnRadius: 40, btnSize: 'l' },
      header: { layout: 'left' }, footer: { layout: 'center', social: true }, social,
      pages: [page('home', 'Home', [G({ fx: 'aurora', padTop: 'l', padBottom: 'm', width: 'narrow', align: 'center' }, { fill: 80, vpos: 'center' }, I(8, 0, 8, 13, 'spheres', { crop: 'blob' }), H(0, 14, 24, 3, 'Your Name', 'l', { align: 'center' }), T(3, 18, 18, 2, 'Photographer, DJ and weekend baker', 'l', { align: 'center' }),
        ...['Latest work', 'Next show', 'Book a session', 'Buy a print'].map((t, i) => B(2, 21 + i * 4, 20, 3, t, 'https://example.com/')))], { hideChrome: false, inNav: false })]
    }
  },
  {
    id: 'vows', name: 'Vows', type: ['onepage', 'events'], topic: ['Weddings'], blurb: 'A wedding page with the day, the place and a reply form',
    doc: {
      title: 'Ada & Sam', theme: { bg: '#dde8f6', fg: '#1a2a5e', accent: '#d4476a', accent2: '#8fb0e0', tint: '#cbdaf0', heading: 'instrument-serif', body: 'instrument-sans', headingWeight: 400, tracking: -2, headingScale: 118, btnRadius: 40, radius: 4, motion: 'fade' },
      header: { layout: 'center', nameSize: 30, transparent: false }, footer: { layout: 'center', social: false }, social: [],
      pages: [page('home', 'Home', [
        G({ padTop: 's', padBottom: 'l', edge: 'curve' }, {}, S(3, 0, 18, 30, 'circle', 'accent2', { fade: 45 }), I(8, 3, 8, 14, 'bokeh', { crop: 'arch' }), H(0, 18, 24, 4, 'Ada & Sam', 'xxl', { align: 'center' }), T(4, 23, 16, 2, 'Saturday, June 19, 2027', 'xl', { align: 'center' }), B(9, 26, 6, 2, 'Reply', '#reply', { align: 'center' })),
        G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, N(0, 0, 24, 5, 'countdown', { heading: 'Not long now', at: '2027-06-19T15:00', over: 'Today is the day', style: { align: 'center' } }), L(8, 7, 8, 'accent'), N(0, 9, 24, 9, 'credits', { heading: '', items: [{ when: '3 pm', title: 'Ceremony', detail: 'In the garden' }, { when: '4 pm', title: 'Drinks and games', detail: 'On the lawn' }, { when: '6 pm', title: 'Dinner', detail: 'In the barn' }, { when: '9 pm', title: 'Dancing', detail: 'Until somebody takes the speaker away' }] })),
        G({ padTop: 'l', padBottom: 'm' }, {}, I(0, 0, 11, 15, 'peaks', { turn: -2 }), H(13, 1, 11, 3, 'Getting there', 'l'), T(13, 5, 10, 7, 'Add the address, the nearest station and two or three places to stay.\nTell guests about parking and the last bus.')),
        G({ padTop: 'm', padBottom: 'l', anchor: 'reply' }, {}, H(0, 0, 24, 3, 'Will you be there?', 'l', { align: 'center' }), N(5, 4, 14, 16, 'contact', { heading: '', text: '', btn: 'Send reply', fields: [{ label: 'Names', kind: 'text', required: true }, { label: 'Email', kind: 'email', required: true }, { label: 'Coming?', kind: 'radio', options: 'Yes\nSadly not', required: true }, { label: 'Anything we should know about food', kind: 'textarea' }] }))])]
    }
  },
  {
    id: 'tempo', name: 'Tempo', type: ['business', 'events'], topic: ['Music'], blurb: 'For a band or an artist: music, dates and a press kit',
    doc: {
      title: 'Band Name', theme: { bg: '#160a35', fg: '#eafffb', accent: '#00e5c3', accent2: '#ff5470', tint: '#22124d', heading: 'anton', body: 'rubik', headingWeight: 400, headingCase: 'uppercase', headingScale: 118, btnRadius: 0, hover: 'zoom', grain: true },
      header: { layout: 'left', nameSize: 26, sticky: true, navCase: 'uppercase' }, footer: { layout: 'row', scheme: 'accent' }, social: [...social, { type: 'SoundCloud', url: 'https://soundcloud.com/' }],
      pages: [
        page('home', 'Home', [
          G({ image: D('halo'), dim: 20, ink: 'light', kb: true, padTop: 'm', padBottom: 'm', edge: 'slant' }, { fill: 85, vpos: 'end' }, H(0, 0, 24, 5, 'New record', 'xxl'), T(0, 6, 12, 2, 'Title, out on March 5', 'xl'), B(0, 9, 5, 2, 'Listen', '#listen'), B(5, 9, 5, 2, 'Tour dates', '#dates')),
          G({ padTop: 'l', padBottom: 'l', anchor: 'listen' }, {}, I(0, 0, 10, 16, 'vinyl'), H(12, 1, 12, 3, 'Listen', 'l'), N(12, 5, 12, 10, 'audio', { heading: '', items: [{ title: 'First single', sub: '3:24' }, { title: 'Second single', sub: '4:02' }, { title: 'The slow one', sub: '5:47' }] })),
          G({ scheme: 'accent', padTop: 'm', padBottom: 'm', anchor: 'dates', edge: 'slant2' }, {}, H(0, 0, 24, 3, 'On the road', 'l'), N(0, 4, 24, 10, 'credits', { heading: '', items: [{ when: 'Mar 5', title: 'Venue name', detail: 'City' }, { when: 'Mar 7', title: 'Venue name', detail: 'City' }, { when: 'Mar 12', title: 'Venue name', detail: 'Sold out' }] })),
          G({ padTop: 'l', padBottom: 'l' }, {}, N(0, 0, 24, 18, 'gallery', { variant: 'mosaic', gap: 8, images: ['stage', 'neon', 'bokeh', 'trails', 'skyline', 'ink'].map((m) => ({ media: D(m) })) }))]),
        page('press', 'Press kit', [G({}, {}, I(0, 0, 12, 15, 'stage'), H(13, 0, 11, 3, 'Press kit', 'l'), T(13, 4, 10, 8, 'A short biography goes here, written so that a venue can copy it.\nAdd links to photos, a stage plan and the person to call.'))]),
        page('contact', 'Booking', [form('Book us')])]
    }
  },
  {
    id: 'syllabus', name: 'Syllabus', type: ['course'], topic: ['Education'], blurb: 'Sell or share a course, with lessons in chapters',
    doc: {
      title: 'Learn to Light', theme: { bg: '#e8eefc', fg: '#0f1d4a', accent: '#ff5a36', accent2: '#ffc93c', tint: '#d6e0f9', heading: 'plus-jakarta-sans', body: 'nunito', headingWeight: 800, tracking: -5, radius: 16, btnRadius: 12, btnSize: 'l', card: 'fill', bodySize: 18 },
      header: { layout: 'float', sticky: true, nameSize: 20, cta: 'Start lesson one', ctaHref: 'page:lessons' }, footer: { layout: 'columns', scheme: 'inverse', nav: true, email: 'teacher@example.com' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 13, 9, 'Light a room with one lamp', 'xl'), T(0, 10, 11, 3, 'Nine short lessons. Bring a camera, a lamp and a white sheet.', 'l'), B(0, 14, 6, 2, 'See the lessons', 'page:lessons'), S(14, 1, 10, 16, 'blob', 'accent2'), I(15, 3, 8, 13, 'halo', { crop: 'circle' })),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, ...[['Watch', 'Ten minutes or less. No throat clearing.'], ['Try it', 'One exercise, done at your kitchen table.'], ['Get notes', 'Post your picture and hear what to change.']].flatMap(([h, t], i) => [S(i * 8 + (i ? 0 : 0), 0, 7, 9, 'rect', 'bg'), H(i * 8 + 1, 1, 5, 2, h, 's'), T(i * 8 + 1, 3, 5, 5, t)])),
          G({ padTop: 'l', padBottom: 'l' }, {}, Q(0, 0, 14, 6, 'I threw out two thirds of my gear after lesson four.', 'A student', 'xl'), N(0, 8, 24, 8, 'faq', { heading: 'Before you start', style: { width: 'content' }, items: [{ q: 'Do I need a good camera?', a: 'Your phone is enough for the first five lessons.' }, { q: 'How long do I have?', a: 'Write your answer here.' }] }))]),
        page('lessons', 'Lessons', [newSection('listing', { heading: 'Lessons', source: 'lessons', count: 12, more: true, variant: 'chapters' })], { coll: 'course' }),
        ...[['Where the light comes from', 'Start here', '8 min'], ['Move the lamp', 'Start here', '6 min'], ['Bounce it', 'Shape it', '9 min'], ['Block it', 'Shape it', '7 min']].map(([t, chapter, length], i) => item('lessons', t, { chapter, length, excerpt: 'Say what this lesson teaches.' }, note('Add a video in the lesson settings, then write the exercise here.'), i + 1))]
    }
  },
  {
    id: 'cv', name: 'Curriculum', type: ['onepage'], topic: ['Design', 'Education'], blurb: 'A résumé on one page, set like a spec sheet',
    doc: {
      title: 'Your Name', theme: { bg: '#f7f9f8', fg: '#0d1512', accent: '#007a4d', accent2: '#b9e3d0', tint: '#e6edea', heading: 'jetbrains-mono', body: 'jetbrains-mono', headingWeight: 500, tracking: -5, bodySize: 15, btnRadius: 0, radius: 0 },
      header: { layout: 'left', nameSize: 15, transparent: false, cta: 'Hire me', ctaHref: 'mailto:you@example.com', ctaLook: 'line' }, footer: { layout: 'row' }, social,
      pages: [page('home', 'Résumé', [
        G({ padTop: 'm', padBottom: 'm' }, {}, H(0, 0, 18, 6, 'Product designer,\nsometimes builder', 'l'), T(0, 7, 13, 4, 'One paragraph on what you are good at and what you want to do next.'), I(19, 0, 5, 9, 'discs')),
        ...[['Work', [{ when: '2023 to now', title: 'Senior designer', detail: 'Company, city' }, { when: '2020 to 2023', title: 'Designer', detail: 'Company, city' }, { when: '2018 to 2020', title: 'Junior designer', detail: 'Company, city' }]], ['Education', [{ when: '2014 to 2018', title: 'Degree', detail: 'School, city' }]], ['Talks', [{ when: '2026', title: 'Title of the talk', detail: 'Conference' }, { when: '2025', title: 'Title of the talk', detail: 'Meetup' }]]].map(([h, items]) => G({ padTop: 's', padBottom: 's' }, {}, L(0, 0, 24, 'line'), H(0, 2, 6, 2, h, 's'), N(7, 1, 17, 5, 'credits', { heading: '', items }))),
        G({ scheme: 'accent', padTop: 'm', padBottom: 'm' }, {}, H(0, 0, 14, 3, 'Available from January', 'm'), B(18, 0, 6, 2, 'Send an email', 'mailto:you@example.com'))])]
    }
  },
  {
    id: 'canopy', name: 'Canopy', type: ['business'], topic: ['Community'], blurb: 'For a charity or a neighborhood group',
    doc: {
      title: 'Canopy', theme: { bg: '#f3f8ea', fg: '#17351d', accent: '#2f7d32', accent2: '#ffd23f', tint: '#e0eecb', heading: 'caprasimo', body: 'karla', headingWeight: 400, tracking: -2, radius: 18, btnRadius: 40, btnSize: 'l', bodySize: 18 },
      header: { layout: 'left', nameSize: 28, cta: 'Join in', ctaHref: 'page:join', transparent: false }, footer: { layout: 'columns', scheme: 'inverse', nav: true, email: 'hello@example.org', links: [{ name: 'Write to us', href: 'mailto:hello@example.org' }] }, social,
      pages: [
        page('home', 'Home', [
          G({ fx: 'burst', padTop: 'm', padBottom: 'l', edge: 'wave' }, {}, H(0, 2, 14, 8, 'A tree on\nevery corner', 'xl'), T(0, 11, 11, 3, 'We plant street trees with the people who live beside them.', 'l'), B(0, 15, 5, 2, 'Plant with us', 'page:join'), I(14, 0, 11, 19, 'dunes', { crop: 'blob' })),
          G({ padTop: 'm', padBottom: 'm' }, {}, N(0, 0, 24, 6, 'stats', { heading: '', variant: 'ruled', items: [{ value: '1,240', label: 'Trees planted' }, { value: '38', label: 'Streets' }, { value: '96%', label: 'Still growing' }] })),
          G({ scheme: 'accent', padTop: 'l', padBottom: 'l', edge: 'curve' }, {}, I(0, 0, 11, 15, 'ridge'), H(13, 2, 11, 5, 'Adopt the tree outside', 'l'), T(13, 8, 10, 4, 'Two buckets of water a week in summer. We bring the buckets.'), B(13, 13, 5, 2, 'Adopt one', 'page:join')),
          G({ padTop: 'l', padBottom: 'l' }, {}, N(0, 0, 24, 8, 'faq', { heading: 'People ask' }))]),
        page('join', 'Join in', [form('Join in', { text: '<p>Tell us your street and which Saturdays you are free.</p>' })])]
    }
  },
  {
    id: 'stride', name: 'Stride', type: ['booking', 'business'], topic: ['Fitness'], blurb: 'Trainer or gym page with prices and class times',
    doc: {
      title: 'Stride', theme: { bg: '#15181b', fg: '#f6f8f5', accent: '#d4ff3a', accent2: '#5ad1ff', tint: '#20252a', heading: 'anton', body: 'rubik', headingWeight: 400, headingCase: 'uppercase', headingScale: 116, tracking: -1, btnRadius: 4, btnCase: 'uppercase', card: 'line' },
      header: { layout: 'left', nameSize: 28, sticky: true, navCase: 'uppercase', cta: 'First class free', ctaHref: 'page:start' }, footer: { layout: 'big', hours: 'Mon to Fri, 6 am to 9 pm\nSat, 8 am to 2 pm' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 'none', padBottom: 'none' }, {}, I(8, 0, 17, 24, 'trails', { ov: '#15181b', ova: 25 }), H(0, 4, 20, 11, 'Show up.\nGet strong.\nGo home.', 'xxl'), T(0, 17, 8, 3, 'Small classes with a coach who knows your name.', 'l'), B(0, 21, 6, 2, 'Try a class', 'page:start')),
          G({ scheme: 'accent', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 8, 6, 'Class\ntimes', 'xl'), N(9, 0, 15, 11, 'credits', { heading: '', items: [{ when: 'Mon, Wed', title: 'Strength', detail: '6 am and 6 pm' }, { when: 'Tue, Thu', title: 'Intervals', detail: '7 am and 7 pm' }, { when: 'Fri', title: 'Long run', detail: '6 am, rain or shine' }, { when: 'Sat', title: 'Open floor', detail: '8 am to 2 pm' }] })),
          G({ padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 24, 3, 'Prices', 'l'), N(0, 4, 24, 10, 'services', { heading: '', items: [{ title: 'Drop in', price: '$0', body: 'One class, any day.' }, { title: 'Ten pack', price: '$0', body: 'Good for six months.' }, { title: 'All you can lift', price: '$0', body: 'Every class, every month.' }] }))]),
        page('start', 'Start', [form('Your first class is free', { text: '<p>Say which day suits you and whether anything hurts.</p>' })])]
    }
  },
  {
    id: 'bloom', name: 'Bloom', type: ['store', 'business'], topic: ['Weddings', 'Design'], blurb: 'For florists and anyone who sells by the bunch',
    doc: {
      title: 'Bloom', theme: { bg: '#ffd3e0', fg: '#4a0d2b', accent: '#c4124f', accent2: '#1f6b45', tint: '#ffc0d3', heading: 'caprasimo', body: 'jost', headingWeight: 400, tracking: -2, headingScale: 108, radius: 30, btnRadius: 40, bodySize: 18, motion: 'rise' },
      header: { layout: 'center', nameSize: 46, transparent: false }, footer: { layout: 'center', scheme: 'accent', address: 'Street and number, city', hours: 'Every day, 8 to 6' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'l' }, {}, I(0, 0, 8, 16, 'ink', { crop: 'arch' }), I(8, 4, 8, 16, 'balance', { crop: 'arch' }), I(16, 0, 8, 16, 'cloth', { crop: 'arch' }), H(0, 22, 24, 5, 'Say it with a bucket', 'xl', { align: 'center' }), T(5, 27, 14, 2, 'Cut this morning, at your door by four.', 'l', { align: 'center' }), B(9, 30, 6, 2, 'Pick a bunch', 'page:shop', { align: 'center' })),
          G({ scheme: 'accent', edge: 'wave', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 11, 6, 'Weddings,\nbig and small', 'l'), T(0, 7, 10, 4, 'Tell us the date and the colors. We will come back with three ideas and a price.'), B(0, 12, 5, 2, 'Ask about a date', 'page:contact'), I(13, 0, 11, 16, 'bokeh', { turn: 3 }))]),
        page('shop', 'Shop', [newSection('listing', { heading: 'Shop', source: 'shop', count: 12, more: true, variant: 'grid', columns: 3, ratio: '1/1' })], { coll: 'store' }),
        ...[['Small bunch', 25, 'ink'], ['Big bunch', 45, 'cloth'], ['The bucket', 90, 'balance']].map(([t, price, m], i) => item('shop', t, { price, images: [{ media: D(m) }], excerpt: 'Whatever is best today.', ask: 'Message for the card' }, [], i + 1)),
        page('contact', 'Contact', [form('Ask about a date')])]
    }
  },
  {
    id: 'keyring', name: 'Keyring', type: ['portfolio', 'business'], topic: ['Architecture'], blurb: 'Homes for sale or rent, each with its own page',
    doc: {
      title: 'Keyring Homes', theme: { bg: '#f4f7fa', fg: '#0c2740', accent: '#0c7489', accent2: '#f2c14e', tint: '#e3eaf1', heading: 'eb-garamond', body: 'dm-sans', headingWeight: 500, tracking: -2, headingScale: 112, radius: 4, btnRadius: 4 },
      header: { layout: 'left', nameSize: 26, width: 'inset', cta: 'Book a viewing', ctaHref: 'page:contact', sticky: true }, footer: { layout: 'columns', scheme: 'inverse', nav: true, tel: '(000) 000-0000', email: 'homes@example.com', rule: true }, social,
      pages: [
        page('home', 'Home', [
          G({ image: D('colonnade'), dim: 35, padTop: 'm', padBottom: 'm' }, { fill: 75, vpos: 'end' }, H(0, 0, 16, 6, 'Come and stand\nin the kitchen', 'xl'), B(0, 8, 6, 2, 'See homes', 'page:homes')),
          G({ padTop: 'l', padBottom: 'm' }, {}, H(0, 0, 14, 3, 'On the market', 'l'), N(0, 4, 24, 12, 'listing', { source: 'homes', variant: 'grid', columns: 3, count: 3, ratio: '4/3' })),
          G({ padTop: 'm', padBottom: 'l' }, {}, S(0, 2, 15, 13, 'rect', 'tint'), H(1, 4, 12, 4, 'Selling yours?', 'l'), T(1, 8, 11, 4, 'We will walk round it with you and give you a price and a plan, for nothing.'), B(1, 12, 5, 2, 'Ask us', 'page:contact'), I(13, 0, 11, 14, 'stairs'))]),
        page('homes', 'Homes', [newSection('listing', { heading: 'Homes', source: 'homes', count: 12, more: true, variant: 'grid', columns: 2, ratio: '4/3' })], { coll: 'portfolio' }),
        ...[['Four Chimneys', '3 bedrooms, $000,000', 'monoliths'], ['The Print Works', '2 bedrooms, $000,000', 'arch'], ['Hill Cottage', '1 bedroom, $000 a month', 'ridge']].map(([t, client, m], i) => item('homes', t, { client, image: D(m), excerpt: 'One line that makes someone book a viewing.' }, [G({ padTop: 's' }, {}, N(0, 0, 24, 16, 'gallery', { variant: 'mosaic', gap: 10, images: [{ media: D(m) }, { media: D('cloth') }, { media: D('stairs') }] }), T(0, 17, 14, 6, 'Describe the light, the rooms and the street.\nThen list the facts: size, year, heating and taxes.'))], i + 1)),
        page('contact', 'Contact', [form('Book a viewing', { variant: 'split', phone: '(000) 000-0000' })])]
    }
  },
  {
    id: 'onair', name: 'On Air', type: ['blog'], topic: ['Music', 'Writing'], blurb: 'A podcast home with episodes and a feed',
    doc: {
      title: 'On Air', theme: { bg: '#ff7a1c', fg: '#210a33', accent: '#210a33', accent2: '#fff0b8', tint: '#ff8f3f', heading: 'fredoka', body: 'nunito', headingWeight: 600, tracking: -3, headingScale: 116, radius: 22, btnRadius: 40, btnSize: 'l', bodySize: 18 },
      header: { layout: 'left', nameSize: 30, transparent: false, active: 'pill' }, footer: { layout: 'row', scheme: 'inverse', nav: true }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 'm', padBottom: 'l', edge: 'dip' }, {}, S(13, 0, 11, 18, 'circle', 'accent2'), I(14, 2, 9, 14, 'discs', { crop: 'circle' }), H(0, 2, 14, 8, 'Two friends,\none microphone', 'xl'), T(0, 11, 11, 3, 'A show about the jobs nobody tells you about.', 'l'), B(0, 15, 6, 2, 'Latest episode', 'page:episodes')),
          G({ scheme: 'inverse', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 24, 3, 'New this month', 'l'), N(0, 4, 24, 12, 'listing', { source: 'episodes', variant: 'list', count: 4, ratio: '1/1' })),
          G({ padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 13, 4, 'Have a strange job?', 'l'), T(0, 5, 11, 3, 'We want to hear about it. Bring your own chair.'), B(0, 9, 5, 2, 'Be a guest', 'page:guest'))]),
        page('episodes', 'Episodes', [newSection('listing', { heading: 'Episodes', source: 'episodes', count: 12, more: true, variant: 'list', ratio: '3/2' })], { coll: 'blog' }),
        ...[['The bell tuner', 'spheres'], ['Night baker', 'balance'], ['Lighthouse, retired', 'peaks']].map(([t, m], i) => item('episodes', t, { image: D(m), author: 'On Air', excerpt: 'Add the audio file in the post settings to show a player.' }, note('Write the show notes here.'), i + 1)),
        page('guest', 'Be a guest', [form('Be a guest', { text: '<p>What do you do all day?</p>' })])]
    }
  }
];
