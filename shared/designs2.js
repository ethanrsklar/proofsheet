// A third set of starting designs, laid out block by block on the grid, using block animations where they help.
// Positions are column, row, width and height. The grid is 24 columns wide, and column -1 or 24 reaches the edge of the page.
import { newSection } from './sections.js';
import { newBlock } from './grid.js';

const D = (n) => 'demo:' + n;
const at = (x, y, w, h) => ({ x, y, w, h });
const H = (x, y, w, h, words, size = 'l', o) => newBlock('heading', { ...at(x, y, w, h), words, size, ...o });
const T = (x, y, w, h, text, size = 'm', o) => newBlock('text', { ...at(x, y, w, h), body: text.split('\n').map((p) => `<p>${p}</p>`).join(''), size, ...o });
const I = (x, y, w, h, n, o) => newBlock('image', { ...at(x, y, w, h), media: D(n), ...o });
const B = (x, y, w, h, btn, href, o) => newBlock('button', { ...at(x, y, w, h), btn, href, ...o });
const S = (x, y, w, h, shape, tone, o) => newBlock('shape', { ...at(x, y, w, h), shape, tone, on: 'desktop', ...o });
const L = (x, y, w, tone = 'fg') => newBlock('line', { ...at(x, y, w, 1), tone });
const Q = (x, y, w, h, quote, by, size = 'l', o) => newBlock('quote', { ...at(x, y, w, h), quote, by, size, ...o });
const N = (x, y, w, h, type, extra, o) => newBlock('section', { ...at(x, y, w, h), sec: newSection(type, extra), ...o });
const G = (style, set, ...blocks) => { let my = 0; blocks.forEach((b, i) => { b.ord = i; b.my = my; my += b.mh; }); return newSection('free', { gap: 12, rows: 1, ...set, blocks, style: { width: 'content', ...style } }); };
const page = (id, title, sections, extra = {}) => ({ id, title, slug: id, sections, ...extra });
const social = [{ type: 'Instagram', url: 'https://instagram.com/' }, { type: 'Email', url: 'you@example.com' }];
const bio = 'Write two or three sentences about who you are and where you work.\nThen add what a client should know before getting in touch.';
const form = (heading, o) => newSection('contact', { heading, text: '<p>Tell me what you have in mind.</p>', ...o });
const gallery = (heading, names, o) => [G({ padTop: 's' }, {}, H(0, 0, 14, 3, heading, 'l', { anim: 'rise' }), N(0, 4, 24, 20, 'gallery', { variant: 'masonry', columns: 3, gap: 14, images: names.map((m) => ({ media: D(m) })), ...o }))];
// Animations: the first screen arrives in a short sequence, later blocks as they scroll in.
const a = (anim, animd = 0, o) => ({ anim, animd, ...o });

