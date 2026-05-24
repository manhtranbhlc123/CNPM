(function () {
  function extractData(payload) {
    if (!payload) return null;
    if (payload.data && payload.data.data) return payload.data.data;
    if (payload.data) return payload.data;
    return null;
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

  function renderError(tbody, message) {
    tbody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.textContent = message || 'Không thể tải dữ liệu chương trình đào tạo.';
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function setCellText(td, value) {
    td.textContent = value === undefined || value === null ? '' : String(value);
  }

  function parseGradingFromText(text) {
    const raw = String(text || '').trim();
    if (!raw) return null;

    const compact = raw.replace(/\s+/g, ' ');
    const patterns = [
      { key: 'cc', re: /(?:Ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*)?Chuy[êe]n\s*c[âa]n\s*:\s*(\d{1,3})\s*%/i },
      { key: 'gk', re: /(?:Ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*)?Gi[ữa|ua]\s*k[ỳy]\s*:\s*(\d{1,3})\s*%/i },
      { key: 'ck', re: /(?:Ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*)?Cu[ốo]i\s*k[ỳy]\s*:\s*(\d{1,3})\s*%/i },
    ];

    const out = {};
    patterns.forEach((p) => {
      const m = p.re.exec(compact);
      if (!m) return;
      const n = Number(m[1]);
      if (!Number.isFinite(n)) return;
      out[p.key] = n;
    });

    if (typeof out.cc === 'undefined' && typeof out.gk === 'undefined' && typeof out.ck === 'undefined') return null;
    return out;
  }

  function stripGradingFromDescription(text) {
    const raw = String(text || '');
    if (!raw.trim()) return '';

    // Remove the appended grading phrase so it doesn't show under 'Mô tả học phần'.
    // Handles both:
    // - standalone line: "Phương pháp đánh giá: ..."
    // - inline: "... Phương pháp đánh giá: ..."

    const phraseRe = /ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*/i;

    const lines = raw.split(/\r?\n/);
    const cleanedLines = lines
      .map((line) => {
        const idx = line.search(phraseRe);
        if (idx === -1) return line;
        return line.slice(0, idx);
      })
      .map((line) => String(line || '').trimEnd());

    const stripped = cleanedLines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return stripped;
  }

  function pickGrading(course) {
    if (!course) return null;

    const candidates = [
      { cc: course.eval_cc, gk: course.eval_gk, ck: course.eval_ck },
      { cc: course.attendance_weight, gk: course.midterm_weight, ck: course.final_weight },
      { cc: course.cc, gk: course.gk, ck: course.ck },
    ];

    for (const c of candidates) {
      const cc = c && typeof c.cc !== 'undefined' ? Number(c.cc) : NaN;
      const gk = c && typeof c.gk !== 'undefined' ? Number(c.gk) : NaN;
      const ck = c && typeof c.ck !== 'undefined' ? Number(c.ck) : NaN;
      const hasAny = Number.isFinite(cc) || Number.isFinite(gk) || Number.isFinite(ck);
      if (!hasAny) continue;
      return {
        cc: Number.isFinite(cc) ? cc : undefined,
        gk: Number.isFinite(gk) ? gk : undefined,
        ck: Number.isFinite(ck) ? ck : undefined,
      };
    }

    const parsed = parseGradingFromText(course.description);
    return parsed;
  }

  function gradingToText(grading) {
    if (!grading) return '';
    const cc = grading.cc;
    const gk = grading.gk;
    const ck = grading.ck;

    const parts = [];
    if (Number.isFinite(cc)) parts.push(`Chuyên cần: ${cc}%`);
    if (Number.isFinite(gk)) parts.push(`Giữa kỳ: ${gk}%`);
    if (Number.isFinite(ck)) parts.push(`Cuối kỳ: ${ck}%`);
    return parts.join(', ');
  }

  function renderCourses(tbody, courses) {
    tbody.innerHTML = '';

    if (!Array.isArray(courses) || courses.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.textContent = 'Không có dữ liệu chương trình đào tạo.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    courses.forEach((course, index) => {
      const trMain = document.createElement('tr');
      trMain.className = 'course-main-row';

      const tdIndex = document.createElement('td');
      setCellText(tdIndex, index + 1);

      const tdCode = document.createElement('td');
      setCellText(tdCode, course.course_code || course.code || course.course_id || '');

      const tdName = document.createElement('td');
      setCellText(tdName, course.course_name || course.name || '');

      const tdCredits = document.createElement('td');
      setCellText(tdCredits, course.credits);

      const tdCoef = document.createElement('td');
      setCellText(tdCoef, course.coefficient || course.coef || '1.0');

      const tdPrereq = document.createElement('td');
      const prereqs = Array.isArray(course.prerequisites) ? course.prerequisites : [];
      const prereqCodes = prereqs
        .map((p) => p.course_code || p.code || p.required_course_id || p.course_id)
        .filter(Boolean);
      setCellText(tdPrereq, prereqCodes.join(', '));

      const tdToggle = document.createElement('td');
      tdToggle.className = 'toggle-col';
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-chevron-down';
      tdToggle.appendChild(icon);

      trMain.appendChild(tdIndex);
      trMain.appendChild(tdCode);
      trMain.appendChild(tdName);
      trMain.appendChild(tdCredits);
      trMain.appendChild(tdCoef);
      trMain.appendChild(tdPrereq);
      trMain.appendChild(tdToggle);

      const trDetails = document.createElement('tr');
      trDetails.className = 'course-details-row';

      const tdDetails = document.createElement('td');
      tdDetails.colSpan = 7;

      const anim = document.createElement('div');
      anim.className = 'course-details-anim';

      const wrapper = document.createElement('div');
      wrapper.className = 'course-details-content';

      const secDesc = document.createElement('div');
      secDesc.className = 'details-section';
      const hDesc = document.createElement('h4');
      hDesc.textContent = 'Mô tả học phần';
      const pDesc = document.createElement('p');
      const descOnly = stripGradingFromDescription(course.description);
      pDesc.textContent = descOnly || 'Chưa có mô tả.';
      secDesc.appendChild(hDesc);
      secDesc.appendChild(pDesc);

      wrapper.appendChild(secDesc);

      const secGrade = document.createElement('div');
      secGrade.className = 'details-section';
      const hGrade = document.createElement('h4');
      hGrade.textContent = 'Cách tính điểm';
      const pGrade = document.createElement('p');
      const grading = pickGrading(course);
      const gradingText = gradingToText(grading);
      pGrade.textContent = gradingText || 'Chưa cập nhật.';
      secGrade.appendChild(hGrade);
      secGrade.appendChild(pGrade);
      wrapper.appendChild(secGrade);

      anim.appendChild(wrapper);
      tdDetails.appendChild(anim);
      trDetails.appendChild(tdDetails);

      trMain.addEventListener('click', () => {
        const isOpen = trDetails.classList.contains('open');

        if (isOpen) {
          anim.style.maxHeight = anim.scrollHeight + 'px';
          requestAnimationFrame(() => {
            trDetails.classList.remove('open');
            anim.style.maxHeight = '0px';
          });
        } else {
          trDetails.classList.add('open');
          anim.style.maxHeight = anim.scrollHeight + 'px';
        }

        trMain.classList.toggle('active', !isOpen);
        icon.classList.toggle('fa-chevron-down', isOpen);
        icon.classList.toggle('fa-chevron-up', !isOpen);
      });

      anim.addEventListener('transitionend', (e) => {
        if (e.propertyName !== 'max-height') return;
        if (trDetails.classList.contains('open')) {
          anim.style.maxHeight = anim.scrollHeight + 'px';
        }
      });

      tbody.appendChild(trMain);
      tbody.appendChild(trDetails);
    });
  }

  async function init() {
    if (typeof protectPage === 'function') {
      if (!protectPage('student')) return;
    }

    const table = document.querySelector('.table-container table');
    const tbody = table ? table.querySelector('tbody') : null;
    if (!tbody) return;

    const trainingProgramSelect = document.getElementById('training-program');

    if (typeof apiRequest !== 'function') return;

    try {
      const profile = await getCurrentProfile();
      if (profile) {
        setTrainingProgramFromProfile(trainingProgramSelect, profile);
      }

      const { response, data } = await apiRequest('/api/courses?includePrerequisites=true', {
        method: 'GET',
        timeoutMs: 60000,
      });
      if (!response.ok) {
        const msg = (data && (data.message || data.error)) || `Lỗi tải dữ liệu (status ${response.status})`;
        renderError(tbody, msg);
        return;
      }

      if (data && data.success === false) {
        const msg = data.message || 'Không thể tải dữ liệu chương trình đào tạo.';
        renderError(tbody, msg);
        return;
      }

      const courses = extractData(data);
      renderCourses(tbody, courses);
    } catch (_) {
      renderError(tbody, 'Không thể tải dữ liệu chương trình đào tạo. Hãy kiểm tra backend đang chạy và bạn đã đăng nhập.');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
