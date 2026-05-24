(function () {
  function normalizeRole(role) {
    if (!role) return '';
    const r = String(role).toLowerCase();
    if (r === 'sv') return 'student';
    if (r === 'gv' || r === 'cvht' || r === 'teacher' || r === 'lecturer') return 'advisor';
    return r;
  }

  function makeSchoolEmail(code) {
    const c = String(code || '').trim();
    if (!c) return '';
    return `${c}@thanglong.edu.vn`;
  }

  function val(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }

  function valNum(id) {
    const raw = val(id);
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  }

  function valNumInRange(id, min, max) {
    const n = valNum(id);
    if (!Number.isFinite(n)) return undefined;
    if (n < min || n > max) return undefined;
    return n;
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

  function setValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value == null ? '' : String(value);
  }

  function valDate(id) {
    const raw = val(id);
    return raw ? raw : undefined;
  }

  function showForm(roleValue) {
    const formSinhVien = document.getElementById('form-sinh-vien');
    const formGiangVien = document.getElementById('form-giang-vien');

    if (formSinhVien) formSinhVien.style.display = roleValue === 'sv' ? 'block' : 'none';
    if (formGiangVien) formGiangVien.style.display = roleValue === 'gv' ? 'block' : 'none';
  }

  function clearStudentAutofill() {
    const idsToClear = [
      'sv-chucvu',
      'sv-doituong',
      'sv-ngayvaodoan',
      'sv-hoten',
      'sv-dtnlh',
    ];
    idsToClear.forEach((id) => setValue(id, ''));
  }

  function getSelectedValue(selectEl) {
    if (!selectEl) return '';
    return String(selectEl.value || '').trim();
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

  async function createUser(payload) {
    const { response, data } = await apiRequest('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!response.ok || !data || !data.success) {
      const details =
        data && data.errors && Array.isArray(data.errors)
          ? data.errors.map((e) => (e && e.message ? e.message : '')).filter(Boolean).join('\n')
          : '';
      const msg = (data && (data.message || data.error)) || `Tạo người dùng thất bại (${response.status})`;
      const fullMsg = details ? `${msg}\n${details}` : msg;
      throw new Error(fullMsg);
    }

    return data.data;
  }

  async function initUserAddPage() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    const studentClassSelect = document.getElementById('sv-class-id');
    const advisorManagedSelect = document.getElementById('gv-managed-class-id');
    const studentCohortInput = document.getElementById('sv-khoahoc');

    let classMapById = new Map();

    function updateStudentCohortFromSelectedClass() {
      if (!studentClassSelect) return;
      if (!studentCohortInput) return;

      const selectedId = getSelectedValue(studentClassSelect);
      if (!selectedId) {
        setValue('sv-khoahoc', '');
        return;
      }

      const cls = classMapById.get(String(selectedId));
      const cohortFromModel = cls && Number.isFinite(Number(cls.cohort)) ? Number(cls.cohort) : undefined;
      const cohortFromName = cls && cls.class_name ? deriveCohortFromClassName(cls.class_name) : undefined;
      const cohort = cohortFromModel !== undefined ? cohortFromModel : cohortFromName;

      setValue('sv-khoahoc', cohort !== undefined ? cohort : '');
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
      renderClassOptions(studentClassSelect, classes, { includePlaceholder: true });
      renderClassOptions(advisorManagedSelect, classes, { includePlaceholder: true });

      if (selectId && selectedValue) {
        const el = document.getElementById(selectId);
        if (el) el.value = String(selectedValue);
      }

      updateStudentCohortFromSelectedClass();
    }

    // Load academic classes for dropdowns
    try {
      await reloadClassDropdowns();
    } catch (err) {
      // Non-blocking: admin can still create users without selecting class
      window.console && window.console.warn && window.console.warn(err);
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

    const roleSelector = document.getElementById('user-role-selector');
    if (roleSelector) {
      roleSelector.addEventListener('change', () => {
        showForm(roleSelector.value);
        if (roleSelector.value === 'sv') {
          clearStudentAutofill();
          updateStudentCohortFromSelectedClass();
        }
      });
      showForm(roleSelector.value);
    }

    if (roleSelector && roleSelector.value === 'sv') {
      clearStudentAutofill();
    }

    if (studentCohortInput) {
      studentCohortInput.setAttribute('readonly', 'readonly');
    }

    if (studentClassSelect) {
      studentClassSelect.addEventListener('change', () => {
        updateStudentCohortFromSelectedClass();
      });
    }

    const formSV = document.getElementById('form-sinh-vien');
    if (formSV) {
      formSV.addEventListener('submit', async (e) => {
        e.preventDefault();

        const svId = val('sv-id');
        const full_name = val('sv-ten');
        const email = val('sv-email');
        const password = val('sv-password');

        if (!svId || !full_name || !email || !password) {
          if (typeof window.notifyError === 'function') {
            window.notifyError('Vui lòng nhập đầy đủ các trường bắt buộc.');
          } else {
            window.alert('Vui lòng nhập đầy đủ các trường bắt buộc.');
          }
          return;
        }

        if (password.length < 8) {
          if (typeof window.notifyError === 'function') {
            window.notifyError('Mật khẩu phải có ít nhất 8 ký tự.');
          } else {
            window.alert('Mật khẩu phải có ít nhất 8 ký tự.');
          }
          return;
        }

        const payload = {
          role: 'student',
          email,
          email_school: makeSchoolEmail(svId),
          password,
          full_name,
          gender: val('sv-gioitinh') || undefined,
          id_number: val('sv-cccd') || undefined,
          class_id: val('sv-class-id') || undefined,
          student_status: val('sv-tinhtrang') || undefined,
          mobile_phone: val('sv-didong') || undefined,
          home_phone: val('sv-dienthoai') || undefined,
          address: val('sv-tinhthanh') || undefined,
          year: valNumInRange('sv-khoahoc', 1, 99),
          position: val('sv-chucvu') || undefined,
          education_type: val('sv-doituong') || undefined,
          join_date: valDate('sv-ngayvaodoan'),
        };

        try {
          await createUser(payload);
          if (typeof window.flashNotifySuccess === 'function') {
            window.flashNotifySuccess('Thêm người dùng thành công');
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
    }

    const formGV = document.getElementById('form-giang-vien');
    if (formGV) {
      formGV.addEventListener('submit', async (e) => {
        e.preventDefault();

        const gvId = val('gv-id');
        const full_name = val('gv-ten');
        const email = val('gv-email');
        const password = val('gv-password');

        if (!gvId || !full_name || !email || !password) {
          if (typeof window.notifyError === 'function') {
            window.notifyError('Vui lòng nhập đầy đủ các trường bắt buộc.');
          } else {
            window.alert('Vui lòng nhập đầy đủ các trường bắt buộc.');
          }
          return;
        }

        if (password.length < 8) {
          if (typeof window.notifyError === 'function') {
            window.notifyError('Mật khẩu phải có ít nhất 8 ký tự.');
          } else {
            window.alert('Mật khẩu phải có ít nhất 8 ký tự.');
          }
          return;
        }

        const payload = {
          role: 'advisor',
          email,
          email_school: makeSchoolEmail(gvId),
          password,
          full_name,
          managed_class_ids: (() => {
            const v = getSelectedValue(document.getElementById('gv-managed-class-id'));
            return v ? [v] : [];
          })(),
          gender: val('gv-gioitinh') || undefined,
          date_of_birth: valDate('gv-ngaysinh'),
          id_number: val('gv-cccd') || undefined,
          degree: val('gv-trinhdo') || undefined,
          mobile_phone: val('gv-dienthoai') || undefined,
          address: val('gv-diachi') || undefined,
          department: val('gv-khoa') || undefined,
          position: val('gv-chucvu') || undefined,
          join_date: valDate('gv-ngayvaotruong'),
        };

        try {
          await createUser(payload);
          if (typeof window.flashNotifySuccess === 'function') {
            window.flashNotifySuccess('Thêm người dùng thành công');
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
    }
  }

  document.addEventListener('DOMContentLoaded', initUserAddPage);
})();
