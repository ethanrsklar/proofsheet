# Security

Report a vulnerability through the Security tab of this repository ("Report a vulnerability"), not in a public issue.

How the main risks are handled:

- Published sites run on their own hostnames. The session cookie belongs to the editor's hostname only, and every API write needs a custom header and a matching origin.
- The editor preview runs in a sandboxed frame with no access to the session.
- Uploaded files are identified by their contents. Images are re-encoded, and SVGs are served with a policy that blocks scripts.
- A custom domain goes live only after a DNS record proves who owns it.
- Passwords are hashed with scrypt. Session and reset tokens are stored as hashes.

## Payments, members and orders on the server version

- Card details never reach the server. Customers pay on Stripe's own page. Prices, discounts, tax and stock are worked out on the server from the published site, and whatever the browser sends about prices is ignored.
- Stripe keys are encrypted in the database with a key derived from `SECRET` (or `data/secret`). Anyone with both the database and that secret can read them. Use a restricted key.
- An order counts as paid only after a signed message from Stripe or a direct check with Stripe, never because someone opened the thank-you page.
- Order, booking and unsubscribe links contain long random codes. Anyone who has the link can open it.
- Members-only pages are left out of search, feeds, the sitemap and exports. As with page passwords, someone who has the direct address of an image can still open that image.
- On GitHub Pages the published repository is public. Drafts, scheduled items and discount codes are left out of it.

## Access keys in the GitHub Pages version

- The key is held in a JavaScript variable. It is never written to browser storage, cookies, addresses, the page, or the published site, and it is gone when the tab closes or reloads.
- It is sent only to `api.github.com`, in a header. The page's content security policy blocks scripts from other sites and connections to anywhere but GitHub.
- Classic keys, which reach every repository in an account, are refused. The key page opens with only the needed permissions filled in and a 90-day limit. People still have to choose "Only select repositories" themselves, and Proofsheet cannot check that they did.
- A key with these permissions can change or delete the repository it was made for. If one leaks, delete it at github.com/settings/personal-access-tokens.
- Publishing refuses a repository that holds other files.
- Every site under the same `name.github.io` address shares browser storage. If you run your own copy of the builder, do not publish sites with scripts you do not trust from that same account, because those scripts could read drafts saved by the builder. They cannot read keys.

## Known limits of the server version

Page passwords protect the page, not the direct address of an image on it. Login limits are kept in memory and reset when the server restarts.
