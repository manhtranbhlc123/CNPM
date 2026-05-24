(function () {
  function normalizeRole(role) {
    if (!role) return '';
    const r = String(role).toLowerCase();
    if (r === 'sv') return 'student';
    if (r === 'gv' || r === 'cvht' || r === 'teacher' || r === 'lecturer') return 'advisor';
    return r;
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = value;
  }

  async function fetchAllUsers() {
    const { response, data } = await apiRequest('/api/users?limit=50&page=1', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải danh sách người dùng (${response.status})`;
      throw new Error(msg);
    }
    return Array.isArray(data.data) ? data.data : [];
  }

  async function fetchAllCourses() {
    const { response, data } = await apiRequest('/api/courses', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải danh sách môn học (${response.status})`;
      throw new Error(msg);
    }
    return Array.isArray(data.data) ? data.data : [];
  }

  async function fetchCreatedUsersDaily() {
    const { response, data } = await apiRequest('/api/users/stats/created-daily', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || `Không thể tải thống kê người dùng (${response.status})`;
      throw new Error(msg);
    }
    return data && data.data ? data.data : null;
  }

  function renderDailyUsersChart(payload) {
    const barsEl = document.getElementById('daily-users-bars');
    const labelsEl = document.getElementById('daily-users-labels');
    const totalEl = document.getElementById('daily-users-total');
    if (!barsEl || !labelsEl || !totalEl) return;

    const labels = payload && Array.isArray(payload.labels) ? payload.labels : [];
    const counts = payload && Array.isArray(payload.counts) ? payload.counts : [];
    const safeCounts = labels.map((_, i) => (Number.isFinite(Number(counts[i])) ? Number(counts[i]) : 0));
    const max = Math.max(1, ...safeCounts);
    const total = safeCounts.reduce((a, b) => a + b, 0);

    totalEl.textContent = String(total);
    barsEl.innerHTML = '';
    labelsEl.innerHTML = '';

    labels.forEach((lb, i) => {
      const v = safeCounts[i] || 0;
      const h = Math.round((v / max) * 86) + 6;

      const bar = document.createElement('div');
      bar.className = 'mini-bar';
      bar.style.height = `${h}px`;
      bar.title = `${lb}: ${v}`;
      barsEl.appendChild(bar);

      const l = document.createElement('div');
      l.textContent = String(lb);
      labelsEl.appendChild(l);
    });
  }

  async function loadDashboardStats() {
    const studentsEl = document.getElementById('total-students');
    const advisorsEl = document.getElementById('total-advisors');
    const coursesEl = document.getElementById('total-courses');

    if (!studentsEl && !advisorsEl && !coursesEl) return;

    try {
      const [users, courses] = await Promise.all([
        fetchAllUsers(),
        fetchAllCourses(),
      ]);

      const studentCount = (users || []).filter((u) => normalizeRole(u && u.role) === 'student').length;
      const advisorCount = (users || []).filter((u) => normalizeRole(u && u.role) === 'advisor').length;
      const courseCount = (courses || []).length;

      setText('total-students', String(studentCount));
      setText('total-advisors', String(advisorCount));
      setText('total-courses', String(courseCount));
    } catch (_) {
      setText('total-students', '--');
      setText('total-advisors', '--');
      setText('total-courses', '--');
    }
  }

  async function initAdminDashboard() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    await loadDashboardStats();

    try {
      const daily = await fetchCreatedUsersDaily();
      renderDailyUsersChart(daily);
    } catch (_) {
      renderDailyUsersChart({ labels: ['--', '--', '--', '--', '--', '--', '--'], counts: [0, 0, 0, 0, 0, 0, 0] });
    }
  }

  document.addEventListener('DOMContentLoaded', initAdminDashboard);
})();
