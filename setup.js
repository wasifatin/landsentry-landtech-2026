import { accounts } from './accounts.js';
import { openStore, provision } from './server.js';
const db = openStore(process.env.LANDSENTRY_DB);
for (const {username} of Object.values(accounts)) {
  const password = provision(db,username);
  console.log(username, password || 'already configured');
}
db.close();
