(function () {
  function $(sel) {
    return document.querySelector(sel);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function parseMessageContent(raw) {
    const text = String(raw || '');
    const prefix = '__IMAGE__:';
    if (!text.startsWith(prefix)) {
      return { imageUrl: '', caption: text };
    }
    const rest = text.slice(prefix.length);
    const idx = rest.indexOf('\n');
    if (idx === -1) {
      return { imageUrl: rest.trim(), caption: '' };
    }
    return { imageUrl: rest.slice(0, idx).trim(), caption: rest.slice(idx + 1) };
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    const a = parts[0][0] || '';
    const b = parts.length > 1 ? (parts[parts.length - 1][0] || '') : '';
    return (a + b).toUpperCase();
  }

  function userCode(user) {
    const emailSchool = user && user.email_school ? String(user.email_school) : '';
    const email = user && user.email ? String(user.email) : '';
    const raw = (emailSchool || email).trim();
    if (!raw) return '';
    return (raw.split('@')[0] || '').toUpperCase();
  }

  function renderMe(me) {
    const name = me && me.full_name ? String(me.full_name) : '';
    const code = userCode(me);

    const elName = document.getElementById('cvht-name');
    const elCode = document.getElementById('cvht-code');
    const elRole = document.getElementById('cvht-role');
    const elDropdownTitle = document.getElementById('cvht-dropdown-title');

    if (elName) elName.textContent = name || '-';
    if (elCode) elCode.textContent = code || '-';
    if (elRole) elRole.textContent = 'Cố vấn học tập';

    if (elDropdownTitle) {
      const title = name && code ? `${name} - ${code}` : (name || code || '-');
      elDropdownTitle.textContent = title;
    }
  }

  async function getMe() {
    const { response, data } = await authAPI.getProfile();
    if (!response.ok || !data || !data.success) {
      throw new Error((data && (data.message || data.error)) || 'Không thể lấy thông tin người dùng');
    }
    return data.data;
  }

  async function fetchConversations() {
    const { response, data } = await apiRequest('/api/chat/conversations', { method: 'GET' });
    if (!response.ok || !data || !data.success) {
      throw new Error((data && (data.message || data.error)) || 'Không thể tải danh sách chat');
    }
    return Array.isArray(data.data) ? data.data : [];
  }

  async function fetchHistory(otherUserId) {
    const { response, data } = await apiRequest(`/api/chat/history/${encodeURIComponent(otherUserId)}`, {
      method: 'GET',
    });
    if (!response.ok || !data || !data.success) {
      throw new Error((data && (data.message || data.error)) || 'Không thể tải lịch sử chat');
    }
    return Array.isArray(data.data) ? data.data : [];
  }

  async function sendMessage(receiverId, content) {
    const { response, data } = await apiRequest('/api/chat/send', {
      method: 'POST',
      body: JSON.stringify({ receiverId, content }),
    });
    if (!response.ok || !data || !data.success) {
      const msg = (data && (data.message || data.error)) || '';
      const status = response ? response.status : 0;
      throw new Error(msg ? `Gửi tin nhắn thất bại (${status}): ${msg}` : `Gửi tin nhắn thất bại (${status})`);
    }
    return data.data;
  }

  function renderContactList(convs, activeUserId) {
    const list = $('.contact-list');
    if (!list) return;

    list.innerHTML = '';
    if (!convs.length) {
      list.innerHTML = '<div class="contact-item"><div class="contact-info"><p class="name">Chưa có sinh viên để chat</p></div></div>';
      return;
    }

    convs.forEach((c) => {
      const item = document.createElement('div');
      item.className = 'contact-item' + (String(c.userId) === String(activeUserId) ? ' active' : '');
      item.dataset.userId = c.userId;

      const avatar = document.createElement('div');
      avatar.className = 'contact-avatar';
      avatar.textContent = initials(c.fullName);

      const info = document.createElement('div');
      info.className = 'contact-info';

      const name = document.createElement('p');
      name.className = 'name';
      name.textContent = c.fullName || 'Sinh viên';
      info.appendChild(name);

      if (c.lastMessage && c.lastMessage.content) {
        const preview = document.createElement('p');
        preview.className = 'preview';
        preview.textContent = c.lastMessage.content;
        info.appendChild(preview);
      }

      item.appendChild(avatar);
      item.appendChild(info);
      list.appendChild(item);
    });
  }

  function renderHeader(activeConversation) {
    const header = $('.chat-header p');
    if (!header) return;
    if (!activeConversation) {
      header.textContent = 'Chưa chọn hội thoại';
      return;
    }
    header.innerHTML = `Đang chat với <strong>${escapeHtml(activeConversation.fullName || 'Sinh viên')}</strong>`;
  }

  function renderMessages(messages, myId) {
    const container = $('#chat-messages');
    if (!container) return;

    container.innerHTML = '';

    messages.forEach((m) => {
      const isMine = String(m.sender_id) === String(myId);
      const wrap = document.createElement('div');
      wrap.className = 'message ' + (isMine ? 'sent' : 'received');

      if (!isMine) {
        const a = document.createElement('div');
        a.className = 'message-avatar';
        a.textContent = initials(m.sender && m.sender.full_name ? m.sender.full_name : '');
        wrap.appendChild(a);
      }

      const content = document.createElement('div');
      content.className = 'message-content';
      const parsed = parseMessageContent(m.content);
      let html = '';
      if (parsed.caption) {
        html += `<p>${escapeHtml(parsed.caption)}</p>`;
      }
      if (parsed.imageUrl) {
        html += `<img class="chat-image" src="${escapeHtml(parsed.imageUrl)}" alt="image" />`;
      }
      if (!html) {
        html = `<p></p>`;
      }
      content.innerHTML = html;
      wrap.appendChild(content);

      if (isMine) {
        const a = document.createElement('div');
        a.className = 'message-avatar self';
        a.textContent = 'GV';
        wrap.appendChild(a);
      }

      container.appendChild(wrap);
    });

    container.scrollTop = container.scrollHeight;
  }

  function ensureImageLightbox() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('image-lightbox');
    if (el) return el;

    el = document.createElement('div');
    el.id = 'image-lightbox';
    el.className = 'image-lightbox';
    el.innerHTML = '<button class="close" type="button" aria-label="close">&times;</button><img alt="image" />';
    document.body.appendChild(el);

    const closeBtn = el.querySelector('.close');
    if (closeBtn) closeBtn.addEventListener('click', () => hideImageLightbox());

    el.addEventListener('click', (e) => {
      if (e.target === el) hideImageLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideImageLightbox();
    });

    return el;
  }

  function showImageLightbox(src) {
    const el = ensureImageLightbox();
    if (!el) return;
    const img = el.querySelector('img');
    if (img) img.src = src || '';
    el.classList.add('show');
  }

  function hideImageLightbox() {
    const el = document.getElementById('image-lightbox');
    if (!el) return;
    el.classList.remove('show');
    const img = el.querySelector('img');
    if (img) img.src = '';
  }

  function bindContactClick(onSelect) {
    const list = $('.contact-list');
    if (!list) return;
    list.addEventListener('click', (e) => {
      const item = e.target && e.target.closest ? e.target.closest('.contact-item') : null;
      if (!item || !item.dataset.userId) return;
      onSelect(item.dataset.userId);
    });
  }

  async function init() {
    if (typeof protectPage === 'function') {
      if (!protectPage('advisor')) return;
    }

    const me = await getMe();
    renderMe(me);
    const myId = me && (me.id || me.user_id);

    let activeUserId = null;
    let conversations = [];
    let refreshTimer = null;

    async function loadConversations() {
      conversations = await fetchConversations();
      if (!activeUserId && conversations.length) activeUserId = conversations[0].userId;
      renderContactList(conversations, activeUserId);
      renderHeader(conversations.find((c) => String(c.userId) === String(activeUserId)) || null);
    }

    async function loadHistory() {
      if (!activeUserId) {
        renderMessages([], myId);
        return;
      }
      const msgs = await fetchHistory(activeUserId);
      renderMessages(msgs, myId);
    }

    async function selectConversation(userId) {
      activeUserId = userId;
      renderContactList(conversations, activeUserId);
      renderHeader(conversations.find((c) => String(c.userId) === String(activeUserId)) || null);
      await loadHistory();
    }

    bindContactClick((userId) => {
      selectConversation(userId).catch((err) => window.alert(err && err.message ? err.message : String(err)));
    });

    const messageArea = document.getElementById('chat-messages');
    if (messageArea) {
      messageArea.addEventListener('click', (e) => {
        const img = e.target && e.target.closest ? e.target.closest('img.chat-image') : null;
        if (!img) return;
        const src = img.getAttribute('src') || '';
        if (!src) return;
        showImageLightbox(src);
      });
    }

    const sendBtn = $('#send-button');
    const input = $('#message-input');

    const attachBtn = document.getElementById('chat-attach-btn');
    const fileInput = document.getElementById('chat-image-input');
    const preview = document.getElementById('chat-attachment-preview');
    const previewImg = document.getElementById('chat-attachment-preview-img');
    const removeBtn = document.getElementById('chat-attachment-remove');

    let attachedDataUrl = '';

    function setSendStatus(text, isError) {
      const area = document.querySelector('.chat-input-area');
      if (!area) return;
      let el = document.getElementById('chat-send-status');
      if (!el) {
        el = document.createElement('span');
        el.id = 'chat-send-status';
        el.className = 'send-status';
        area.appendChild(el);
      }
      el.textContent = text || '';
      if (isError) el.classList.add('error');
      else el.classList.remove('error');
      if (!text) return;
      window.setTimeout(() => {
        const cur = document.getElementById('chat-send-status');
        if (cur && cur.textContent === text) cur.textContent = '';
      }, 2000);
    }

    function clearAttachment() {
      attachedDataUrl = '';
      if (fileInput) fileInput.value = '';
      if (preview) preview.style.display = 'none';
      if (previewImg) previewImg.src = '';
    }

    if (attachBtn && fileInput) {
      attachBtn.addEventListener('click', () => fileInput.click());
    }

    if (removeBtn) {
      removeBtn.addEventListener('click', () => clearAttachment());
    }

    if (fileInput) {
      fileInput.addEventListener('change', () => {
        const f = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
        if (!f) {
          clearAttachment();
          return;
        }
        if (!/^image\//i.test(f.type || '')) {
          clearAttachment();
          window.alert('Chỉ hỗ trợ file ảnh');
          return;
        }
        const maxBytes = 2 * 1024 * 1024;
        if (f.size > maxBytes) {
          clearAttachment();
          window.alert('Ảnh quá lớn (tối đa 2MB)');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          attachedDataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (previewImg) previewImg.src = attachedDataUrl;
          if (preview) preview.style.display = attachedDataUrl ? 'inline-flex' : 'none';
        };
        reader.readAsDataURL(f);
      });
    }

    async function handleSend() {
      const text = input ? String(input.value || '').trim() : '';
      if (!text && !attachedDataUrl) return;
      if (!activeUserId) {
        window.alert('Bạn chưa chọn sinh viên để chat');
        return;
      }
      const payload = attachedDataUrl ? `__IMAGE__:${attachedDataUrl}${text ? `\n${text}` : ''}` : text;

      if (sendBtn) sendBtn.disabled = true;
      setSendStatus('Đang gửi...', false);
      try {
        await sendMessage(activeUserId, payload);
        if (input) input.value = '';
        clearAttachment();
        setSendStatus('Đã gửi', false);
        await loadHistory();
        await loadConversations();
      } catch (err) {
        setSendStatus('Gửi thất bại', true);
        throw err;
      } finally {
        if (sendBtn) sendBtn.disabled = false;
      }
    }

    if (sendBtn) sendBtn.addEventListener('click', () => handleSend().catch((err) => window.alert(err && err.message ? err.message : String(err))));
    if (input) {
      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSend().catch((err) => window.alert(err && err.message ? err.message : String(err)));
        }
      });
    }

    try {
      await loadConversations();
      await loadHistory();

      refreshTimer = window.setInterval(() => {
        loadHistory().catch(() => null);
        loadConversations().catch(() => null);
      }, 5000);

      window.addEventListener('beforeunload', () => {
        if (refreshTimer) window.clearInterval(refreshTimer);
      });
    } catch (err) {
      window.alert(err && err.message ? err.message : String(err));
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    init().catch((err) => window.alert(err && err.message ? err.message : String(err)));
  });
})();
