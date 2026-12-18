# Running Proofsheet on a server

## DNS for the platform

Pick a name for the editor, for example `proofsheet.example.com`, and add two records:

| Type | Name | Value |
| --- | --- | --- |
| A | `proofsheet.example.com` | your server's public IP |
| A | `*.proofsheet.example.com` | the same IP |

The second record gives every site a free address. Set `SERVER_IPV4` in `.env` to that IP so people connecting a domain see the right value.

If you use Cloudflare for DNS, set both records to "DNS only". Cloudflare's proxy ends HTTPS itself, and custom domains from other people would not work through it.

**For a server that strangers can join**, use a separate domain for sites, such as `SITES_DOMAIN=example-sites.com`. A bad site then harms the reputation of that domain and not the one your editor is on.

## Certificates

Caddy asks Let's Encrypt for a certificate the first time someone visits a name. Before it does, it asks Proofsheet whether the name belongs to a site, so strangers cannot make your server request certificates for random domains.

Each free address gets its own certificate, and Let's Encrypt limits how many new ones a single registered domain can get per week. If you expect dozens of new sites a week, use a wildcard certificate for `*.SITES_DOMAIN` with a Caddy build that includes your DNS provider's plugin. Custom domains do not count toward that limit.

## At home

1. Forward ports 80 and 443 on your router to the machine running Docker.
2. If your public IP changes, use a dynamic DNS client to update the two records. People who connect a bare domain such as `janedoe.com` add an A record with your IP and have to change it when the IP changes, so a fixed IP is much better if others rely on you.
3. If your provider uses carrier-grade NAT, forwarding will not work and you need a small rented server.

Cloudflare Tunnel works for the editor and for free addresses. It does not work for custom domains owned by other people unless you also set up Cloudflare for SaaS.

## Next to an existing nginx

Custom domains need Caddy to receive HTTPS traffic for names you do not know in advance. If nginx already holds ports 80 and 443, let it pass unknown names through without opening them.

Set `HTTP_PORT=8080` and `HTTPS_PORT=8443` in `.env`. Move your existing HTTPS sites to a local port by changing `listen 443 ssl` to `listen 127.0.0.1:4443 ssl`, then add this at the top level of `nginx.conf`, outside `http {}`:

```nginx
stream {
    map $ssl_preread_server_name $backend {
        portal.example.com  127.0.0.1:4443;  # each site nginx already serves
        default             127.0.0.1:8443;  # everything else goes to Proofsheet
    }
    server {
        listen 443;
        ssl_preread on;
        proxy_pass $backend;
    }
}
```

In the `http {}` block, send unknown names on port 80 to Caddy as well:

```nginx
server {
    listen 80 default_server;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
    }
}
```

This needs the nginx stream module (`libnginx-mod-stream` on Debian and Ubuntu). Visitors then all appear to come from nginx's address, so limits on logins and contact forms are shared between everyone. To keep real addresses, turn on `proxy_protocol` in the `stream` server and in both Caddy and the nginx sites behind it.

Test with `nginx -t` before you reload.

## Without Docker

```sh
npm ci --omit=dev
BASE_URL=https://proofsheet.example.com TRUST_PROXY=true SERVER_IPV4=203.0.113.7 npm start
```

Run it under systemd or another supervisor, and put Caddy in front with `deploy/Caddyfile`, changing `app:3000` to `127.0.0.1:3000`. Keep port 3000 closed to the internet: with `TRUST_PROXY` on, anyone who reaches it directly can fake their address.

## Backups

Everything is in the data volume: one SQLite database and the uploaded files.

```sh
docker compose stop app
docker compose run --rm --no-deps -v "$PWD:/backup" --user root app tar czf /backup/proofsheet-backup.tgz -C /data .
docker compose start app
```

## Updates

```sh
git pull
docker compose up -d --build
```

Back up first. The database updates itself when the app starts.

## Looking after accounts

The Server page lists accounts, sites and reports, and handles invites, storage limits and suspensions. If nobody can log in:

```sh
docker compose exec app node scripts/admin.js reset-link you@example.com
docker compose exec app node scripts/admin.js make-admin you@example.com
```

## Before you open sign-ups to everyone

Free hosting attracts phishing and spam. Invites avoid most of it. If you do open sign-ups:

- Set `ALLOW_CUSTOM_CODE=false` and use a separate `SITES_DOMAIN`.
- Set `OPERATOR_EMAIL` and check reports on the Server page.
- Publish terms and a way to contact you. Depending on where you live, hosting other people's content may carry legal duties, such as handling copyright notices.
- New accounts do not confirm their email address.
