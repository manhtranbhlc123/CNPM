(function () {
  function setResult(message, type) {
    const tbody = document.getElementById('result-tbody');
    if (!tbody) return;
    const msg = message == null ? '' : String(message);
    const t = type || 'info';

    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    const td2 = document.createElement('td');

    td1.textContent = t.toUpperCase();
    td2.textContent = msg;

    tr.appendChild(td1);
    tr.appendChild(td2);

    tbody.innerHTML = '';
    tbody.appendChild(tr);
  }

  function notify(type, message) {
    if (type === 'success' && typeof window.notifySuccess === 'function') return window.notifySuccess(message);
    if (type === 'error' && typeof window.notifyError === 'function') return window.notifyError(message);
    if (typeof window.notifyInfo === 'function') return window.notifyInfo(message);
    window.alert(String(message || ''));
  }

  function normalizeSemesterInput(raw) {
    const v = raw == null ? '' : String(raw).trim();
    if (!v) return '';

    const compact = v.replace(/\s+/g, '');
    if (/^hk\d{1,2}$/i.test(compact)) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    const m = /^(20\d{2})[-./](\d{1,2})$/.exec(compact);
    if (!m) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    const year = Number(m[1]);
    const term = Number(m[2]);
    if (!Number.isFinite(year) || !Number.isFinite(term) || (term !== 1 && term !== 2)) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    return `${year}-${term}`;
  }

  async function importExcel() {
    const fileInput = document.getElementById('excel-file');
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;

    if (!file) {
      notify('error', 'Vui lòng chọn file Excel');
      return;
    }

    const form = new FormData();
    form.append('file', file);

    try {
      const { response, data } = await apiRequest('/api/admin/grades/import', {
        method: 'POST',
        body: form,
      });

      if (!response.ok || !data) {
        const msg = (data && (data.message || data.error)) || `Import thất bại (${response.status})`;
        throw new Error(msg);
      }

      const info = data && data.data ? data.data : null;
      const total = info && Number.isFinite(info.total) ? info.total : null;
      const okCount = info && Array.isArray(info.successful) ? info.successful.length : null;
      const failCount = info && Array.isArray(info.failed) ? info.failed.length : null;

      const summary = `Import xong. Total: ${total ?? '--'}, OK: ${okCount ?? '--'}, Fail: ${failCount ?? '--'}`;
      setResult(summary, failCount ? 'warning' : 'success');

      if (failCount && Array.isArray(info.failed) && info.failed.length) {
        const firstErr = info.failed[0];
        notify('error', `${summary}. Lỗi dòng ${firstErr.row}: ${firstErr.error}`);
      } else {
        notify('success', summary);
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      setResult(msg, 'error');
      notify('error', msg);
    }
  }

  async function exportExcel() {
    const studentCodeEl = document.getElementById('export-student-code');

    const studentCode = studentCodeEl ? String(studentCodeEl.value || '').trim().toUpperCase() : '';

    if (!studentCode) {
      notify('error', 'Vui lòng nhập mã sinh viên để export');
      return;
    }

    const url = `/api/admin/grades/export/student-code/${encodeURIComponent(studentCode)}`;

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
      const m = /filename="?([^";]+)"?/i.exec(cd);
      const filename = m && m[1] ? m[1] : 'grades.xlsx';

      const a = document.createElement('a');
      const objectUrl = window.URL.createObjectURL(blob);
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(objectUrl);

      setResult(`Đã tải file: ${filename}`, 'success');
      notify('success', `Export thành công: ${filename}`);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      setResult(msg, 'error');
      notify('error', msg);
    }
  }

  async function init() {
    if (typeof protectPage === 'function') {
      if (!protectPage('admin')) return;
    }

    const importBtn = document.getElementById('btn-import-excel');
    const exportBtn = document.getElementById('btn-export-excel');

    if (importBtn) importBtn.addEventListener('click', importExcel);
    if (exportBtn) exportBtn.addEventListener('click', exportExcel);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
