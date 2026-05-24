(function () {
  function getCredits(course) {
    const c = course && course.credits != null ? Number(course.credits) : NaN;
    return Number.isFinite(c) ? c : 0;
  }

  function getPrerequisites(course) {
    return Array.isArray(course && course.prerequisites) ? course.prerequisites : [];
  }

  function getRecommendationReason(course, fallback) {
    const r = course && course.recommendation_reason ? String(course.recommendation_reason) : '';
    return r || fallback || '';
  }

  async function loadSuggestions() {
    const tbody = document.querySelector('.table-container table tbody');
    if (!tbody) return;

    tbody.innerHTML = '';

    const addMessageRow = (message) => {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.textContent = message;
      tr.appendChild(td);
      tbody.appendChild(tr);
    };

    if (typeof apiRequest !== 'function') {
      addMessageRow('Thiếu apiRequest. Hãy đảm bảo ../js/api.js được load trước.');
      return;
    }

    try {
      const { response, data } = await apiRequest('/api/courses/recommendations', { method: 'GET' });

      if (!response || !response.ok) {
        const msg = (data && (data.message || data.error)) || `Không thể tải đề xuất (HTTP ${response ? response.status : 'unknown'})`;
        addMessageRow(msg);
        return;
      }

      const courses = data && data.data ? data.data : [];

      if (!Array.isArray(courses) || courses.length === 0) {
        addMessageRow('Không có môn học nào phù hợp để đề xuất.');
        return;
      }

      const totalCredits = courses.reduce((sum, c) => sum + getCredits(c), 0);
      const msgFromApi = data && data.message ? String(data.message) : '';
      const headerMsg = msgFromApi || `Đề xuất ${courses.length} môn (${totalCredits} tín chỉ).`;
      addMessageRow(headerMsg);

      courses.forEach((course, index) => {
        const tr = document.createElement('tr');

        const prerequisites = Array.isArray(course.prerequisites) ? course.prerequisites : [];
        const prereqText = prerequisites.length
          ? prerequisites
              .map((p) => {
                const code = p.course_code || p.courseCode || '';
                const name = p.course_name || p.courseName || '';
                return code && name ? `${code} (${name})` : code || name;
              })
              .filter(Boolean)
              .join(', ')
          : 'Không';

        const defaultReason = prerequisites.length ? 'Đủ điều kiện tiên quyết.' : 'Không có môn tiên quyết.';
        const reasonText = getRecommendationReason(course, defaultReason);

        const cells = [
          String(index + 1),
          course.course_code || '',
          course.course_name || '',
          course.credits !== undefined && course.credits !== null ? String(course.credits) : '',
          prereqText,
          reasonText,
        ];

        cells.forEach((text) => {
          const td = document.createElement('td');
          td.textContent = text;
          tr.appendChild(td);
        });

        tbody.appendChild(tr);
      });
    } catch (err) {
      addMessageRow(`Lỗi khi tải đề xuất: ${err && err.message ? err.message : String(err)}`);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof protectPage === 'function' && !protectPage('student')) return;
    loadSuggestions();
  });
})();
