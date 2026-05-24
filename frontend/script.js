// -------------------- index.html --------------------
const officeBtn = document.querySelector('.btn.office');
if (officeBtn) {
  officeBtn.addEventListener('click', () => {
    if (typeof window.notifyInfo === 'function') {
      window.notifyInfo('Chức năng đăng nhập Office hiện chưa được hỗ trợ trên bản này. Vui lòng đăng nhập bằng form chính.');
    } else {
      alert('Chức năng đăng nhập Office hiện chưa được hỗ trợ trên bản này. Vui lòng đăng nhập bằng form chính.');
    }
  });
}

function normalizeRole(role) {
  if (!role) return '';
  const r = String(role).toLowerCase();
  if (r === 'sv') return 'student';
  if (r === 'gv' || r === 'cvht' || r === 'teacher' || r === 'lecturer') return 'advisor';
  return r;
}

function getRedirectByRole(role) {
  const r = normalizeRole(role);
  if (r === 'admin') return 'admin-dashboard.html';
  if (r === 'advisor') return 'infor-cvht.html';
  return 'infor.html';
}

// Handle standard login form and send to backend (attach after DOM ready)
document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.querySelector('.login-box form');
  if (!loginForm) return;

  // If already logged in, redirect to infor
  if (sessionStorage.getItem('authToken')) {
    (async () => {
      try {
        const { response, data } = await authAPI.getProfile();
        if (response && response.ok && data && data.success && data.data && data.data.user) {
          window.location.href = getRedirectByRole(sessionStorage.getItem('userRole'));
        } else {
          sessionStorage.removeItem('authToken');
          sessionStorage.removeItem('userEmail');
          sessionStorage.removeItem('userRole');
          localStorage.removeItem('authToken');
          localStorage.removeItem('userEmail');
          localStorage.removeItem('userRole');
        }
      } catch (_) {
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('userEmail');
        sessionStorage.removeItem('userRole');
        localStorage.removeItem('authToken');
        localStorage.removeItem('userEmail');
        localStorage.removeItem('userRole');
      }
    })();
    return;
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const email = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';

    if (!email || !password) {
      alert('Vui lòng nhập email và mật khẩu');
      return;
    }

    try {
      const { response, data } = await authAPI.login(email, password);
      
      if (response.status === 401) {
        alert('Email hoặc mật khẩu không đúng. Vui lòng thử lại.');
        return;
      }
      
      if (response.ok && data && data.success) {
        const token =
          (data.data && (data.data.token || data.data.accessToken)) || null;
        if (token) {
          sessionStorage.setItem('authToken', token);
          localStorage.setItem('authToken', token);
        }
        // Store user info
        if (data.data && data.data.user) {
          sessionStorage.setItem('userEmail', data.data.user.email);
          sessionStorage.setItem('userRole', data.data.user.role || 'student');
          localStorage.setItem('userEmail', data.data.user.email);
          localStorage.setItem('userRole', data.data.user.role || 'student');
        }
        // Redirect to main page
        window.location.href = getRedirectByRole(sessionStorage.getItem('userRole'));
      } else {
        const msg =
          (data && (data.message || data.error)) ||
          (data && data.errors && Array.isArray(data.errors) ? data.errors.join('\n') : '') ||
          '';
        const statusText = response ? `${response.status}` : 'unknown';
        alert(msg ? `Đăng nhập thất bại (status ${statusText}): ${msg}` : `Đăng nhập thất bại (status ${statusText})`);
      }
    } catch (err) {
      console.error('Login error', err);
      alert('Không thể kết nối tới server. Vui lòng kiểm tra backend đang chạy.');
    }
  });
});

