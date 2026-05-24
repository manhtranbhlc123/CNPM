require('module-alias/register');
require('dotenv').config();

const { sequelize } = require('../config/sequelize');
const { User } = require('../models');

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
  const email_school = process.env.SEED_ADMIN_EMAIL_SCHOOL || 'admin@thanglong.edu.vn';
  const password = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';
  const full_name = process.env.SEED_ADMIN_FULL_NAME || 'Admin Mẫu';

  try {
    await sequelize.authenticate();

    const existing = await User.findOne({
      where: {
        email,
      },
    });

    if (existing) {
      await existing.update({
        email_school,
        full_name,
        role: 'admin',
        password,
        is_active: true,
      });

      const id = existing.id || existing.user_id;
      process.stdout.write(`Seed admin: updated existing user (id=${id}, email=${email})\n`);
      return;
    }

    const created = await User.create({
      email,
      email_school,
      password,
      full_name,
      role: 'admin',
      is_active: true,
    });

    const id = created.id || created.user_id;
    process.stdout.write(`Seed admin: created (id=${id}, email=${email})\n`);
  } finally {
    await sequelize.close();
  }
}

main().catch((err) => {
  process.stderr.write(`${err && err.stack ? err.stack : String(err)}\n`);
  process.exit(1);
});
