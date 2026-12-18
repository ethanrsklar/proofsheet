# Proofsheet

A free, open source portfolio website builder that hosts the sites it makes. Run it on one server and anyone you allow can sign up, design a site in a visual editor, publish it, and connect their own domain. There are no paid tiers and no ads.

![The editor](docs/images/editor.png)

## What you can do with it

- **Edit on the page.** Click text to change it. Add, reorder, duplicate and hide sections. Check tablet and phone widths. Undo up to 100 steps.
- **Start from a design.** Eight designs and a blank one, with 12 palettes, 12 type pairings and 29 typefaces.
- **Customize.** Control color, type, spacing, corners, buttons, hover effects, scroll motion, five header layouts and four footers, plus custom CSS and HTML.
- **Show any kind of work.** Galleries in seven layouts, project indexes, YouTube, Vimeo and uploaded video, audio, before and after sliders, credits, testimonials, prices, FAQs and contact forms.
- **Connect a domain.** Add it in Settings, copy the DNS records, and HTTPS is set up automatically.
- **Share privately.** Put a password on any page for client galleries.
- **Keep control.** Restore any of the last 30 published versions, or export the whole site as plain HTML.

Photos are resized to WebP and location data is removed from the copies visitors see. Fonts are served from your own server. Page views are counted without cookies.

![Starting designs](docs/images/designs.png)

## Try it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm start
```

Open http://localhost:3000 and create an account. The first account is the administrator. Published sites open at addresses like `http://your-site.localhost:3000`, which Chrome, Edge and Firefox handle without any setup.

## Put it online

You need a server with Docker, a domain for the platform, and ports 80 and 443 open. Point both `proofsheet.example.com` and `*.proofsheet.example.com` at the server, then:

```sh
cp .env.example .env    # set APP_DOMAIN, ACME_EMAIL and SERVER_IPV4
docker compose up -d --build
```

Open the site right away and create the first account, because it becomes the administrator. After that, sign-ups need an invite until you change it on the Server page.

[docs/DEPLOY.md](docs/DEPLOY.md) covers home servers, running next to an existing nginx, Cloudflare, backups and updates.

### What free means here

The software costs nothing and has no paid features. Something still has to run it: a computer you own or a rented server, and a domain name for the platform. People who use your server pay nothing unless you decide otherwise.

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
| `OPERATOR_EMAIL` | none | Shown to people who need help |
| `TRUST_PROXY` | `false` (`true` in Docker) | Read visitor IPs from your reverse proxy |
| `DNS_SERVERS` | `1.1.1.1,8.8.8.8` | Used to check domain records |
| `DATA_DIR` | `./data` | Database and uploads |

## How it is built

Node.js, Express, SQLite and sharp on the server. Preact in the browser, with no build step. The same code draws the live preview and the published page.

| Folder | Contents |
| --- | --- |
| `server/` | Accounts, API, uploads, domains, publishing, export |
| `shared/` | Section types, themes, designs and the page renderer |
| `web/` | The editor and the rest of the web interface |
| `runtime/` | CSS and JavaScript that published sites load |
| `demo/`, `fonts/` | Placeholder images and typefaces |

To add a section type, add one entry to `shared/sections.js`. The editor builds its form from the fields you declare. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[AGPL-3.0](LICENSE). You can use, change and host it, including commercially. If you run a changed version for other people, you must share your changes. Sites made with Proofsheet belong to the people who made them.

Typefaces are under the SIL Open Font License, included next to each font. Placeholder images are CC0.