export const DESIGNS2 = [
  {
    id: 'darkroom', name: 'Darkroom', type: ['portfolio'], topic: ['Photography'], blurb: 'Black, a red safelight and prints that come up out of the dark',
    doc: {
      title: 'Your Name', theme: { bg: '#0b0a0a', fg: '#efe7e3', accent: '#e0261b', accent2: '#7a1410', tint: '#1b1716', heading: 'big-shoulders', body: 'inter', headingWeight: 800, tracking: 0, headingScale: 118, btnRadius: 0, radius: 0, grain: true },
      header: { layout: 'left', nameSize: 22, transparent: false, look: 'solid' }, footer: { layout: 'row' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'l' }, {}, H(0, 1, 15, 10, 'DEVELOPED\nIN THE DARK', 'xxl', a('blur')), T(0, 12, 8, 4, 'Film and digital photography. Portraits, music and the hours after midnight.', 'l', a('rise', 0.3)), B(0, 17, 5, 2, 'See the prints', 'page:prints', a('rise', 0.5)), I(15, 0, 10, 22, 'stage', a('fade', 0.2)), S(13, 16, 4, 7, 'circle', 'accent', a('pop', 0.7))),
          G({ padTop: 'm', padBottom: 'l' }, {}, I(0, 0, 8, 12, 'neon', a('rise')), I(8, 4, 8, 12, 'halo', a('rise', 0.15)), I(16, 0, 8, 12, 'bokeh', a('rise', 0.3)), T(0, 13, 7, 3, 'Contact sheet 14. Rolls from a week on tour.', 's'), H(10, 18, 14, 4, 'Every frame\nis a choice', 'l', a('left'))),
          G({ scheme: 'accent', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 15, 5, 'Book a session', 'xl', a('wipe')), B(19, 2, 5, 2, 'Get in touch', 'page:contact'))]),
        page('prints', 'Prints', gallery('Prints', ['stage', 'neon', 'halo', 'bokeh', 'trails', 'spheres', 'skyline', 'vinyl', 'chrome'])),
        page('about', 'About', [G({}, {}, I(-1, 0, 11, 20, 'trails', a('fade')), H(12, 2, 12, 4, 'Who is\nbehind the lens', 'l', a('rise')), T(12, 7, 11, 7, bio, 'm', a('rise', 0.2)))]),
        page('contact', 'Contact', [form('Get in touch', { variant: 'split' })])]
    }
  },
  {
    id: 'gallerywall', name: 'Gallery Wall', type: ['portfolio'], topic: ['Art', 'Design'], blurb: 'White walls, wall labels and room for each piece',
    doc: {
      title: 'Artist Name', theme: { bg: '#fbfaf7', fg: '#1d1c1a', accent: '#1d1c1a', accent2: '#b59f7b', tint: '#efece5', heading: 'cormorant', body: 'karla', headingWeight: 500, tracking: -1, headingScale: 110, btnRadius: 0, radius: 0 },
      header: { layout: 'center', nameSize: 24, transparent: false }, footer: { layout: 'row' }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 'm', padBottom: 'l', align: 'center' }, {}, I(5, 0, 14, 18, 'arch', a('zoom')), T(5, 19, 6, 3, 'Arch at four o\u2019clock, 2026\nOil on linen, 120 \u00d7 150 cm', 's', a('fade', 0.3)), H(13, 19, 11, 4, 'Paintings about light\nthat stays a while', 'm', a('rise', 0.4))),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, I(0, 0, 7, 10, 'vessels', a('rise')), T(0, 11, 7, 2, 'Still life with vessels', 's'), I(9, 0, 6, 14, 'balance', a('rise', 0.15)), T(9, 15, 6, 2, 'Balance', 's'), I(17, 0, 7, 9, 'discs', a('rise', 0.3)), T(17, 10, 7, 2, 'Discs in March', 's')),
          G({ padTop: 'l', padBottom: 'l', align: 'center' }, {}, Q(3, 0, 18, 6, 'She paints the moment just before a room empties.', 'A review, 2025', 'l', a('fade')), B(9, 8, 6, 2, 'Visit the studio', 'page:contact', a('rise', 0.2)))]),
        page('works', 'Works', gallery('Works', ['arch', 'vessels', 'balance', 'discs', 'drape', 'colonnade', 'dunes', 'cloth', 'peaks'])),
        page('cv', 'CV', [G({ width: 'narrow' }, {}, H(0, 0, 24, 3, 'CV', 'l'), T(0, 4, 24, 12, 'Solo shows\n2026, a gallery in your city\n2024, a project space\nGroup shows\n2025, an art fair\nEducation\nA school of art, 2019'))]),
        page('contact', 'Contact', [form('Visit the studio', { variant: 'split' })])]
    }
  },
  {
    id: 'fieldnotes', name: 'Field Notes', type: ['portfolio', 'blog'], topic: ['Photography', 'Writing'], blurb: 'A broadsheet for documentary work, with stories set in columns',
    doc: {
      title: 'Field Notes', theme: { bg: '#f3efe6', fg: '#191816', accent: '#a3261b', accent2: '#3b5d73', tint: '#e5dfd2', heading: 'newsreader', body: 'work-sans', headingWeight: 600, tracking: -3, headingScale: 112, btnRadius: 2, radius: 0 },
      header: { layout: 'center', nameSize: 34, line: true, sub: 'Documentary photography and reporting', transparent: false }, footer: { layout: 'columns', nav: true }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'm' }, {}, L(0, 0, 24), I(0, 2, 15, 16, 'dunes', a('fade')), H(16, 2, 8, 8, 'Six weeks on the salt road', 'l', a('rise', 0.2)), T(16, 11, 8, 7, 'A caravan route that is older than the towns along it, and the families who still walk it.\nPhotographs and words.', 'm', a('rise', 0.35)), B(16, 19, 6, 2, 'Read the story', 'page:stories', a('rise', 0.5)), L(0, 22, 24)),
          G({ padTop: 's', padBottom: 'l' }, {}, I(0, 0, 8, 9, 'ridge', a('rise')), H(0, 10, 8, 3, 'Winter on the ridge', 's'), T(0, 13, 8, 4, 'A shepherd and four hundred sheep, in the last week before the snow.', 's'), I(8, 0, 8, 9, 'peaks', a('rise', 0.15)), H(8, 10, 8, 3, 'The mountain clinic', 's'), T(8, 13, 8, 4, 'One doctor, two nurses and a road that closes in March.', 's'), I(16, 0, 8, 9, 'colonnade', a('rise', 0.3)), H(16, 10, 8, 3, 'The old market', 's'), T(16, 13, 8, 4, 'What happens to a square when the stalls move online.', 's')),
          G({ scheme: 'inverse', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 14, 4, 'Commissions and syndication', 'l', a('left')), T(0, 5, 12, 3, 'Editors can license any story here, or send me somewhere new.'), B(19, 2, 5, 2, 'Contact', 'page:contact'))]),
        page('stories', 'Stories', gallery('Stories', ['dunes', 'ridge', 'peaks', 'colonnade', 'stairs', 'monoliths'], { variant: 'grid' })),
        page('about', 'About', [G({ width: 'narrow' }, {}, H(0, 0, 24, 3, 'About', 'l'), T(0, 4, 24, 8, bio))]),
        page('contact', 'Contact', [form('Contact', { variant: 'split' })])]
    }
  },
  {
    id: 'backline', name: 'Backline', type: ['events', 'portfolio'], topic: ['Music'], blurb: 'A loud one-page site for a band, with tour dates and a mailing list',
    doc: {
      title: 'The Band', theme: { bg: '#121110', fg: '#f6f0e4', accent: '#ff6a13', accent2: '#ffd23f', tint: '#22201d', heading: 'anton', body: 'rubik', headingWeight: 400, tracking: 0, headingScale: 124, btnRadius: 0, btnCase: 'uppercase', radius: 0, grain: true },
      header: { layout: 'left', nameSize: 24, look: 'adaptive' }, footer: { layout: 'row' }, social: [{ type: 'Instagram', url: 'https://instagram.com/' }, { type: 'YouTube', url: 'https://youtube.com/' }, { type: 'Spotify', url: 'https://open.spotify.com/' }],
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'm' }, { fill: 100, vpos: 'center' }, I(-1, 0, 26, 26, 'halo', a('fade')), H(0, 7, 24, 9, 'NEW RECORD\nOUT FRIDAY', 'xxl', a('pop', 0.3, { align: 'center' })), B(9, 18, 6, 2, 'Listen now', 'page:home', a('rise', 0.7))),
          newSection('marquee', { text: 'On tour this spring, New record out Friday, Tickets on sale now', size: 'l', outline: false, mark: 'star', speed: 30, style: { scheme: 'accent', padTop: 's', padBottom: 's' } }),
          G({ padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 10, 4, 'Tour dates', 'xl', a('left')), T(12, 0, 12, 12, 'Mar 14, A city, The venue\nMar 15, Another city, The hall\nMar 18, A third city, The club\nMar 21, Your city, The theatre', 'l', a('right', 0.2)), B(12, 13, 6, 2, 'Get tickets', 'page:home', a('rise', 0.3))),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, I(0, 0, 11, 14, 'stage', a('left')), H(13, 2, 11, 4, 'Join the list', 'l', a('rise')), T(13, 7, 10, 3, 'First word on shows, records and the odd secret gig.'), N(13, 11, 11, 6, 'newsletter', { heading: '', text: '' }))])]
    }
  },
  {
    id: 'atelier', name: 'Atelier', type: ['portfolio', 'store'], topic: ['Fashion'], blurb: 'A lookbook in blush and black, with tall pictures and a quiet shop',
    doc: {
      title: 'Atelier', theme: { bg: '#f4e9e4', fg: '#1a1414', accent: '#1a1414', accent2: '#c98b7c', tint: '#ead8d0', heading: 'bodoni-moda', body: 'jost', headingWeight: 400, tracking: -2, headingScale: 116, btnRadius: 0, btnCase: 'uppercase', radius: 0 },
      header: { layout: 'center', nameSize: 30, transparent: false }, footer: { layout: 'columns', nav: true }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'l' }, {}, I(0, 0, 9, 24, 'drape', a('rise')), H(10, 4, 14, 8, 'Spring\ncollection', 'xxl', a('fade', 0.3)), T(10, 13, 7, 4, 'Twelve pieces in linen and silk, cut and sewn in the studio.', 'm', a('rise', 0.5)), B(10, 18, 6, 2, 'View the lookbook', 'page:lookbook', a('rise', 0.6)), I(18, 12, 6, 12, 'cloth', a('rise', 0.4))),
          G({ padTop: 'm', padBottom: 'l' }, {}, H(0, 0, 24, 3, 'Made slowly, worn often', 'l', a('fade', 0, { align: 'center' })), I(0, 5, 8, 12, 'vessels', a('rise')), I(8, 5, 8, 12, 'balance', a('rise', 0.15)), I(16, 5, 8, 12, 'arch', a('rise', 0.3))),
          G({ scheme: 'inverse', padTop: 'l', padBottom: 'l', align: 'center' }, {}, H(2, 0, 20, 4, 'Private fittings by appointment', 'l', a('blur')), B(9, 6, 6, 2, 'Book a fitting', 'page:contact'))]),
        page('lookbook', 'Lookbook', gallery('Lookbook', ['drape', 'cloth', 'arch', 'balance', 'vessels', 'dunes'], { columns: 2 })),
        page('contact', 'Contact', [form('Book a fitting', { variant: 'split' })])]
    }
  },
  {
    id: 'framerate', name: 'Frame Rate', type: ['portfolio', 'business'], topic: ['Film'], blurb: 'Letterboxed frames and timecode for a video maker',
    doc: {
      title: 'Your Studio', theme: { bg: '#0e1116', fg: '#e8edf2', accent: '#5ee6c8', accent2: '#2b6cff', tint: '#171c24', heading: 'michroma', body: 'manrope', headingWeight: 400, tracking: 0, headingScale: 96, btnRadius: 40, radius: 4 },
      header: { layout: 'split', nameSize: 18, look: 'gradient' }, footer: { layout: 'row' }, social: [{ type: 'Vimeo', url: 'https://vimeo.com/' }, { type: 'Instagram', url: 'https://instagram.com/' }],
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'm' }, {}, I(-1, 0, 26, 14, 'skyline', a('fade', 0, { fit: 'cover' })), T(0, 15, 6, 2, '00:00:14:08', 's', a('fade', 0.4)), H(0, 17, 17, 6, 'Films for brands, bands and the people in between', 'l', a('rise', 0.2)), B(19, 18, 5, 2, 'Watch the reel', 'page:work', a('rise', 0.4))),
          G({ padTop: 'm', padBottom: 'l' }, {}, I(0, 0, 12, 7, 'chrome', a('left')), H(13, 1, 11, 3, 'Commercial', 'm', a('right')), T(13, 4, 10, 3, 'Thirty seconds that people watch twice.'), I(12, 9, 12, 7, 'trails', a('right')), H(0, 10, 11, 3, 'Music video', 'm', a('left')), T(0, 13, 10, 3, 'Concept, shoot and edit with the band in the room.')),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, N(0, 0, 24, 8, 'stats', { heading: '', variant: 'plain', items: [{ value: '60+', label: 'Films delivered' }, { value: '4K', label: 'Masters' }, { value: '10 days', label: 'Average edit' }] }, a('rise'))),
          G({ padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 15, 5, 'Have a story to tell?', 'xl', a('wipe')), B(19, 2, 5, 2, 'Start a project', 'page:contact'))]),
        page('work', 'Work', gallery('Work', ['skyline', 'chrome', 'trails', 'neon', 'spheres', 'halo'], { variant: 'grid', columns: 2 })),
        page('contact', 'Contact', [form('Start a project', { variant: 'split' })])]
    }
  },
  {
    id: 'pantry', name: 'Pantry', type: ['portfolio', 'business'], topic: ['Food', 'Photography'], blurb: 'Warm and round, for food photography and recipe work',
    doc: {
      title: 'Pantry Studio', theme: { bg: '#fff4e3', fg: '#3a2218', accent: '#d9481c', accent2: '#f5b83d', tint: '#ffe5c2', heading: 'caprasimo', body: 'nunito', headingWeight: 400, tracking: -1, headingScale: 108, btnRadius: 40, radius: 22 },
      header: { layout: 'left', nameSize: 24, transparent: false }, footer: { layout: 'columns', scheme: 'accent', nav: true }, social,
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'l' }, {}, S(13, 0, 12, 22, 'blob', 'accent2', a('zoom')), I(14, 2, 10, 18, 'vessels', a('pop', 0.2, { crop: 'circle' })), H(0, 3, 13, 8, 'Food that looks\nas good as it tastes', 'xl', a('rise', 0.1)), T(0, 12, 10, 4, 'Photography and styling for restaurants, cookbooks and packaging.', 'l', a('rise', 0.3)), B(0, 17, 5, 2, 'See the menu', 'page:work', a('rise', 0.45))),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 24, 3, 'What we cook up', 'l', a('fade', 0, { align: 'center' })), I(0, 4, 8, 10, 'discs', a('rise', 0, { rad: 22 })), H(0, 15, 8, 2, 'Menus', 's'), I(8, 4, 8, 10, 'balance', a('rise', 0.15, { rad: 22 })), H(8, 15, 8, 2, 'Cookbooks', 's'), I(16, 4, 8, 10, 'spheres', a('rise', 0.3, { rad: 22 })), H(16, 15, 8, 2, 'Packaging', 's')),
          G({ padTop: 'l', padBottom: 'l', align: 'center' }, {}, Q(3, 0, 18, 6, 'Our bookings doubled the month the new menu photos went up.', 'A restaurant owner', 'l', a('fade')), B(9, 8, 6, 2, 'Book a shoot', 'page:contact', a('pop', 0.2)))]),
        page('work', 'Work', gallery('Work', ['discs', 'balance', 'spheres', 'vessels', 'arch', 'cloth'])),
        page('contact', 'Contact', [form('Book a shoot', { variant: 'split' })])]
    }
  },
  {
    id: 'swiss', name: 'Swiss', type: ['portfolio'], topic: ['Design'], blurb: 'A strict grid, big numbers and one blue, for a graphic designer',
    doc: {
      title: 'Your Name', theme: { bg: '#ffffff', fg: '#0a0a0a', accent: '#0038ff', accent2: '#0a0a0a', tint: '#eef1ff', heading: 'archivo', body: 'jetbrains-mono', headingWeight: 800, tracking: -5, headingScale: 120, btnRadius: 0, radius: 0, bodySize: 15 },
      header: { layout: 'split', nameSize: 18, line: true, transparent: false }, footer: { layout: 'row', rule: true }, social,
      pages: [
        page('home', 'Home', [
          G({ fx: 'grid', padTop: 's', padBottom: 'm' }, {}, H(0, 0, 24, 12, 'Design\nthat holds\nits shape', 'xxl', a('left')), S(20, 1, 4, 7, 'circle', 'accent', a('pop', 0.5)), T(0, 13, 6, 4, '01\nIdentity, books and type for cultural clients.', 's', a('rise', 0.3)), T(6, 13, 6, 4, '02\nStudio of one, with friends when needed.', 's', a('rise', 0.4)), T(12, 13, 6, 4, '03\nBased in your city, working anywhere.', 's', a('rise', 0.5))),
          G({ padTop: 'm', padBottom: 'l' }, {}, L(0, 0, 24), H(0, 2, 6, 3, 'Selected\nwork', 'm'), I(8, 2, 16, 12, 'monoliths', a('wipe')), T(8, 15, 8, 2, 'Museum identity, 2026', 's'), I(8, 18, 7, 9, 'stairs', a('rise')), I(16, 18, 8, 9, 'colonnade', a('rise', 0.15))),
          G({ scheme: 'accent', padTop: 'l', padBottom: 'l' }, {}, H(0, 0, 16, 5, 'New work\nopens in May', 'xl', a('rise')), B(19, 3, 5, 2, 'Say hello', 'page:contact'))]),
        page('work', 'Work', [newSection('projects', { heading: 'Work', variant: 'list', items: [['Museum identity', '2026', 'monoliths'], ['A book of maps', '2025', 'stairs'], ['Festival posters', '2025', 'colonnade'], ['Type specimen', '2024', 'peaks']].map(([title, meta, m]) => ({ title, meta, media: D(m), href: 'page:contact' })) })]),
        page('contact', 'Contact', [form('Say hello', { variant: 'split' })])]
    }
  },
];
