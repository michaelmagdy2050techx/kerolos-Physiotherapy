// Single-process server for hosting: Express API + Next.js pages on one port.
const path = require('path');
const next = require('./frontend/node_modules/next');
const { app } = require('./backend/dist/index.js');
const { startScheduler } = require('./backend/dist/lib/scheduler.js');

const port = Number(process.env.PORT) || 3000;
const web = next({ dev: false, dir: path.join(__dirname, 'frontend') });

web.prepare().then(() => {
  const handle = web.getRequestHandler();
  app.all('*', (req, res) => handle(req, res));
  app.listen(port, () => console.log(`PhysioCare running on port ${port}`));
  startScheduler();
});
