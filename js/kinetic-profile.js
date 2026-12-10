/* ═══════════════════════════════════════════════════════════
   KINETIC PROFILE — Anime-style student profile logic
   ═══════════════════════════════════════════════════════════ */

/* ── State ── */
const KP = {
  studentId:    null,
  isOpen:       false,
  editOpen:     false,
  petalsCtx:    null,
  petalsArr:    [],
  petalsRAF:    null,
  parallaxRAF:  null,
  mouseX: 0, mouseY: 0,
  charX:  0, charY:  0,
  petalWindX: 0,
  petalTheme: 'fire',

  store: {},
  save() { try { localStorage.setItem('kp_store', JSON.stringify(this.store)); } catch(e) {} },
  load() {
    try {
      const d = localStorage.getItem('kp_store');
      if (d) this.store = JSON.parse(d);
    } catch(e) { this.store = {}; }
  },
  get(id, key) {
    const val = (this.store[id] || {})[key];
    return (val === null || val === undefined) ? null : val;
  },
  set(id, key, val) {
    if (!this.store[id]) this.store[id] = {};
    if (val === null) { delete this.store[id][key]; }
    else              { this.store[id][key] = val;  }
    this.save();
  },
};

/* ═══════════════════════════════════
   OPEN / CLOSE
═══════════════════════════════════ */
function openKineticProfile(studentId) {
  KP.load();
  KP.studentId = studentId;
  KP.isOpen    = true;
  KP.editOpen  = false;

  const overlay = document.getElementById('kineticProfileModal');
  const editPan = document.getElementById('kpEditPanel');
  overlay.classList.add('open');
  editPan.classList.remove('open');

  // Populate static data immediately
  _kpPopulate(studentId);

  // Render portfolio section below the card
  Portfolio.load();
  renderPortfolio(studentId);

  // Show scroll hint
  const hint = document.getElementById('kpScrollHint');
  if (hint) hint.style.display = 'flex';

  // Animate skill bars and timeline bars after a DOM paint frame
  requestAnimationFrame(() => {
    requestAnimationFrame(() => _pfAnimateBars());
  });

  // Stable badge
  const isStable = Analytics.isStableStudent(studentId);
  const badge = document.getElementById('kpStableBadge');
  if (badge) badge.style.display = isStable ? 'inline-flex' : 'none';

  // Apply saved video (must happen AFTER populate so has-video class wins)
  _kpApplyStoredVideo(studentId);

  // Start animation systems — guarded against fast close
  setTimeout(() => {
    if (!KP.isOpen) return;
    _kpInitPetals();
    _kpStartParallax();
  }, 80);
}

function closeKineticProfile() {
  KP.isOpen = false;
  _kpClearVideo();
  document.getElementById('kineticProfileModal').classList.remove('open');
  document.getElementById('kpEditPanel').classList.remove('open');
  // Clear portfolio so reopening another student starts fresh
  const pf = document.getElementById('kpPortfolio');
  if (pf) pf.innerHTML = '';
  const hint = document.getElementById('kpScrollHint');
  if (hint) hint.style.display = 'none';
  _kpStopAll();
}

function toggleKpEdit() {
  KP.editOpen = !KP.editOpen;
  const ep = document.getElementById('kpEditPanel');
  ep.classList.toggle('open', KP.editOpen);

  if (KP.editOpen && KP.studentId) {
    const id = KP.studentId;
    // Pre-fill text inputs from store
    const wallVal = KP.get(id, 'wall');
    const pfpVal  = KP.get(id, 'pfp');
    const nameVal = KP.get(id, 'title');
    document.getElementById('kpWallInput').value  = (wallVal && wallVal.startsWith('http')) ? wallVal : '';
    document.getElementById('kpPfpInput').value   = (pfpVal  && pfpVal.startsWith('http'))  ? pfpVal  : '';
    document.getElementById('kpNameInput').value  = nameVal || '';
    const theme = KP.get(id, 'petalTheme') || 'fire';
    document.getElementById('kpPetalTheme').value = theme;
    _kpRenderVideoSection(id);
  }
}

