import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { loadConfig } from './config';
import { systemClock } from './shared/clock';

const config = loadConfig();
const prisma = new PrismaClient();

createApp({ prisma, clock: systemClock, jwtSecret: config.jwtSecret }).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
