import http from 'node:http';
import { createApp } from './app';
import { config } from './config';
import { attachSocket } from './services/chat';
import { startJobs } from './jobs/scheduler';

const app = createApp();
const server = http.createServer(app);
attachSocket(server);

server.listen(config.port, () => {
  console.log(`[api] ${config.brandName} API listening on :${config.port}`);
  if (config.runJobs) startJobs();
});
