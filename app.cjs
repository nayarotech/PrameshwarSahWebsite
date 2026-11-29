// Startup file for cPanel "Setup Node.js App" (Phusion Passenger).
// Run `npm run build` first; this serves the production build on the port Passenger provides.
// Environment variables come from .env in this folder (or the cPanel app's variables screen).
process.env.NODE_ENV = 'production';
const { createServer } = require('node:http');
const next = require('next');

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();
app
  .prepare()
  .then(() => {
    createServer((req, res) => handle(req, res)).listen(process.env.PORT || 3000, () => {
      console.log(`Website ready on port ${process.env.PORT || 3000}`);
    });
  })
  .catch((error) => {
    console.error('Website failed to start', error);
    process.exit(1);
  });