/* ═══════════════════════════════════
   POPULATE PROFILE DATA
═══════════════════════════════════ */
function _kpPopulate(id) {
  const student = getStudent(id);
  if (!student) return;
  const stats = Analytics.studentStats(id);
  if (!stats) return;

  const color  = Analytics.avatarColor(student.firstName + student.lastName);
  const inits  = Analytics.initials(student);
  const cat    = Analytics.getPerformanceCategory(stats.overallAvg);

  KP.petalTheme = KP.get(id, 'petalTheme') || 'fire';

  /* ── Wallpaper ── */
  const savedWall = KP.get(id, 'wall');
  const canvas    = document.getElementById('kpCanvas');
  canvas.classList.remove('has-video'); // reset; video logic re-adds if needed

  if (savedWall) {
    canvas.style.backgroundImage = `url('${savedWall}')`;
    canvas.style.backgroundSize  = 'cover';
    canvas.style.backgroundPosition = 'center';
  } else {
    canvas.style.backgroundImage = `
      radial-gradient(circle at 30% 60%, ${color}33 0%, transparent 60%),
      radial-gradient(circle at 80% 20%, rgba(181,137,61,0.18) 0%, transparent 50%),
      linear-gradient(135deg, #06060a 0%, #0d0a1e 100%)`;
    canvas.style.backgroundSize = '';
    canvas.style.backgroundPosition = '';
  }

  /* ── Scrolling BG name ── */
  const bgText = `${student.firstName.toUpperCase()} ${student.lastName.toUpperCase()}`;
  const bgEl = document.getElementById('kpBgText');
  if (bgEl) bgEl.textContent = `${bgText}  ${bgText}  ${bgText}`;

  /* ── Names & IDs ── */
  const displayTitle = KP.get(id, 'title') || student.firstName.toUpperCase();
  _setText('kpBigName',    displayTitle);
  _setText('kpSubLabel',   `${student.class} • ${student.gender}`);
  _setText('kpIdBadge',    student.id);
  _setText('kpPillBox',    student.lastName.toUpperCase());
  _setText('kpVTitle',     inits);
  _setText('kpVGrade',     stats.overallGrade);
  _setText('kpVRank',      `#${stats.classRank}`);
  _setText('kpMicroJp',    `${student.class} • ${student.id}`);

  /* ── Quote ── */
  const quotes = [
    ['Every mark is a stepping stone, not a stumbling block.',    '全ての点数は足がかりであり、つまずきの石ではない'],
    ['The will to learn transforms struggle into strength.',      '学ぶ意志が苦労を強さに変える'],
    ['Excellence is not a destination — it is a continuous journey.', '卓越とは目的地ではなく、継続的な旅である'],
    ['Knowledge is the weapon that never rusts.',                 '知識は決して錆びない武器である'],
    ['In the depths of study, character is forged.',             '学びの深みの中で、人格が鍛えられる'],
    ['From every subject, wisdom grows.',                        'すべての科目から知恵が育まれる'],
  ];
  const q = quotes[(student.firstName.charCodeAt(0) + student.lastName.charCodeAt(0)) % quotes.length];
  _setText('kpQuoteText', q[0]);
  _setText('kpQuoteJp',   q[1]);

  /* ── Art kanji ── */
  const kanjis = { 'A+':'優','A':'優','B':'良','C':'可','D':'努','F':'再' };
  _setText('kpArtKanji', kanjis[stats.overallGrade] || '学');

  /* ── Tech overlay ── */
  _setText('kpTechStatus', `STATUS: ${stats.overallAvg >= DB.settings.passMark ? 'PASS' : 'RISK'}`);
  _setText('kpTechClass',  `CLASS: ${student.class.replace(/\s+/g,'_').toUpperCase()}`);

  /* ── Footer ── */
  _setText('kpFooterMeta', `${student.class.toUpperCase()} // ${cat.label.toUpperCase()}`);
  _setText('kpTagPill',    `${stats.overallGrade} STUDENT`);

  /* ── Stats bars — animate in after a frame ── */
  requestAnimationFrame(() => {
    // Reset to zero first so the CSS transition fires from 0
    ['kpStatAvg','kpStatGpa','kpStatPass','kpStatPct'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.width = '0%';
    });
    setTimeout(() => {
      const avgPct  = Math.min(stats.overallAvg, 100);
      const gpaPct  = (parseFloat(stats.gpa) / 4.0) * 100;
      const passPct = getSubjects().length > 0 ? (stats.subjectsPassed / getSubjects().length) * 100 : 0;
      const pctPct  = Math.min(stats.percentile, 100);

      _setWidth('kpStatAvg',  avgPct);
      _setWidth('kpStatGpa',  gpaPct);
      _setWidth('kpStatPass', passPct);
      _setWidth('kpStatPct',  pctPct);

      _setText('kpStatAvgVal',  avgPct.toFixed(1) + '%');
      _setText('kpStatGpaVal',  stats.gpa + ' / 4.0');
      _setText('kpStatPassVal', stats.subjectsPassed + '/' + getSubjects().length);
      _setText('kpStatPctVal',  Math.round(pctPct) + '%ile');
    }, 150);
  });

  /* ── Profile picture ── */
  const pfpImg   = document.getElementById('kpPfpImg');
  const pfpInits = document.getElementById('kpPfpInitials');
  const savedPfp = KP.get(id, 'pfp');
  // Also mirror to portfolio hero
  const pfData = Portfolio.get(id);
  if (savedPfp) pfData.pfpSrc = savedPfp;

  if (savedPfp) {
    pfpImg.src             = savedPfp;
    pfpImg.style.display   = 'block';
    pfpInits.style.display = 'none';
  } else {
    pfpImg.src             = '';
    pfpImg.style.display   = 'none';
    pfpInits.textContent   = inits;
    pfpInits.style.background = `linear-gradient(135deg, ${color}dd, ${color}66)`;
    pfpInits.style.display = 'flex';
  }

  /* ── Subject badges ── */
  const badgesEl = document.getElementById('kpSubjectBadges');
  if (badgesEl) {
    badgesEl.innerHTML = getSubjects().map(sub => {
      const scores = TERMS.map(t => getMarkValue(id, t, sub)).filter(v => v !== null);
      if (!scores.length) return '';
      const avg  = scores.reduce((a,b)=>a+b,0) / scores.length;
      const pass = avg >= DB.settings.passMark;
      return `<span class="kp-subj-badge ${pass?'passing':'failing'}" title="${sub}: ${avg.toFixed(1)}%">
        ${sub.substring(0,4).toUpperCase()} ${avg.toFixed(0)}%
      </span>`;
    }).join('');
  }
}

