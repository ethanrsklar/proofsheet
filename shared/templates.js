// Starting points for new sites. Every image is a built-in placeholder (see shared/demo.js).
import { PALETTES, FONT_PAIRS } from './theme.js';
import { cleanDoc } from './render.js';
import { newSection } from './sections.js';
import { toGrid } from './grid.js';
import { DESIGNS } from './designs.js';
import { DESIGNS2 } from './designs2.js';

const pal = (n) => { const { name, ...p } = PALETTES.find((x) => x.name === n); return p; };
const fonts = (n) => { const { name, ...p } = FONT_PAIRS.find((x) => x.name === n); return p; };
const D = (n) => 'demo:' + n;
const imgs = (...n) => n.map((x) => ({ media: D(x) }));
const LIVE = ['stage', 'neon', 'halo', 'bokeh', 'spheres', 'trails', 'ink', 'skyline', 'vinyl', 'chrome'];
const ALL = ['arch', 'dunes', 'balance', 'vessels', 'cloth', 'monoliths', 'stairs', 'peaks', 'discs', 'colonnade', 'ridge', 'drape'];
const contact = (extra = {}) => newSection('contact', extra);
const page = (id, title, sections, extra = {}) => ({ id, title, slug: id, sections, ...extra });
const social = [{ type: 'Instagram', url: 'https://instagram.com/' }, { type: 'Email', url: 'you@example.com' }];
const placeholderBio = '<p>Write two or three sentences about who you are, where you are based and the kind of work you take on.</p><p>Then add anything a client should know before getting in touch.</p>';

