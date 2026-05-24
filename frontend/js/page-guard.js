function normalizeRole(role) {
  if (!role) return '';
  const r = String(role).toLowerCase();
  if (r === 'sv') return 'student';
  if (r === 'gv' || r === 'cvht' || r === 'teacher') return 'advisor';
  return r;
}

function getStoredRole() {
  const role = sessionStorage.getItem('userRole') || localStorage.getItem('userRole');
  return normalizeRole(role);
}

function logoutAndRedirect(loginPath = 'index.html') {
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('userEmail');
  sessionStorage.removeItem('userRole');
  localStorage.removeItem('authToken');
  localStorage.removeItem('userEmail');
  localStorage.removeItem('userRole');
  window.location.href = loginPath;
}

function initLogout(loginPath = 'index.html') {
  document.addEventListener(
    'click',
    (e) => {
      const logoutButton = e.target && e.target.closest
        ? e.target.closest('.logout-button')
        : null;
      if (!logoutButton) return;

      e.preventDefault();

      (async () => {
        try {
          if (typeof authAPI !== 'undefined' && authAPI.logout) {
            await authAPI.logout();
          }
        } catch (_) {
          // ignore
        } finally {
          logoutAndRedirect(loginPath);
        }
      })();
    },
    true
  );
}

function initDropdown() {
  const profileToggle = document.querySelector('.user-avatar');
  const dropdownMenu = document.querySelector('.profile-dropdown .dropdown-menu');
  if (!profileToggle || !dropdownMenu) return;

  profileToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    dropdownMenu.classList.toggle('show');
  });

  window.addEventListener('click', () => {
    if (dropdownMenu.classList.contains('show')) {
      dropdownMenu.classList.remove('show');
    }
  });
}

function removeNotificationWidgets() {
  try {
    document
      .querySelectorAll('.notification-icon-container, .notification-badge')
      .forEach((el) => el.remove());

    // Some pages use a standalone FontAwesome bell icon in the header
    document
      .querySelectorAll('i.fa-bell, i[class*="fa-bell"]')
      .forEach((el) => el.remove());

    // Remove help/question icons near logout
    document
      .querySelectorAll('i.fa-circle-question, i[class*="fa-circle-question"]')
      .forEach((el) => el.remove());

    // Many pages place standalone header icons as direct children of header-right
    // Keep profile dropdown, remove the extra icons beside it.
    document
      .querySelectorAll('header .header-right > i, header .header-right > a.header-icon-link')
      .forEach((el) => el.remove());
  } catch (_) {
    // ignore
  }
}

function requireRole(requiredRole, loginPath = 'index.html') {
  const required = normalizeRole(requiredRole);
  if (!required) return true;

  const role = getStoredRole();
  if (!role) {
    window.location.href = loginPath;
    return false;
  }

  if (role !== required) {
    window.location.href = loginPath;
    return false;
  }

  return true;
}

function protectPage(requiredRole, loginPath = 'index.html') {
  if (typeof requireAuth === 'function') {
    if (!requireAuth()) return false;
  } else {
    if (typeof getAuthToken === 'function') {
      if (!getAuthToken()) {
        window.location.href = loginPath;
        return false;
      }
    } else if (!sessionStorage.getItem('authToken') && !localStorage.getItem('authToken')) {
      window.location.href = loginPath;
      return false;
    }
  }

  if (!requireRole(requiredRole, loginPath)) return false;

  initDropdown();
  initLogout(loginPath);
  removeNotificationWidgets();

  if (typeof loadUserInfo === 'function') {
    loadUserInfo();
  }

  return true;
}
