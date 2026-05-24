(function () {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  async function fetchCourses() {
    const { response, data } = await apiRequest('/api/courses', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải danh sách môn học (${response.status})`;
      throw new Error(msg);
    }
    return Array.isArray(data.data) ? data.data : [];
  }

  function renderRows(tbody, courses, { search } = {}) {
    const q = String(search || '').trim().toLowerCase();
    const filtered = q
      ? (courses || []).filter((c) => {
          const code = (c && c.course_code) || '';
          const name = (c && c.course_name) || '';
          return `${code} ${name}`.toLowerCase().includes(q);
        })
      : (courses || []);

    tbody.innerHTML = '';

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6">Không có dữ liệu</td></tr>';
      return;
    }

    filtered.forEach((course, idx) => {
      const tr = document.createElement('tr');
      const courseId = course && (course.course_id || course.id) ? String(course.course_id || course.id) : '';
      const code = (course && course.course_code) || '';
      const name = (course && course.course_name) || '';
      const credits = course && course.credits != null ? String(course.credits) : '';
      const dept = (course && course.department) || '';

      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${escapeHtml(code)}</td>
        <td>${escapeHtml(name)}</td>
        <td>${escapeHtml(credits)}</td>
        <td>${escapeHtml(dept)}</td>
        <td class="action-buttons">
          <button class="action-btn btn-edit" data-id="${escapeHtml(courseId)}" title="Sửa"><i class="fa-solid fa-pencil"></i></button>
          <button class="action-btn btn-delete" data-id="${escapeHtml(courseId)}" title="Xoá"><i class="fa-solid fa-trash"></i></button>
        </td>
      `.trim();

      tbody.appendChild(tr);
    });
  }

  async function initCourseListPage() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    const tbody = document.querySelector('table tbody');
    if (!tbody) return;

    const searchInput = document.querySelector('.search-bar input');

    let courses = [];
    try {
      courses = await fetchCourses();
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6">${escapeHtml(err && err.message ? err.message : String(err))}</td></tr>`;
      return;
    }

    const rerender = () => {
      renderRows(tbody, courses, { search: searchInput ? searchInput.value : '' });
    };

    rerender();

    if (searchInput) {
      let t;
      searchInput.addEventListener('input', () => {
        window.clearTimeout(t);
        t = window.setTimeout(rerender, 200);
      });
    }

    tbody.addEventListener('click', async (e) => {
      const editBtn = e.target && e.target.closest ? e.target.closest('.btn-edit') : null;
      if (editBtn) {
        const id = editBtn.getAttribute('data-id') || '';
        if (id) {
          window.location.href = `admin-course-edit.html?id=${encodeURIComponent(id)}`;
        }
        return;
      }

      const deleteBtn = e.target && e.target.closest ? e.target.closest('.btn-delete') : null;
      if (!deleteBtn) return;

      const id = deleteBtn.getAttribute('data-id') || '';
      if (!id) return;

      const ok = window.confirm('Bạn có chắc muốn xoá môn học này?');
      if (!ok) return;

      try {
        const { response, data } = await apiRequest(`/api/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!response.ok || !data || !data.success) {
          const msg = (data && (data.message || data.error)) || `Xoá thất bại (${response.status})`;
          throw new Error(msg);
        }

        courses = courses.filter((c) => String((c && (c.course_id || c.id)) || '') !== id);
        rerender();

        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess('Xoá môn học thành công');
        }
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

  document.addEventListener('DOMContentLoaded', initCourseListPage);
})();
