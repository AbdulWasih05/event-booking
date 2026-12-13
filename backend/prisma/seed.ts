import bcrypt from 'bcrypt';
import { loadConfig } from '../src/config';
import { createPrismaClient } from '../src/shared/prisma';

// Demo data for local runs and screenshots. Safe to run again: users and events are upserted by their
// unique keys. For an event that already exists only startsAt is refreshed (recomputed from "now", so
// the upcoming events stay upcoming); its seats, price and other fields are kept as they are.

// Importing the Prisma client has already loaded `.env`, so the config is complete here.
const prisma = createPrismaClient(loadConfig().databaseUrl);

const BCRYPT_COST = 10;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Demo credentials only. They are printed at the end of the run and listed in the README.
const DEMO_USERS = [
  { name: 'Demo Admin', email: 'admin@example.com', password: 'Admin@12345', role: 'ADMIN' },
  { name: 'Demo User', email: 'user@example.com', password: 'User@12345', role: 'USER' },
];

/** That many days from today at 7:30 pm (in the timezone the seed runs in), a believable show time. */
function daysFromNow(days: number): Date {
  const startsAt = new Date(Date.now() + days * DAY_IN_MS);
  startsAt.setHours(19, 30, 0, 0);
  return startsAt;
}

function demoEvents() {
  return [
    {
      eventCode: 'CONC-INDIE-01',
      name: 'Indie Night Live',
      venue: 'Phoenix Arena, Bengaluru',
      category: 'concert',
      startsAt: daysFromNow(7),
      ticketPriceInPaise: 149900,
      seatsAvailable: 250,
    },
    {
      eventCode: 'CONC-JAZZ-02',
      name: 'Jazz by the Lake',
      venue: 'Lakeside Amphitheatre, Udaipur',
      category: 'concert',
      startsAt: daysFromNow(21),
      ticketPriceInPaise: 249900,
      seatsAvailable: 120,
    },
    {
      eventCode: 'CONF-CRAFT-01',
      name: 'Software Craft Summit',
      venue: 'Convention Centre, Pune',
      category: 'conference',
      startsAt: daysFromNow(30),
      ticketPriceInPaise: 499900,
      seatsAvailable: 400,
    },
    {
      eventCode: 'CONF-DATA-02',
      name: 'Data Engineering Day',
      venue: 'Tech Park Auditorium, Hyderabad',
      category: 'conference',
      startsAt: daysFromNow(45),
      ticketPriceInPaise: 0,
      seatsAvailable: 80,
    },
    {
      eventCode: 'SPRT-T20-01',
      name: 'City T20 Final',
      venue: 'Riverside Stadium, Mumbai',
      category: 'sports',
      startsAt: daysFromNow(14),
      ticketPriceInPaise: 99900,
      seatsAvailable: 5000,
    },
    {
      eventCode: 'THTR-PLAY-01',
      name: 'The Glass Menagerie',
      venue: 'Prithvi Playhouse, Mumbai',
      category: 'theatre',
      startsAt: daysFromNow(10),
      ticketPriceInPaise: 79900,
      seatsAvailable: 60,
    },
    {
      // Sold out: shows the disabled "Sold out" state and gives the admin something to add seats to.
      eventCode: 'THTR-SOLD-02',
      name: 'Stand-up Special: Sold Out Show',
      venue: 'Comedy Cellar, Delhi',
      category: 'theatre',
      startsAt: daysFromNow(5),
      ticketPriceInPaise: 59900,
      seatsAvailable: 0,
    },
    {
      // Already started: must never appear in the upcoming list (BR-12) or be bookable (BR-4).
      eventCode: 'SPRT-PAST-02',
      name: 'Monsoon Marathon',
      venue: 'Marine Drive, Mumbai',
      category: 'sports',
      startsAt: daysFromNow(-3),
      ticketPriceInPaise: 49900,
      seatsAvailable: 300,
    },
  ];
}

async function seedUsers(): Promise<void> {
  for (const { password, ...user } of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    await prisma.user.upsert({
      where: { email: user.email },
      create: { ...user, passwordHash },
      update: { ...user, passwordHash },
    });
  }
}

async function seedEvents(): Promise<number> {
  const events = demoEvents();
  for (const event of events) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      create: event,
      // Seats and price are left alone: resetting seats would contradict the bookings already made.
      update: { startsAt: event.startsAt },
    });
  }
  return events.length;
}

async function main(): Promise<void> {
  await seedUsers();
  const eventCount = await seedEvents();

  console.log(`Seeded ${DEMO_USERS.length} users and ${eventCount} events.`);
  console.log('Demo logins:');
  for (const { role, email, password } of DEMO_USERS) {
    console.log(`  ${role.padEnd(5)}  ${email}  /  ${password}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
