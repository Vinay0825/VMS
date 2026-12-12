require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

const seedUsers = async () => {
  await mongoose.connect(process.env.MONGO_URI, {
    tls: true,
    tlsAllowInvalidCertificates: true
  });

  const hashedPassword = await bcrypt.hash('password', 10);

  // Create/upsert admin user
  await User.findOneAndUpdate(
    { email: 'admin@vms.com' },
    {
      fullName: 'Admin User',
      password: hashedPassword,
      role: 'admin',
    },
    { upsert: true, new: true }
  );

  // Create/upsert security guard user
  await User.findOneAndUpdate(
    { email: 'security@vms.com' },
    {
      fullName: 'Security Guard',
      password: hashedPassword,
      role: 'security',
    },
    { upsert: true, new: true }
  );

  console.log('Users ready: admin@vms.com (admin), security@vms.com (security)');
  process.exit();
};

seedUsers();