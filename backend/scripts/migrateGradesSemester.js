require('module-alias/register');
require('dotenv').config();

const { sequelize } = require('../config/sequelize');
const { Grade, User } = require('../models');

function parseLegacySemester(raw) {
  const s = raw == null ? '' : String(raw).trim();
  if (!s) return null;
  const compact = s.replace(/\s+/g, '');
  const m = /^hk(\d{1,2})$/i.exec(compact);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function cohortStartYear(cohort, baseCohort, baseStartYear) {
  const c = Number(cohort);
  if (!Number.isFinite(c)) return null;
  return Number(baseStartYear) + (c - Number(baseCohort));
}

function deriveCohortFromUser(user) {
  if (!user) return null;

  const fromYear = user.year;
  if (fromYear !== null && typeof fromYear !== 'undefined') {
    const n = Number(fromYear);
    if (Number.isFinite(n)) return n;
  }

  const className = user.class_name || user.className || '';
  const raw = className == null ? '' : String(className).trim();
  if (!raw) return null;

  const compact = raw.replace(/\s+/g, '');
  const m = /\btt-?(\d{2})/i.exec(compact);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function convertLegacyToNewSemester({ legacyIndex, cohort, baseCohort, baseStartYear }) {
  const startYear = cohortStartYear(cohort, baseCohort, baseStartYear);
  if (!Number.isFinite(startYear)) return null;

  // Requirement: normalize to YYYY-1 / YYYY-2.
  // Map: HK01 -> startYear-1, HK02 -> startYear-2.
  if (legacyIndex === 1) return `${startYear}-1`;
  if (legacyIndex === 2) return `${startYear}-2`;

  // Fallback for unexpected HK03...: keep a deterministic mapping.
  // HK03 -> (startYear + 1)-1, HK04 -> (startYear + 1)-2, ...
  const offsetYears = Math.floor((legacyIndex - 1) / 2);
  const term = ((legacyIndex - 1) % 2) + 1;
  return `${startYear + offsetYears}-${term}`;
}

async function main() {
  const baseCohort = Number(process.env.BASE_COHORT || 36);
  const baseStartYear = Number(process.env.BASE_START_YEAR || 2023);
  const dryRun = String(process.env.DRY_RUN || '').toLowerCase() === 'true';

  if (!Number.isFinite(baseCohort) || !Number.isFinite(baseStartYear)) {
    throw new Error('Invalid BASE_COHORT / BASE_START_YEAR. Example: BASE_COHORT=36 BASE_START_YEAR=2023');
  }

  await sequelize.authenticate();

  const grades = await Grade.findAll({
    where: sequelize.where(sequelize.fn('lower', sequelize.col('semester')), {
      [sequelize.Sequelize.Op.like]: 'hk%'
    }),
    attributes: ['grade_id', 'student_id', 'semester'],
    order: [['created_at', 'ASC']],
  });

  if (!grades.length) {
    process.stdout.write('No legacy semesters (HKxx) found in grades.\n');
    return;
  }

  const studentIds = Array.from(new Set(grades.map((g) => String(g.student_id))));
  const users = await User.findAll({
    where: { id: studentIds },
    attributes: ['id', 'year', 'role', 'email_school', 'email', 'class_name'],
  });

  const userById = new Map(users.map((u) => [String(u.id), u]));

  const updates = [];
  const skipped = [];

  for (const g of grades) {
    const legacyIndex = parseLegacySemester(g.semester);
    if (!legacyIndex) {
      skipped.push({ grade_id: g.grade_id, reason: 'Not HKxx', semester: g.semester });
      continue;
    }

    const u = userById.get(String(g.student_id));
    if (!u) {
      skipped.push({ grade_id: g.grade_id, reason: 'Missing user', semester: g.semester });
      continue;
    }

    const role = String(u.role || '').toLowerCase();
    if (role && role !== 'student') {
      skipped.push({ grade_id: g.grade_id, reason: `Role=${role}`, semester: g.semester });
      continue;
    }

    const cohort = deriveCohortFromUser(u);
    if (!Number.isFinite(Number(cohort))) {
      skipped.push({ grade_id: g.grade_id, reason: 'Missing/invalid cohort(year)', semester: g.semester });
      continue;
    }

    const newSemester = convertLegacyToNewSemester({
      legacyIndex,
      cohort,
      baseCohort,
      baseStartYear,
    });

    if (!newSemester) {
      skipped.push({ grade_id: g.grade_id, reason: 'Missing/invalid cohort(year)', semester: g.semester });
      continue;
    }

    updates.push({ grade_id: g.grade_id, from: g.semester, to: newSemester, student_id: g.student_id });
  }

  process.stdout.write(`Found legacy grades: ${grades.length}\n`);
  process.stdout.write(`Convertible: ${updates.length}\n`);
  process.stdout.write(`Skipped: ${skipped.length}\n`);

  if (skipped.length) {
    const reasonCount = skipped.reduce((acc, it) => {
      const k = it && it.reason ? String(it.reason) : 'Unknown';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});

    process.stdout.write('\nSkipped reasons:\n');
    Object.keys(reasonCount)
      .sort((a, b) => reasonCount[b] - reasonCount[a])
      .forEach((k) => {
        process.stdout.write(`- ${k}: ${reasonCount[k]}\n`);
      });

    const previewSkip = Math.min(10, skipped.length);
    process.stdout.write(`\nSkipped preview (first ${previewSkip}):\n`);
    for (let i = 0; i < previewSkip; i += 1) {
      const it = skipped[i];
      process.stdout.write(`- ${it.grade_id}: ${it.semester} (${it.reason})\n`);
    }
  }

  const previewCount = Math.min(20, updates.length);
  if (previewCount) {
    process.stdout.write(`\nPreview (first ${previewCount} updates):\n`);
    for (let i = 0; i < previewCount; i += 1) {
      const it = updates[i];
      process.stdout.write(`- ${it.grade_id}: ${it.from} -> ${it.to}\n`);
    }
  }

  if (dryRun) {
    process.stdout.write('\nDRY_RUN=true, no updates applied.\n');
    return;
  }

  const tx = await sequelize.transaction();
  try {
    for (const it of updates) {
      await Grade.update(
        { semester: it.to },
        { where: { grade_id: it.grade_id }, transaction: tx }
      );
    }

    await tx.commit();
    process.stdout.write(`\nApplied ${updates.length} updates.\n`);
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

main()
  .catch((err) => {
    process.stderr.write(`${err && err.stack ? err.stack : String(err)}\n`);
    process.exit(1);
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch (_) {
      // ignore
    }
  });
