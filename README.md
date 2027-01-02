# Proofsheet

A free, open source portfolio website builder. Design a site in a visual editor, publish it, and connect your own domain. There are no paid tiers and no ads.

**[Open the builder](https://ethanrsklar.github.io/proofsheet/)**

There are two ways to use it:

| | On GitHub Pages | On your own server |
| --- | --- | --- |
| Where | [ethanrsklar.github.io/proofsheet](https://ethanrsklar.github.io/proofsheet/) | A computer you run |
| Sites are hosted | Free, in each person's own GitHub account | On your server, for everyone you allow |
| Accounts | GitHub, needed only to publish | Built in, with invites and storage limits |
| Custom domains | Yes | Yes |
| Password-protected pages | No | Yes |
| Contact forms | Email button, or a form service | Built in, with an inbox |
| Selling | Payment links, or orders by email | Cart, card payments, stock, discounts, subscriptions |
| Members, bookings, newsletters | No | Yes |
| Drafts are kept | In the browser | On the server |
| Upload limit | 25 MB a file, 1 GB a site | Up to you |

![The editor](docs/images/editor.png)

## What you can do with it

- **Edit on the page.** Click text to change it. Hover a section to edit, move, duplicate, hide or delete it. A floating panel holds its content, layout, background and colors. Undo up to 100 steps.
- **Start from a design.** Thirty-four designs and a blank one, with 22 palettes, 20 font packs and 41 typefaces.
- **Customize.** Glow, aurora, stage beam and halftone backgrounds. Slanted, curved, wavy and torn section edges. Two-color photos, film grain, hard shadows, tilted scrolling text, dropdown menus, six header layouts, scroll animations, plus custom CSS and HTML.
- **Show any kind of work.** Galleries in nine layouts, tile walls, project indexes, YouTube, Vimeo and uploaded video, audio, before and after sliders, credits, testimonials, prices, steps, FAQs and contact forms.
- **Every section is a grid.** Press "Add block" in any section to put a heading, image, button, quote, form, gallery, map or any other section type around the content or on top of it. The grid has 24 columns on computers and 8 on phones, with a separate phone layout. Select several blocks at once, line them up, change layers, copy and paste between pages, and run blocks out to the page edge. Blocks can be grouped, and images can have a color over them. Templates and new sections are laid out on the same grid, and sites made with older versions move onto it by themselves.
- **Use YouTube and Vimeo videos anywhere.** Paste a link wherever a picture or video goes: section backgrounds, covers, tiles, galleries and project cards. Backgrounds play silently on a loop on your published site (Preview shows their still), pick up again when a visitor returns to the page on a phone, count nothing toward your storage, and hold a still for visitors who ask for less motion or when a video's owner blocks embedding.
- **An even grid.** Every grid uses the same cells, every row is the same height, and blocks grow by whole rows when their text needs more room. Choose a block once to move it (or use its Move handle), then click its text to type. A Fill screen switch on each section removes the space around it.
- **Real text styles.** Headings 1 to 4, three paragraph sizes, monospace, bold, italic, underline, strikethrough, alignment, theme colors, highlight, lists and links, from a toolbar over the text.
- **Solid, Gradient or Adaptive header.** Adaptive has no background and takes its colors from whichever section is under it.
- **A guided tour for newcomers.** Right after someone creates their first site, a short tour points out the site menu, Edit, blocks, Styles, the phone view, undo, Preview and Publish. It also stresses exporting as the way to keep your site. It shows once, can be skipped, and can be replayed from Settings.
- **A grid you can see.** The section you are working in shows its grid as separate cells behind your blocks. Dashed blue lines mark the middle of the section, across and down, when a block you move or resize is centered on it.
- **An About page** explains where your work is stored, what you can make, the two ways to run Proofsheet, and the license.
- **Passwords for pages, groups of pages or the whole site.** On GitHub Pages too. Make a password once and give it to as many pages as you like; a dropdown or a blog passes it on to everything inside. Visitors enter it once, then move between those pages without being asked again for as long as you choose, from until the tab closes to thirty days, and opening a sub-page directly still asks. Each password has its own screen, with your heading, message, button, picture, layout and colors. On GitHub Pages each locked page is published encrypted (AES-GCM with a key made from the password by PBKDF2), so its words cannot be read without the password; pictures are separate files at unguessable addresses. On your own server the password is checked before the page is sent.
- **A link list in place of a link-in-bio service.** Choose Link list from the + menu in the Pages panel. It makes a page at `/links` that stays out of your menu and leaves off the header and footer, so it is ready for the link field on your social profiles. Add your photo, name and bio, then a stack of link buttons, each with an optional picture and line of detail. Make one stand out, hide one for now, or drag them into a new order. Choose the button shape and style, and whether your social icons go above or below the links. A small link at the bottom takes visitors to the rest of your site, and the page uses your site's fonts and colors on GitHub Pages and your own server alike.
- **A footer that fits the site.** Add columns of your own links, each with a heading. Choose where the bottom row sits, center everything on phones, set your own text and link colors, switch to the heading font, make the bottom row uppercase or softer, put dots or lines between small links, size the social icons, and replace the site name in the Large name layout.
- **Credit the designer.** The Credit tab in the footer settings adds a line such as "Website by Blue Eye Visual". The name can link to any address, open in a new tab, and sit at the start or end of the bottom row or on a line of its own.
- **A menu icon in proportion.** On phones the menu icon is sized from the logo (or the site name), its lines thicken to match, and the open menu starts below a tall logo. Set Menu icon size on the header's Phones tab for a fixed size.
- **Whole-row dropdown links.** On desktop, anywhere on a dropdown row opens its link, not just the words. Dropdown rows react the way the header's links do (the Links setting), sweeping in from the left: Fill from below fills the row, underlines and the highlighter draw in under the words, and the outline, dot and brackets arrive from the left.
- **Dropdowns on phones open their own panel.** Tapping a dropdown in the phone menu slides in a sub-menu with a Back arrow, in the same text size as the menu and with the same animation you chose for the menu. The dropdown arrow points right on phones and scales with the menu text.
- **Embed codes in the video grid.** Besides a YouTube or Vimeo link or an uploaded file, each video can take an embed or iframe code from any video site (Loom, Wistia, Dailymotion, Streamable and more). The player is rebuilt to the grid's shape, so it lines up with the other videos whatever size the code asked for, and a YouTube or Vimeo embed plays like a pasted link. Script-based codes run on the published site where custom code is allowed.
- **Tablet layouts.** Block sections show on tablets (721 to 1024px wide) with the desktop layout until you move or resize a block in the tablet view. That gives the section its own tablet layout: tablet changes never move the desktop blocks, and desktop changes never move the tablet ones. "On tablets" in the section's Layout settings switches between the two. Rows grow when text wraps onto more lines than it did where the layout was made, so text never runs into the blocks below it.
- **Phone and tablet layouts that hold up on every device.** Phone layouts are made at 390px and tablet layouts at 820px, and the editor shows those widths with no scrollbar, as the devices do. On a wider phone the rows get taller while text takes fewer lines, so text, headings and quotes give back the rows they no longer need and the blocks below move up. Room you left on purpose stays.
- **Tablet and phone backgrounds.** A section background, a cover, or an image block can have its own picture or video on tablets and on phones, such as a vertical cut of the same clip. Set "On tablets, show instead" and "On phones, show instead", right below the main image or video. Each device downloads only its own.
- **Sections as tall as the screen.** Turn on "As tall as the screen" in a section's Layout settings and it fills the screen on desktops, tablets and phones, with its content at the top, middle or bottom. A first section under the header fills what is left of the screen.
- **Real centering.** Blocks set to sit in the middle or at the bottom of a section are placed exactly there, and the grid in the editor centers with them. The center guides show while you move several blocks at once.
- **Update from a zip.** Teams can pass a site around as a zip. Choose Update from a zip on the dashboard or in Settings > Export and update, and the zip's pages, styles, settings and files replace the draft. The draft is saved in Version history first, and Proofsheet warns you if the zip is from a different site.
- **Vimeo backgrounds on every plan.** Vimeo backgrounds use the muted, looping player instead of Vimeo's background mode, which Vimeo refuses for videos on free and Basic accounts. On paid accounts the controls stay hidden. The editor and Preview show the video's still. Any Vimeo link works, including links from your Vimeo account's video manager.
- **Link-out video covers.** For videos that can't be embedded at all, a video can be a link instead: the cover image shows with the same play button, fits the grid like the others, and opens the video's page (in a new tab for other sites).
- **New-tab buttons.** Every button (section buttons, grid buttons and the header buttons) has an "Open in a new tab" switch. It is off by default, so buttons open in the same tab unless you turn it on.
- **A loading screen.** Turn it on under Styles, Loading screen. Your logo (or the site name) sits alone on one of your site's colors while the page loads, with a choice of animation (pulse, fade in and out, spin, bounce, flip, wipe in, rise in, zoom in or still) and of exit (fade, slide up, zoom through or wipe away). Set the logo size and a minimum time on screen, and show it only on the first page of a visit if you like. It leaves after 8 seconds whatever happens, never shows with scripts off, and holds still for visitors who ask for less motion.
- **No stuck hover effects on phones.** Hover effects (image zoom, button fades, link underlines) only run on devices with a mouse or trackpad, so a tap on a phone never leaves something zoomed or highlighted.
- **No image hover effects unless you ask.** Images stay still on hover by default. Choose an effect under Design, Images and hover effects, On hover, and turn on "Show the second photo on hover" in a product list to swap to a product's second photo.
- **A page for broken links, on any host.** Zip downloads include `404.html`, which hosts such as Netlify, Cloudflare Pages and Wasmer show for any missing address. It uses the page you set as the page not found page (or a plain one), keeps your header, footer and styles at any depth, and stays out of search results. It expects the site at the top of its domain, which is how hosts serve an uploaded site.
- **Clean addresses.** Pages live at addresses like `/work`, never `/work.html` or `/work/index.html`. Exported and GitHub Pages sites link to folders, tidy old `index.html` addresses in the browser, and still work when opened straight from your computer. The server version moves `/work/`, `/Work`, `/work.html` and `/work/index.html` to `/work` with a permanent redirect, so every page has exactly one address.
- **A dashboard for all your sites.** Pin the ones you use most, tag them, search them, and switch between large cards and a sortable table.
- **Settings on one page.** Settings open full screen, grouped down the left, with a short description on every card and a search box.
- **Custom CSS beside your pages.** Write CSS in the Pages panel and see it on the canvas as you type. Every section has a fixed `data-section-id` and every block a fixed `id`, so selectors keep working. Switch on the ID labels to click and copy them.
- **Motion built in.** The phone menu icon turns into an X, menu links slide in, FAQ answers open smoothly, pictures fade in as they load, and the lightbox fades between images. Any block can also fade, rise, slide, zoom, pop, blur, wipe or tilt in as it scrolls into view. Visitors who ask their device for less motion see everything at once.
- **Export from the editor.** The Export button in the editor's top bar saves any pending changes and downloads the whole site as a zip. Open the zip in Proofsheet on any computer to keep working, or host its plain web pages anywhere. The tour points to it as the best way to keep a copy of your site.
- **Arrange your pages.** Drag pages in the Pages panel to reorder your menu, move them in and out of dropdowns, or into Not linked. The site's menu follows. The arrow keys move them too.
- **Preview it live.** The Preview button opens your draft the way visitors will get it. Links, menus, carts, galleries and animations all work, at computer, tablet or phone size, and forms and orders are never sent.
- **Shape the header and footer.** Nineteen hover effects for links, plus effects for the logo, button, folder menus, phone menu and page opening. Width, height, spacing, link styles, see-through and scroll-back headers, phone logo and menu styles. The footer has columns, contact details, hours, small links and a newsletter form.
- **Take your site to any computer.** Export a zip, open Proofsheet somewhere else, choose "Open a site" and pick it. Pages, settings, drafts and files all come along, and it works between the browser version and the server version in both directions. Bring the zip back and it can update the copy you left behind, with the old draft kept in Version history.
- **34 templates on their own page.** Filter by type or topic, search, look around inside a design on a computer or phone screen, try other color palettes, then start from it.
- **The copyright line is there from the start.** Its year changes on January 1 without another publish, as one year or a range.
- **Publish a blog, events, a portfolio or a course.** Each item has its own page built from the same sections, with categories, tags, scheduling, search and feeds.
- **Sell.** Products with options, digital downloads, gift cards, subscriptions and donations. Money goes to your own Stripe account and Proofsheet takes nothing.
- **Take bookings, run memberships and send newsletters.** On your own server.
- **Work with others.** Invite people as administrators, editors or store managers.
- **Move in.** Import posts from WordPress XML and products from CSV files.
- **Connect a domain.** Add it in Settings, copy the DNS records, and HTTPS is set up automatically.
- **Share privately.** Put a password on any page for client galleries.
- **Keep control.** Restore any of the last 30 published versions, or export the whole site as a zip that also runs on any web host.

Photos are resized to WebP and location data is removed from the copies visitors see. Fonts are served from your own server. Page views are counted without cookies.

![Starting designs](docs/images/designs.png)

[The full list, and how it was made](docs/CLEAN-ROOM.md). Proofsheet is independent and is not connected to Squarespace or any other website builder.

## Publishing with GitHub Pages

1. Open the builder, pick a design and edit it. Drafts save in your browser.
2. Choose **Publish** and follow the steps: make an empty public repository, make an access key for that one repository, and paste the key.
3. Your site appears at `yourname.github.io/portfolio` a minute or two later.

To use your own domain, open **Settings > Domains**. To edit on another computer, choose **Open a site** and enter your repository name.

The repository is public, so anyone can see the files of a published site. GitHub does not allow Pages to be used as hosting for an online business or store. Read [GitHub's limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) if your site does more than show your work.

**Your access key.** It is kept in the tab's memory only, sent only to GitHub, and forgotten when you close or reload the page. Proofsheet accepts only fine-grained keys, which can be limited to one repository. [SECURITY.md](SECURITY.md) has the details.

**Running your own copy.** Fork this repository, open **Settings > Pages**, and set the source to **GitHub Actions**. Each push to `main` then builds and publishes the builder. `npm run build:pages` writes the same files to `dist/`.

## Try the server version on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm start
```

Open http://localhost:3000 and create an account. The first account is the administrator. Published sites open at addresses like `http://your-site.localhost:3000`, which Chrome, Edge and Firefox handle without any setup.

## Put the server version online

You need a server with Docker, a domain for the platform, and ports 80 and 443 open. Point both `proofsheet.example.com` and `*.proofsheet.example.com` at the server, then:

```sh
cp .env.example .env    # set APP_DOMAIN, ACME_EMAIL and SERVER_IPV4
docker compose up -d --build
```

Open the site right away and create the first account, because it becomes the administrator. After that, sign-ups need an invite until you change it on the Server page.

[docs/DEPLOY.md](docs/DEPLOY.md) covers home servers, running next to an existing nginx, Cloudflare, backups and updates.

### What free means here

The software costs nothing and has no paid features. The GitHub Pages version needs nothing else. For the server version, something still has to run it: a computer you own or a rented server, and a domain name for the platform. People who use your server pay nothing.

## Settings

Set these in `.env` with Docker, or as environment variables.

| Name | Default | What it does |
| --- | --- | --- |
| `BASE_URL` | `http://localhost:3000` | Address of the editor. Docker builds it from `APP_DOMAIN`. |
| `SITES_DOMAIN` | host of `BASE_URL` | Sites are published at `name.SITES_DOMAIN` |
| `SERVER_IPV4`, `SERVER_IPV6` | looked up from DNS | Shown to people connecting a domain |
| `CNAME_TARGET` | `SITES_DOMAIN` | Name that custom subdomains point to |
| `SIGNUPS` | `open` (`invite` in Docker) | `open`, `invite` or `closed` |
| `QUOTA_MB` | `2048` | Storage per account |
| `MAX_UPLOAD_MB` | `512` | Largest single file |
| `MAX_SITES` | `10` | Sites per account |
| `ALLOW_CUSTOM_CODE` | `true` | Allow custom HTML and scripts on published sites |
| `SMTP_URL`, `MAIL_FROM` | none | Email for password resets and contact form copies |
| `MAIL_DAILY` | `2000` | Newsletter emails each site may send in a day |
| `OPERATOR_EMAIL` | none | Shown to people who need help |
| `TRUST_PROXY` | `false` (`true` in Docker) | Read visitor IPs from your reverse proxy |
| `DNS_SERVERS` | `1.1.1.1,8.8.8.8` | Used to check domain records |
| `DATA_DIR` | `./data` | Database and uploads |

## How it is built

Node.js, Express, SQLite and sharp on the server. Preact in the browser, with no build step. The same code draws the live preview and the published page. The GitHub Pages version is the same interface with `web/local.js` and `web/github.js` standing in for the server.

| Folder | Contents |
| --- | --- |
| `server/` | Accounts, API, uploads, domains, publishing, selling, bookings, members, email |
| `shared/` | Section types, collections, themes, designs and the page renderer |
| `web/` | The editor and the rest of the web interface |
| `runtime/` | CSS and JavaScript that published sites load |
| `demo/`, `fonts/` | Placeholder images and typefaces |

To add a section type, add one entry to `shared/sections.js`. The editor builds its form from the fields you declare. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[AGPL-3.0](LICENSE). You can use, change and host it, including commercially. If you run a changed version for other people, you must share your changes. Sites made with Proofsheet belong to the people who made them.

Typefaces are under the SIL Open Font License, included next to each font. Placeholder images are CC0.

Third-party icons are listed in [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md).
