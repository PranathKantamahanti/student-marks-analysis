/* ═══════════════════════════════════════════════════════════
   PORTFOLIO MODULE — Per-student portfolio data & CRUD
   Every student gets: bio, skills, projects, achievements,
   social links, interests, and a timeline of marks history.
   ═══════════════════════════════════════════════════════════ */

/* ── Storage ── */
const Portfolio = {

  store: {},

  save() {
    try { localStorage.setItem('edu_portfolio', JSON.stringify(this.store)); } catch(e) {}
  },

  load() {
    try {
      const d = localStorage.getItem('edu_portfolio');
      if (d) this.store = JSON.parse(d);
    } catch(e) { this.store = {}; }
  },

  /* Return the portfolio object for a student, creating defaults if missing */
  get(studentId) {
    if (!this.store[studentId]) this.store[studentId] = this._defaults(studentId);
    return this.store[studentId];
  },

  set(studentId, key, val) {
    if (!this.store[studentId]) this.store[studentId] = this._defaults(studentId);
    this.store[studentId][key] = val;
    this.save();
  },

  /* Generate smart defaults from academic data */
  _defaults(id) {
    const student = getStudent(id);
    const stats   = student ? Analytics.studentStats(id) : null;

    // Auto-generate skill levels from subject averages
    const skills = getSubjects().map(sub => {
      const scores = TERMS.map(t => getMarkValue(id, t, sub)).filter(v => v !== null);
      const avg    = scores.length ? Math.round(scores.reduce((a,b) => a+b,0) / scores.length) : 50;
      return { name: sub, level: avg, category: _subjectCategory(sub) };
    });

    // Auto-generate a default bio
    const cat  = stats ? Analytics.getPerformanceCategory(stats.overallAvg) : { label: 'Student' };
    const grade = stats ? stats.overallGrade : 'N/A';
    const bio  = student
      ? `${student.firstName} ${student.lastName} is a ${student.gender.toLowerCase()} student in ${student.class} with an overall grade of ${grade}. ${cat.label} level performer with a passion for learning.`
      : '';

    return {
      bio,
      tagline:      '',
      interests:    _autoInterests(skills),
      skills,
      projects:     [],
      achievements: _autoAchievements(id, stats),
      social:       { github: '', linkedin: '', website: '' },
      coverColor:   Analytics.avatarColor(student ? student.firstName + student.lastName : id),
    };
  },

  /* Add a project */
  addProject(studentId, project) {
    const p = this.get(studentId);
    p.projects.push({
      id:       Date.now(),
      title:    project.title   || 'Untitled Project',
      desc:     project.desc    || '',
      subject:  project.subject || '',
      grade:    project.grade   || '',
      link:     project.link    || '',
      tech:     project.tech    || [],
      date:     project.date    || new Date().toLocaleDateString(),
    });
    this.save();
  },

  removeProject(studentId, projectId) {
    const p = this.get(studentId);
    p.projects = p.projects.filter(pr => pr.id !== projectId);
    this.save();
  },

  /* Add an achievement */
  addAchievement(studentId, ach) {
    const p = this.get(studentId);
    p.achievements.push({
      id:    Date.now(),
      title: ach.title || '',
      desc:  ach.desc  || '',
      icon:  ach.icon  || 'fa-award',
      color: ach.color || '#b5893d',
      date:  ach.date  || new Date().toLocaleDateString(),
    });
    this.save();
  },

  removeAchievement(studentId, achId) {
    const p = this.get(studentId);
    p.achievements = p.achievements.filter(a => a.id !== achId);
    this.save();
  },
};

/* ── Auto-helpers ── */
function _subjectCategory(name) {
  const n = name.toLowerCase();
  if (/math|calc|stat|algeb/.test(n))        return 'STEM';
  if (/science|physics|chem|bio/.test(n))    return 'STEM';
  if (/computer|coding|program|tech/.test(n)) return 'Technology';
  if (/english|language|lit|writing/.test(n)) return 'Language';
  if (/history|geo|social|civic/.test(n))    return 'Social';
  if (/art|music|drama|design/.test(n))      return 'Creative';
  if (/sport|physical|pe|gym/.test(n))       return 'Sport';
  return 'General';
}

