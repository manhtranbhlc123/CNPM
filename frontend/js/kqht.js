(function () {
  function extractData(payload) {
    if (!payload) return null;
    if (payload.data && payload.data.data) return payload.data.data;
    if (payload.data) return payload.data;
    return null;
  }

  function scoreToGpa4(score10) {
    const s = Number(score10);
    if (Number.isNaN(s)) return '';
    const clamped = Math.min(10, Math.max(0, s));
    return ((clamped / 10) * 4).toFixed(2);
  }

  function scoreToLetter(score10) {
    const s = Number(score10);
    if (Number.isNaN(s)) return '';
    if (s >= 9.0) return 'A+';
    if (s >= 8.5) return 'A';
    if (s >= 8.0) return 'B+';
    if (s >= 7.0) return 'B';
    if (s >= 6.5) return 'C+';
    if (s >= 5.5) return 'C';
    if (s >= 5.0) return 'D+';
    if (s >= 4.0) return 'D';
    return 'F';
  }

  function isPass(score10, status) {
    const st = status ? String(status).toLowerCase() : '';
    if (st.includes('pass')) return true;
    if (st.includes('fail')) return false;
    const s = Number(score10);
    if (Number.isNaN(s)) return false;
    return s >= 5.0;
  }

  function gpa4NumberFromScore10(score10) {
    const s = Number(score10);
    if (Number.isNaN(s)) return null;
    const clamped = Math.min(10, Math.max(0, s));
    return (clamped / 10) * 4;
  }

  function getCreditsNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function formatFixed(value, digits) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '-';
    return n.toFixed(digits);
  }

  function rankFromGpa4(gpa4) {
    const n = Number(gpa4);
    if (!Number.isFinite(n)) return '-';
    if (n >= 3.6) return 'Xuất sắc';
    if (n >= 3.2) return 'Giỏi';
    if (n >= 2.5) return 'Khá';
    if (n >= 2.0) return 'Trung bình';
    return 'Yếu';
  }

  function renderGpaSummary(grades, courseMap, serverSummary) {
    const gpa4El = document.getElementById('gpa4');
    const gpa10El = document.getElementById('gpa10');
    const creditsEl = document.getElementById('credits');
    const rankEl = document.getElementById('rank');
    if (!gpa4El || !gpa10El || !creditsEl || !rankEl) return;

    const summary = serverSummary && typeof serverSummary === 'object' ? serverSummary : null;
    const summaryGpa4 = summary && summary.gpa4 !== undefined ? Number(summary.gpa4) : null;
    const summaryAvg10 = summary && summary.avg10 !== undefined ? Number(summary.avg10) : null;
    const summaryCredits = summary && summary.credits !== undefined ? Number(summary.credits) : null;
    const summaryRank = summary && summary.rank ? String(summary.rank) : null;

    if (Number.isFinite(summaryGpa4) && Number.isFinite(summaryAvg10)) {
      gpa4El.textContent = formatFixed(summaryGpa4, 2);
      gpa10El.textContent = formatFixed(summaryAvg10, 2);
      creditsEl.textContent = Number.isFinite(summaryCredits) ? String(summaryCredits) : '0';
      rankEl.textContent = summaryRank || rankFromGpa4(summaryGpa4);
      return;
    }

    let sumCredits = 0;
    let sumWeighted10 = 0;
    let sumWeighted4 = 0;

    const list = Array.isArray(grades) ? grades : [];
    list.forEach((g) => {
      const status = g && g.status ? String(g.status).toLowerCase() : '';
      if (status.includes('in_progress')) return;

      const score10 = g && g.score !== undefined ? g.score : (g && g.grade !== undefined ? g.grade : null);
      const s10 = Number(score10);
      if (!Number.isFinite(s10)) return;

      if (!isPass(s10, g && g.status)) return;

      const gpa4 = gpa4NumberFromScore10(s10);
      if (gpa4 == null) return;

      const courseId = g && (g.course_id || g.courseId);
      const course = courseMap && courseId ? courseMap.get(courseId) : null;
      const creditsRaw = (course && course.credits) || (g && g.credits) || 0;
      const credits = getCreditsNumber(creditsRaw);
      if (!credits) return;

      sumCredits += credits;
      sumWeighted10 += s10 * credits;
      sumWeighted4 += gpa4 * credits;
    });

    if (!sumCredits) {
      gpa4El.textContent = '-';
      gpa10El.textContent = '-';
      creditsEl.textContent = '0';
      rankEl.textContent = '-';
      return;
    }

    const avg10 = sumWeighted10 / sumCredits;
    const avg4 = sumWeighted4 / sumCredits;

    gpa4El.textContent = formatFixed(avg4, 2);
    gpa10El.textContent = formatFixed(avg10, 2);
    creditsEl.textContent = String(Math.round(sumCredits));
    rankEl.textContent = rankFromGpa4(avg4);
  }

  function getSemesterValue(grade) {
    if (!grade) return '';
    const v = grade.semester != null ? grade.semester : (grade.hk || grade.hoc_ky);
    return v == null ? '' : String(v).trim();
  }

  function getScore10Value(grade) {
    if (!grade) return null;
    const score10 = grade.score !== undefined ? grade.score : (grade.grade !== undefined ? grade.grade : null);
    const n = Number(score10);
    return Number.isFinite(n) ? n : null;
  }

  function selectBestAttemptsByCourse(grades, courseMap) {
    const list = Array.isArray(grades) ? grades : [];
    const bestByKey = new Map();

    const getKey = (g) => {
      const courseId = g && (g.course_id || g.courseId);
      if (courseId) return `id:${courseId}`;
      const course = courseMap && courseId ? courseMap.get(courseId) : null;
      const courseCode = (course && (course.course_code || course.code)) || g.course_code || g.code || '';
      return courseCode ? `code:${String(courseCode).toUpperCase()}` : null;
    };

    const compare = (a, b) => {
      const as = getScore10Value(a);
      const bs = getScore10Value(b);
      if (as == null && bs == null) return 0;
      if (as == null) return -1;
      if (bs == null) return 1;
      if (as !== bs) return as - bs;

      const ap = isPass(as, a && a.status);
      const bp = isPass(bs, b && b.status);
      if (ap !== bp) return ap ? 1 : -1;

      const aSem = getSemesterValue(a);
      const bSem = getSemesterValue(b);
      if (aSem && bSem && aSem !== bSem) return aSem.localeCompare(bSem, 'vi');

      const aUpdated = a && (a.updated_at || a.updatedAt || a.created_at || a.createdAt) ? String(a.updated_at || a.updatedAt || a.created_at || a.createdAt) : '';
      const bUpdated = b && (b.updated_at || b.updatedAt || b.created_at || b.createdAt) ? String(b.updated_at || b.updatedAt || b.created_at || b.createdAt) : '';
      if (aUpdated && bUpdated && aUpdated !== bUpdated) return aUpdated.localeCompare(bUpdated, 'vi');

      return 0;
    };

    list.forEach((g) => {
      const key = getKey(g);
      if (!key) return;
      const existing = bestByKey.get(key);
      if (!existing) {
        bestByKey.set(key, g);
        return;
      }
      // keep the better attempt (higher score). if equal score, prefer passed, then later semester
      if (compare(existing, g) < 0) {
        bestByKey.set(key, g);
      }
    });

    return Array.from(bestByKey.values());
  }

  async function getCurrentProfile() {
    if (typeof authAPI === 'undefined' || !authAPI.getProfile) return null;
    const { response, data } = await authAPI.getProfile();
    if (!response || !response.ok || !data || !data.success) return null;
    const payload = data.data ? data.data : null;
    if (!payload) return null;
    return payload.user ? payload.user : payload;
  }

  function setTrainingProgramFromProfile(selectEl, profile) {
    if (!selectEl) return;
    const major = profile && profile.major ? String(profile.major).trim() : '';
    const label = `${major || 'Chưa cập nhật ngành'}`;

    selectEl.innerHTML = '';
    const opt = document.createElement('option');
    opt.value = 'current';
    opt.textContent = label;
    selectEl.appendChild(opt);
    selectEl.setAttribute('disabled', 'disabled');
  }

  function renderGrades(tbody, grades, courseMap) {
    tbody.innerHTML = '';

    if (!Array.isArray(grades) || grades.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 9;
      td.textContent = 'Chưa có dữ liệu kết quả học tập.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    grades.forEach((g, idx) => {
      const tr = document.createElement('tr');

      const courseId = g.course_id || g.courseId;
      const course = courseMap && courseId ? courseMap.get(courseId) : null;
      const courseCode = (course && (course.course_code || course.code)) || g.course_code || g.code || '';
      const courseName = (course && (course.course_name || course.name)) || g.course_name || g.name || '';
      const credits = (course && course.credits) || g.credits || '';

      const score10 = g.score !== undefined ? g.score : (g.grade !== undefined ? g.grade : null);
      const gpa4 = scoreToGpa4(score10);
      const letter = scoreToLetter(score10);
      const passed = isPass(score10, g.status);

      const cells = [
        String(idx + 1),
        courseCode || '',
        courseName || '',
        credits !== undefined && credits !== null ? String(credits) : '',
        score10 !== undefined && score10 !== null ? String(score10) : '',
        gpa4,
        letter,
      ];

      cells.forEach((text) => {
        const td = document.createElement('td');
        td.textContent = text;
        tr.appendChild(td);
      });

      const tdResult = document.createElement('td');
      const icon = document.createElement('i');
      icon.className = passed
        ? 'fa-solid fa-check-circle result-pass'
        : 'fa-solid fa-times-circle result-fail';
      tdResult.appendChild(icon);
      tr.appendChild(tdResult);

      const tdDetail = document.createElement('td');
      const iconDetail = document.createElement('i');
      iconDetail.className = 'fa-solid fa-chevron-down result-detail';
      tdDetail.appendChild(iconDetail);
      tr.appendChild(tdDetail);

      tbody.appendChild(tr);
    });
  }

  async function init() {
    if (typeof protectPage === 'function') {
      if (!protectPage('student')) return;
    }

    const tables = document.querySelectorAll('.table-container table');
    if (!tables || tables.length < 2) return;

    const gradeTable = tables[tables.length - 1];
    const tbody = gradeTable.querySelector('tbody');
    if (!tbody) return;

    const trainingProgramSelect = document.getElementById('training-program');

    if (typeof apiRequest !== 'function') return;

    try {
      const profile = await getCurrentProfile();
      if (profile) {
        setTrainingProgramFromProfile(trainingProgramSelect, profile);
      }

      const [gradesRes, coursesRes] = await Promise.all([
        apiRequest('/api/grades', { method: 'GET', timeoutMs: 60000 }),
        apiRequest('/api/courses', { method: 'GET', timeoutMs: 60000 }),
      ]);

      const grades = gradesRes.response.ok ? extractData(gradesRes.data) : [];
      const courses = coursesRes.response.ok ? extractData(coursesRes.data) : [];

      const courseMap = new Map();
      if (Array.isArray(courses)) {
        courses.forEach((c) => {
          if (c && c.course_id) courseMap.set(c.course_id, c);
        });
      }

      const allGrades = Array.isArray(grades) ? grades : [];
      const bestGrades = selectBestAttemptsByCourse(allGrades, courseMap);

      let serverSummary = null;
      try {
        const gpaRes = await apiRequest('/api/grades/gpa', { method: 'GET', timeoutMs: 60000 });
        if (gpaRes && gpaRes.response && gpaRes.response.ok && gpaRes.data && gpaRes.data.success) {
          serverSummary = gpaRes.data.data ? gpaRes.data.data : null;
        }
      } catch (_) {
        serverSummary = null;
      }

      renderGrades(tbody, bestGrades, courseMap);
      renderGpaSummary(bestGrades, courseMap, serverSummary);
    } catch (_) {
      renderGrades(tbody, [], new Map());
      renderGpaSummary([], new Map(), null);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
