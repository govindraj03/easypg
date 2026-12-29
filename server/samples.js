// npm run samples -- give you@example.com   hand the sample PGs to your account
// npm run samples -- remove                 delete the ones still marked as samples
import { openDb } from './db.js';

const [action, email = ''] = process.argv.slice(2);
const db = openDb(process.env.DATA_DIR || 'data');

if (action === 'give') {
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (!user) {
    console.error(`No account uses "${email}". Sign up on the site first.`);
    process.exit(1);
  }
  const { changes } = db.prepare('UPDATE listings SET owner_id = ? WHERE sample = 1').run(user.id);
  console.log(`${changes} sample PGs now belong to ${email}.`);
} else if (action === 'remove') {
  const { changes } = db.prepare('DELETE FROM listings WHERE sample = 1').run();
  console.log(`Removed ${changes} sample PGs.`);
} else {
  console.log('Use: npm run samples -- give <email>   or   npm run samples -- remove');
}