function _autoInterests(skills) {
  const top = [...skills].sort((a,b) => b.level - a.level).slice(0,3);
  return top.map(s => s.name);
}

function _autoAchievements(id, stats) {
  if (!stats) return [];
  const list = [];
  if (stats.overallAvg >= 90) list.push({ id: 1, title: 'Academic Excellence', desc: 'Achieved an outstanding GPA above 90%', icon: 'fa-star', color: '#22c55e', date: '' });
  if (stats.overallAvg >= 80) list.push({ id: 2, title: 'High Achiever',       desc: 'Consistently above 80% across all subjects', icon: 'fa-trophy', color: '#4f79f6', date: '' });
  if (stats.trend === 'up')   list.push({ id: 3, title: 'Most Improved',        desc: 'Significant upward trend in performance', icon: 'fa-arrow-trend-up', color: '#14b8a6', date: '' });
  if (stats.classRank === 1)  list.push({ id: 4, title: 'Class Topper',         desc: 'Ranked #1 in the class', icon: 'fa-crown', color: '#eab308', date: '' });
  if (stats.subjectsPassed === getSubjects().length) list.push({ id: 5, title: 'Perfect Pass', desc: 'Passed every subject', icon: 'fa-circle-check', color: '#22c55e', date: '' });
  return list;
}

