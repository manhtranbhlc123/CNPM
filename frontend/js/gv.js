(function () {
  function safeText(el, value) {
    if (!el) return;
    const v = value === null || value === undefined ? '' : String(value);
    el.textContent = v;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  async function loadAdvisorData() {
    if (typeof authAPI === 'undefined' || !authAPI.getProfile) {
      return;
    }

    try {
      const { response, data } = await authAPI.getProfile();

      if (!response || !response.ok || !data || !data.success) return;

      const user = data && data.data ? (data.data.user ? data.data.user : data.data) : null;
      if (!user) return;

      const fullName = user.full_name || '';
      const email = user.email || '';
      const emailSchool = user.email_school || '';
      const staffId = (emailSchool || email).split('@')[0] || '';

      safeText(document.getElementById('cvht-full-name'), fullName ? fullName.toUpperCase() : '');
      safeText(document.getElementById('cvht-full-name-2'), fullName ? fullName.toUpperCase() : '');
      safeText(document.getElementById('cvht-staff-id'), staffId ? staffId.toUpperCase() : '');
      safeText(document.getElementById('cvht-gender'), user.gender || '');
      safeText(document.getElementById('cvht-date-of-birth'), formatDate(user.date_of_birth));
      safeText(document.getElementById('cvht-id-number'), user.id_number || '');
      safeText(document.getElementById('cvht-degree'), user.degree || '');
      safeText(document.getElementById('cvht-department'), user.department || '');
      safeText(document.getElementById('cvht-position'), user.position || '');
      safeText(document.getElementById('cvht-join-date'), formatDate(user.join_date));
      safeText(document.getElementById('cvht-mobile-phone'), user.mobile_phone || '');
      safeText(document.getElementById('cvht-email-school'), emailSchool || '');
      safeText(document.getElementById('cvht-address'), user.address || '');
    } catch (err) {
      // ignore
    }
  }

  document.addEventListener('DOMContentLoaded', loadAdvisorData);
})();
