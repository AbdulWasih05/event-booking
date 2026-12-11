import { createApp } from './app';
import { loadConfig } from './config';
import { systemClock } from './shared/clock';
import { createPrismaClient } from './shared/prisma';

const config = loadConfig();
const prisma = createPrismaClient(config.databaseUrl);

createApp({ prisma, clock: systemClock, jwtSecret: config.jwtSecret }).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