/* ════════════════════════════════════════════
   PORTFOLIO RENDERER — injects HTML below
   the kinetic card inside kineticProfileModal
════════════════════════════════════════════ */
function renderPortfolio(studentId) {
  const student = getStudent(studentId);
  if (!student) return;

  const stats = Analytics.studentStats(studentId);
  const pf    = Portfolio.get(studentId);
  const color = Analytics.avatarColor(student.firstName + student.lastName);
  const inits = Analytics.initials(student);
  const cat   = stats ? Analytics.getPerformanceCategory(stats.overallAvg) : { label: 'Student', icon: 'fa-user', color: '#4f79f6' };

  const container = document.getElementById('kpPortfolio');
  if (!container) return;

  container.innerHTML = `

  <!-- ══ PORTFOLIO BODY ══════════════════════════════════════ -->
  <div class="pf-body" id="pf-body-${studentId}">

    <!-- ── HERO STRIP ── -->
    <div class="pf-hero" style="--pf-color:${color}">
      <div class="pf-hero-bg" style="background:linear-gradient(135deg,${color}22,${color}08)"></div>
      <div class="pf-hero-avatar" style="background:linear-gradient(135deg,${color},${color}99)">
        ${pf.pfpSrc ? `<img src="${pf.pfpSrc}" class="pf-hero-pfp-img" onerror="this.style.display='none'" />` : inits}
      </div>
      <div class="pf-hero-info">
        <h2 class="pf-hero-name">${student.firstName} <span class="pf-hero-last">${student.lastName}</span></h2>
        <div class="pf-hero-tagline" id="pf-tagline-${studentId}">${pf.tagline || cat.label + ' · ' + student.class}</div>
        <div class="pf-hero-meta">
          <span><i class="fas fa-id-badge"></i> ${student.id}</span>
          <span><i class="fas fa-school"></i> ${student.class}</span>
          <span><i class="fas fa-venus-mars"></i> ${student.gender}</span>
          ${student.email ? `<span><i class="fas fa-envelope"></i> ${student.email}</span>` : ''}
        </div>
        <div class="pf-hero-badges">
          ${stats ? `
          <span class="pf-badge pf-badge-grade" style="background:${Analytics.getGradeColor(stats.overallAvg)}22;border-color:${Analytics.getGradeColor(stats.overallAvg)}55;color:${Analytics.getGradeColor(stats.overallAvg)}">
            <i class="fas fa-graduation-cap"></i> Grade ${stats.overallGrade}
          </span>
          <span class="pf-badge" style="background:rgba(79,121,246,.12);border-color:rgba(79,121,246,.35);color:#7fa3fb">
            <i class="fas fa-chart-line"></i> ${stats.overallAvg.toFixed(1)}% Avg
          </span>
          <span class="pf-badge" style="background:rgba(168,85,247,.12);border-color:rgba(168,85,247,.35);color:#c084fc">
            <i class="fas fa-ranking-star"></i> Rank #${stats.classRank}
          </span>
          <span class="pf-badge" style="background:rgba(234,179,8,.10);border-color:rgba(234,179,8,.35);color:#fbbf24">
            <i class="fas fa-star"></i> ${stats.gpa} GPA
          </span>` : ''}
        </div>
      </div>
      <div class="pf-hero-actions">
        <button class="pf-action-btn" onclick="pf_editBio('${studentId}')"><i class="fas fa-pen"></i> Edit Bio</button>
        <button class="pf-action-btn pf-action-add" onclick="pf_openAddProject('${studentId}')"><i class="fas fa-plus"></i> Add Project</button>
      </div>
    </div>

    <!-- ── TWO-COL GRID ── -->
    <div class="pf-grid">

      <!-- LEFT COL -->
      <div class="pf-col">

        <!-- About -->
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-user"></i> About</div>
          <p class="pf-bio" id="pf-bio-${studentId}">${pf.bio || 'No bio yet — click Edit Bio to add one.'}</p>
        </div>

        <!-- Academic Stats -->
        ${stats ? `
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-chart-pie"></i> Academic Overview</div>
          <div class="pf-stat-grid">
            ${_pfStatCard('Overall Average', stats.overallAvg.toFixed(1)+'%', 'fa-chart-bar', color)}
            ${_pfStatCard('GPA (4.0)',        stats.gpa,                       'fa-star',      '#a855f7')}
            ${_pfStatCard('Class Rank',       '#'+stats.classRank+' / '+stats.classSize, 'fa-ranking-star','#4f79f6')}
            ${_pfStatCard('Percentile',       stats.percentile+'%ile',         'fa-percent',   '#14b8a6')}
            ${_pfStatCard('Subjects Passed',  stats.subjectsPassed+'/'+getSubjects().length,'fa-circle-check','#22c55e')}
            ${_pfStatCard('Trend',            stats.trend==='up'?'↑ Rising':stats.trend==='down'?'↓ Falling':'→ Stable',
                          stats.trend==='up'?'fa-arrow-trend-up':'fa-minus',
                          stats.trend==='up'?'#22c55e':stats.trend==='down'?'#ef4444':'#7b88b5')}
          </div>
        </div>` : ''}

        <!-- Skills -->
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-brain"></i> Skills & Subjects</div>
          <div class="pf-skills-list" id="pf-skills-${studentId}">
            ${_renderSkills(pf.skills)}
          </div>
        </div>

        <!-- Interests -->
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-heart"></i> Interests</div>
          <div class="pf-tags" id="pf-interests-${studentId}">
            ${(pf.interests||[]).map(i => `<span class="pf-tag">${i}</span>`).join('')}
          </div>
          <button class="pf-inline-btn" onclick="pf_editInterests('${studentId}')"><i class="fas fa-pen"></i> Edit Interests</button>
        </div>

        <!-- Social / Links -->
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-link"></i> Links</div>
          <div class="pf-social" id="pf-social-${studentId}">
            ${_renderSocial(pf.social, studentId)}
          </div>
          <button class="pf-inline-btn" onclick="pf_editSocial('${studentId}')"><i class="fas fa-pen"></i> Edit Links</button>
        </div>

      </div>

      <!-- RIGHT COL -->
      <div class="pf-col">

        <!-- Term Progress Timeline -->
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-timeline"></i> Academic Timeline</div>
          <div class="pf-timeline">
            ${_renderTimeline(studentId, stats)}
          </div>
        </div>

        <!-- Subject Breakdown -->
        <div class="pf-section">
          <div class="pf-section-header"><i class="fas fa-table"></i> Subject Breakdown</div>
          <div class="pf-subject-table">
            <div class="pf-st-header">
              <span>Subject</span>
              ${TERMS.map(t => `<span>${t.replace('Term ','T')}</span>`).join('')}
              <span>Avg</span>
              <span>Grade</span>
            </div>
            ${getSubjects().map(sub => {
              const scores = TERMS.map(t => getMarkValue(studentId, t, sub));
              const valid  = scores.filter(v => v !== null);
              const avg    = valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : 0;
              const grade  = Analytics.getGrade(avg);
              const gc     = Analytics.getGradeColor(avg);
              return `<div class="pf-st-row" style="--row-color:${gc}">
                <span class="pf-st-subj">${sub}</span>
                ${scores.map(v => `<span class="pf-st-score" style="color:${v!==null?Analytics.getGradeColor(v):'rgba(255,255,255,.2)'}">${v!==null?v:'—'}</span>`).join('')}
                <span class="pf-st-avg" style="color:${gc}">${avg.toFixed(1)}</span>
                <span class="pf-st-grade" style="background:${gc}22;color:${gc};border:1px solid ${gc}44">${grade}</span>
              </div>`;
            }).join('')}
          </div>
        </div>

        <!-- Achievements -->
        <div class="pf-section">
          <div class="pf-section-header">
            <span><i class="fas fa-trophy"></i> Achievements</span>
            <button class="pf-sec-add" onclick="pf_openAddAchievement('${studentId}')"><i class="fas fa-plus"></i></button>
          </div>
          <div class="pf-achievements" id="pf-ach-${studentId}">
            ${_renderAchievements(pf.achievements, studentId)}
          </div>
        </div>

        <!-- Projects -->
        <div class="pf-section">
          <div class="pf-section-header">
            <span><i class="fas fa-code-branch"></i> Projects & Work</span>
            <button class="pf-sec-add" onclick="pf_openAddProject('${studentId}')"><i class="fas fa-plus"></i></button>
          </div>
          <div class="pf-projects" id="pf-projects-${studentId}">
            ${_renderProjects(pf.projects, studentId)}
          </div>
        </div>

      </div>
    </div><!-- /pf-grid -->

  </div><!-- /pf-body -->

  <!-- ── INLINE EDIT DRAWERS (hidden by default) ── -->
  <div class="pf-drawer" id="pf-drawer-bio-${studentId}">
    <div class="pf-drawer-title"><i class="fas fa-user-pen"></i> Edit Bio & Tagline</div>
    <label class="pf-drawer-label">Tagline (short, shown under name)</label>
    <input type="text" id="pf-inp-tagline-${studentId}" class="pf-drawer-input" placeholder="e.g. Future Engineer · Mathematics Enthusiast" value="${_esc(pf.tagline)}" />
    <label class="pf-drawer-label">Bio</label>
    <textarea id="pf-inp-bio-${studentId}" class="pf-drawer-textarea" rows="4" placeholder="Write a short bio…">${_esc(pf.bio)}</textarea>
    <div class="pf-drawer-actions">
      <button class="pf-drawer-save" onclick="pf_saveBio('${studentId}')"><i class="fas fa-save"></i> Save</button>
      <button class="pf-drawer-cancel" onclick="pf_closeDrawer('bio','${studentId}')">Cancel</button>
    </div>
  </div>

  <div class="pf-drawer" id="pf-drawer-social-${studentId}">
    <div class="pf-drawer-title"><i class="fas fa-link"></i> Edit Links</div>
    ${[['github','GitHub / Portfolio','fa-github'],['linkedin','LinkedIn','fa-linkedin'],['website','Personal Website','fa-globe']].map(([k,lbl,ic]) => `
      <label class="pf-drawer-label"><i class="fab ${ic}"></i> ${lbl}</label>
      <input type="text" id="pf-inp-${k}-${studentId}" class="pf-drawer-input" placeholder="https://..." value="${_esc((pf.social||{})[k]||'')}" />
    `).join('')}
    <div class="pf-drawer-actions">
      <button class="pf-drawer-save" onclick="pf_saveSocial('${studentId}')"><i class="fas fa-save"></i> Save</button>
      <button class="pf-drawer-cancel" onclick="pf_closeDrawer('social','${studentId}')">Cancel</button>
    </div>
  </div>

  <div class="pf-drawer" id="pf-drawer-interests-${studentId}">
    <div class="pf-drawer-title"><i class="fas fa-heart"></i> Edit Interests</div>
    <label class="pf-drawer-label">Interests (comma separated)</label>
    <input type="text" id="pf-inp-interests-${studentId}" class="pf-drawer-input"
      placeholder="Mathematics, Robotics, Chess…"
      value="${_esc((pf.interests||[]).join(', '))}" />
    <div class="pf-drawer-actions">
      <button class="pf-drawer-save" onclick="pf_saveInterests('${studentId}')"><i class="fas fa-save"></i> Save</button>
      <button class="pf-drawer-cancel" onclick="pf_closeDrawer('interests','${studentId}')">Cancel</button>
    </div>
  </div>

  <div class="pf-drawer" id="pf-drawer-project-${studentId}">
    <div class="pf-drawer-title"><i class="fas fa-code-branch"></i> Add Project</div>
    <div class="pf-drawer-grid">
      <div>
        <label class="pf-drawer-label">Project Title *</label>
        <input type="text" id="pf-inp-ptitle-${studentId}" class="pf-drawer-input" placeholder="e.g. Science Fair Experiment" />
      </div>
      <div>
        <label class="pf-drawer-label">Subject / Category</label>
        <select id="pf-inp-psubj-${studentId}" class="pf-drawer-select">
          <option value="">Select subject…</option>
          ${getSubjects().map(s => `<option>${s}</option>`).join('')}
          <option>Personal Project</option>
          <option>Extracurricular</option>
        </select>
      </div>
      <div>
        <label class="pf-drawer-label">Grade / Mark Received</label>
        <input type="text" id="pf-inp-pgrade-${studentId}" class="pf-drawer-input" placeholder="e.g. A+ / 95%" />
      </div>
      <div>
        <label class="pf-drawer-label">Date</label>
        <input type="date" id="pf-inp-pdate-${studentId}" class="pf-drawer-input" />
      </div>
      <div style="grid-column:1/-1">
        <label class="pf-drawer-label">Description</label>
        <textarea id="pf-inp-pdesc-${studentId}" class="pf-drawer-textarea" rows="3" placeholder="What was this project about?"></textarea>
      </div>
      <div style="grid-column:1/-1">
        <label class="pf-drawer-label">Technologies / Tools (comma separated)</label>
        <input type="text" id="pf-inp-ptech-${studentId}" class="pf-drawer-input" placeholder="Python, Arduino, Excel…" />
      </div>
      <div style="grid-column:1/-1">
        <label class="pf-drawer-label">Link (optional)</label>
        <input type="text" id="pf-inp-plink-${studentId}" class="pf-drawer-input" placeholder="https://github.com/…" />
      </div>
    </div>
    <div class="pf-drawer-actions">
      <button class="pf-drawer-save" onclick="pf_saveProject('${studentId}')"><i class="fas fa-save"></i> Add Project</button>
      <button class="pf-drawer-cancel" onclick="pf_closeDrawer('project','${studentId}')">Cancel</button>
    </div>
  </div>

  <div class="pf-drawer" id="pf-drawer-ach-${studentId}">
    <div class="pf-drawer-title"><i class="fas fa-trophy"></i> Add Achievement</div>
    <div class="pf-drawer-grid">
      <div>
        <label class="pf-drawer-label">Title *</label>
        <input type="text" id="pf-inp-atitle-${studentId}" class="pf-drawer-input" placeholder="e.g. Science Olympiad Winner" />
      </div>
      <div>
        <label class="pf-drawer-label">Date</label>
        <input type="date" id="pf-inp-adate-${studentId}" class="pf-drawer-input" />
      </div>
      <div style="grid-column:1/-1">
        <label class="pf-drawer-label">Description</label>
        <input type="text" id="pf-inp-adesc-${studentId}" class="pf-drawer-input" placeholder="Short description…" />
      </div>
    </div>
    <div class="pf-drawer-actions">
      <button class="pf-drawer-save" onclick="pf_saveAchievement('${studentId}')"><i class="fas fa-save"></i> Add</button>
      <button class="pf-drawer-cancel" onclick="pf_closeDrawer('ach','${studentId}')">Cancel</button>
    </div>
  </div>
`;
}

