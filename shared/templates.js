// Starting points for new sites. Every image is a built-in placeholder (see shared/demo.js).
import { PALETTES, FONT_PAIRS } from './theme.js';
import { cleanDoc } from './render.js';
import { newSection } from './sections.js';

const pal = (n) => { const { name, ...p } = PALETTES.find((x) => x.name === n); return p; };
const fonts = (n) => { const { name, ...p } = FONT_PAIRS.find((x) => x.name === n); return p; };
const D = (n) => 'demo:' + n;
const imgs = (...n) => n.map((x) => ({ media: D(x) }));
const ALL = ['arch', 'dunes', 'balance', 'vessels', 'cloth', 'monoliths', 'stairs', 'peaks', 'discs', 'colonnade', 'ridge', 'drape'];
const contact = (extra = {}) => newSection('contact', extra);
const page = (id, title, sections, extra = {}) => ({ id, title, slug: id, sections, ...extra });
const social = [{ type: 'Instagram', url: 'https://instagram.com/' }, { type: 'Email', url: 'you@example.com' }];
const placeholderBio = '<p>Write two or three sentences about who you are, where you are based and the kind of work you take on.</p><p>Then add anything a client should know before getting in touch.</p>';

const T = [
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
      title: 'Your Name', theme: { ...pal('Plaster'), ...fonts('Editorial'), hover: 'zoom', motion: 'fade', btnStyle: 'text' },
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
          newSection('hero', { heading: 'Director and cinematographer', text: '', media: D('dunes'), pos: 'cc', size: 'l', height: 100, overlay: 35, buttons: [{ btn: 'Watch the reel', href: '#reel' }] }),
          newSection('video', { heading: '', columns: 2, variant: 'feature', ratio: '21/9', gap: 12, items: [{ poster: D('monoliths'), title: 'Showreel', caption: 'Add your video link in the panel', url: '' }, { poster: D('peaks'), title: 'Short film', url: '' }, { poster: D('stairs'), title: 'Commercial', url: '' }], style: { width: 'wide', anchor: 'reel' } }),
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
      title: 'Your Studio', theme: { ...pal('Lilac'), ...fonts('Soft'), radius: 14, btnRadius: 40, hover: 'zoom' },
      header: { layout: 'left', sticky: true, transparent: false, nameSize: 24 }, footer: { layout: 'row', scheme: 'inverse', nav: true }, social,
      pages: [
        page('home', 'Home', [
          newSection('hero', { variant: 'split', heading: 'Photographs you will keep', text: '<p>Weddings, portraits and families in your city.</p>', media: D('cloth'), size: 'l', height: 80, buttons: [{ btn: 'Check a date', href: 'page:contact' }] }),
          newSection('gallery', { heading: 'Recent work', variant: 'grid', columns: 4, ratio: '4/5', gap: 14, images: imgs('arch', 'balance', 'ridge', 'stairs'), style: { width: 'content' } }),
          newSection('services', { heading: 'Packages', style: { scheme: 'tint' } }),
          newSection('quotes', {}),
          newSection('faq', {}),
          newSection('cta', { heading: 'Is your date free?', buttons: [{ btn: 'Ask now', href: 'page:contact' }], style: { scheme: 'accent', align: 'center' } })]),
        page('gallery', 'Gallery', [newSection('gallery', { heading: 'Gallery', variant: 'masonry', columns: 3, gap: 14, images: imgs(...ALL) })]),
        page('contact', 'Contact', [contact({ heading: 'Check a date', fields: [{ label: 'Name', kind: 'text', required: true, half: true }, { label: 'Email', kind: 'email', required: true, half: true }, { label: 'Date', kind: 'date', half: true }, { label: 'Type of shoot', kind: 'select', options: 'Wedding\nPortrait\nFamily\nSomething else', half: true }, { label: 'Tell me about it', kind: 'textarea', required: true }] })])]
    }
  },
  { id: 'blank', name: 'Blank', blurb: 'One empty page', doc: { title: 'My portfolio', pages: [page('home', 'Home', [])] } }
];
export const TEMPLATES = T.map((t) => ({ ...t, doc: cleanDoc(t.doc) }));
