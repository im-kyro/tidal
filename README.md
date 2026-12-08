# Tidal - deploy guide (temporary host, no localhost)

You need a host that runs Node.js (not static-only), because Discord sign-in needs a server.
Render.com, Railway, or Wispbyte all work. Steps use Render; others are the same idea.

1. Upload this folder to a new GitHub repo (do NOT upload a real .env).
2. Render > New > Web Service > pick the repo. Build: `npm install`. Start: `npm start`.
3. Once it deploys you get a URL like https://tidal-xxxx.onrender.com. Copy it.
4. Discord Developer Portal > your app (1531163613082161213) > OAuth2:
   - Copy the Client Secret.
   - Add redirect: https://tidal-xxxx.onrender.com/auth/callback
5. In Render > Environment, add the values from .env.example:
   BASE_URL = your Render URL (no trailing slash), SESSION_SECRET = any long random text,
   DISCORD_CLIENT_SECRET, ERLC_DEFAULT_KEY, DISCORD_INVITE. Optionally DISCORD_BOT_TOKEN.
6. Redeploy. Test: / (launch page), /?status, /?edit, /?admin.
7. Free hosts wipe files on restart, so db.json resets. Add a persistent disk (Render: Disks, mount /data, set DATA_DIR=/data) or move to a database later.

## When you buy tidalz.xyz
- Point the domain at the host, set BASE_URL=https://tidalz.xyz, add https://tidalz.xyz/auth/callback as a Discord redirect.
- api.tidalz.xyz: for now the same server answers /api. To split it later, set window.TIDAL_API="https://api.tidalz.xyz" in index.html (CORS for *.tidalz.xyz is already allowed; cookies would need Domain=.tidalz.xyz).

## Admin access
Discord IDs 1234613537016643718 and 1383169013978239111 are admins. Add more with ADMIN_IDS=id1,id2.
OPEN_ADMIN_SIGNUPS=true makes every signup an admin - leave it false (see chat notes).