/* ════════════
   Sub-renderers
════════════ */
function _pfStatCard(label, value, icon, color) {
  return `<div class="pf-stat-card" style="--c:${color}">
    <i class="fas ${icon}" style="color:${color}"></i>
    <div class="pf-stat-val">${value}</div>
    <div class="pf-stat-lbl">${label}</div>
  </div>`;
}

function _renderSkills(skills) {
  if (!skills || !skills.length) return '<p class="pf-empty">No skill data yet.</p>';
  const categories = [...new Set(skills.map(s => s.category))];
  return categories.map(cat => `
    <div class="pf-skill-group">
      <div class="pf-skill-cat">${cat}</div>
      ${skills.filter(s => s.category === cat).map(s => {
        const color = s.level >= 80 ? '#22c55e' : s.level >= 60 ? '#4f79f6' : s.level >= 50 ? '#eab308' : '#ef4444';
        return `<div class="pf-skill">
          <div class="pf-skill-info">
            <span class="pf-skill-name">${s.name}</span>
            <span class="pf-skill-pct" style="color:${color}">${s.level}%</span>
          </div>
          <div class="pf-skill-bar">
            <div class="pf-skill-fill" style="width:${s.level}%;background:${color};box-shadow:0 0 8px ${color}88"></div>
          </div>
        </div>`;
      }).join('')}
    </div>`).join('');
}