/* ── Helpers ── */
function _setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}
function _setWidth(id, pct) {
  const el = document.getElementById(id);
  if (el) el.style.width = Math.max(0, Math.min(100, pct)) + '%';
}

/* ═══════════════════════════════════
   CUSTOMIZATION HANDLERS
═══════════════════════════════════ */

/* Wallpaper URL */
function applyKpWallpaper() {
  const url = document.getElementById('kpWallInput').value.trim();
  if (!url || !KP.studentId) { showToast('Please enter a valid image URL.', 'warning'); return; }
  KP.set(KP.studentId, 'wall', url);
  const canvas = document.getElementById('kpCanvas');
  canvas.style.backgroundImage    = `url('${url}')`;
  canvas.style.backgroundSize     = 'cover';
  canvas.style.backgroundPosition = 'center';
  showToast('Wallpaper applied!', 'success');
}

/* Wallpaper file upload */
function uploadKpWall(event) {
  const file = event.target.files[0];
  if (!file || !KP.studentId) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    KP.set(KP.studentId, 'wall', dataUrl);
    const canvas = document.getElementById('kpCanvas');
    canvas.style.backgroundImage    = `url('${dataUrl}')`;
    canvas.style.backgroundSize     = 'cover';
    canvas.style.backgroundPosition = 'center';
    showToast('Wallpaper uploaded!', 'success');
  };
  reader.readAsDataURL(file);
}

/* Profile picture URL */
function applyKpPfp() {
  const url = document.getElementById('kpPfpInput').value.trim();
  if (!url || !KP.studentId) { showToast('Please enter a valid image URL.', 'warning'); return; }
  KP.set(KP.studentId, 'pfp', url);
  _applyPfpToUI(url);
  showToast('Profile picture updated!', 'success');
}

