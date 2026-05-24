(function () {
  window.__svHandled = true;

  function getProfileOnce() {
    if (window.__profileOncePromise) return window.__profileOncePromise;
    if (typeof authAPI === 'undefined' || !authAPI.getProfile) {
      window.__profileOncePromise = Promise.reject(
        new Error('Missing authAPI.getProfile. Ensure ../js/api.js is included before this script.')
      );
      return window.__profileOncePromise;
    }

    window.__profileOncePromise = authAPI.getProfile().then(({ response, data }) => {
      const user =
        data && data.data
          ? (data.data.user ? data.data.user : data.data)
          : null;
      window.__currentUser = user;
      return { response, data, user };
    });

    return window.__profileOncePromise;
  }

  function ensureOutputEl() {
    return null;
  }

  function setSpanValueByLabel(containerSelector, labelText, value) {
    if (value === undefined || value === null) return;
    const v = String(value);
    if (!v) return;
    const items = document.querySelectorAll(`${containerSelector} .info-item`);
    for (const item of items) {
      const label = item.querySelector('label');
      const span = item.querySelector('span');
      if (!label || !span) continue;
      const t = (label.textContent || '').trim();
      if (t === labelText) {
        span.textContent = v;
        return;
      }
    }
  }

  function studentStatusLabel(value) {
    const v = value == null ? '' : String(value).trim();
    if (!v) return '';
    if (v === '1') return 'Bình thường';
    if (v === '2') return 'Bảo lưu';
    if (v === '3') return 'Bỏ học';
    return v;
  }

  function deriveCohortFromClassName(className) {
    const raw = className == null ? '' : String(className).trim();
    if (!raw) return null;

    const compact = raw.replace(/\s+/g, '');
    const m = /\btt-?(\d{2})/i.exec(compact);
    if (!m) return null;

    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  }

  function renderFields(_) {
    return;
  }

  async function loadStudentData() {
    const output = ensureOutputEl();

    try {
      const { response, data, user } = await getProfileOnce();

      if (user) {
        renderFields(user);
        const fullName = user.full_name || '';
        const email = user.email || '';
        const emailSchool = user.email_school || '';
        const studentId = (emailSchool || email).split('@')[0] || '';
        const year = user.year;
        const major = user.major || '';
        const gender = user.gender || '';
        const idNumber = user.id_number || '';
        const className = user.class_name || '';
        const studentStatus = studentStatusLabel(user.student_status || '');
        const mobilePhone = user.mobile_phone || '';
        const homePhone = user.home_phone || '';
        const educationType = user.education_type || '';

        const profileName = document.querySelector('.profile-summary-card h3');
        if (profileName) profileName.textContent = fullName;

        const sidebarName = document.querySelector('.user-name');
        if (sidebarName && fullName) sidebarName.textContent = fullName;

        const sidebarId = document.querySelector('.user-id');
        if (sidebarId && studentId) sidebarId.textContent = studentId.toUpperCase();

        const dropdownHeader = document.querySelector('.dropdown-header p');
        if (dropdownHeader) {
          const name = fullName || (email ? email.split('@')[0] : '');
          dropdownHeader.textContent = studentId ? `${name}-${studentId.toUpperCase()}` : name;
        }

        const studentInfoSpans = document.querySelectorAll('.student-info-card .info-item span');
        if (studentInfoSpans && studentInfoSpans.length) {
          if (studentInfoSpans[0] && studentId) studentInfoSpans[0].textContent = studentId.toUpperCase();
          if (studentInfoSpans[1] && fullName) studentInfoSpans[1].textContent = fullName;
        }

        setSpanValueByLabel('.student-info-card', 'Giới tính', gender);
        setSpanValueByLabel('.student-info-card', 'CMND/CCCD', idNumber);
        setSpanValueByLabel('.student-info-card', 'Lớp sinh viên', className);
        setSpanValueByLabel('.student-info-card', 'Tình trạng sinh viên', studentStatus);

        const courseInfoSpans = document.querySelectorAll('.course-info-card .info-item span');
        if (courseInfoSpans && courseInfoSpans.length) {
          const derivedCohort = deriveCohortFromClassName(className);
          const cohortValue = derivedCohort !== null && derivedCohort !== undefined
            ? derivedCohort
            : (year !== undefined && year !== null ? year : null);
          if (courseInfoSpans[0] && cohortValue !== null) courseInfoSpans[0].textContent = String(cohortValue);
          if (courseInfoSpans[1] && major) courseInfoSpans[1].textContent = major;
          if (courseInfoSpans[2] && emailSchool) courseInfoSpans[2].textContent = emailSchool;
        }

        setSpanValueByLabel('.course-info-card', 'Hình thức đào tạo', educationType);

        const contactInfoSpans = document.querySelectorAll('.contact-info-card .info-item span');
        if (contactInfoSpans && contactInfoSpans.length) {
          for (let i = 0; i < contactInfoSpans.length; i += 1) {
            const el = contactInfoSpans[i];
            if (!el) continue;
            if (el.textContent && el.textContent.trim()) continue;
            // keep backward compatibility for old index mapping, but prefer label-based mapping below
            if (email && i === 2) el.textContent = email;
          }
        }

        setSpanValueByLabel('.contact-info-card', 'Di động', mobilePhone);
        setSpanValueByLabel('.contact-info-card', 'Điện thoại', homePhone);
        setSpanValueByLabel('.contact-info-card', 'Email cá nhân', email);
        setSpanValueByLabel('.contact-info-card', 'CMND/CCCD', idNumber);
        setSpanValueByLabel('.contact-info-card', 'Giới tính', gender);
      }

      if (output) {
        output.textContent = '';
      }
    } catch (err) {
      if (output) {
        output.textContent = `Error: ${err && err.message ? err.message : String(err)}`;
      }
    }
  }

  document.addEventListener('DOMContentLoaded', loadStudentData);
})();