// -------------------- office-login.html --------------------
document.addEventListener('DOMContentLoaded', () => {
  const path = (window.location && window.location.pathname) || '';
  if (!/(^|\/)office-login\.html$/i.test(path)) return;

  const loginForm = document.querySelector('.login-box form');
  const nextBtn = document.querySelector('.next-btn');
  
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const emailInput = document.querySelector('input[type="text"]');
      const email = emailInput ? emailInput.value.trim() : '';
      
      if (!email) {
        alert('Vui lòng nhập email!');
        return;
      }
      
      sessionStorage.setItem('officeEmail', email);
      window.location.href = 'office-password.html';
    });
  }

  // Handle forgot password link
  const forgotLink = document.querySelector('.forgot-link');
  if (forgotLink) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      const emailInput = document.querySelector('input[type="text"]');
      const email = emailInput ? emailInput.value.trim() : '';
      if (email) {
        handleForgotPassword(email);
      } else {
        alert('Vui lòng nhập email trước!');
      }
    });
  }
});

// -------------------- office-password.html --------------------
document.addEventListener('DOMContentLoaded', () => {
  const path = (window.location && window.location.pathname) || '';
  if (!/(^|\/)office-password\.html$/i.test(path)) return;

  const signInBtn = document.querySelector('.sign-in-btn');
  const passwordForm = document.querySelector('.login-box form');
  
  if (passwordForm) {
    passwordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = sessionStorage.getItem('officeEmail');
      const passwordInput = document.querySelector('input[type="password"]');
      const password = passwordInput ? passwordInput.value : '';

      if (!email || !password) {
        alert('Vui lòng nhập đầy đủ thông tin!');
        return;
      }

      try {
        const { response, data } = await authAPI.login(email, password);
        
        if (response.status === 401) {
          alert('Email hoặc mật khẩu không đúng. Vui lòng thử lại.');
          return;
        }
        
        if (response.ok && data && data.success) {
          const token =
            (data.data && (data.data.token || data.data.accessToken)) || null;
          if (token) {
            sessionStorage.setItem('authToken', token);
            localStorage.setItem('authToken', token);
          }
          if (data.data && data.data.user) {
            sessionStorage.setItem('userEmail', data.data.user.email);
            sessionStorage.setItem('userRole', data.data.user.role || 'student');
            localStorage.setItem('userEmail', data.data.user.email);
            localStorage.setItem('userRole', data.data.user.role || 'student');
          }
          // Clear session storage
          sessionStorage.removeItem('officeEmail');
          sessionStorage.removeItem('officePassword');
          window.location.href = getRedirectByRole(sessionStorage.getItem('userRole'));
        } else {
          const msg = (data && (data.message || data.error)) || 'Đăng nhập thất bại';
          alert(msg);
        }
      } catch (err) {
        console.error('Login error', err);
        alert('Không thể kết nối tới server. Vui lòng kiểm tra backend đang chạy.');
      }
    });
  }

  // Handle forgot password link
  const forgotLink = document.querySelector('.forgot-link');
  if (forgotLink) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      const email = sessionStorage.getItem('officeEmail');
      if (email) {
        // Redirect to forgot password page or show modal
        handleForgotPassword(email);
      } else {
        alert('Vui lòng nhập email trước!');
      }
    });
  }
});

// Hiển thị email trên trang password
const emailSpan = document.querySelector('.user-email span');
if (emailSpan) {
  const savedEmail = sessionStorage.getItem('officeEmail') || 'user@example.com';
  emailSpan.textContent = savedEmail;
}

// Quay lại trang login khi bấm nút ←
const backArrow = document.querySelector('.back-arrow');
if (backArrow) {
  backArrow.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = 'office-login.html';
  });
}

// -------------------- office-stay-signed.html --------------------
const yesBtn = document.querySelector('.btn.yes');
const noBtn = document.querySelector('.btn.no');
if (yesBtn) {
  yesBtn.addEventListener('click', () => {
    alert(`Đăng nhập thành công!\nEmail: ${sessionStorage.getItem('officeEmail')}\nPassword: ${sessionStorage.getItem('officePassword')}`);
    // Xóa dữ liệu tạm sau khi login
    // sessionStorage.removeItem('officePassword');
    // sessionStorage.removeItem('officeEmail');
    localStorage.setItem("loggedIn", "true");
    localStorage.setItem("studentName", "Lưu Bá Quang");
    localStorage.setItem("studentId", "A46958");
    window.location.href = 'infor.html';
  });
}
if (noBtn) {
  noBtn.addEventListener('click', () => {
    sessionStorage.removeItem('officePassword');
    sessionStorage.removeItem('officeEmail');
    window.location.href = 'index.html';
  });
}

