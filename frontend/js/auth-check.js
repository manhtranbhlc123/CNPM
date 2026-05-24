// Authentication check for protected pages
// Add this script to any page that requires authentication

document.addEventListener('DOMContentLoaded', function() {
    // Check if user is authenticated
    if (!isAuthenticated()) {
        window.location.href = 'index.html';
        return;
    }
    
    // Optional: Load user info for display
    loadUserInfo();
});

async function loadUserInfo() {
    try {
        const profilePromise = window.__profileOncePromise
            ? window.__profileOncePromise
            : (window.__profileOncePromise = authAPI.getProfile().then(({ response, data }) => {
                const user =
                    data && data.data
                        ? (data.data.user ? data.data.user : data.data)
                        : null;
                window.__currentUser = user;
                return { response, data, user };
            }));

        const result = await profilePromise;
        const response = result && result.response ? result.response : null;
        const data = result && result.data ? result.data : null;

        const extractedUser =
            data && data.data
                ? (data.data.user ? data.data.user : data.data)
                : null;

        if (response && response.ok && data && data.success && extractedUser) {
            const user = extractedUser;
            
            // Update common elements if they exist
            const userNameElements = document.querySelectorAll('.user-name');
            const userIdElements = document.querySelectorAll('.user-id');
            const userRoleElements = document.querySelectorAll('.user-role');
            const dropdownHeaders = document.querySelectorAll('.dropdown-header p');
            
            // Update avatars
            const avatarElements = document.querySelectorAll('.avatar-placeholder, .profile-avatar, .user-avatar');
            avatarElements.forEach(avatar => {
                if (user.avatar && !avatar.querySelector('img')) {
                    const img = document.createElement('img');
                    img.src = user.avatar;
                    img.alt = user.full_name || 'Avatar';
                    img.style.width = '100%';
                    img.style.height = '100%';
                    img.style.borderRadius = '50%';
                    img.style.objectFit = 'cover';
                    avatar.innerHTML = '';
                    avatar.appendChild(img);
                }
            });

            userNameElements.forEach(el => {
                el.textContent = user.full_name || user.email.split('@')[0];
            });
            
            userIdElements.forEach(el => {
                const idValue = user.email_school ? user.email_school.split('@')[0] : (user.email ? user.email.split('@')[0] : user.user_id.substring(0, 6));
                el.textContent = idValue.toUpperCase();
            });
            
            userRoleElements.forEach(el => {
                const roleMap = {
                    'student': 'Sinh viên',
                    'advisor': 'Cố vấn học tập',
                    'admin': 'Quản trị viên'
                };
                el.textContent = roleMap[user.role] || user.role;
            });
            
            dropdownHeaders.forEach(el => {
                const name = user.full_name || user.email.split('@')[0];
                const id = user.email_school ? user.email_school.split('@')[0] : (user.email ? user.email.split('@')[0] : user.user_id.substring(0, 6));
                el.textContent = `${name}-${id.toUpperCase()}`;
            });
        }
    } catch (err) {
        console.error('Error loading user info:', err);
    }
}

