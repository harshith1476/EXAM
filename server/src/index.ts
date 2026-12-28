import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { seedAdminAndDefaults } from './scripts/seedAdmin.js';
import { submitAbandonedAttempts } from './services/examEngine.js';

async function main() {
  await connectDB();
  await seedAdminAndDefaults();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });

  // Periodically auto-submit abandoned attempts whose deadlines have passed
  setInterval(() => {
    submitAbandonedAttempts().catch((err) => {
      console.error('Abandoned attempt job error:', err);
    });
  }, 15000);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