// Hiển thị email trên stay-signed
const emailP = document.querySelector('.email');
if (emailP) {
  const savedEmail = sessionStorage.getItem('officeEmail') || 'user@example.com';
  emailP.textContent = savedEmail;
}

// -------------------- Logout functionality --------------------
async function handleLogout() {
  try {
    // Call logout API
    await authAPI.logout();
  } catch (err) {
    console.error('Logout error:', err);
  } finally {
    // Clear all stored data
    localStorage.removeItem('authToken');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userRole');
    sessionStorage.clear();
    // Redirect to login page
    window.location.href = 'index.html';
  }
}

// -------------------- Forgot Password functionality --------------------
async function handleForgotPassword(email) {
  if (!email) {
    email = prompt('Vui lòng nhập email của bạn:');
    if (!email) return;
  }

  try {
    const { response, data } = await authAPI.forgotPassword(email);
    if (response.ok && data && data.success) {
      alert('Mã OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư.');
      // Show reset password form
      showResetPasswordForm(email);
    } else {
      const msg = (data && (data.message || data.error)) || 'Không thể gửi mã OTP';
      alert(msg);
    }
  } catch (err) {
    console.error('Forgot password error:', err);
    alert('Không thể kết nối tới server. Vui lòng thử lại sau.');
  }
}

function showResetPasswordForm(email) {
  const otpCode = prompt('Nhập mã OTP đã được gửi đến email của bạn:');
  if (!otpCode) return;

  const newPassword = prompt('Nhập mật khẩu mới:');
  if (!newPassword) return;

  const confirmPassword = prompt('Xác nhận mật khẩu mới:');
  if (newPassword !== confirmPassword) {
    alert('Mật khẩu xác nhận không khớp!');
    return;
  }

  handleResetPassword(email, otpCode, newPassword);
}

async function handleResetPassword(email, otpCode, newPassword) {
  try {
    const { response, data } = await authAPI.resetPassword(email, otpCode, newPassword);
    if (response.ok && data && data.success) {
      alert('Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.');
      window.location.href = 'index.html';
    } else {
      const msg = (data && (data.message || data.error)) || 'Đặt lại mật khẩu thất bại';
      alert(msg);
    }
  } catch (err) {
    console.error('Reset password error:', err);
    alert('Không thể kết nối tới server. Vui lòng thử lại sau.');
  }
}

// -------------------- Profile dropdown toggle (admin avatar) --------------------
document.addEventListener('DOMContentLoaded', () => {
  // support multiple profile-dropdowns on the page
  const profileDropdowns = document.querySelectorAll('.profile-dropdown');
  profileDropdowns.forEach(drop => {
    const avatar = drop.querySelector('.user-avatar');
    const menu = drop.querySelector('.dropdown-menu');
    if (!avatar || !menu) return;

    // toggle on avatar click
    avatar.addEventListener('click', (e) => {
      e.stopPropagation();
      // close other open dropdowns
      document.querySelectorAll('.profile-dropdown .dropdown-menu.show').forEach(m => {
        if (m !== menu) m.classList.remove('show');
      });
      menu.classList.toggle('show');
    });

    // close when clicking inside menu links should not propagate
    menu.addEventListener('click', (e) => { e.stopPropagation(); });
  });

  // close all dropdowns when clicking outside
  document.addEventListener('click', () => {
    document.querySelectorAll('.profile-dropdown .dropdown-menu.show').forEach(m => m.classList.remove('show'));
  });

  // close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.profile-dropdown .dropdown-menu.show').forEach(m => m.classList.remove('show'));
    }
  });

  // Handle logout buttons
  const logoutButtons = document.querySelectorAll('.logout-button');
  logoutButtons.forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      await handleLogout();
    });
  });
});
