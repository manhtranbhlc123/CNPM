(function () {
  function normalizeRole(role) {
    if (!role) return '';
    const r = String(role).toLowerCase();
    if (r === 'sv') return 'student';
    if (r === 'gv' || r === 'cvht' || r === 'teacher' || r === 'lecturer') return 'advisor';
    return r;
  }

  function getRoleLabel(role) {
    const r = normalizeRole(role);
    if (r === 'admin') return 'Quản trị viên';
    if (r === 'advisor') return 'Cố vấn học tập';
    return 'Sinh viên';
  }

  function getRoleBadgeClass(role) {
    const r = normalizeRole(role);
    if (r === 'admin') return 'role-admin';
    if (r === 'advisor') return 'role-cvht';
    return 'role-sv';
  }

  function getUserCode(user) {
    const email = (user && user.email) || '';
    const emailSchool = (user && user.email_school) || '';
    const code = (emailSchool || email).split('@')[0] || '';
    return code.toUpperCase();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getCurrentUserId() {
    const u = typeof window !== 'undefined' ? window.__currentUser : null;
    const id = u && (u.id || u.user_id) ? String(u.id || u.user_id) : '';
    return id;
  }

  function renderTableRows(tbody, users, { currentUserId } = {}) {
    tbody.innerHTML = '';

    (users || []).forEach((user, idx) => {
      const tr = document.createElement('tr');

      const userId = user && (user.id || user.user_id) ? String(user.id || user.user_id) : '';
      const code = getUserCode(user);
      const fullName = user && user.full_name ? user.full_name : '';
      const email = user && user.email ? user.email : '';
      const role = user && user.role ? user.role : '';
      const normalizedRole = normalizeRole(role);

      const isSelf = currentUserId && userId && String(currentUserId) === String(userId);

      const exportBtnHtml = normalizedRole === 'student'
        ? `<button class="action-btn btn-export-grades" data-id="${escapeHtml(userId)}" title="Export điểm"><i class="fa-solid fa-file-export"></i></button>`
        : '';

      const editBtnHtml = isSelf
        ? ''
        : `<button class="action-btn btn-edit" data-id="${escapeHtml(userId)}" data-role="${escapeHtml(normalizedRole)}" title="Sửa"><i class="fa-solid fa-pencil"></i></button>`;

      const deleteBtnHtml = isSelf
        ? ''
        : `<button class="action-btn btn-delete" data-id="${escapeHtml(userId)}" data-role="${escapeHtml(normalizedRole)}" title="Xoá"><i class="fa-solid fa-trash"></i></button>`;

      const selfPlaceholderHtml = isSelf
        ? `<span class="action-placeholder" title="Bạn không thể thao tác với tài khoản của chính mình"><i class="fa-solid fa-lock"></i></span>`
        : '';

      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${escapeHtml(code)}</td>
        <td>${escapeHtml(fullName)}</td>
        <td>${escapeHtml(email)}</td>
        <td><span class="role-badge ${getRoleBadgeClass(role)}">${escapeHtml(getRoleLabel(role))}</span></td>
        <td class="action-buttons">
          ${exportBtnHtml}
          ${editBtnHtml}
          ${deleteBtnHtml}
          ${selfPlaceholderHtml}
        </td>
      `.trim();

      tbody.appendChild(tr);
    });
  }

  async function fetchUsers({ role, search } = {}) {
    const params = new URLSearchParams();
    params.set('limit', '50');
    params.set('page', '1');

    const normalizedRole = normalizeRole(role);
    if (normalizedRole && normalizedRole !== 'all') {
      params.set('role', normalizedRole);
    }

    if (search && String(search).trim().length >= 2) {
      params.set('search', String(search).trim());
    }

    const endpoint = `/api/users?${params.toString()}`;
    const { response, data } = await apiRequest(endpoint, { method: 'GET' });

    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải danh sách người dùng (${response.status})`;
      throw new Error(msg);
    }

    return data.data || [];
  }

  async function initUserListPage() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    const tbody = document.querySelector('table tbody');
    if (!tbody) return;

    const roleFilter = document.getElementById('role-filter');
    const searchInput = document.querySelector('.search-bar input');

    let currentUsers = [];

    const load = async () => {
      const roleValue = roleFilter ? roleFilter.value : 'all';
      const role = roleValue === 'sv'
        ? 'student'
        : roleValue === 'cvht'
          ? 'advisor'
          : roleValue === 'admin'
            ? 'admin'
            : 'all';
      const search = searchInput ? searchInput.value : '';

      try {
        const users = await fetchUsers({ role, search });
        currentUsers = Array.isArray(users) ? users : [];
        renderTableRows(tbody, currentUsers, { currentUserId: getCurrentUserId() });
      } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6">${escapeHtml(err && err.message ? err.message : String(err))}</td></tr>`;
      }
    };

    await load();

    if (roleFilter) {
      roleFilter.addEventListener('change', () => {
        load();
      });
    }

    if (searchInput) {
      let t;
      searchInput.addEventListener('input', () => {
        window.clearTimeout(t);
        t = window.setTimeout(() => {
          load();
        }, 300);
      });
    }

    tbody.addEventListener('click', async (e) => {
      const exportBtn = e.target && e.target.closest ? e.target.closest('.btn-export-grades') : null;
      if (exportBtn) {
        const id = exportBtn.getAttribute('data-id') || '';
        if (!id) return;

        const semester = window.prompt('Nhập học kỳ muốn export (bỏ trống để export tất cả):', '');
        const qs = semester && String(semester).trim() ? `?semester=${encodeURIComponent(String(semester).trim())}` : '';
        const url = `/api/admin/grades/export/student/${encodeURIComponent(id)}${qs}`;

        try {
          const token = typeof getAuthToken === 'function' ? getAuthToken() : null;
          const response = await fetch(`${API_BASE}${url}`, {
            method: 'GET',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });

          if (!response.ok) {
            let text = '';
            try {
              text = await response.text();
            } catch (_) {
              text = '';
            }
            throw new Error(text || `Export thất bại (${response.status})`);
          }

          const blob = await response.blob();
          const cd = response.headers.get('content-disposition') || '';
          const m = /filename=\"?([^\";]+)\"?/i.exec(cd);
          const filename = m && m[1] ? m[1] : 'grades.xlsx';

          const a = document.createElement('a');
          const objectUrl = window.URL.createObjectURL(blob);
          a.href = objectUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(objectUrl);

          if (typeof window.notifySuccess === 'function') {
            window.notifySuccess(`Export thành công: ${filename}`);
          }
        } catch (err) {
          const msg = err && err.message ? err.message : String(err);
          if (typeof window.notifyError === 'function') {
            window.notifyError(msg);
          } else {
            window.alert(msg);
          }
        }

        return;
      }

      const editBtn = e.target && e.target.closest ? e.target.closest('.btn-edit') : null;
      if (editBtn) {
        const id = editBtn.getAttribute('data-id') || '';
        const role = editBtn.getAttribute('data-role') || '';
        if (!id) return;

        if (getCurrentUserId() && String(getCurrentUserId()) === String(id)) {
          if (typeof window.notifyError === 'function') {
            window.notifyError('Quản trị viên không thể chỉnh sửa thông tin của chính mình.');
          } else {
            window.alert('Quản trị viên không thể chỉnh sửa thông tin của chính mình.');
          }
          return;
        }

        if (role === 'advisor') {
          window.location.href = `admin-user-edit-CVHT.html?id=${encodeURIComponent(id)}`;
        } else {
          window.location.href = `admin-user-edit-SV.html?id=${encodeURIComponent(id)}`;
        }
        return;
      }

      const delBtn = e.target && e.target.closest ? e.target.closest('.btn-delete') : null;
      if (!delBtn) return;

      const id = delBtn.getAttribute('data-id') || '';
      if (!id) return;

      if (getCurrentUserId() && String(getCurrentUserId()) === String(id)) {
        if (typeof window.notifyError === 'function') {
          window.notifyError('Quản trị viên không thể xoá chính mình.');
        } else {
          window.alert('Quản trị viên không thể xoá chính mình.');
        }
        return;
      }

      const ok = window.confirm('Bạn có chắc muốn xoá người dùng này?');
      if (!ok) return;

      try {
        const { response, data } = await apiRequest(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!response.ok || !data || !data.success) {
          const msg = (data && (data.message || data.error)) || `Xoá thất bại (${response.status})`;
          throw new Error(msg);
        }

        currentUsers = currentUsers.filter((u) => String((u && (u.id || u.user_id)) || '') !== id);
        renderTableRows(tbody, currentUsers, { currentUserId: getCurrentUserId() });

        if (typeof window.notifySuccess === 'function') {
          window.notifySuccess('Xoá người dùng thành công');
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

  document.addEventListener('DOMContentLoaded', initUserListPage);
})();