function _renderTimeline(studentId, stats) {
  if (!stats) return '<p class="pf-empty">No data.</p>';
  return TERMS.map((term, i) => {
    const avg   = Analytics.termAverage(studentId, term);
    const gc    = avg !== null ? Analytics.getGradeColor(avg) : '#7b88b5';
    const grade = avg !== null ? Analytics.getGrade(avg) : '—';
    const isLast= i === TERMS.length - 1;
    return `<div class="pf-tl-item ${isLast ? 'pf-tl-last' : ''}">
      <div class="pf-tl-dot" style="background:${gc};box-shadow:0 0 10px ${gc}88"></div>
      <div class="pf-tl-content">
        <div class="pf-tl-term">${term}</div>
        <div class="pf-tl-score" style="color:${gc}">${avg !== null ? avg.toFixed(1)+'%' : 'No data'}</div>
        <div class="pf-tl-grade" style="color:${gc}">${grade}</div>
        <div class="pf-tl-bars">
          ${getSubjects().slice(0,5).map(sub => {
            const v = getMarkValue(studentId, term, sub);
            if (v === null) return '';
            const sc = Analytics.getGradeColor(v);
            return `<div class="pf-tl-subbar" title="${sub}: ${v}%">
              <div class="pf-tl-subfill" style="height:${v}%;background:${sc}"></div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
  }).join('');
}

