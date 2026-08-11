/**
 * One-off CLI script to create (or promote) an admin user.
 *
 * The public /api/auth/register endpoint intentionally never accepts `role`
 * from the client - that's a security feature, not an oversight, since
 * otherwise anyone could self-register as an admin. This script is the
 * supported way to get an admin account: run it directly against your
 * database, not through the API.
 *
 * Usage (from the backend/ folder):
 *   node utils/createAdmin.js admin@example.com "Admin Name" "somePassword123"
 *
 * - If a user with that email already exists, it promotes them to admin
 *   (password is left untouched).
 * - If not, it creates a new admin user with the given name/password.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function main() {
  const [, , email, name, password] = process.argv;

  if (!email) {
    console.error('Usage: node utils/createAdmin.js <email> [name] [password]');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  let user = await User.findOne({ email: email.toLowerCase() });

  if (user) {
    user.role = 'admin';
    await user.save();
    console.log(`Promoted existing user to admin: ${user.email}`);
  } else {
    if (!name || !password) {
      console.error('User does not exist yet - provide a name and password to create one.');
      console.error('Usage: node utils/createAdmin.js <email> <name> <password>');
      process.exit(1);
    }
    if (password.length < 8) {
      console.error('Password must be at least 8 characters.');
      process.exit(1);
    }
    user = await User.create({ email, name, password, role: 'admin' });
    console.log(`Created new admin user: ${user.email}`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