/* Profile picture file upload */
function uploadKpPfp(event) {
  const file = event.target.files[0];
  if (!file || !KP.studentId) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    KP.set(KP.studentId, 'pfp', dataUrl);
    _applyPfpToUI(dataUrl);
    showToast('Profile picture uploaded!', 'success');
  };
  reader.readAsDataURL(file);
}

function _applyPfpToUI(src) {
  const pfpImg   = document.getElementById('kpPfpImg');
  const pfpInits = document.getElementById('kpPfpInitials');
  if (!pfpImg || !pfpInits) return;
  pfpImg.src             = src;
  pfpImg.style.display   = 'block';
  pfpInits.style.display = 'none';
  // Force re-render if image fails
  pfpImg.onerror = () => {
    pfpImg.style.display   = 'none';
    pfpInits.style.display = 'flex';
  };
}

/* Display name */
function applyKpName() {
  const name = document.getElementById('kpNameInput').value.trim();
  if (!name || !KP.studentId) return;
  KP.set(KP.studentId, 'title', name);
  _setText('kpBigName', name.toUpperCase());
  showToast('Display name updated!', 'success');
}

/* Petal theme */
function changeKpPetals(theme) {
  if (!KP.studentId) return;
  KP.petalTheme = theme;
  KP.set(KP.studentId, 'petalTheme', theme);
  _kpStopPetals();
  if (KP.isOpen) setTimeout(_kpInitPetals, 80);
}

/* ═══════════════════════════════════
   PETAL PARTICLE SYSTEM
═══════════════════════════════════ */
const KP_PETAL_THEMES = {
  fire:   ['rgba(239,68,68,0.30)','rgba(249,115,22,0.24)','rgba(254,205,211,0.24)','rgba(253,186,116,0.20)'],
  sakura: ['rgba(244,114,182,0.32)','rgba(249,168,212,0.27)','rgba(255,228,230,0.30)','rgba(251,207,232,0.24)'],
  ocean:  ['rgba(14,165,233,0.30)','rgba(20,184,166,0.26)','rgba(99,202,242,0.22)','rgba(147,231,227,0.20)'],
  gold:   ['rgba(234,179,8,0.32)','rgba(253,230,138,0.27)','rgba(255,255,255,0.20)','rgba(181,137,61,0.30)'],
  purple: ['rgba(168,85,247,0.30)','rgba(192,132,252,0.24)','rgba(236,72,153,0.22)','rgba(216,180,254,0.20)'],
};

function _kpInitPetals() {
  const petalCanvas = document.getElementById('kpPetalCanvas');
  const kpCard      = document.getElementById('kpCanvas');
  if (!petalCanvas || !kpCard) return;

  petalCanvas.width  = kpCard.clientWidth;
  petalCanvas.height = kpCard.clientHeight;
  KP.petalsCtx = petalCanvas.getContext('2d');
  KP.petalsArr = [];

  const colors = KP_PETAL_THEMES[KP.petalTheme] || KP_PETAL_THEMES.fire;
  for (let i = 0; i < 40; i++) {
    KP.petalsArr.push(_kpNewPetal(petalCanvas.width, petalCanvas.height, colors, true));
  }
  _kpAnimatePetals();
}

function _kpNewPetal(w, h, colors, randomY = false) {
  return {
    x:      Math.random() * w,
    y:      randomY ? (Math.random() * h * 1.5 - h * 0.3) : -12,
    size:   Math.random() * 7 + 2.5,
    speedY: Math.random() * 0.9 + 0.25,
    speedX: Math.random() * 0.55 - 0.275,
    angle:  Math.random() * 360,
    spin:   Math.random() * 1.0 - 0.5,
    opacity: Math.random() * 0.5 + 0.3,
    color:  colors[Math.floor(Math.random() * colors.length)],
    colors, w, h,
  };
}

