/**
 * Admin Seed Script
 * Creates a default admin account if one doesn't already exist.
 *
 * Usage:  node seedAdmin.js [email] [password]
 * Example: node seedAdmin.js admin@civiq.com Admin@123
 *
 * If no arguments are provided, defaults from .env or hardcoded fallbacks are used.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/civiq';
const DEFAULT_EMAIL = process.env.ADMIN_EMAIL || 'admin@civiq.com';
const DEFAULT_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123456';
const DEFAULT_NAME = 'CIVFIX Admin';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    const email = process.argv[2] || DEFAULT_EMAIL;
    const password = process.argv[3] || DEFAULT_PASSWORD;

    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: 'admin' });
    if (existingAdmin) {
      console.log(`⚠️  Admin account already exists: ${existingAdmin.email}`);
      console.log(`   Role: ${existingAdmin.role}`);
      console.log('   Use POST /api/auth/admin/login to sign in.');
      await mongoose.disconnect();
      process.exit(0);
    }

    // Check if email is already taken by a non-admin
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log(`⚠️  Email ${email} is already registered (role: ${existingUser.role}).`);
      console.log('   Upgrading existing user to admin role...');
      existingUser.role = 'admin';
      await existingUser.save({ validateBeforeSave: false });
      console.log(`✅ User ${email} upgraded to admin!`);
      await mongoose.disconnect();
      process.exit(0);
    }

    // Create fresh admin
    const admin = await User.create({
      name: DEFAULT_NAME,
      email,
      password,
      role: 'admin',
      isVerified: true,
      trustScore: 100,
    });

    console.log('✅ Admin account created successfully!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`   Email:    ${email}`);
    console.log(`   Password: ${password}`);
    console.log(`   Role:     ${admin.role}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('   Login at: POST /api/auth/admin/login');
    console.log('');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

seed();