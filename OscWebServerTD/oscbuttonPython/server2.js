// server.js
// Install once:
//   npm init -y
//   npm install express node-osc
// Run:
//   node server.js
// Open on your phone (same Wi-Fi): http://<YOUR_PC_IP>:3000
// Optional query params: /?addr=/light1&label=Light

const express = require('express');
const osc = require('node-osc');

const app = express();
const HTTP_PORT = 3000;

// TouchDesigner OSC destination (OSC In CHOP port)
const TD_HOST = '127.0.0.1';
const TD_OSC_PORT = 9000;

// Default OSC address (you can change this)
const DEFAULT_OSC_ADDRESS = '/trigger';

const oscClient = new osc.Client(TD_HOST, TD_OSC_PORT);

// Minimal home page with one big button + wake lock (no manual fullscreen toggle)
app.get('/', (req, res) => {
  const addr = (req.query.addr || DEFAULT_OSC_ADDRESS).trim();
  const label = (req.query.label || 'PRESS to start/end talking').toString().slice(0, 40);

  res.send(`
    <!doctype html>
    <html lang="en">
    <head>
      <meta charset="utf-8"/>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="theme-color" content="#000000" />
      <link rel="manifest" href="/manifest.json">
      <title>TouchDesigner OSC Button</title>
      <style>
        html, body { height: 100%; }
        body {
          font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
          display:flex; min-height:100vh; margin:0; background:#111; color:#fff;
        }
        main { margin:auto; text-align:center; padding: 24px; }
        h1 { font-weight:600; margin-bottom: 16px; font-size: 22px; }
        button {
          font-size: 48px; padding: 22px 34px; border-radius: 14px;
          border: none; cursor: pointer; touch-action: manipulation;
        }
        #btn { background:#22c55e; color:#062; }
        #msg { min-height: 1.5em; margin-top: 12px; opacity: .9; }
        
        .addr { font-size: 13px; opacity: .8; margin-top: 6px; }
      </style>
    </head>
    <body>
      <main>
        <h1>Tap to start/finish talking</h1>
        <button id="btn">${label}</button>
        <div id="msg"></div>
        <div class="addr">OSC address: <code id="addr"></code></div>
        
      </main>

      <script>
        const addr = ${JSON.stringify(addr)};
        document.getElementById('addr').textContent = addr;

        const btn = document.getElementById('btn');
        const msg = document.getElementById('msg');
        let wakeLock = null;

        async function keepAwake() {
          if ('wakeLock' in navigator) {
            try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
          }
        }
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && wakeLock && wakeLock.released) {
            keepAwake();
          }
        });
        async function lockPortrait() {
          if (screen.orientation && screen.orientation.lock) {
            try { await screen.orientation.lock('portrait'); } catch (e) {}
          }
        }

        btn.addEventListener('click', async () => {
          try {
            // First tap can trigger these (needs user gesture)
            await Promise.all([keepAwake(), lockPortrait()]);
            const r = await fetch('/press?addr=' + encodeURIComponent(addr), { method: 'POST' });
            msg.textContent = r.ok ? 'Sent ' + addr : 'Failed';
            if (!r.ok) console.error(await r.text());
            setTimeout(()=> msg.textContent='', 1200);
          } catch(e) {
            console.error(e);
            msg.textContent = 'Error';
          }
        });

        // Nudge to hide URL bar on some mobiles
        window.addEventListener('load', () => setTimeout(() => window.scrollTo(0, 1), 300));
      </script>
    </body>
    </html>
  `);
});

// Endpoint the button calls: accepts addr via query (?addr=/something)
app.post('/press', (req, res) => {
  const addressRaw = (req.query.addr || DEFAULT_OSC_ADDRESS).toString();
  // Normalize to start with a single leading slash, no spaces
  let address = addressRaw.trim();
  if (!address.startsWith('/')) address = '/' + address;
  if (address === '/') address = DEFAULT_OSC_ADDRESS;

  // Send OSC momentary: 1 then 0
  oscClient.send(address, 1, (err) => {
    if (err) {
      console.error('OSC send error:', err);
      return res.status(500).send('OSC error');
    }
    setTimeout(() => oscClient.send(address, 0), 50);
    res.status(204).end();
  });
});

// PWA manifest so "Add to Home Screen" opens borderless
app.get('/manifest.json', (req, res) => {
  res.json({
    name: "TD OSC Button",
    short_name: "OSC Button",
    start_url: "/",
    display: "fullscreen",      // or "standalone"
    background_color: "#111111",
    theme_color: "#000000",
    icons: [] // You can serve icons here if you want
  });
});

app.listen(HTTP_PORT, () => {
  console.log(`Open on your phone:  http://http://192.168.0.39:${HTTP_PORT}`);
  console.log(`Default address:     ${DEFAULT_OSC_ADDRESS}  (override with ?addr=/yourPath&label=YourText)`);
});
