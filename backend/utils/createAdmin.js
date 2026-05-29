require('dotenv').config();
const connectDB = require('../config/db');
const User = require('../models/User');

async function createAdmin() {
  await connectDB();

  const email = 'admin@civfix.in';
  const password = 'Admin@123';

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save({ validateBeforeSave: false });
      console.log(`✅ Upgraded "${email}" to admin role.`);
    } else {
      // Reset password in case it was double-hashed before
      existing.password = password; // plain text — pre-save hook will hash it
      await existing.save();
      console.log(`✅ Admin "${email}" already exists — password reset to ensure it works.`);
    }
    process.exit(0);
  }

  await User.create({
    name: 'CIVFIX Admin',
    email,
    password, // plain text — User model pre-save hook will hash this automatically
    role: 'admin',
    phone: '9876543210',
    trustScore: 100,
    isVerified: true,
    location: { city: 'Bhopal', ward: 'Ward 1' },
  });

  console.log('✅ Admin user created!');
  console.log(`   Email:    ${email}`);
  console.log(`   Password: ${password}`);
  console.log('\n👉 Login at http://localhost:5173/login → "Admin / Officer" tab');
  process.exit(0);
}

createAdmin().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
