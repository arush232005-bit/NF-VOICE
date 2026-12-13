# NF PARTY — browser voice & social game

## Included
- Account registration/login and editable profile (display name, age, country, bio, avatar URL)
- Public voice rooms with WebRTC audio, microphone mute, and an 8-person room cap
- Community chat, moments feed, families, church communities, member ranking
- Coin-based tag auction
- Admin panel; the owner can promote/demote admins; admins can create tags and adjust coins
- JSON persistence in `data.json`

## Run locally
1. Install Node.js 18 or newer.
2. Extract this ZIP and open a terminal in the `nf-party` folder.
3. Run `npm install`.
4. Set secrets before starting:
   - Linux/macOS: `OWNER_SECRET='your-long-owner-secret' SESSION_SECRET='another-long-secret' npm start`
   - PowerShell: `$env:OWNER_SECRET='your-long-owner-secret'; $env:SESSION_SECRET='another-long-secret'; npm start`
5. Open `http://localhost:3000` in a modern browser. Create the first account using the OWNER_SECRET as the Owner key.

For voice rooms to work for people outside your local network, deploy the Node server over HTTPS and configure a TURN server in `public/app.js` under `iceServers`. STUN-only connections may fail on some mobile networks or strict NATs. Browser microphone access requires HTTPS (except localhost).

## Important production notes
This is a runnable starter implementation, not a hosted service. The owner must deploy and operate the server. Before public launch, add rate limiting, moderation/report/block tools, stronger session storage, database backups, TURN credentials, and privacy/age-safety policies. Usernames are unique case-insensitively. Do not use real passwords elsewhere.
