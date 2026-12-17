// PM2 process file. Run from the repo root: pm2 start deploy/ecosystem.config.cjs
// Environment variables come from the repo-root .env file. The API (dotenv) and Next.js read .env from their own
// folder, so apps/api/.env and apps/web/.env must be symlinks to ../../.env (see DEPLOY.md, step 5).
const path = require('path');
const root = path.resolve(__dirname, '..');

module.exports = {
  apps: [
    {
      name: 'benchhire-api',
      cwd: path.join(root, 'apps/api'),
      script: 'dist/index.js',
      instances: 1, // keep 1: Socket.io rooms and the refund job expect a single process
      env: { NODE_ENV: 'production', RUN_JOBS: 'true' },
      max_memory_restart: '500M',
      time: true,
    },
    {
      name: 'benchhire-web',
      cwd: path.join(root, 'apps/web'),
      script: 'node_modules/.bin/next',
      args: 'start -p 3000',
      instances: 1,
      env: { NODE_ENV: 'production' },
      max_memory_restart: '700M',
      time: true,
    },
  ],
};