function _renderSocial(social, id) {
  const links = [
    { key:'github',   icon:'fa-github',   label:'GitHub',   base: 'https://github.com/' },
    { key:'linkedin', icon:'fa-linkedin', label:'LinkedIn', base: 'https://linkedin.com/in/' },
    { key:'website',  icon:'fa-globe',    label:'Website',  base: '' },
  ];
  const rendered = links.filter(l => social && social[l.key]).map(l =>
    `<a href="${social[l.key]}" target="_blank" rel="noopener" class="pf-social-link">
      <i class="fab ${l.icon}"></i> ${l.label}
    </a>`).join('');
  return rendered || '<p class="pf-empty">No links added yet.</p>';
}

function _renderProjects(projects, studentId) {
  if (!projects || !projects.length) return `<div class="pf-empty-projects"><i class="fas fa-folder-open"></i><p>No projects yet — add your first one!</p></div>`;
  return projects.map(p => {
    const colors = ['#4f79f6','#22c55e','#a855f7','#f97316','#14b8a6','#ef4444'];
    const c      = colors[p.title.charCodeAt(0) % colors.length];
    return `<div class="pf-project-card" style="--pc:${c}">
      <div class="pf-project-header">
        <div class="pf-project-icon" style="background:${c}22;color:${c}"><i class="fas fa-code-branch"></i></div>
        <div class="pf-project-meta">
          <div class="pf-project-title">${p.title}</div>
          <div class="pf-project-sub">${p.subject || 'General'} ${p.grade ? '· ' + p.grade : ''}</div>
        </div>
        <button class="pf-project-del" onclick="pf_deleteProject('${studentId}',${p.id})" title="Remove"><i class="fas fa-xmark"></i></button>
      </div>
      ${p.desc ? `<p class="pf-project-desc">${p.desc}</p>` : ''}
      ${p.tech && p.tech.length ? `<div class="pf-project-tech">${p.tech.map(t => `<span class="pf-tech-tag">${t}</span>`).join('')}</div>` : ''}
      <div class="pf-project-footer">
        ${p.date ? `<span class="pf-project-date"><i class="fas fa-calendar"></i> ${p.date}</span>` : ''}
        ${p.link ? `<a href="${p.link}" target="_blank" rel="noopener" class="pf-project-link"><i class="fas fa-arrow-up-right-from-square"></i> View</a>` : ''}
      </div>
    </div>`;
  }).join('');
}

