/* =========================================================
   뉴웨이브 길드 게시판 - app.js
   localStorage 를 간단한 데이터베이스로 사용합니다.
   ========================================================= */

const STORAGE_KEY = 'nw_board_data_v1';
const SESSION_KEY = 'nw_board_session_v1';
const MASTER_NICKNAME = '어머';
const GUILD_CODE = '  '; // 스페이스 두 번 (길드 가입 코드)

/* ---------- 캐릭터 아이콘 정의 (8x8 픽셀 아이콘) ---------- */
const AVATAR_DEFS = {
  dao:    { name: '다오',   base:'#EAF6FF', eye:'#2C3E50', mouth:'#FF9AA8' },
  baechi: { name: '배찌',   base:'#FF8C8C', eye:'#3A2020', mouth:'#7A1F1F' },
  dizzy:  { name: '디지니', base:'#D9B8FF', eye:'#5A3E85', mouth:'#FFD166' },
  kepi:   { name: '케피',   base:'#B5F2BC', eye:'#2C5F2D', mouth:'#FF9AA8' },
  nata:   { name: '나타',   base:'#FFE9A0', eye:'#6B4F00', mouth:'#FF6B6B' },
  dantu:  { name: '단투',   base:'#FFD3E4', eye:'#6B3A52', mouth:'#FFFFFF' },
};
const AVATAR_KEYS = Object.keys(AVATAR_DEFS);

// 8x8 얼굴 패턴 (0: 투명, 1: 얼굴, 2: 눈, 3: 입)
const FACE_GRID = [
  '01111110',
  '11111111',
  '12111121',
  '11111111',
  '11333311',
  '11111111',
  '01111110',
  '00111100',
];

function avatarDataURI(key) {
  const def = AVATAR_DEFS[key] || AVATAR_DEFS.dao;
  const colors = { '0': null, '1': def.base, '2': def.eye, '3': def.mouth };
  let rects = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const c = FACE_GRID[y][x];
      const fill = colors[c];
      if (fill) {
        rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges">${rects}</svg>`;
  return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}

/* ---------- 데이터 저장 / 로드 ---------- */
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try { return JSON.parse(raw); } catch (e) { /* fall through to default */ }
  }
  const data = {
    users: [
      {
        nickname: MASTER_NICKNAME,
        password: 'newwave2011',
        status: 'approved',
        icon: 'dao',
        isAdmin: true,
        joinDate: '2011-05-10',
      },
    ],
    posts: [],
    nextPostId: 1,
    nextCommentId: 1,
  };
  saveData(data);
  return data;
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
}

let DB = loadData();

/* ---------- 세션 ---------- */
function getSessionNickname() {
  return localStorage.getItem(SESSION_KEY);
}
function setSession(nickname) {
  localStorage.setItem(SESSION_KEY, nickname);
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}
function currentUser() {
  const nick = getSessionNickname();
  if (!nick) return null;
  return DB.users.find(u => u.nickname === nick) || null;
}
function isApprovedUser(user) {
  return !!user && user.status === 'approved';
}

/* ---------- 유틸 ---------- */
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ---------- 활동 포인트 계산 ---------- */
function getPoints(nickname) {
  let pts = 0;
  DB.posts.forEach(p => {
    if (p.author === nickname) pts += 10;
    (p.comments || []).forEach(c => {
      if (c.author === nickname) pts += 3;
    });
  });
  return pts;
}

/* =========================================================
   화면 전환
   ========================================================= */
const PAGES = ['board', 'write', 'post', 'guild', 'admin'];

function showPage(pageId, opts = {}) {
  PAGES.forEach(id => {
    document.getElementById('page-' + id).classList.toggle('active', id === pageId);
  });
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === pageId);
  });

  if (pageId === 'board') renderBoard();
  if (pageId === 'write') renderWriteForm();
  if (pageId === 'post') renderPostDetail(opts.postId);
  if (pageId === 'guild') renderGuildInfo();
  if (pageId === 'admin') renderAdminPage();
}

