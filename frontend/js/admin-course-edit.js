(function () {
  function getCourseIdFromQuery() {
    const params = new URLSearchParams(window.location.search || '');
    return params.get('id');
  }

  async function fetchCourseById(id) {
    const { response, data } = await apiRequest(
      `/api/courses/${encodeURIComponent(id)}?includePrerequisites=true`,
      { method: 'GET' }
    );
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải môn học (${response.status})`;
      throw new Error(msg);
    }
    return data.data || null;
  }

  async function fetchAllCourses() {
    const { response, data } = await apiRequest('/api/courses', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải danh sách môn học (${response.status})`;
      throw new Error(msg);
    }
    return Array.isArray(data.data) ? data.data : [];
  }

  function setValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value == null ? '' : String(value);
  }

  function parseGradingFromText(text) {
    const raw = String(text || '').trim();
    if (!raw) return null;
    const compact = raw.replace(/\s+/g, ' ');

    const patterns = [
      { key: 'cc', re: /(?:ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*)?chuy[êe]n\s*c[âa]n\s*:\s*(\d{1,3})\s*%/i },
      { key: 'gk', re: /(?:ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*)?gi[ữ|u]a\s*k[ỳy]\s*:\s*(\d{1,3})\s*%/i },
      { key: 'ck', re: /(?:ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*)?cu[ốo]i\s*k[ỳy]\s*:\s*(\d{1,3})\s*%/i },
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
    const phraseRe = /ph(?:ươ|u)[ơo]ng\s*ph(?:á|a)p\s*đ(?:á|a)nh\s*gi(?:á|a)\s*:\s*/i;
    const lines = raw.split(/\r?\n/);
    const cleanedLines = lines
      .map((line) => {
        const idx = line.search(phraseRe);
        if (idx === -1) return line;
        return line.slice(0, idx);
      })
      .map((line) => String(line || '').trimEnd());
    return cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  async function initCourseEditPage() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    const courseId = getCourseIdFromQuery();
    if (!courseId) return;

    const form = document.querySelector('form');
    if (!form) return;

    const cancelBtn = document.getElementById('cancel-edit');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        window.location.href = 'admin-course-list.html';
      });
    }

    try {
      const course = await fetchCourseById(courseId);
      if (course) {
        setValue('course-id', course.course_code || '');
        setValue('course-name', course.course_name || '');
        setValue('course-credits', course.credits != null ? course.credits : '');
        setValue('course-coeff', course.coefficient != null ? course.coefficient : '');
        setValue('course-dept', course.department || '');
        const grading =
          typeof course.eval_cc !== 'undefined' || typeof course.eval_gk !== 'undefined' || typeof course.eval_ck !== 'undefined'
            ? { cc: course.eval_cc, gk: course.eval_gk, ck: course.eval_ck }
            : parseGradingFromText(course.description);
        if (grading) {
          setValue('eval-cc', grading.cc != null ? grading.cc : '');
          setValue('eval-gk', grading.gk != null ? grading.gk : '');
          setValue('eval-ck', grading.ck != null ? grading.ck : '');
        }
        setValue('course-desc', stripGradingFromDescription(course.description) || '');

        const prereqInput = document.getElementById('course-prereq');
        if (prereqInput) {
          const prereqs = Array.isArray(course.prerequisites) ? course.prerequisites : [];
          const codes = prereqs
            .map((p) => (p && p.course_code ? String(p.course_code).trim() : ''))
            .filter(Boolean);
          prereqInput.value = codes.join(', ');
        }

        const codeEl = document.getElementById('course-id');
        if (codeEl) codeEl.setAttribute('disabled', 'disabled');
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      if (typeof window.notifyError === 'function') {
        window.notifyError(msg);
      } else {
        window.alert(msg);
      }
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const nameEl = document.getElementById('course-name');
      const creditsEl = document.getElementById('course-credits');
      const deptEl = document.getElementById('course-dept');
      const descEl = document.getElementById('course-desc');
      const prereqEl = document.getElementById('course-prereq');
      const evalCcEl = document.getElementById('eval-cc');
      const evalGkEl = document.getElementById('eval-gk');
      const evalCkEl = document.getElementById('eval-ck');

      const course_name = nameEl ? String(nameEl.value || '').trim() : '';
      const credits = creditsEl ? Number(creditsEl.value) : NaN;
      const coeffEl = document.getElementById('course-coeff');
      const coefficient = coeffEl && String(coeffEl.value || '').trim() ? Number(coeffEl.value) : NaN;
      const department = deptEl ? String(deptEl.value || '').trim() : '';
      const baseDescription = descEl ? String(descEl.value || '').trim() : '';
      const prereqRaw = prereqEl ? String(prereqEl.value || '').trim() : '';

      const description = baseDescription;

      const cc = evalCcEl && String(evalCcEl.value || '').trim() ? Number(evalCcEl.value) : NaN;
      const gk = evalGkEl && String(evalGkEl.value || '').trim() ? Number(evalGkEl.value) : NaN;
      const ck = evalCkEl && String(evalCkEl.value || '').trim() ? Number(evalCkEl.value) : NaN;

      const eval_cc = Number.isFinite(cc) ? cc : undefined;
      const eval_gk = Number.isFinite(gk) ? gk : undefined;
      const eval_ck = Number.isFinite(ck) ? ck : undefined;

      const payloadCoefficient = Number.isFinite(coefficient) ? coefficient : undefined;

      if (!course_name || !Number.isFinite(credits)) {
        if (typeof window.notifyError === 'function') {
          window.notifyError('Vui lòng nhập đầy đủ: Tên môn học, Số tín chỉ');
        } else {
          window.alert('Vui lòng nhập đầy đủ: Tên môn học, Số tín chỉ');
        }
        return;
      }

      try {
        const payload = {
          course_name,
          credits,
          department: department || undefined,
          description: description || undefined,
          ...(payloadCoefficient !== undefined ? { coefficient: payloadCoefficient } : {}),
          ...(eval_cc !== undefined || eval_gk !== undefined || eval_ck !== undefined
            ? { eval_cc, eval_gk, eval_ck }
            : {}),
        };

        const { response, data } = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });

        if (!response.ok || !data || !data.success) {
          const msg = (data && (data.message || data.error)) || `Cập nhật thất bại (${response.status})`;
          throw new Error(msg);
        }

        // Update prerequisites
        const prereqCodes = prereqRaw
          ? prereqRaw
              .split(',')
              .map((s) => String(s || '').trim().toUpperCase())
              .filter(Boolean)
          : [];

        // Clear all prerequisites first
        await apiRequest(`/api/prerequisites/course/${encodeURIComponent(courseId)}/all`, {
          method: 'DELETE',
        });

        if (prereqCodes.length) {
          const allCourses = await fetchAllCourses();
          const map = new Map();
          allCourses.forEach((c) => {
            if (c && c.course_code && c.course_id) {
              map.set(String(c.course_code).trim().toUpperCase(), c.course_id);
            }
          });

          const required_course_ids = prereqCodes.map((code) => map.get(code)).filter(Boolean);
          if (required_course_ids.length !== prereqCodes.length) {
            const missing = prereqCodes.filter((code) => !map.get(code));
            throw new Error(`Không tìm thấy mã môn học tiên quyết: ${missing.join(', ')}`);
          }

          const { response: pRes, data: pData } = await apiRequest(
            `/api/prerequisites/course/${encodeURIComponent(courseId)}/multiple`,
            {
              method: 'POST',
              body: JSON.stringify({ required_course_ids }),
            }
          );
          if (!pRes.ok || !pData || !pData.success) {
            const msg = (pData && (pData.message || pData.error)) || `Cập nhật tiên quyết thất bại (${pRes.status})`;
            throw new Error(msg);
          }
        }

        if (typeof window.flashNotifySuccess === 'function') {
          window.flashNotifySuccess('Cập nhật môn học thành công');
        }
        window.location.href = 'admin-course-list.html';
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        if (typeof window.notifyError === 'function') {
          window.notifyError(msg);
        } else {
          window.alert(msg);
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initCourseEditPage);
})();