function _renderAchievements(achievements, studentId) {
  if (!achievements || !achievements.length) return `<div class="pf-empty"><i class="fas fa-award"></i> No achievements yet.</div>`;
  return achievements.map(a => `
    <div class="pf-ach-card" style="--ac:${a.color||'#b5893d'}">
      <div class="pf-ach-icon" style="background:${a.color||'#b5893d'}20;color:${a.color||'#b5893d'}">
        <i class="fas ${a.icon||'fa-award'}"></i>
      </div>
      <div class="pf-ach-text">
        <div class="pf-ach-title">${a.title}</div>
        ${a.desc ? `<div class="pf-ach-desc">${a.desc}</div>` : ''}
      </div>
      <button class="pf-ach-del" onclick="pf_deleteAchievement('${studentId}',${a.id})" title="Remove"><i class="fas fa-xmark"></i></button>
    </div>`).join('');
}

function _esc(str) { return (str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

/* ════════════════════════
   PORTFOLIO ACTIONS
════════════════════════ */
function pf_editBio(id)        { _pf_openDrawer('bio', id); }
function pf_editSocial(id)     { _pf_openDrawer('social', id); }
function pf_editInterests(id)  { _pf_openDrawer('interests', id); }
function pf_openAddProject(id) { _pf_openDrawer('project', id); }
function pf_openAddAchievement(id) { _pf_openDrawer('ach', id); }

function _pf_openDrawer(key, id) {
  // Close all other drawers
  document.querySelectorAll('.pf-drawer.open').forEach(d => d.classList.remove('open'));
  const el = document.getElementById(`pf-drawer-${key}-${id}`);
  if (el) { el.classList.add('open'); el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
}
function pf_closeDrawer(key, id) {
  document.getElementById(`pf-drawer-${key}-${id}`)?.classList.remove('open');
}

function pf_saveBio(id) {
  const tagline = document.getElementById(`pf-inp-tagline-${id}`)?.value.trim() || '';
  const bio     = document.getElementById(`pf-inp-bio-${id}`)?.value.trim() || '';
  Portfolio.set(id, 'tagline', tagline);
  Portfolio.set(id, 'bio',     bio);
  document.getElementById(`pf-tagline-${id}`).textContent = tagline || Analytics.getPerformanceCategory(Analytics.overallAverage(id)).label + ' · ' + (getStudent(id)?.class||'');
  document.getElementById(`pf-bio-${id}`).textContent = bio || 'No bio yet.';
  pf_closeDrawer('bio', id);
  showToast('Bio updated!', 'success');
}

function pf_saveSocial(id) {
  const social = {
    github:   document.getElementById(`pf-inp-github-${id}`)?.value.trim()   || '',
    linkedin: document.getElementById(`pf-inp-linkedin-${id}`)?.value.trim() || '',
    website:  document.getElementById(`pf-inp-website-${id}`)?.value.trim()  || '',
  };
  Portfolio.set(id, 'social', social);
  document.getElementById(`pf-social-${id}`).innerHTML = _renderSocial(social, id);
  pf_closeDrawer('social', id);
  showToast('Links saved!', 'success');
}

function pf_saveInterests(id) {
  const raw = document.getElementById(`pf-inp-interests-${id}`)?.value || '';
  const arr = raw.split(',').map(s => s.trim()).filter(Boolean);
  Portfolio.set(id, 'interests', arr);
  document.getElementById(`pf-interests-${id}`).innerHTML = arr.map(i => `<span class="pf-tag">${i}</span>`).join('');
  pf_closeDrawer('interests', id);
  showToast('Interests updated!', 'success');
}

function pf_saveProject(id) {
  const title = document.getElementById(`pf-inp-ptitle-${id}`)?.value.trim();
  if (!title) { showToast('Please enter a project title.', 'warning'); return; }
  const techRaw = document.getElementById(`pf-inp-ptech-${id}`)?.value || '';
  Portfolio.addProject(id, {
    title,
    subject: document.getElementById(`pf-inp-psubj-${id}`)?.value  || '',
    grade:   document.getElementById(`pf-inp-pgrade-${id}`)?.value || '',
    date:    document.getElementById(`pf-inp-pdate-${id}`)?.value   || new Date().toLocaleDateString(),
    desc:    document.getElementById(`pf-inp-pdesc-${id}`)?.value.trim() || '',
    tech:    techRaw.split(',').map(s => s.trim()).filter(Boolean),
    link:    document.getElementById(`pf-inp-plink-${id}`)?.value.trim() || '',
  });
  document.getElementById(`pf-projects-${id}`).innerHTML = _renderProjects(Portfolio.get(id).projects, id);
  pf_closeDrawer('project', id);
  showToast('Project added!', 'success');
}

function pf_deleteProject(id, pid) {
  Portfolio.removeProject(id, pid);
  document.getElementById(`pf-projects-${id}`).innerHTML = _renderProjects(Portfolio.get(id).projects, id);
  showToast('Project removed.', 'info');
}

function pf_saveAchievement(id) {
  const title = document.getElementById(`pf-inp-atitle-${id}`)?.value.trim();
  if (!title) { showToast('Please enter a title.', 'warning'); return; }
  const icons  = ['fa-trophy','fa-star','fa-medal','fa-award','fa-certificate','fa-flag'];
  const colors = ['#eab308','#4f79f6','#22c55e','#a855f7','#f97316','#14b8a6'];
  const idx    = title.charCodeAt(0) % icons.length;
  Portfolio.addAchievement(id, {
    title,
    desc:  document.getElementById(`pf-inp-adesc-${id}`)?.value.trim() || '',
    date:  document.getElementById(`pf-inp-adate-${id}`)?.value || '',
    icon:  icons[idx], color: colors[idx],
  });
  document.getElementById(`pf-ach-${id}`).innerHTML = _renderAchievements(Portfolio.get(id).achievements, id);
  pf_closeDrawer('ach', id);
  showToast('Achievement added!', 'success');
}

function pf_deleteAchievement(id, aid) {
  Portfolio.removeAchievement(id, aid);
  document.getElementById(`pf-ach-${id}`).innerHTML = _renderAchievements(Portfolio.get(id).achievements, id);
  showToast('Achievement removed.', 'info');
}
