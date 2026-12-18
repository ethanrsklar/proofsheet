# Security

Report a vulnerability through the Security tab of this repository ("Report a vulnerability"), not in a public issue.

How the main risks are handled:

- Published sites run on their own hostnames. The session cookie belongs to the editor's hostname only, and every API write needs a custom header and a matching origin.
- The editor preview runs in a sandboxed frame with no access to the session.
- Uploaded files are identified by their contents. Images are re-encoded, and SVGs are served with a policy that blocks scripts.
- A custom domain goes live only after a DNS record proves who owns it.
- Passwords are hashed with scrypt. Session and reset tokens are stored as hashes.

Known limits: page passwords protect the page, not the direct address of an image on it. Login limits are kept in memory and reset when the server restarts.
