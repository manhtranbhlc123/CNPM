(function () {
  function normalizeRole(role) {
    if (!role) return '';
    const r = String(role).toLowerCase();
    if (r === 'sv') return 'student';
    if (r === 'gv' || r === 'cvht' || r === 'teacher' || r === 'lecturer') return 'advisor';
    return r;
  }

  function getUserIdFromQuery() {
    const params = new URLSearchParams(window.location.search || '');
    return params.get('id');
  }

  function getUserCode(user) {
    const email = (user && user.email) || '';
    const emailSchool = (user && user.email_school) || '';
    const code = (emailSchool || email).split('@')[0] || '';
    return code.toUpperCase();
  }

  function makeSchoolEmail(code) {
    const c = String(code || '').trim();
    if (!c) return '';
    return `${c}@thanglong.edu.vn`;
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = value == null ? '' : String(value);
  }

  function setVal(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value == null ? '' : String(value);
  }

  function val(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }

  function valNumInRange(id, min, max) {
    const raw = val(id);
    if (!raw) return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    if (n < min || n > max) return undefined;
    return n;
  }

  function valDate(id) {
    const raw = val(id);
    return raw ? raw : undefined;
  }

  function deriveCohortFromClassName(className) {
    const raw = className == null ? '' : String(className).trim();
    if (!raw) return undefined;

    const compact = raw.replace(/\s+/g, '');
    const m = /\btt-?(\d{2})/i.exec(compact);
    if (!m) return undefined;

    const n = Number(m[1]);
    return Number.isFinite(n) ? n : undefined;
  }

  function setSelectValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value == null ? '' : String(value);
  }

  function renderClassOptions(selectEl, classes, { includePlaceholder } = {}) {
    if (!selectEl) return;

    selectEl.innerHTML = '';
    if (includePlaceholder) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '-- Chọn lớp --';
      selectEl.appendChild(opt);
    }

    (classes || []).forEach((c) => {
      const id = c && (c.class_id || c.id) ? String(c.class_id || c.id) : '';
      const name = c && c.class_name ? String(c.class_name) : '';
      if (!id || !name) return;

      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = name;
      selectEl.appendChild(opt);
    });
  }

  async function fetchAcademicClasses() {
    const { response, data } = await apiRequest('/api/academic-classes', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải danh sách lớp (${response.status})`;
      throw new Error(msg);
    }
    return data.data || [];
  }

  async function createAcademicClass(payload) {
    const { response, data } = await apiRequest('/api/academic-classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!response.ok || !data || !data.success) {
      const details =
        data && data.errors && Array.isArray(data.errors)
          ? data.errors.map((e) => (e && e.message ? e.message : '')).filter(Boolean).join('\n')
          : '';
      const msg = (data && (data.message || data.error)) || `Tạo lớp thất bại (${response.status})`;
      const fullMsg = details ? `${msg}\n${details}` : msg;
      throw new Error(fullMsg);
    }

    return data.data;
  }

  async function fetchUser(id) {
    const { response, data } = await apiRequest(`/api/users/${encodeURIComponent(id)}`, { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải người dùng (${response.status})`;
      throw new Error(msg);
    }
    return data.data;
  }

  async function updateUser(id, payload) {
    const { response, data } = await apiRequest(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Cập nhật thất bại (${response.status})`;
      throw new Error(msg);
    }

    return data.data;
  }

  async function initUserEditPage() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    if (typeof loadUserInfo === 'function' && (!window.__currentUser || !(window.__currentUser.id || window.__currentUser.user_id))) {
      try {
        await loadUserInfo();
      } catch (_) {
        // ignore
      }
    }

    const userId = getUserIdFromQuery();
    if (!userId) return;

    const currentUserId = window.__currentUser && (window.__currentUser.id || window.__currentUser.user_id)
      ? String(window.__currentUser.id || window.__currentUser.user_id)
      : '';

    if (currentUserId && String(currentUserId) === String(userId)) {
      if (typeof window.notifyError === 'function') {
        window.notifyError('Quản trị viên không thể chỉnh sửa thông tin của chính mình.');
      } else {
        window.alert('Quản trị viên không thể chỉnh sửa thông tin của chính mình.');
      }
      window.location.href = 'admin-user-list.html';
      return;
    }

    const form = document.querySelector('form');
    if (!form) return;

    let user;
    try {
      user = await fetchUser(userId);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      if (typeof window.notifyError === 'function') {
        window.notifyError(msg);
      } else {
        window.alert(msg);
      }
      return;
    }

    const role = normalizeRole(user && user.role);

    const studentClassSelect = document.getElementById('edit-class-id');
    const advisorManagedSelect = document.getElementById('edit-managed-class-id');
    const studentYearInput = document.getElementById('edit-year');

    let classMapById = new Map();

    function updateStudentYearFromSelectedClass() {
      if (!studentYearInput) return;
      if (!studentClassSelect) return;

      const selectedId = val('edit-class-id');
      if (!selectedId) {
        setVal('edit-year', '');
        return;
      }

      const cls = classMapById.get(String(selectedId));
      const cohortFromModel = cls && Number.isFinite(Number(cls.cohort)) ? Number(cls.cohort) : undefined;
      const cohortFromName = cls && cls.class_name ? deriveCohortFromClassName(cls.class_name) : undefined;
      const cohort = cohortFromModel !== undefined ? cohortFromModel : cohortFromName;
      setVal('edit-year', cohort !== undefined ? cohort : '');
    }

    async function reloadClassDropdowns({ selectId, selectedValue } = {}) {
      const classes = await fetchAcademicClasses();
      classMapById = new Map(
        (classes || [])
          .map((c) => {
            const id = c && (c.class_id || c.id) ? String(c.class_id || c.id) : '';
            return id ? [id, c] : null;
          })
          .filter(Boolean)
      );
      if (studentClassSelect) {
        renderClassOptions(studentClassSelect, classes, { includePlaceholder: true });
      }
      if (advisorManagedSelect) {
        renderClassOptions(advisorManagedSelect, classes, { includePlaceholder: true });
      }

      if (selectId && selectedValue) {
        setSelectValue(selectId, selectedValue);
      }

      if (role === 'student') {
        updateStudentYearFromSelectedClass();
      }
    }

    // Modal: quick add class
    const modal = document.getElementById('class-modal');
    const modalCreateBtn = document.getElementById('modal-create-class');
    const modalClassName = document.getElementById('modal-class-name');
    const modalMajor = document.getElementById('modal-major');
    const modalCohort = document.getElementById('modal-cohort');
    let modalTargetSelectId = null;

    function openModal(targetSelectId) {
      modalTargetSelectId = targetSelectId || null;
      if (modalClassName) modalClassName.value = '';
      if (modalMajor) modalMajor.value = '';
      if (modalCohort) modalCohort.value = '';
      if (modal) modal.classList.add('show');
    }

    function closeModal() {
      if (modal) modal.classList.remove('show');
    }

    document.querySelectorAll('[data-open-class-modal]')?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-open-class-modal');
        openModal(target);
      });
    });

    document.querySelectorAll('[data-close-class-modal]')?.forEach((btn) => {
      btn.addEventListener('click', () => closeModal());
    });

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
    }

    // Load academic classes for dropdowns (if present on this page)
    try {
      if (studentClassSelect) {
        setSelectValue('edit-class-id', user && user.class_id);
      }

      if (advisorManagedSelect) {
        const firstManaged =
          user && Array.isArray(user.managed_class_ids) && user.managed_class_ids.length
            ? user.managed_class_ids[0]
            : '';
        setSelectValue('edit-managed-class-id', firstManaged);
      }
      await reloadClassDropdowns();
    } catch (err) {
      window.console && window.console.warn && window.console.warn(err);
    }

    if (studentYearInput) {
      studentYearInput.setAttribute('readonly', 'readonly');
    }

    if (role === 'student' && studentClassSelect) {
      studentClassSelect.addEventListener('change', () => {
        updateStudentYearFromSelectedClass();
      });
    }

    if (modalCreateBtn) {
      modalCreateBtn.addEventListener('click', async () => {
        try {
          const classNameValue = modalClassName ? String(modalClassName.value || '').trim() : '';
          const cohortInputRaw = modalCohort && String(modalCohort.value || '').trim() ? Number(modalCohort.value) : undefined;
          const cohortDerived = cohortInputRaw === undefined ? deriveCohortFromClassName(classNameValue) : cohortInputRaw;

          const payload = {
            class_name: classNameValue,
            major: modalMajor ? String(modalMajor.value || '').trim() : undefined,
            cohort: cohortDerived,
          };
          if (!payload.class_name) {
            if (typeof window.notifyError === 'function') {
              window.notifyError('Vui lòng nhập tên lớp.');
            } else {
              window.alert('Vui lòng nhập tên lớp.');
            }
            return;
          }

          const created = await createAcademicClass(payload);
          await reloadClassDropdowns({ selectId: modalTargetSelectId, selectedValue: created && created.class_id });
          closeModal();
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

    const code = getUserCode(user);
    setText('edit-summary-name', user && user.full_name);
    setText('edit-summary-code', code);
    setVal('edit-code', code);

    setVal('edit-full-name', user && user.full_name);
    setVal('edit-email', user && user.email);
    setVal('edit-email-school', user && user.email_school);
    setVal('edit-gender', user && user.gender);
    setVal('edit-id-number', user && user.id_number);
    setVal('edit-mobile-phone', user && user.mobile_phone);
    setVal('edit-home-phone', user && user.home_phone);
    setVal('edit-address', user && user.address);

    if (role === 'student') {
      setVal('edit-student-status', user && user.student_status);
      setVal('edit-year', (user && user.year) != null ? user.year : '');
      setVal('edit-position', user && user.position);
      setVal('edit-education-type', user && user.education_type);
      setVal('edit-join-date', user && user.join_date);
    } else if (role === 'advisor') {
      setVal('edit-degree', user && user.degree);
      setVal('edit-department', user && user.department);
      setVal('edit-position', user && user.position);
      setVal('edit-date-of-birth', user && user.date_of_birth);
      setVal('edit-join-date', user && user.join_date);
    }

    const codeInput = document.getElementById('edit-code');
    if (codeInput) {
      codeInput.addEventListener('input', () => {
        const raw = String(codeInput.value || '').trim();
        const normalized = raw.toUpperCase();
        setText('edit-summary-code', normalized);
        const schoolEmail = makeSchoolEmail(normalized);
        setVal('edit-email-school', schoolEmail);
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const editedCode = val('edit-code');
      if (!editedCode) {
        if (typeof window.notifyError === 'function') {
          window.notifyError('Vui lòng nhập mã.');
        } else {
          window.alert('Vui lòng nhập mã.');
        }
        return;
      }

      const payload = {
        full_name: val('edit-full-name') || undefined,
        email: val('edit-email') || undefined,
        email_school: makeSchoolEmail(editedCode) || undefined,
        gender: val('edit-gender') || undefined,
        id_number: val('edit-id-number') || undefined,
        mobile_phone: val('edit-mobile-phone') || undefined,
        home_phone: val('edit-home-phone') || undefined,
        address: val('edit-address') || undefined,
      };

      if (role === 'student') {
        payload.class_id = val('edit-class-id') || undefined;
        payload.student_status = val('edit-student-status') || undefined;
        payload.year = valNumInRange('edit-year', 1, 99);
        payload.position = val('edit-position') || undefined;
        payload.education_type = val('edit-education-type') || undefined;
        payload.join_date = valDate('edit-join-date');
      } else if (role === 'advisor') {
        payload.degree = val('edit-degree') || undefined;
        payload.department = val('edit-department') || undefined;
        payload.position = val('edit-position') || undefined;
        payload.date_of_birth = val('edit-date-of-birth') || undefined;
        payload.join_date = val('edit-join-date') || undefined;
        const managed = val('edit-managed-class-id');
        payload.managed_class_ids = managed ? [managed] : [];
      }

      try {
        await updateUser(userId, payload);
        if (typeof window.flashNotifySuccess === 'function') {
          window.flashNotifySuccess('Cập nhật người dùng thành công');
        }
        window.location.href = 'admin-user-list.html';
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        if (typeof window.notifyError === 'function') {
          window.notifyError(msg);
        } else {
          window.alert(msg);
        }
      }
    });

    const cancelBtn = document.getElementById('edit-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        window.location.href = 'admin-user-list.html';
      });
    }
  }

  document.addEventListener('DOMContentLoaded', initUserEditPage);
})();