function _kpAnimatePetals() {
  if (!KP.isOpen) { KP.petalsRAF = null; return; }
  const ctx    = KP.petalsCtx;
  const canvas = document.getElementById('kpPetalCanvas');
  if (!ctx || !canvas) { KP.petalsRAF = null; return; }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < KP.petalsArr.length; i++) {
    const p = KP.petalsArr[i];
    p.y     += p.speedY;
    p.x     += p.speedX + Math.sin(p.y / 42) * 0.3 + KP.petalWindX * 0.022;
    p.angle += p.spin;

    if (p.y > canvas.height + 14) {
      KP.petalsArr[i] = _kpNewPetal(canvas.width, canvas.height, p.colors, false);
      continue;
    }
    if (p.x < -14) p.x = canvas.width + 14;
    if (p.x > canvas.width + 14) p.x = -14;

    ctx.save();
    ctx.globalAlpha = p.opacity;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle * Math.PI / 180);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size / 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  KP.petalsRAF = requestAnimationFrame(_kpAnimatePetals);
}

function _kpStopPetals() {
  if (KP.petalsRAF) { cancelAnimationFrame(KP.petalsRAF); KP.petalsRAF = null; }
  KP.petalsArr = [];
  const ctx = KP.petalsCtx;
  const canvas = document.getElementById('kpPetalCanvas');
  if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

/* ═══════════════════════════════════
   PARALLAX
═══════════════════════════════════ */
function _kpStartParallax() {
  const overlay = document.getElementById('kineticProfileModal');
  overlay.addEventListener('mousemove', _kpOnMouseMove);
  _kpLoopParallax();
}

function _kpOnMouseMove(e) {
  const rect = document.getElementById('kpCanvas')?.getBoundingClientRect();
  if (!rect) return;
  KP.mouseX = (e.clientX - rect.left  - rect.width  / 2) / (rect.width  / 2);
  KP.mouseY = (e.clientY - rect.top   - rect.height / 2) / (rect.height / 2);
}

function _kpLoopParallax() {
  if (!KP.isOpen) { KP.parallaxRAF = null; return; }
  const tx = KP.mouseX * 18;
  const ty = KP.mouseY * 11;
  KP.charX      += (tx - KP.charX)      * 0.07;
  KP.charY      += (ty - KP.charY)      * 0.07;
  KP.petalWindX += (-KP.mouseX * 13 - KP.petalWindX) * 0.05;
  const layer = document.getElementById('kpCharLayer');
  if (layer) layer.style.transform = `translate(${KP.charX}px, ${KP.charY}px)`;
  KP.parallaxRAF = requestAnimationFrame(_kpLoopParallax);
}

function _kpStopAll() {
  _kpStopPetals();
  if (KP.parallaxRAF) { cancelAnimationFrame(KP.parallaxRAF); KP.parallaxRAF = null; }
  document.getElementById('kineticProfileModal')
    ?.removeEventListener('mousemove', _kpOnMouseMove);
  KP.charX = 0; KP.charY = 0; KP.mouseX = 0; KP.mouseY = 0;
}

/* ═══════════════════════════════════
   BACKDROP CLICK
═══════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('kineticProfileModal')?.addEventListener('click', e => {
    if (e.target.id === 'kineticProfileModal') closeKineticProfile();
  });
});

/* ═══════════════════════════════════
   PORTFOLIO BAR ANIMATION
   Called after two rAF frames so CSS
   transitions fire from 0 → target.
═══════════════════════════════════ */
function _pfAnimateBars() {
  // Skill bars — reset to 0 first then animate to stored width
  document.querySelectorAll('.pf-skill-fill').forEach(el => {
    const target = el.style.width;
    el.style.width = '0%';
    requestAnimationFrame(() => {
      el.style.transition = 'width 1.1s cubic-bezier(.4,0,.2,1)';
      el.style.width = target;
    });
  });

  // Timeline sub-bars — same pattern for height
  document.querySelectorAll('.pf-tl-subfill').forEach(el => {
    const target = el.style.height;
    el.style.height = '0%';
    requestAnimationFrame(() => {
      el.style.transition = 'height 1s cubic-bezier(.4,0,.2,1)';
      el.style.height = target;
    });
  });

  // Stat cards — stagger fade-in
  document.querySelectorAll('.pf-stat-card').forEach((el, i) => {
    el.style.opacity   = '0';
    el.style.transform = 'translateY(12px)';
    setTimeout(() => {
      el.style.transition = 'opacity .4s ease, transform .4s cubic-bezier(.34,1.56,.64,1)';
      el.style.opacity   = '1';
      el.style.transform = 'translateY(0)';
    }, i * 70);
  });

  // Achievement cards stagger
  document.querySelectorAll('.pf-ach-card').forEach((el, i) => {
    el.style.opacity   = '0';
    el.style.transform = 'translateX(-10px)';
    setTimeout(() => {
      el.style.transition = 'opacity .35s ease, transform .35s ease';
      el.style.opacity   = '1';
      el.style.transform = 'translateX(0)';
    }, 300 + i * 80);
  });

  // Project cards stagger
  document.querySelectorAll('.pf-project-card').forEach((el, i) => {
    el.style.opacity   = '0';
    el.style.transform = 'translateY(10px)';
    setTimeout(() => {
      el.style.transition = 'opacity .35s ease, transform .35s cubic-bezier(.34,1.56,.64,1)';
      el.style.opacity   = '1';
      el.style.transform = 'translateY(0)';
    }, 200 + i * 90);
  });
}

/* ═══════════════════════════════════════════════════════
   VIDEO BACKGROUND — Stable Students Only
   ═══════════════════════════════════════════════════════ */

/* Build and inject the video section HTML */
function _kpRenderVideoSection(studentId) {
  const container = document.getElementById('kpVideoSection');
  if (!container) return;

  const isStable   = Analytics.isStableStudent(studentId);
  const stats      = Analytics.studentStats(studentId);
  const savedVideo = KP.get(studentId, 'videoBg');
  const videoVol   = parseFloat(KP.get(studentId, 'videoVol') || '0');
  const hasVideo   = !!savedVideo;

  if (!isStable) {
    const trendIcon = stats
      ? (stats.trend === 'up' ? '📈 Improving' : stats.trend === 'down' ? '📉 Declining' : '📊 Fluctuating')
      : '—';
    container.innerHTML = `
      <div class="kp-video-locked">
        <i class="fas fa-lock"></i>
        <strong>Video Background — Stable Students Only</strong>
        <p>This feature unlocks for students with a <strong>stable</strong> performance trend
        (consistent scores, not declining) who are passing.<br>
        Current trend: <strong style="color:rgba(255,255,255,0.55)">${trendIcon}</strong></p>
      </div>`;
    return;
  }

  container.innerHTML = `
    <div class="kp-video-section">
      <div class="kp-video-section-title">
        <i class="fas fa-film"></i> Video Background
        <span class="kp-stable-badge" style="font-size:9px;padding:2px 8px;margin-left:4px">
          <i class="fas fa-wave-square"></i> Stable Unlock
        </span>
      </div>
      <div class="kp-video-grid">

        <div class="kp-video-item">
          <label><i class="fas fa-upload" style="margin-right:4px"></i>Upload Video File</label>
          <input type="file" id="kpVideoFile"
            accept="video/mp4,video/webm,video/ogg,video/mov,video/*"
            onchange="uploadKpVideo(event)" />
          <div class="kp-video-progress" id="kpVideoProgress">
            <div class="kp-video-progress-fill" id="kpVideoProgressFill"></div>
          </div>
        </div>

        <div class="kp-video-item">
          <label><i class="fas fa-link" style="margin-right:4px"></i>Video URL (mp4 / webm)</label>
          <input type="text" id="kpVideoUrl"
            placeholder="https://example.com/video.mp4"
            value="${hasVideo && savedVideo.startsWith('http') ? savedVideo : ''}" />
          <button class="kp-video-btn" onclick="applyKpVideoUrl()">
            <i class="fas fa-play"></i> Apply URL
          </button>
        </div>

        <div class="kp-video-item">
          <label><i class="fas fa-volume-low" style="margin-right:4px"></i>Volume
            <span id="kpVideoVolLabel" style="color:rgba(255,255,255,0.5);margin-left:6px">
              ${Math.round(videoVol * 100)}%
            </span>
          </label>
          <input type="range" id="kpVideoVolSlider"
            min="0" max="1" step="0.05" value="${videoVol}"
            oninput="adjustKpVideoVolume(this.value)" />
        </div>

        <div class="kp-video-item" style="flex-direction:row;align-items:flex-end;gap:8px;flex-wrap:wrap">
          ${hasVideo ? `
          <button class="kp-video-btn" onclick="toggleKpVideoPause()">
            <i class="fas fa-pause" id="kpVideoPauseIcon"></i>
            <span id="kpVideoPauseLabel">Pause</span>
          </button>
          <button class="kp-video-btn danger" onclick="removeKpVideo()">
            <i class="fas fa-trash"></i> Remove
          </button>` : `<span style="font-size:11px;color:rgba(255,255,255,0.28)">No video set yet</span>`}
        </div>
      </div>

      ${hasVideo ? `
      <div style="font-size:10px;color:rgba(20,184,166,0.75);display:flex;align-items:center;gap:6px">
        <i class="fas fa-circle-check"></i>
        Active — ${savedVideo.startsWith('data:') ? 'local file' : savedVideo.substring(0,55) + '…'}
      </div>` : ''}
    </div>`;
}

/* ── Apply stored video on profile open ── */
function _kpApplyStoredVideo(studentId) {
  const savedVideo = KP.get(studentId, 'videoBg');
  const canvas     = document.getElementById('kpCanvas');
  if (!canvas) return;

  if (savedVideo && Analytics.isStableStudent(studentId)) {
    _kpActivateVideo(savedVideo, studentId);
  } else {
    _kpClearVideo();
  }
}

/* ── Mount and play video — robust for data: URLs and http URLs ── */
function _kpActivateVideo(src, studentIdOverride) {
  const id      = studentIdOverride || KP.studentId;
  const videoEl = document.getElementById('kpBgVideo');
  const canvas  = document.getElementById('kpCanvas');
  if (!videoEl || !canvas) return;

  const vol = parseFloat(KP.get(id, 'videoVol') || '0');

  /* ── Step 1: Hard-reset any previous playback state ──
     Do NOT call load() before setting src — it causes AbortError in Chrome
     when the subsequent play() fires during the interrupted load. */
  videoEl.pause();
  videoEl.currentTime = 0;

  /* ── Step 2: Set all required properties + attributes ── */
  videoEl.muted       = true;   // property takes precedence over attribute in Chrome
  videoEl.loop        = true;
  videoEl.volume      = vol;
  videoEl.preload     = 'auto';
  videoEl.setAttribute('autoplay',    '');
  videoEl.setAttribute('muted',       '');
  videoEl.setAttribute('loop',        '');
  videoEl.setAttribute('playsinline', '');

  /* ── Step 3: Assign source and start loading ── */
  videoEl.src = src;

  /* ── Step 4: Show the video layer immediately so it fades in
     even while buffering — opacity transition handles the reveal. ── */
  videoEl.classList.add('active');
  canvas.classList.add('has-video');

  /* ── Step 5: Play as soon as enough data is available.
     For data: URLs Chrome often skips 'canplay' and fires
     'loadeddata' or just starts buffering — so we listen to
     multiple events and dedupe with a flag. ── */
  let played = false;

  function attemptPlay() {
    if (played) return;
    if (!KP.isOpen) return;   // modal closed while loading

    played = true;
    cleanup();

    videoEl.play().then(() => {
      /* Playing fine — nothing to do */
    }).catch(err => {
      if (err.name === 'NotAllowedError') {
        /* Autoplay blocked (browser policy) — need a user gesture */
        showToast('Tap the profile card to start video playback.', 'info', 5000);
        const triggerPlay = () => {
          videoEl.play().catch(() => {});
          canvas.removeEventListener('click',     triggerPlay);
          canvas.removeEventListener('touchstart', triggerPlay);
        };
        canvas.addEventListener('click',     triggerPlay, { once: true });
        canvas.addEventListener('touchstart', triggerPlay, { once: true });
      }
      /* Any other error (AbortError from fast src swap etc.) — ignore silently */
    });
  }

  function cleanup() {
    videoEl.removeEventListener('canplay',     attemptPlay);
    videoEl.removeEventListener('canplaythrough', attemptPlay);
    videoEl.removeEventListener('loadeddata',  attemptPlay);
  }

  videoEl.addEventListener('canplay',        attemptPlay, { once: true });
  videoEl.addEventListener('canplaythrough', attemptPlay, { once: true });
  videoEl.addEventListener('loadeddata',     attemptPlay, { once: true });

  /* ── Fallback: for very large data: blobs Chrome may not fire
     any of the above until fully decoded. Poll briefly. ── */
  const pollStart = Date.now();
  const poll = setInterval(() => {
    if (played || !KP.isOpen) { clearInterval(poll); return; }
    if (videoEl.readyState >= 2) {   // HAVE_CURRENT_DATA
      clearInterval(poll);
      attemptPlay();
    }
    if (Date.now() - pollStart > 8000) { clearInterval(poll); }  // give up after 8s
  }, 200);
}

/* ── Clear video ── */
function _kpClearVideo() {
  const videoEl = document.getElementById('kpBgVideo');
  const canvas  = document.getElementById('kpCanvas');
  if (videoEl) {
    videoEl.pause();
    videoEl.muted = true;      // keep muted so a future play() isn't blocked
    videoEl.src   = '';        // detach the source cleanly
    videoEl.classList.remove('active');
  }
  if (canvas) canvas.classList.remove('has-video');
}

/* ── Upload video from file ── */
function uploadKpVideo(event) {
  const file = event.target.files[0];
  if (!file || !KP.studentId) return;

  if (!Analytics.isStableStudent(KP.studentId)) {
    showToast('Video background is only for stable students.', 'warning');
    return;
  }

  const prog     = document.getElementById('kpVideoProgress');
  const progFill = document.getElementById('kpVideoProgressFill');
  if (prog) prog.classList.add('active');

  const reader = new FileReader();

  reader.onprogress = (e) => {
    if (e.lengthComputable && progFill)
      progFill.style.width = Math.round((e.loaded / e.total) * 100) + '%';
  };

  reader.onload = (e) => {
    if (prog)     prog.classList.remove('active');
    if (progFill) progFill.style.width = '0%';

    const dataUrl = e.target.result;
    KP.set(KP.studentId, 'videoBg', dataUrl);
    _kpActivateVideo(dataUrl);
    showToast('Video background set! 🎬', 'success');
    _kpRenderVideoSection(KP.studentId);
  };

  reader.onerror = () => {
    if (prog) prog.classList.remove('active');
    showToast('Failed to read video file.', 'error');
  };

  reader.readAsDataURL(file);
}

/* ── Apply URL ── */
function applyKpVideoUrl() {
  const url = document.getElementById('kpVideoUrl')?.value.trim();
  if (!url) { showToast('Please enter a video URL.', 'warning'); return; }
  if (!KP.studentId || !Analytics.isStableStudent(KP.studentId)) {
    showToast('Video background is only for stable students.', 'warning');
    return;
  }
  KP.set(KP.studentId, 'videoBg', url);
  _kpActivateVideo(url);
  showToast('Video background applied! 🎬', 'success');
  _kpRenderVideoSection(KP.studentId);
}

/* ── Volume ── */
function adjustKpVideoVolume(val) {
  const v       = parseFloat(val);
  const videoEl = document.getElementById('kpBgVideo');
  const label   = document.getElementById('kpVideoVolLabel');
  if (videoEl) videoEl.volume = v;
  if (label)   label.textContent = Math.round(v * 100) + '%';
  if (KP.studentId) KP.set(KP.studentId, 'videoVol', String(v));
}

/* ── Pause / Play toggle ── */
function toggleKpVideoPause() {
  const videoEl = document.getElementById('kpBgVideo');
  const icon    = document.getElementById('kpVideoPauseIcon');
  const label   = document.getElementById('kpVideoPauseLabel');
  if (!videoEl) return;
  if (videoEl.paused) {
    videoEl.play().catch(() => {});
    if (icon)  icon.className   = 'fas fa-pause';
    if (label) label.textContent = 'Pause';
  } else {
    videoEl.pause();
    if (icon)  icon.className   = 'fas fa-play';
    if (label) label.textContent = 'Play';
  }
}

/* ── Remove video ── */
function removeKpVideo() {
  if (!KP.studentId) return;
  KP.set(KP.studentId, 'videoBg', null);
  _kpClearVideo();
  _kpPopulate(KP.studentId);   // restore static background
  showToast('Video background removed.', 'info');
  _kpRenderVideoSection(KP.studentId);
}
