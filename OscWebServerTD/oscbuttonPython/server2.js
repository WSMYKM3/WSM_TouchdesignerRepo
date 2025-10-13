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

// Background picture path (you can change this)
const bg_pic = 'moon.png';

const oscClient = new osc.Client(TD_HOST, TD_OSC_PORT);

// Serve static files (for background images)
app.use(express.static('.'));

// Minimal home page with one big button + wake lock (no manual fullscreen toggle)
app.get('/', (req, res) => {
  const addr = (req.query.addr || DEFAULT_OSC_ADDRESS).trim();
  const label = (req.query.label || 'Start').toString().slice(0, 40);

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
          display:flex; min-height:100vh; margin:0; 
          background: url('${bg_pic}') center center / cover no-repeat, #111; 
          color:#fff;
        }
        main { 
          margin:auto; text-align:center; padding: 24px; 
          background: rgba(0,0,0,0.3); border-radius: 16px;
          backdrop-filter: blur(10px);
          /* BUTTON CONTAINER POSITION: You can customize button container position here */
          /* margin: auto; (centered) */
          /* margin: 20px auto; (centered with top margin) */
          /* position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); (perfect center) */
          /* position: absolute; top: 20px; left: 20px; (top-left corner) */
          /* position: absolute; bottom: 20px; right: 20px; (bottom-right corner) */
        }
        h1 { font-weight:600; margin-bottom: 16px; font-size: 22px; }
        
        /* BUTTON LAYOUT OPTIONS - Uncomment one of these to change button arrangement */
        /* 
        .button-container { 
          display: flex; 
          flex-direction: row; 
          justify-content: center; 
          gap: 16px; 
        }
        */
        /* 
        .button-container { 
          display: flex; 
          flex-direction: column; 
          align-items: center; 
          gap: 16px; 
        }
        */
        button {
          font-size: 30px; padding: 22px 34px; border-radius: 14px;
          border: none; cursor: pointer; touch-action: manipulation;
          margin: 8px;
          /* BUTTON POSITION: You can change button layout here */
          /* Options: flex-direction: row (side by side) or column (stacked) */
          /* You can also add specific positioning with position: absolute and top/left values */
        }
        /* START BUTTON STYLING - Customize color and transparency here */
        #startBtn { 
          background:#22c55e; 
          color:#062; 
          /* TRANSPARENCY: Change opacity (0.0 to 1.0) or use rgba() for background */
          /* opacity: 0.8; */
          /* background: rgba(34, 197, 94, 0.8); */
        }
        #startBtn:disabled { 
          background:#666; 
          color:#999; 
          cursor: not-allowed; 
          /* TRANSPARENCY: Adjust disabled state transparency */
          /* opacity: 0.5; */
        }
        /* END BUTTON STYLING - Customize color and transparency here */
        #endBtn { 
          background:#ef4444; 
          color:#fff; 
          /* TRANSPARENCY: Change opacity (0.0 to 1.0) or use rgba() for background */
          /* opacity: 0.8; */
          /* background: rgba(239, 68, 68, 0.8); */
        }
        #endBtn:disabled { 
          background:#666; 
          color:#999; 
          cursor: not-allowed; 
          /* TRANSPARENCY: Adjust disabled state transparency */
          /* opacity: 0.5; */
        }
        #msg { min-height: 1.5em; margin-top: 12px; opacity: .9; }
        
        .addr { font-size: 13px; opacity: .8; margin-top: 6px; }
      </style>
    </head>
    <body>
      <main>
        <h1>Tap to start/finish talking</h1>
        <button id="startBtn">${label}</button>
        <button id="endBtn">End</button>
        <div id="msg"></div>
        <!--<div class="addr">OSC address: <code id="addr"></code></div>-->
        
      </main>

      <script>
        const addr = ${JSON.stringify(addr)};
        // document.getElementById('addr').textContent = addr; // Commented out since addr div is hidden

        const startBtn = document.getElementById('startBtn');
        const endBtn = document.getElementById('endBtn');
        const msg = document.getElementById('msg');
        let wakeLock = null;
        let isRecording = false;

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

        startBtn.addEventListener('click', async () => {
          if (isRecording) return;
          
          try {
            // First tap can trigger these (needs user gesture)
            await Promise.all([keepAwake(), lockPortrait()]);
            const r = await fetch('/start?addr=' + encodeURIComponent(addr), { method: 'POST' });
            if (r.ok) {
              isRecording = true;
              startBtn.disabled = true;
              endBtn.disabled = false;
              msg.textContent = 'Recording started';
              setTimeout(() => msg.textContent = '', 1200);
            } else {
              msg.textContent = 'Failed to start';
              console.error(await r.text());
              setTimeout(() => msg.textContent = '', 1200);
            }
          } catch(e) {
            console.error(e);
            msg.textContent = 'Error';
            setTimeout(() => msg.textContent = '', 1200);
          }
        });

        endBtn.addEventListener('click', async () => {
          if (!isRecording) return;
          
          try {
            const r = await fetch('/end?addr=' + encodeURIComponent(addr), { method: 'POST' });
            if (r.ok) {
              isRecording = false;
              // Keep start button disabled during the 8-second cooldown
              startBtn.disabled = true;
              endBtn.disabled = true;
              endBtn.style.background = '#666';
              msg.textContent = 'Recording ended - 8s cooldown';
              
              // Re-enable both buttons after 8 seconds
              setTimeout(() => {
                isRecording = false;
                startBtn.disabled = false;
                endBtn.disabled = false;
                endBtn.style.background = '#ef4444';
                msg.textContent = '';
              }, 8000);
            } else {
              msg.textContent = 'Failed to end';
              console.error(await r.text());
              setTimeout(() => msg.textContent = '', 1200);
            }
          } catch(e) {
            console.error(e);
            msg.textContent = 'Error';
            setTimeout(() => msg.textContent = '', 1200);
          }
        });

        // Nudge to hide URL bar on some mobiles
        window.addEventListener('load', () => setTimeout(() => window.scrollTo(0, 1), 300));
      </script>
    </body>
    </html>
  `);
});

// Endpoint for start button: sends 1 to TouchDesigner
app.post('/start', (req, res) => {
  const addressRaw = (req.query.addr || DEFAULT_OSC_ADDRESS).toString();
  // Normalize to start with a single leading slash, no spaces
  let address = addressRaw.trim();
  if (!address.startsWith('/')) address = '/' + address;
  if (address === '/') address = DEFAULT_OSC_ADDRESS;

  // Send OSC: 1 only
  oscClient.send(address, 1, (err) => {
    if (err) {
      console.error('OSC send error:', err);
      return res.status(500).send('OSC error');
    }
    console.log(`Sent OSC: ${address} = 1`);
    res.status(204).end();
  });
});

// Endpoint for end button: sends 0 to TouchDesigner
app.post('/end', (req, res) => {
  const addressRaw = (req.query.addr || DEFAULT_OSC_ADDRESS).toString();
  // Normalize to start with a single leading slash, no spaces
  let address = addressRaw.trim();
  if (!address.startsWith('/')) address = '/' + address;
  if (address === '/') address = DEFAULT_OSC_ADDRESS;

  // Send OSC: 0 only
  oscClient.send(address, 0, (err) => {
    if (err) {
      console.error('OSC send error:', err);
      return res.status(500).send('OSC error');
    }
    console.log(`Sent OSC: ${address} = 0`);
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