const T = [
  {
    id: 'encore', name: 'Encore', blurb: 'Show photography with slanted bands and stage light',
    doc: {
      title: 'Your Studio', theme: { ...pal('Encore'), ...fonts('Marquee lights'), headingScale: 112, btnRadius: 4, btnSize: 'l', btnCase: 'uppercase', hover: 'zoom', motion: 'pop', grain: true },
      header: { layout: 'left', nameSize: 26, sticky: true }, footer: { layout: 'big', scheme: 'base' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Front row,\nevery night', text: '<p>Concert and event photography with nothing held back.</p>', media: D('stage'), pos: 'cc', size: 'xl', height: 100, overlay: 20, zoom: true, buttons: [{ btn: 'See the shows', href: 'page:shows' }], style: { edge: 'slant' } }),
          newSection('stats', { heading: 'At a glance', variant: 'plain', items: [{ value: '140', label: 'Shows shot' }, { value: '38', label: 'Venues' }, { value: '24h', label: 'First edits' }, { value: '3 in 1', label: 'Photo, video and web' }], style: { scheme: 'tint', edge: 'slant2', align: 'center', padTop: 'l', padBottom: 'm' } }),
          newSection('cta', { heading: 'Want the full picture?', buttons: [{ btn: 'Meet the crew', href: 'page:about' }], style: { scheme: 'accent', edge: 'slant', align: 'center', padTop: 'm', padBottom: 'm' } }),
          newSection('tiles', { heading: 'Recent nights', gap: 12, items: [{ title: 'Headliners', body: 'Pit and stage', media: D('halo'), size: 'l', href: 'page:shows' }, { title: 'Clubs', media: D('neon'), size: 't', href: 'page:shows' }, { title: 'Crowds', media: D('bokeh'), size: 's', href: 'page:shows' }, { title: 'Book a date', body: 'Tours, one-offs and festivals.', size: 's', tone: 'glow', href: 'page:contact' }], style: { width: 'wide', padTop: 'l', fx: 'beams' } }),
          newSection('marquee', { text: 'Concerts, Festivals, Music video, Press kits, Tour diaries', size: 'l', outline: true, mark: 'star', speed: 34, style: { padTop: 'm', padBottom: 'l' } })]),
        page('shows', 'Shows', [newSection('gallery', { heading: 'Shows', variant: 'mosaic', gap: 12, images: imgs('stage', 'bokeh', 'halo', 'neon', 'trails', 'spheres') })]),
        page('about', 'About', [newSection('imageText', { media: D('halo'), heading: 'About', body: placeholderBio, split: 45, shape: 'circle' })]),
        page('contact', 'Contact', [contact({ heading: 'Got a show?', variant: 'split', email: 'you@example.com', style: { fx: 'beams', padBottom: 'xl' } })])]
    }
  },
  {
    id: 'sunrise', name: 'Sunrise', blurb: 'A glowing horizon, orbit lines and a tile wall',
    doc: {
      title: 'Your Studio', theme: { ...pal('Sunrise'), ...fonts('Tight'), headingScale: 112, headingLook: 'twotone', radius: 24, btnRadius: 40, btnSize: 'l', card: 'fill', grain: true, motion: 'rise', bodySize: 18 },
      header: { layout: 'float', sticky: true, nameSize: 19 }, footer: { layout: 'row', scheme: 'inverse', nav: true }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'statement', heading: 'Pictures that\nmove people.', text: '<p>Photo, film and design for artists and brands who want to be remembered.</p>', size: 'xl', height: 100, pos: 'cc', buttons: [{ btn: 'Start a project', href: 'page:contact' }], style: { scheme: 'inverse', fx: 'horizon' } }),
          newSection('tiles', { heading: 'You have the idea.\nWe make it visible.', gap: 14, items: [{ title: 'Campaigns people stop for', body: 'Concept, shoot and edit under one roof.', size: 'l', tone: 'glow' }, { title: 'Music video', media: D('halo'), size: 't' }, { title: 'Two weeks', body: 'From brief to first cut.', size: 's', tone: 'accent' }, { title: 'Live sessions', media: D('stage'), size: 's' }, { title: 'Still life with a pulse', media: D('spheres'), size: 'w' }, { title: 'One team, start to finish', body: 'The person you call is the person on set.', size: 'w', tone: 'second' }], style: { padTop: 'l' } }),
          newSection('stats', { heading: 'One year, in numbers.', variant: 'ruled', items: [{ value: '61', label: 'Projects' }, { value: '8.8M', label: 'Views' }, { value: '16', label: 'Countries' }, { value: '2', label: 'Awards' }], style: { scheme: 'inverse', fx: 'glow', edge: 'curve', padTop: 'l', padBottom: 'm' } }),
          newSection('steps', { heading: 'From first call\nto final file.', variant: 'stairs', style: { padTop: 'l' } }),
          newSection('quotes', { heading: 'In their words.', variant: 'columns', columns: 2, items: [{ quote: 'Add a real quote from someone you have worked with.', name: 'Name', role: 'Company' }, { quote: 'A second one helps. Keep it short and specific.', name: 'Name', role: 'Company' }] }),
          newSection('hero', { variant: 'statement', heading: 'Have something\nin mind?', text: '', size: 'l', height: 70, pos: 'cc', buttons: [{ btn: 'Start a project', href: 'page:contact' }], style: { scheme: 'inverse', fx: 'orbit' } })]),
        page('work', 'Work', [newSection('gallery', { heading: 'Work', variant: 'masonry', columns: 3, gap: 16, images: imgs(...LIVE) })]),
        page('contact', 'Contact', [contact({ heading: 'Tell us about it.' })])]
    }
  },
  {
    id: 'afterhours', name: 'Afterhours', blurb: 'For DJs, clubs and night work. Loud, tilted, always moving',
    doc: {
      title: 'Your Name', theme: { ...pal('Afterhours'), ...fonts('Headliner'), headingCase: 'uppercase', headingScale: 124, headingLook: 'outline', btnStyle: 'solid', btnCase: 'uppercase', card: 'outline', hover: 'zoom', motion: 'slide', grain: true },
      header: { layout: 'overlay', nameSize: 26 }, footer: { layout: 'big', scheme: 'accent' }, social: [{ type: 'SoundCloud', url: 'https://soundcloud.com/' }, ...social],
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Doors at\nmidnight', text: '', media: D('neon'), pos: 'bl', size: 'xl', height: 94, overlay: 10, treat: 'fade', zoom: true, buttons: [{ btn: 'Listen', href: '#mixes' }] }),
          newSection('marquee', { text: 'Residencies, Afterparties, Warehouse sets, Live visuals', size: 'l', angle: -2, speed: 24, mark: 'slash', style: { scheme: 'accent' } }),
          newSection('gallery', { variant: 'drift', gap: 14, images: imgs('halo', 'bokeh', 'stage', 'ink', 'vinyl', 'spheres', 'trails', 'skyline'), style: { width: 'full', padTop: 'xl', padBottom: 'm' } }),
          newSection('audio', { heading: 'Latest mixes', items: [{ title: 'Mix title', sub: 'Recorded live' }, { title: 'Second mix', sub: 'Studio' }], style: { anchor: 'mixes', fx: 'aurora', padTop: 'l', padBottom: 'l' } }),
          newSection('credits', { heading: 'Next dates', items: [{ when: 'Jan 16', title: 'Venue name', detail: 'City' }, { when: 'Feb 6', title: 'Venue name', detail: 'City' }, { when: 'Feb 28', title: 'Venue name', detail: 'City' }] })]),
        page('contact', 'Bookings', [contact({ heading: 'Bookings', style: { fx: 'beams' } })])]
    }
  },
  {
    id: 'pool', name: 'Cannonball', blurb: 'Thick outlines, hard shadows and no fear of color',
    doc: {
      title: 'Your Studio', theme: { ...pal('Pool'), ...fonts('Slab'), headingScale: 104, headingLook: 'shadow', btnStyle: 'hard', btnSize: 'l', btnRadius: 8, radius: 14, card: 'hard', imgShadow: 'hard', hover: 'tilt', motion: 'pop' },
      header: { layout: 'left', nameSize: 24 }, footer: { layout: 'center', scheme: 'accent' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'collage', heading: 'We make\nbig splashes', text: '<p>Design and photography that shows up loud.</p>', size: 'l', height: 92, images: imgs('balance', 'vinyl', 'spheres', 'discs', 'ink'), buttons: [{ btn: 'Jump in', href: 'page:work' }], style: { fx: 'burst', edge: 'zig' } }),
          newSection('marquee', { text: 'Posters, Packaging, Photo, Motion', size: 'm', mark: 'star', style: { scheme: 'accent', padTop: 'm', padBottom: 's' } }),
          newSection('services', { heading: 'Pick your dive', items: [{ title: 'Toe dip', price: '$0', body: 'One poster or a half-day shoot.' }, { title: 'Deep end', price: '$0', body: 'A full campaign with photo and design.' }, { title: 'Cannonball', price: 'Ask', body: 'Everything, all at once, on a deadline.' }], style: { padTop: 'l' } }),
          newSection('steps', { heading: 'How it goes', variant: 'row', style: { scheme: 'tint', edge: 'wave', padTop: 'l', padBottom: 'l' } })]),
        page('work', 'Work', [newSection('gallery', { heading: 'Work', variant: 'grid', columns: 3, ratio: '1/1', gap: 30, images: imgs('vinyl', 'balance', 'ink', 'spheres', 'discs', 'trails') })]),
        page('contact', 'Contact', [contact({ heading: 'Say hello' })])]
    }
  },
  {
    id: 'riso', name: 'Two ink', blurb: 'Print-shop duotones, halftone dots and plump type',
    doc: {
      title: 'Your Name', theme: { ...pal('Two ink'), ...fonts('Plush'), headingScale: 120, btnRadius: 40, btnSize: 'l', grain: true, motion: 'rise', bodySize: 18 },
      css: '/* Print every gallery photo in the two theme colors */\n.s-gallery .im, .pj .im { background: var(--a1); }\n.s-gallery .im > img, .pj .im > img { filter: grayscale(1) contrast(1.3) brightness(1.1); mix-blend-mode: multiply; background: none !important; }\n.s-gallery .im::after, .pj .im::after { content: ""; position: absolute; inset: 0; background: var(--a2); mix-blend-mode: lighten; pointer-events: none; }\n',
      header: { layout: 'split', nameSize: 24 }, footer: { layout: 'big', scheme: 'accent' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'cover', heading: 'Hot off\nthe press', text: '<p>Illustration, zines and gig posters.</p>', media: D('stairs'), treat: 'duo', overlay: 0, pos: 'bl', size: 'xl', height: 96, buttons: [{ btn: 'Browse prints', href: 'page:prints' }], style: { edge: 'torn' } }),
          newSection('text', { variant: 'big', heading: '', body: '<p>Two colors, one wonky registration, and a lot of paper. Say what you print and who it is for.</p>', style: { fx: 'dots', padTop: 'l', padBottom: 'l' } }),
          newSection('projects', { heading: 'Fresh prints', variant: 'grid', columns: 3, ratio: '4/5', gap: 18, items: [{ title: 'Arches', meta: 'Edition of 50', media: D('arch'), href: 'page:prints' }, { title: 'Night shift', meta: 'Edition of 80', media: D('skyline'), href: 'page:prints' }, { title: 'Halo', meta: 'Edition of 30', media: D('halo'), href: 'page:prints' }], style: { width: 'wide' } }),
          newSection('cta', { heading: 'Need a poster?', buttons: [{ btn: 'Ask me', href: 'page:contact' }], style: { scheme: 'accent', align: 'center', edge: 'none', padTop: 'l', padBottom: 'l' } })]),
        page('prints', 'Prints', [newSection('gallery', { heading: 'Prints', variant: 'masonry', columns: 3, gap: 18, images: imgs('halo', 'balance', 'skyline', 'arch', 'stairs', 'vinyl', 'colonnade', 'stage') })]),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'mercury', name: 'Mercury', blurb: 'Liquid chrome for fashion, 3D and beauty',
    doc: {
      title: 'Your Name', theme: { ...pal('Chrome'), ...fonts('Machine'), headingCase: 'uppercase', headingScale: 86, btnStyle: 'outline', btnRadius: 40, radius: 28, hover: 'zoom', motion: 'fade', bodySize: 16 },
      header: { layout: 'float', nameSize: 15, sticky: true }, footer: { layout: 'big' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Liquid\nstudies', text: '<p>Image-making for fashion and objects.</p>', media: D('chrome'), pos: 'cc', size: 'xl', height: 100, overlay: 0, treat: 'fade', zoom: true }),
          newSection('marquee', { text: 'Image, Object, Motion, Surface', size: 'xl', outline: true, mark: 'none', speed: 40, style: { padTop: 'm', padBottom: 'm' } }),
          newSection('gallery', { variant: 'mosaic', gap: 16, images: imgs('spheres', 'ink', 'cloth', 'vessels', 'balance', 'drape'), style: { width: 'wide' } }),
          newSection('text', { variant: 'aside', heading: 'Profile', body: placeholderBio, style: { width: 'wide', padTop: 'l', padBottom: 'l', line: true } })]),
        page('contact', 'Contact', [contact({ variant: 'split', style: { fx: 'aurora' } })])]
    }
  },
  {
    id: 'redline', name: 'Night drive', blurb: 'Fast and low. Cars, sport and anything with an engine',
    doc: {
      title: 'Your Name', theme: { ...pal('Asphalt'), ...fonts('Poster'), headingWeight: 900, headingCase: 'uppercase', headingScale: 122, headingLook: 'outline', btnCase: 'uppercase', hover: 'zoom', motion: 'slide', radius: 0, bodySize: 18 },
      css: '/* Lean the headings forward */\n.h1, .h2, .mqt { font-style: oblique 10deg; transform: skewX(-7deg); transform-origin: 0 100%; }\n.mqt { transform: none; }\n',
      header: { layout: 'left', nameSize: 28, navCase: 'uppercase' }, footer: { layout: 'row', scheme: 'accent' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Built for\nthe long exposure', text: '', media: D('trails'), pos: 'bl', size: 'xl', height: 100, overlay: 10, zoom: true, buttons: [{ btn: 'See the garage', href: 'page:work' }], style: { edge: 'slant2' } }),
          newSection('stats', { heading: '', variant: 'giant', items: [{ value: '212', label: 'Cars shot' }, { value: '0.3s', label: 'Average shutter' }, { value: '6', label: 'Tracks' }], style: { scheme: 'accent', edge: 'slant', padTop: 'm', padBottom: 'm', width: 'wide', fx: 'stripes' } }),
          newSection('projects', { heading: 'In the garage', variant: 'overlay', columns: 2, ratio: '16/9', gap: 10, items: [{ title: 'Coast run', meta: 'Rolling shots', media: D('trails'), href: 'page:work' }, { title: 'City, 2 a.m.', meta: 'Editorial', media: D('skyline'), href: 'page:work' }, { title: 'Underpass', meta: 'Light painting', media: D('neon'), href: 'page:work' }, { title: 'Paddock', meta: 'Race weekend', media: D('bokeh'), href: 'page:work' }], style: { width: 'wide', padTop: 'l' } })]),
        page('work', 'Garage', [newSection('gallery', { heading: 'Garage', variant: 'justified', columns: 2, gap: 8, images: imgs('trails', 'skyline', 'bokeh', 'spheres', 'neon', 'ridge') })]),
        page('contact', 'Contact', [contact({ variant: 'split' })])]
    }
  },
  {
    id: 'velvet', name: 'Velvet', blurb: 'Candlelit and romantic, with arches and soft curves',
    doc: {
      title: 'Your Studio', theme: { ...pal('Velvet'), heading: 'bodoni-moda', body: 'jost', headingWeight: 400, tracking: -2, headingScale: 118, radius: 4, btnStyle: 'outline', btnRadius: 40, card: 'outline', motion: 'fade', grain: true, bodySize: 18 },
      header: { layout: 'center', nameSize: 34 }, footer: { layout: 'center' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Stay for the\nlast dance', text: '<p>Wedding photography for people who close the dance floor.</p>', media: D('bokeh'), pos: 'cc', size: 'xl', height: 96, overlay: 30, zoom: true, buttons: [{ btn: 'Check your date', href: 'page:contact' }], style: { edge: 'curve' } }),
          newSection('imageText', { media: D('arch'), heading: 'Unposed, unhurried', body: '<p>Tell couples what the day feels like with you there. What do you notice that other people miss?</p>', split: 42, shape: 'arch', buttons: [{ btn: 'How I work', href: 'page:contact' }], style: { padTop: 'l', padBottom: 'l' } }),
          newSection('gallery', { variant: 'drift', gap: 18, images: imgs('cloth', 'vessels', 'bokeh', 'colonnade', 'dunes', 'arch'), style: { width: 'full', scheme: 'tint', edge: 'dip' } }),
          newSection('services', { heading: 'Collections', items: [{ title: 'The evening', price: '$0', body: 'Four hours, ceremony to toast.' }, { title: 'The day', price: '$0', body: 'Getting ready through the last song.' }, { title: 'The weekend', price: '$0', body: 'Welcome dinner, wedding and brunch.' }], style: { fx: 'glow', padTop: 'xl', padBottom: 'l' } })]),
        page('contact', 'Inquire', [contact({ heading: 'Check your date', fields: [{ label: 'Your names', kind: 'text', required: true }, { label: 'Email', kind: 'email', required: true, half: true }, { label: 'Wedding date', kind: 'date', half: true }, { label: 'Where is it, and what are you planning?', kind: 'textarea', required: true }] })])]
    }
  },
  {
    id: 'saturday', name: 'Saturday', blurb: 'Sunny, bouncy and friendly. Families, kids and parties',
    doc: {
      title: 'Your Studio', theme: { ...pal('Saturday'), ...fonts('Bubble'), headingScale: 112, radius: 30, btnRadius: 40, btnSize: 'l', card: 'fill', hover: 'tilt', motion: 'pop', bodySize: 19 },
      header: { layout: 'left', nameSize: 28 }, footer: { layout: 'center', scheme: 'inverse' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'split', heading: 'Say cheese,\nor don\u2019t', text: '<p>Family photos with mud, cake and real laughing.</p>', media: D('balance'), size: 'l', height: 86, buttons: [{ btn: 'Book a Saturday', href: 'page:contact' }], style: { fx: 'burst', edge: 'wave' } }),
          newSection('tiles', { heading: 'What we get up to', gap: 18, items: [{ title: 'Birthdays', body: 'Cake included. Yours, not ours.', size: 'w', tone: 'accent' }, { title: 'Newborns', media: D('cloth'), size: 's' }, { title: 'Big families', body: 'Grandparents, dogs, everyone.', size: 's', tone: 'second' }, { title: 'In the studio', media: D('discs'), size: 's' }, { title: 'At the park', body: 'Bring a ball.', size: 's', tone: 'deep' }, { title: 'On your sofa', media: D('vessels'), size: 'w' }], style: { scheme: 'tint', edge: 'wave', padTop: 'l', padBottom: 'l' } }),
          newSection('faq', { heading: 'Parents ask', items: [{ q: 'What if my kid melts down?', a: 'Write your answer here.' }, { q: 'What should we wear?', a: 'Write your answer here.' }, { q: 'When do we get the photos?', a: 'Write your answer here.' }], style: { padTop: 'l' } }),
          newSection('cta', { heading: 'Got a free Saturday?', buttons: [{ btn: 'Book it', href: 'page:contact' }], style: { scheme: 'base', align: 'center', padBottom: 'l' } })]),
        page('contact', 'Book', [contact({ heading: 'Book a Saturday' })])]
    }
  },
  {
    id: 'ink', name: 'Blackletter', blurb: 'Bone paper, blood red and torn edges. Tattoo and fine art',
    doc: {
      title: 'Your Studio', theme: { ...pal('Bone and blood'), ...fonts('Blackletter'), headingScale: 138, btnStyle: 'solid', btnSize: 'm', hover: 'none', grain: true, motion: 'wipe', bodySize: 19 },
      header: { layout: 'center', nameSize: 46 }, footer: { layout: 'row', scheme: 'inverse' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Made to outlast you', text: '', media: D('drape'), treat: 'mono', pos: 'cc', size: 'xl', height: 92, overlay: 25, zoom: true, buttons: [{ btn: 'Book a session', href: 'page:contact' }], style: { edge: 'torn' } }),
          newSection('gallery', { heading: 'Flash', variant: 'scatter', columns: 4, gap: 16, captions: 'below', images: imgs('monoliths', 'ridge', 'colonnade', 'drape', 'peaks', 'halo', 'cloth', 'stairs').map((x, i) => ({ ...x, caption: `No. ${i + 1}` })), style: { width: 'wide', padTop: 'l' } }),
          newSection('marquee', { text: 'Walk-ins Friday, Custom by appointment, Cover-ups welcome', size: 'l', mark: 'star', style: { scheme: 'accent', padTop: 's', padBottom: 's' } }),
          newSection('steps', { heading: 'Before you sit', variant: 'list', items: [{ title: 'Bring an idea', body: 'A photo, a drawing or a story.' }, { title: 'Eat something', body: 'And drink water.' }, { title: 'Sit still', body: 'We will take breaks.' }], style: { padTop: 'l', padBottom: 'l' } })]),
        page('contact', 'Book', [contact({ heading: 'Book a session', variant: 'split' })])]
    }
  },
  {
    id: 'plate', name: 'Plate', blurb: 'Quiet white walls, large rows of photographs',
    doc: {
      title: 'Your Name', theme: { ...pal('Gallery'), ...fonts('Clean'), headingWeight: 500, gutter: 32 },
      header: { layout: 'left', nameSize: 18 }, footer: { layout: 'row' }, social,
      pages: [
        page('work', 'Work', [newSection('gallery', { variant: 'justified', columns: 2, gap: 10, images: imgs(...ALL), style: { width: 'wide', padTop: 's' } })]),
        page('about', 'About', [newSection('imageText', { media: D('arch'), heading: 'About', body: placeholderBio, split: 45, variant: 'left' }), newSection('credits', { heading: 'Selected clients', items: [{ when: '2026', title: 'Client name', detail: 'Campaign' }, { when: '2025', title: 'Client name', detail: 'Editorial' }, { when: '2024', title: 'Client name', detail: 'Exhibition' }] })]),
        page('contact', 'Contact', [contact({ variant: 'split', email: 'you@example.com' })])]
    }
  },
  {
    id: 'feature', name: 'Feature', blurb: 'Magazine serif type with a full cover',
    doc: {
      title: 'Your Name', theme: { ...pal('Plaster'), ...fonts('Editorial'), hover: 'zoom', motion: 'fade', btnStyle: 'text', headingScale: 112 },
      header: { layout: 'split', nameSize: 24 }, footer: { layout: 'center' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { heading: 'Still life and interiors', text: '<p>Photography by Your Name</p>', media: D('arch'), pos: 'bl', size: 'xl', height: 100, overlay: 15, buttons: [{ btn: 'See the work', href: 'page:stories' }] }),
          newSection('text', { variant: 'big', heading: '', body: '<p>Describe your work in one sentence, as you would say it to a client across a table.</p>', style: { padTop: 'l', padBottom: 'm' } }),
          newSection('projects', { heading: '', variant: 'alternating', ratio: 'auto', gap: 40, items: [{ title: 'Salt flats', meta: 'Editorial', media: D('dunes'), href: 'page:stories' }, { title: 'Balance', meta: 'Product', media: D('balance'), href: 'page:stories' }, { title: 'House of steps', meta: 'Architecture', media: D('stairs'), href: 'page:stories' }] })], { inNav: false }),
        page('stories', 'Stories', [newSection('gallery', { heading: 'Salt flats', text: '<p>Introduce the story in a sentence or two.</p>', variant: 'mosaic', gap: 16, captions: 'below', images: imgs('dunes', 'ridge', 'cloth', 'peaks', 'arch', 'vessels') })]),
        page('about', 'About', [newSection('imageText', { media: D('vessels'), heading: 'About', body: placeholderBio, split: 55 })]),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'reel', name: 'Reel', blurb: 'For film and video, wide frames on black',
    doc: {
      title: 'Your Studio', theme: { ...pal('Blackout'), ...fonts('Film title'), headingCase: 'uppercase', tracking: 2, hover: 'lift' },
      header: { layout: 'left', navCase: 'uppercase' }, footer: { layout: 'row' }, social: [{ type: 'Vimeo', url: 'https://vimeo.com/' }, ...social],
      pages: [
        page('home', 'Work', [
          newSection('hero', { heading: 'Director and cinematographer', text: '', media: D('skyline'), pos: 'cc', size: 'xl', height: 100, overlay: 30, zoom: true, treat: 'fade', buttons: [{ btn: 'Watch the reel', href: '#reel' }] }),
          newSection('video', { heading: '', columns: 2, variant: 'feature', ratio: '21/9', gap: 12, items: [{ poster: D('stage'), title: 'Showreel', caption: 'Add your video link in the panel', url: '' }, { poster: D('halo'), title: 'Short film', url: '' }, { poster: D('trails'), title: 'Commercial', url: '' }], style: { width: 'wide', anchor: 'reel' } }),
          newSection('credits', { heading: 'Credits', items: [{ when: '2026', title: 'Film title', detail: 'Director of photography' }, { when: '2025', title: 'Commercial title', detail: 'Director' }, { when: '2025', title: 'Music video title', detail: 'Director, editor' }] })]),
        page('about', 'About', [newSection('imageText', { media: D('colonnade'), heading: 'About', body: placeholderBio, split: 40, variant: 'left' })]),
        page('contact', 'Contact', [contact({ variant: 'split', email: 'you@example.com' })])]
    }
  },
  {
    id: 'marquee', name: 'Marquee', blurb: 'Poster-size type and saturated color',
    doc: {
      title: 'Your Studio', theme: { ...pal('Marigold'), ...fonts('Poster'), headingWeight: 900, headingCase: 'uppercase', headingScale: 110, btnStyle: 'solid', btnSize: 'l', tint: '#2f4bd8', bodySize: 18 },
      header: { layout: 'left', nameSize: 26 }, footer: { layout: 'big', scheme: 'tint' }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'statement', heading: 'Pictures\nthat shout', size: 'fit', height: 60, pos: 'bl', text: '', style: { padTop: 'none' } }),
          newSection('projects', { heading: '', variant: 'grid', columns: 3, ratio: '4/5', gap: 16, items: [{ title: 'Balance', meta: 'Art direction', media: D('balance'), href: 'page:work' }, { title: 'Discs', meta: 'Set design', media: D('discs'), href: 'page:work' }, { title: 'Steps', meta: 'Photography', media: D('stairs'), href: 'page:work' }], style: { width: 'wide', padTop: 's' } }),
          newSection('services', { heading: 'What we do', variant: 'list', items: [{ title: 'Photography', price: 'From $0', body: 'What is included.' }, { title: 'Video', price: 'From $0', body: 'What is included.' }, { title: 'Art direction', price: 'From $0', body: 'What is included.' }], style: { scheme: 'tint', width: 'wide' } })]),
        page('work', 'Work', [newSection('gallery', { heading: 'Work', variant: 'masonry', columns: 3, gap: 16, images: imgs('balance', 'discs', 'stairs', 'vessels', 'arch', 'cloth') })]),
        page('contact', 'Contact', [contact({ heading: 'Talk to us' })])]
    }
  },
  {
    id: 'index', name: 'Index', blurb: 'A list of projects, images on hover',
    doc: {
      title: 'Your Name', theme: { ...pal('Overcast'), ...fonts('Studio'), tracking: -4, bodySize: 16 },
      header: { layout: 'left', line: true, nameSize: 16 }, footer: { layout: 'row' }, social,
      pages: [
        page('home', 'Projects', [
          newSection('text', { variant: 'big', heading: '', body: '<p>Your Name is a photographer and designer. Say where you are and who you work with.</p>', style: { width: 'wide', padTop: 'm', padBottom: 'l' } }),
          newSection('projects', { heading: '', variant: 'list', items: [['Monoliths', 'Landscape, 2026', 'monoliths'], ['Vessels', 'Product, 2026', 'vessels'], ['Colonnade', 'Architecture, 2025', 'colonnade'], ['Peaks', 'Landscape, 2025', 'peaks'], ['Drape', 'Texture study, 2024', 'drape'], ['Balance', 'Still life, 2024', 'balance']].map(([title, meta, m]) => ({ title, meta, media: D(m), href: 'page:project' })), style: { width: 'wide', padTop: 'none' } })]),
        page('project', 'Monoliths', [newSection('gallery', { heading: 'Monoliths', text: '<p>Duplicate this page for each project.</p>', variant: 'stack', gap: 24, images: imgs('monoliths', 'drape', 'peaks') })], { inNav: false }),
        page('about', 'About', [newSection('text', { variant: 'aside', heading: 'About', body: placeholderBio, style: { width: 'wide' } })]),
        page('contact', 'Contact', [contact({ variant: 'split' })])]
    }
  },
  {
    id: 'sidecar', name: 'Sidecar', blurb: 'Fixed sidebar with a masonry wall',
    doc: {
      title: 'Your Name', theme: { ...pal('Lichen'), ...fonts('Literary'), hover: 'dim', radius: 2, gutter: 28 },
      header: { layout: 'side', nameSize: 26, social: true }, footer: { layout: 'row', social: false }, social,
      pages: [
        page('work', 'Selected work', [newSection('gallery', { variant: 'masonry', columns: 2, gap: 18, captions: 'below', images: imgs('ridge', 'peaks', 'arch', 'cloth', 'vessels', 'colonnade', 'monoliths', 'discs').map((x, i) => ({ ...x, caption: i % 3 ? '' : 'Untitled, 2026' })), style: { width: 'wide', padTop: 's' } })]),
        page('about', 'About', [newSection('imageText', { media: D('cloth'), heading: 'About', body: placeholderBio, split: 45 })]),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'strip', name: 'Contact strip', blurb: 'Scroll sideways through one body of work',
    doc: {
      title: 'Your Name', theme: { ...pal('Cyanotype'), ...fonts('Technical'), bodySize: 15 },
      header: { layout: 'overlay', nameSize: 16 }, footer: { layout: 'row' }, social,
      pages: [
        page('work', 'Work', [
          newSection('gallery', { variant: 'strip', gap: 14, captions: 'below', images: imgs('monoliths', 'colonnade', 'dunes', 'ridge', 'peaks', 'stairs', 'drape').map((x, i) => ({ ...x, caption: `Frame ${i + 1}` })), style: { width: 'wide', padTop: 's', padBottom: 's' } }),
          newSection('text', { variant: 'aside', heading: 'Notes', body: '<p>Explain the series here: when it was made, on what, and why.</p>', style: { width: 'wide' } })]),
        page('about', 'About', [newSection('text', { heading: 'About', body: placeholderBio })]),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'booking', name: 'Booking', blurb: 'Services, prices and testimonials for client work',
    doc: {
      title: 'Your Studio', theme: { ...pal('Lilac'), ...fonts('Soft'), radius: 14, btnRadius: 40, hover: 'zoom', card: 'fill', headingScale: 108 },
      header: { layout: 'left', sticky: true, transparent: false, nameSize: 24 }, footer: { layout: 'row', scheme: 'inverse', nav: true }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'split', heading: 'Photographs you will keep', text: '<p>Weddings, portraits and families in your city.</p>', media: D('bokeh'), size: 'l', height: 84, buttons: [{ btn: 'Check a date', href: 'page:contact' }], style: { fx: 'glow', edge: 'curve' } }),
          newSection('gallery', { heading: 'Recent work', variant: 'grid', columns: 4, ratio: '4/5', gap: 14, images: imgs('arch', 'balance', 'ridge', 'stairs'), style: { width: 'content' } }),
          newSection('services', { heading: 'Packages' }),
          newSection('quotes', {}),
          newSection('faq', {}),
          newSection('cta', { heading: 'Is your date free?', buttons: [{ btn: 'Ask now', href: 'page:contact' }], style: { scheme: 'accent', align: 'center' } })]),
        page('gallery', 'Gallery', [newSection('gallery', { heading: 'Gallery', variant: 'masonry', columns: 3, gap: 14, images: imgs(...ALL) })]),
        page('contact', 'Contact', [contact({ heading: 'Check a date', fields: [{ label: 'Name', kind: 'text', required: true, half: true }, { label: 'Email', kind: 'email', required: true, half: true }, { label: 'Date', kind: 'date', half: true }, { label: 'Type of shoot', kind: 'select', options: 'Wedding\nPortrait\nFamily\nSomething else', half: true }, { label: 'Tell me about it', kind: 'textarea', required: true }] })])]
    }
  },
  { id: 'blank', name: 'Blank', blurb: 'One empty page', doc: { title: 'My portfolio', pages: [page('home', 'Home', [])] } }
];
// What each design is for, so the templates page can sort them.
const KIND = { encore: [['portfolio', 'business'], ['Music', 'Photography']], sunrise: [['business', 'portfolio'], ['Film', 'Design']], afterhours: [['events', 'business'], ['Music']], pool: [['business', 'portfolio'], ['Design']], riso: [['portfolio'], ['Design']], mercury: [['portfolio'], ['Fashion', 'Design']], redline: [['portfolio'], ['Photography', 'Film']], velvet: [['portfolio', 'booking'], ['Weddings', 'Photography']], saturday: [['business', 'booking'], ['Photography', 'Community']], ink: [['portfolio', 'booking'], ['Tattoo', 'Design']], plate: [['portfolio'], ['Photography']], feature: [['portfolio'], ['Photography', 'Writing']], reel: [['portfolio'], ['Film']], marquee: [['portfolio', 'business'], ['Design']], index: [['portfolio'], ['Design', 'Architecture']], sidecar: [['portfolio'], ['Photography', 'Design']], strip: [['portfolio'], ['Photography']], booking: [['booking', 'business'], ['Photography', 'Weddings']] };
export const TYPES = [['portfolio', 'Portfolio'], ['store', 'Online store'], ['blog', 'Blog and podcast'], ['booking', 'Booking'], ['events', 'Events'], ['course', 'Course'], ['business', 'Business'], ['onepage', 'One page']];
const order = [...DESIGNS, ...DESIGNS2, ...T].map((t) => ({ type: KIND[t.id]?.[0] || [], topic: KIND[t.id]?.[1] || [], ...t }));
export const TEMPLATES = order.map((t) => ({ ...t, doc: cleanDoc({ ...t.doc, pages: t.doc.pages.map((p) => ({ ...p, sections: (p.sections || []).map(toGrid) })), footer: { ...t.doc.footer } }) }));
export const TOPICS = [...new Set(order.flatMap((t) => t.topic))].sort();