/* =========================================================
   헤더 / 인증 영역
   ========================================================= */
function renderHeader() {
  const user = currentUser();
  const authArea = document.getElementById('authArea');
  const adminBtn = document.getElementById('adminNavBtn');

  if (user) {
    adminBtn.hidden = !user.isAdmin;
    let statusBadge = '';
    if (user.status === 'pending') statusBadge = ' <span style="color:#E0566C;">(승인대기)</span>';
    authArea.innerHTML = `
      <div class="user-chip">
        <img src="${avatarDataURI(user.icon)}" alt="아이콘">
        <span>${escapeHTML(user.nickname)}${statusBadge}</span>
      </div>
      <button class="btn btn-small" id="logoutBtn">로그아웃</button>
    `;
    document.getElementById('logoutBtn').onclick = () => {
      clearSession();
      renderHeader();
      showPage('board');
      showToast('로그아웃 되었습니다.');
    };
  } else {
    adminBtn.hidden = true;
    authArea.innerHTML = `
      <button class="btn btn-small" id="loginOpenBtn">로그인</button>
      <button class="btn btn-small btn-yellow" id="signupOpenBtn">회원가입</button>
    `;
    document.getElementById('loginOpenBtn').onclick = () => openModal('loginOverlay');
    document.getElementById('signupOpenBtn').onclick = () => openModal('signupOverlay');
  }
}

/* =========================================================
   게시판
   ========================================================= */
