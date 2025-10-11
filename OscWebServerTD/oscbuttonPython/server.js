//下载node然后运行
// npm init -y
// npm install express node-osc
//go to http://192.168.0.39:3000 for button

const express = require('express');
const osc = require('node-osc');
const path = require('path');

const app = express();
const HTTP_PORT = 3000;

// Where to send OSC (TouchDesigner host + OSC In CHOP port)
const TD_HOST = '127.0.0.1';
const TD_OSC_PORT = 9000;

const oscClient = new osc.Client(TD_HOST, TD_OSC_PORT);

// Serve a minimal page with one big button
app.get('/', (req, res) => {
  res.send(`
    <!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>TouchDesigner OSC Button</title>
    <style>
      body { font-family: system-ui, sans-serif; display:flex; min-height:100vh; margin:0; }
      main { margin:auto; text-align:center; }
      button { font-size: 24px; padding: 18px 28px; border-radius: 12px; border: none; cursor: pointer; }
    </style>
    <main>
      <h1>Tap to start/finish talking</h1>
      <button id="btn">PRESS</button>
      <p id="msg"></p>
    </main>
    <script>
      const btn = document.getElementById('btn');
      const msg = document.getElementById('msg');
      btn.addEventListener('click', async () => {
        try {
          const r = await fetch('/press', { method: 'POST' });
          msg.textContent = r.ok ? 'Sent!' : 'Failed';
          setTimeout(()=> msg.textContent='', 1200);
        } catch(e) {
          msg.textContent = 'Error';
        }
      });
    </script>
  `);
});

// Endpoint the button calls
app.post('/press', (req, res) => {
  // Send OSC: /trigger 1
  oscClient.send('/trigger', 1, (err) => {
    if (err) {
      console.error('OSC error:', err);
      return res.status(500).end();
    }
    // Optional: also send a 0 after a short delay (if you want momentary behavior)
    setTimeout(() => oscClient.send('/trigger', 0), 50);
    res.status(204).end();
  });
});

app.listen(HTTP_PORT, () => {
  console.log(`Open this on your phone: http://192.168.0.40:${HTTP_PORT}`);
});
