require('dotenv').config();

const { sequelize } = require('../config/sequelize');
const { User } = require('../models');

function normalizeLocalPart(value) {
  if (value == null) return '';
  const s = String(value).trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  const atIdx = lower.indexOf('@');
  const local = atIdx >= 0 ? lower.slice(0, atIdx) : lower;
  return local.replace(/\s+/g, '');
}

function extractCodeFromUser(user) {
  const role = String((user && user.role) || '').toLowerCase();
  if (role !== 'student' && role !== 'advisor') return '';

  const candidates = [
    user && user.email_school,
    user && user.email,
    user && user.id_number,
  ];

  for (const v of candidates) {
    const local = normalizeLocalPart(v);
    if (!local) continue;

    // match Axxxxx / Cxxxxx
    const m = /^([ac])\d{5}$/i.exec(local);
    if (!m) continue;

    const prefix = m[1].toUpperCase();
    if (role === 'student' && prefix !== 'A') continue;
    if (role === 'advisor' && prefix !== 'C') continue;

    return `${prefix}${local.slice(1)}`;
  }

  return '';
}

function toSchoolEmail(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!/^([AC])\d{5}$/.test(c)) return '';
  return `${c}@thanglong.edu.vn`;
}

async function main() {
  const t = await sequelize.transaction();
  try {
    const users = await User.findAll({
      attributes: ['id', 'role', 'email', 'email_school', 'id_number'],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    // Track all existing emails to prevent unique conflicts
    const occupied = new Map();
    for (const u of users) {
      const id = String(u.id);
      if (u.email_school) occupied.set(String(u.email_school).toLowerCase(), id);
      if (u.email) occupied.set(String(u.email).toLowerCase(), id);
    }

    let updated = 0;
    let skipped = 0;
    const conflicts = [];

    for (const u of users) {
      const role = String(u.role || '').toLowerCase();
      if (role === 'admin') {
        skipped += 1;
        continue;
      }

      const code = extractCodeFromUser(u);
      const target = toSchoolEmail(code);
      if (!target) {
        skipped += 1;
        continue;
      }

      const currentSchool = u.email_school ? String(u.email_school).trim().toLowerCase() : '';
      const currentEmail = u.email ? String(u.email).trim().toLowerCase() : '';

      const targetLower = target.toLowerCase();

      // If already correct on both fields, skip
      if (currentSchool === targetLower && currentEmail === targetLower) {
        skipped += 1;
        continue;
      }

      // Check conflicts for email_school
      const ownerSchool = occupied.get(targetLower);
      if (ownerSchool && ownerSchool !== String(u.id)) {
        conflicts.push({ user_id: String(u.id), role, target, reason: 'email already used by another user', owner_id: ownerSchool });
        skipped += 1;
        continue;
      }

      await User.update(
        { email_school: target, email: target },
        { where: { id: u.id }, transaction: t }
      );

      occupied.set(targetLower, String(u.id));
      updated += 1;
    }

    await t.commit();

    console.log(JSON.stringify({ success: true, updated, skipped, conflictsCount: conflicts.length, conflicts }, null, 2));
    process.exit(0);
  } catch (err) {
    try { await t.rollback(); } catch (_) {}
    console.error(err);
    process.exit(1);
  }
}

main();