function renderBoard() {
  const list = document.getElementById('boardList');
  if (DB.posts.length === 0) {
    list.innerHTML = '<div class="empty-box">아직 글이 없어요. 첫 추억을 남겨보세요! 🌱</div>';
    return;
  }
  const sorted = [...DB.posts].sort((a, b) => b.id - a.id);
  list.innerHTML = sorted.map(p => {
    const author = DB.users.find(u => u.nickname === p.author);
    const icon = author ? author.icon : 'dao';
    return `
      <div class="post-row" data-post-id="${p.id}">
        <img class="avatar" src="${avatarDataURI(icon)}" alt="아이콘">
        <div class="post-nick">${escapeHTML(p.author)}</div>
        <div class="post-title">${escapeHTML(p.title)}</div>
        <div class="post-meta">
          <span>${p.date}</span>
          <span>조회 ${p.views}</span>
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll('.post-row').forEach(row => {
    row.addEventListener('click', () => {
      const id = parseInt(row.dataset.postId, 10);
      showPage('post', { postId: id });
    });
  });
}

/* ---------- 글쓰기 ---------- */
let pendingImageDataURL = null;

function renderWriteForm() {
  document.getElementById('postTitleInput').value = '';
  document.getElementById('postContentInput').value = '';
  document.getElementById('postImageInput').value = '';
  document.getElementById('imagePreviewWrap').innerHTML = '';
  pendingImageDataURL = null;
}

document.getElementById('postImageInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  const previewWrap = document.getElementById('imagePreviewWrap');
  previewWrap.innerHTML = '';
  pendingImageDataURL = null;
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      // 가로 최대 600px 로 리사이즈하여 localStorage 용량 절약
      const maxWidth = 600;
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round(height * (maxWidth / width));
        width = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      pendingImageDataURL = canvas.toDataURL('image/jpeg', 0.85);

      const previewImg = document.createElement('img');
      previewImg.src = pendingImageDataURL;
      previewImg.style.maxWidth = '200px';
      previewImg.style.borderRadius = '10px';
      previewImg.style.border = '3px solid var(--sky-deep)';
      previewWrap.appendChild(previewImg);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById('cancelWriteBtn').onclick = () => showPage('board');

document.getElementById('submitPostBtn').onclick = () => {
  const user = currentUser();
  if (!isApprovedUser(user)) {
    showToast('승인된 길드원만 글을 쓸 수 있어요.');
    return;
  }
  const title = document.getElementById('postTitleInput').value.trim();
  const content = document.getElementById('postContentInput').value.trim();
  if (!title || !content) {
    showToast('제목과 내용을 모두 입력해주세요.');
    return;
  }
  const post = {
    id: DB.nextPostId++,
    author: user.nickname,
    title,
    content,
    image: pendingImageDataURL,
    date: todayStr(),
    views: 0,
    comments: [],
  };
  DB.posts.push(post);
  saveData();
  showToast('글이 등록되었습니다!');
  showPage('board');
};

/* ---------- 게시글 상세 ---------- */
let viewedPostsThisSession = new Set();

function renderPostDetail(postId) {
  const post = DB.posts.find(p => p.id === postId);
  const card = document.getElementById('postDetailCard');
  if (!post) {
    card.innerHTML = '<div class="empty-box">존재하지 않는 게시글입니다.</div>';
    document.getElementById('commentList').innerHTML = '';
    document.getElementById('commentFormWrap').innerHTML = '';
    return;
  }

  // 조회수 증가 (세션 내 같은 글은 한 번만 증가)
  if (!viewedPostsThisSession.has(postId)) {
    post.views += 1;
    viewedPostsThisSession.add(postId);
    saveData();
  }

  const author = DB.users.find(u => u.nickname === post.author);
  const icon = author ? author.icon : 'dao';
  const user = currentUser();
  const canDelete = user && user.isAdmin;

  card.innerHTML = `
    <div class="post-detail-head">
      <div class="post-detail-title">${escapeHTML(post.title)}</div>
      <div class="post-detail-info">
        <img src="${avatarDataURI(icon)}" alt="아이콘">
        <span>${escapeHTML(post.author)}</span>
        <span>· ${post.date}</span>
        <span>· 조회 ${post.views}</span>
        ${canDelete ? `<button class="btn btn-small btn-danger" id="deletePostBtn" style="margin-left:auto;">게시글 삭제</button>` : ''}
      </div>
    </div>
    <div class="post-content">${escapeHTML(post.content)}${post.image ? `<br><img src="${post.image}" alt="첨부 이미지">` : ''}</div>
  `;

  if (canDelete) {
    document.getElementById('deletePostBtn').onclick = () => {
      if (!confirm('이 게시글을 삭제할까요? 댓글도 함께 삭제됩니다.')) return;
      DB.posts = DB.posts.filter(p => p.id !== post.id);
      saveData();
      showToast('게시글이 삭제되었습니다.');
      showPage('board');
    };
  }

  renderComments(post);
}

function renderComments(post) {
  const commentList = document.getElementById('commentList');
  const formWrap = document.getElementById('commentFormWrap');
  const user = currentUser();

  if (!post.comments || post.comments.length === 0) {
    commentList.innerHTML = '<div class="empty-box">아직 댓글이 없어요.</div>';
  } else {
    commentList.innerHTML = post.comments.map(c => {
      const cAuthor = DB.users.find(u => u.nickname === c.author);
      const icon = cAuthor ? cAuthor.icon : 'dao';
      const canDelete = user && user.isAdmin;
      return `
        <div class="comment-item">
          <img src="${avatarDataURI(icon)}" alt="아이콘">
          <div class="comment-body">
            <div class="comment-meta">
              <span class="cnick">${escapeHTML(c.author)}</span>
              <span>${c.date}</span>
              ${canDelete ? `<button class="btn btn-small btn-danger" data-comment-id="${c.id}" style="margin-left:auto;">삭제</button>` : ''}
            </div>
            <div class="comment-text">${escapeHTML(c.content)}</div>
          </div>
        </div>`;
    }).join('');

    commentList.querySelectorAll('[data-comment-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!confirm('이 댓글을 삭제할까요?')) return;
        const cid = parseInt(btn.dataset.commentId, 10);
        post.comments = post.comments.filter(c => c.id !== cid);
        saveData();
        renderPostDetail(post.id);
      });
    });
  }

  if (isApprovedUser(user)) {
    formWrap.innerHTML = `
      <label>댓글 작성</label>
      <textarea id="commentInput" style="min-height:70px;" placeholder="댓글을 남겨보세요"></textarea>
      <div class="form-actions">
        <button class="btn btn-primary" id="submitCommentBtn">댓글 등록</button>
      </div>
    `;
    document.getElementById('submitCommentBtn').onclick = () => {
      const text = document.getElementById('commentInput').value.trim();
      if (!text) { showToast('댓글 내용을 입력해주세요.'); return; }
      post.comments = post.comments || [];
      post.comments.push({
        id: DB.nextCommentId++,
        author: user.nickname,
        content: text,
        date: todayStr(),
      });
      saveData();
      renderPostDetail(post.id);
    };
  } else if (user) {
    formWrap.innerHTML = '<div class="hint-box">길드마스터의 승인을 받으면 댓글을 작성할 수 있어요.</div>';
  } else {
    formWrap.innerHTML = '<div class="hint-box">로그인 후 댓글을 작성할 수 있어요.</div>';
  }
}

document.getElementById('backToBoardBtn').onclick = () => showPage('board');

document.getElementById('writeBtn').onclick = () => {
  const user = currentUser();
  if (!user) {
    showToast('로그인이 필요합니다.');
    openModal('loginOverlay');
    return;
  }
  if (!isApprovedUser(user)) {
    showToast('길드마스터의 승인 후 글을 쓸 수 있어요.');
    return;
  }
  showPage('write');
};

/* =========================================================
   길드 정보
   ========================================================= */
function renderGuildInfo() {
  const approved = DB.users.filter(u => u.status === 'approved');

  document.getElementById('memberCountCell').textContent = `${approved.length}명`;

  const memberGrid = document.getElementById('memberGrid');
  memberGrid.innerHTML = approved.map(u => `
    <div class="member-chip">
      <img src="${avatarDataURI(u.icon)}" alt="아이콘">
      <span>${escapeHTML(u.nickname)}</span>
      ${u.isAdmin ? '<span class="badge">길드마스터</span>' : ''}
    </div>
  `).join('');

  const ranked = approved
    .map(u => ({ user: u, points: getPoints(u.nickname) }))
    .sort((a, b) => b.points - a.points);

  const rankList = document.getElementById('rankList');
  if (ranked.length === 0) {
    rankList.innerHTML = '<div class="empty-box">아직 활동 내역이 없어요.</div>';
    return;
  }
  rankList.innerHTML = ranked.map((r, idx) => `
    <div class="rank-item rank-${idx + 1}">
      <div class="rank-num">${idx + 1}</div>
      <img src="${avatarDataURI(r.user.icon)}" alt="아이콘">
      <span>${escapeHTML(r.user.nickname)}</span>
      <span class="rank-points">${r.points} P</span>
    </div>
  `).join('');
}

/* =========================================================
   관리자: 신규 가입 승인
   ========================================================= */
function renderAdminPage() {
  const user = currentUser();
  const pendingList = document.getElementById('pendingList');
  if (!user || !user.isAdmin) {
    pendingList.innerHTML = '<div class="empty-box">접근 권한이 없습니다.</div>';
    return;
  }
  const pending = DB.users.filter(u => u.status === 'pending');
  if (pending.length === 0) {
    pendingList.innerHTML = '<div class="empty-box">승인 대기 중인 길드원이 없어요. 🎉</div>';
    return;
  }
  pendingList.innerHTML = pending.map(u => `
    <div class="pending-item">
      <img src="${avatarDataURI(u.icon)}" alt="아이콘" class="avatar">
      <div class="pname">${escapeHTML(u.nickname)}</div>
      <div class="pdate">${u.joinDate} 가입 신청</div>
      <div class="pending-actions">
        <button class="btn btn-small btn-primary" data-approve="${escapeHTML(u.nickname)}">승인</button>
        <button class="btn btn-small btn-danger" data-reject="${escapeHTML(u.nickname)}">거절</button>
      </div>
    </div>
  `).join('');

  pendingList.querySelectorAll('[data-approve]').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = DB.users.find(x => x.nickname === btn.dataset.approve);
      if (u) { u.status = 'approved'; saveData(); renderAdminPage(); renderGuildInfo(); showToast(`${u.nickname}님을 승인했습니다.`); }
    });
  });
  pendingList.querySelectorAll('[data-reject]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('이 가입 신청을 거절할까요?')) return;
      DB.users = DB.users.filter(x => x.nickname !== btn.dataset.reject);
      saveData();
      renderAdminPage();
      showToast('가입 신청을 거절했습니다.');
    });
  });
}

/* =========================================================
   모달 (로그인 / 회원가입)
   ========================================================= */
function openModal(id) {
  document.getElementById('loginOverlay').classList.remove('active');
  document.getElementById('signupOverlay').classList.remove('active');
  document.getElementById('loginError').textContent = '';
  document.getElementById('signupError').textContent = '';
  document.getElementById(id).classList.add('active');
}
function closeModals() {
  document.getElementById('loginOverlay').classList.remove('active');
  document.getElementById('signupOverlay').classList.remove('active');
}

document.getElementById('loginCancelBtn').onclick = closeModals;
document.getElementById('signupCancelBtn').onclick = closeModals;
document.getElementById('switchToSignup').onclick = () => openModal('signupOverlay');
document.getElementById('switchToLogin').onclick = () => openModal('loginOverlay');

[document.getElementById('loginOverlay'), document.getElementById('signupOverlay')].forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModals();
  });
});

document.getElementById('loginSubmitBtn').onclick = () => {
  const nickname = document.getElementById('loginNickname').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errorBox = document.getElementById('loginError');

  const user = DB.users.find(u => u.nickname === nickname);
  if (!user || user.password !== password) {
    errorBox.textContent = '닉네임 또는 비밀번호가 올바르지 않습니다.';
    return;
  }
  setSession(user.nickname);
  document.getElementById('loginNickname').value = '';
  document.getElementById('loginPassword').value = '';
  closeModals();
  renderHeader();
  if (user.status === 'pending') {
    showToast(`환영합니다, ${user.nickname}님! 길드마스터 승인을 기다리고 있어요.`);
  } else {
    showToast(`환영합니다, ${user.nickname}님!`);
  }
  showPage('board');
};

document.getElementById('signupSubmitBtn').onclick = () => {
  const nickname = document.getElementById('signupNickname').value.trim();
  const password = document.getElementById('signupPassword').value;
  const code = document.getElementById('signupCode').value;
  const errorBox = document.getElementById('signupError');

  if (!nickname || !password) {
    errorBox.textContent = '닉네임과 비밀번호를 모두 입력해주세요.';
    return;
  }
  if (DB.users.some(u => u.nickname === nickname)) {
    errorBox.textContent = '이미 사용 중인 닉네임입니다.';
    return;
  }
  if (code !== GUILD_CODE) {
    errorBox.textContent = '길드 가입 코드가 올바르지 않습니다.';
    return;
  }

  const randomIcon = AVATAR_KEYS[Math.floor(Math.random() * AVATAR_KEYS.length)];
  const newUser = {
    nickname,
    password,
    status: 'pending',
    icon: randomIcon,
    isAdmin: false,
    joinDate: todayStr(),
  };
  DB.users.push(newUser);
  saveData();

  document.getElementById('signupNickname').value = '';
  document.getElementById('signupPassword').value = '';
  document.getElementById('signupCode').value = '';
  closeModals();
  showToast(`회원가입이 완료되었습니다! ${AVATAR_DEFS[randomIcon].name} 아이콘이 배정되었어요. 길드마스터 승인 후 글쓰기가 가능합니다.`);
};

/* =========================================================
   네비게이션 바인딩
   ========================================================= */
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    if (page === 'admin') {
      const user = currentUser();
      if (!user || !user.isAdmin) {
        showToast('길드마스터만 접근할 수 있어요.');
        return;
      }
    }
    showPage(page);
  });
});

/* =========================================================
   초기 렌더링
   ========================================================= */
renderHeader();
showPage('board');
