(function () {
  async function getCurrentUserId() {
    if (typeof authAPI === 'undefined' || !authAPI.getProfile) return null;
    const { response, data } = await authAPI.getProfile();
    const user = data && data.data ? data.data : null;
    if (!response.ok || !data || !data.success || !user) return null;
    return user.id || user.user_id || null;
  }

  async function initCourseAddPage() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    const form = document.querySelector('form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const codeEl = document.getElementById('new-course-id');
      const nameEl = document.getElementById('new-course-name');
      const creditsEl = document.getElementById('new-course-credits');
      const deptEl = document.getElementById('new-course-dept');
      const descEl = document.getElementById('new-course-desc');
      const coeffEl = document.getElementById('new-course-coeff');
      const evalCcEl = document.getElementById('eval-cc');
      const evalGkEl = document.getElementById('eval-gk');
      const evalCkEl = document.getElementById('eval-ck');

      const course_code = codeEl ? String(codeEl.value || '').trim() : '';
      const course_name = nameEl ? String(nameEl.value || '').trim() : '';
      const credits = creditsEl ? Number(creditsEl.value) : NaN;
      const coefficient = coeffEl && String(coeffEl.value || '').trim() ? Number(coeffEl.value) : NaN;
      const department = deptEl ? String(deptEl.value || '').trim() : '';
      const baseDescription = descEl ? String(descEl.value || '').trim() : '';

      const description = baseDescription;

      const cc = evalCcEl && String(evalCcEl.value || '').trim() ? Number(evalCcEl.value) : NaN;
      const gk = evalGkEl && String(evalGkEl.value || '').trim() ? Number(evalGkEl.value) : NaN;
      const ck = evalCkEl && String(evalCkEl.value || '').trim() ? Number(evalCkEl.value) : NaN;

      const eval_cc = Number.isFinite(cc) ? cc : undefined;
      const eval_gk = Number.isFinite(gk) ? gk : undefined;
      const eval_ck = Number.isFinite(ck) ? ck : undefined;

      const payloadCoefficient = Number.isFinite(coefficient) ? coefficient : undefined;

      if (!course_code || !course_name || !Number.isFinite(credits)) {
        if (typeof window.notifyError === 'function') {
          window.notifyError('Vui lòng nhập đầy đủ: Mã môn học, Tên môn học, Số tín chỉ');
        } else {
          window.alert('Vui lòng nhập đầy đủ: Mã môn học, Tên môn học, Số tín chỉ');
        }
        return;
      }

      const lecturer_id = await getCurrentUserId();
      if (!lecturer_id) {
        if (typeof window.notifyError === 'function') {
          window.notifyError('Không lấy được thông tin người dùng hiện tại. Vui lòng đăng nhập lại.');
        } else {
          window.alert('Không lấy được thông tin người dùng hiện tại. Vui lòng đăng nhập lại.');
        }
        return;
      }

      try {
        const payload = {
          course_code,
          course_name,
          credits,
          department: department || undefined,
          lecturer_id,
          description: description || undefined,
          ...(payloadCoefficient !== undefined ? { coefficient: payloadCoefficient } : {}),
          ...(eval_cc !== undefined || eval_gk !== undefined || eval_ck !== undefined
            ? { eval_cc, eval_gk, eval_ck }
            : {}),
        };

        const { response, data } = await apiRequest('/api/courses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        if (!response.ok || !data || !data.success) {
          const msg = (data && (data.message || data.error)) || `Tạo môn học thất bại (${response.status})`;
          throw new Error(msg);
        }

        if (typeof window.flashNotifySuccess === 'function') {
          window.flashNotifySuccess('Tạo môn học thành công');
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

  document.addEventListener('DOMContentLoaded', initCourseAddPage);
})();
