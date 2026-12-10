/* ═══════════════════════════════════════════════════════════
   UI MODULE — Rendering, modals, toasts, navigation
   ═══════════════════════════════════════════════════════════ */

/* ── TOAST ── */
function showToast(message, type = 'info', duration = 3500) {
  const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info', warning: 'fa-triangle-exclamation' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i class="fas ${icons[type] || icons.info}"></i>
    <span class="toast-msg">${message}</span>
    <i class="fas fa-xmark toast-close" onclick="this.parentElement.remove()"></i>`;
  document.getElementById('toastContainer').appendChild(toast);
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 350);
  }, duration);
}

/* ── MODAL ── */
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

/* ── NAVIGATION ── */
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');
  const labels = {
    dashboard: 'Dashboard', students: 'Students', marks: 'Marks Entry',
    analysis: 'Performance Analysis', trends: 'Trend Tracker',
    rankings: 'Rankings', reports: 'Reports', settings: 'Settings'
  };
  const icon = {
    dashboard: 'fa-chart-pie', students: 'fa-users', marks: 'fa-pen-to-square',
    analysis: 'fa-chart-line', trends: 'fa-arrow-trend-up',
    rankings: 'fa-trophy', reports: 'fa-file-chart-column', settings: 'fa-gear'
  };
  document.getElementById('breadcrumb').innerHTML =
    `<i class="fas ${icon[page] || 'fa-circle'}"></i> ${labels[page] || page}`;

  // Trigger page-specific rendering
  switch (page) {
    case 'dashboard': renderDashboard();   break;
    case 'students':  renderStudents();    break;
    case 'marks':     renderMarksGrid();   break;
    case 'analysis':  renderAnalysisPage();break;
    case 'trends':    renderTrendsPage();  break;
    case 'rankings':  renderRankings();    break;
    case 'reports':   renderReportsPage(); break;
    case 'settings':  renderSettings();    break;
  }
}

/* ── GRADE BADGE (gradeB is the used version; this alias kept for safety) ── */
function gradeBadge(grade) {
  return gradeB(grade);
}

const gradeColors = {
  'A+': { bg: '#dcfce7', text: '#15803d' },
  'A':  { bg: '#d1fae5', text: '#059669' },
  'B':  { bg: '#dbeafe', text: '#1d4ed8' },
  'C':  { bg: '#fef9c3', text: '#a16207' },
  'D':  { bg: '#ffedd5', text: '#c2410c' },
  'F':  { bg: '#fee2e2', text: '#b91c1c' },
};

function gradeB(grade) {
  const c = gradeColors[grade] || { bg: '#f3f4f6', text: '#374151' };
  return `<span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:7px;font-size:12px;font-weight:700;background:${c.bg};color:${c.text}">${grade}</span>`;
}

function trendBadge(trend, delta) {
  if (trend === 'up')   return `<span class="trend-badge trend-up"><i class="fas fa-arrow-trend-up"></i> +${Math.abs(delta).toFixed(1)}</span>`;
  if (trend === 'down') return `<span class="trend-badge trend-down"><i class="fas fa-arrow-trend-down"></i> -${Math.abs(delta).toFixed(1)}</span>`;
  return `<span class="trend-badge trend-flat"><i class="fas fa-minus"></i> Stable</span>`;
}

function statusBadge(avg) {
  if (avg >= DB.settings.passMark)          return `<span class="status-badge status-pass"><i class="fas fa-check"></i> Pass</span>`;
  if (avg >= DB.settings.passMark * 0.8)   return `<span class="status-badge status-at-risk"><i class="fas fa-triangle-exclamation"></i> At Risk</span>`;
  return `<span class="status-badge status-fail"><i class="fas fa-xmark"></i> Fail</span>`;
}

function avatarEl(student, size = 36) {
  const color   = Analytics.avatarColor(student.firstName + student.lastName);
  const initials= Analytics.initials(student);
  // Always square (same width and height), rounded corners
  return `<div class="student-avatar" style="background:linear-gradient(135deg,${color},${color}bb);width:${size}px;height:${size}px;border-radius:${Math.round(size*0.28)}px">${initials}</div>`;
}

/* ── NEON RING helper ── */
function ringCell(avg, size = 'sm') {
  const grade = Analytics.getGrade(avg);
  const color = NeonRing.colorFor(avg);
  return `<div class="ring-cell">${NeonRing.html(avg, grade, color, size)}</div>`;
}

/* ── SCORE BAR ── */
function scoreBar(score) {
  const color = Analytics.getGradeColor(score);
  return `<div class="score-bar-wrap">
    <div class="score-bar"><div class="score-bar-fill" style="width:${score}%;background:${color}"></div></div>
    <span class="score-pct">${score.toFixed(1)}%</span>
  </div>`;
}

/* ══════════════════════════════════════════════════════════ */
/*  DASHBOARD                                                 */
/* ══════════════════════════════════════════════════════════ */
function renderDashboard() {
  const term   = document.getElementById('dashboardTerm')?.value || 'all';
  const tFilter= term === 'all' ? null : term;
  const stats  = Analytics.classStats(tFilter);

  if (!stats) {
    document.getElementById('kpi-total').textContent = DB.students.length;
    document.getElementById('kpi-avg').textContent   = '—';
    document.getElementById('kpi-top').textContent   = '—';
    document.getElementById('kpi-at-risk').textContent = '—';
    Charts.renderAllDashboard();
    renderRecentTable([]);
    return;
  }

  // KPIs
  animateCounter('kpi-total', DB.students.length);
  animateCounter('kpi-avg',   stats.avg, 1);
  document.getElementById('kpi-top').textContent =
    stats.topPerformer ? `${stats.topPerformer.student.firstName} ${stats.topPerformer.student.lastName[0]}.` : '—';
  document.getElementById('kpi-top-score').innerHTML = `<i class="fas fa-crown"></i> ${stats.topPerformer ? stats.topPerformer.avg.toFixed(1) + '%' : '—'}`;
  animateCounter('kpi-at-risk', stats.atRisk.length);
  document.getElementById('kpi-risk-pct').innerHTML = `<i class="fas fa-triangle-exclamation"></i> ${Math.round((stats.atRisk.length / stats.studentCount) * 100)}% of class`;
  const avgTrend = document.getElementById('kpi-avg-trend');
  avgTrend.innerHTML = `<i class="fas fa-chart-line"></i> ${stats.passRate}% pass rate`;
  avgTrend.className = `kpi-trend ${stats.passRate >= 70 ? 'up' : 'down'}`;

  // Charts — use full renderAllDashboard which safely destroys+recreates all including sparklines
  Charts.renderAllDashboard();

  // Recent table
  const recent = Analytics.getRankings(tFilter).slice(0, 8);
  renderRecentTable(recent);
}

function animateCounter(id, target, decimals = 0) {
  const el  = document.getElementById(id);
  if (!el) return;
  const start    = 0;
  const duration = 800;
  const startTime= performance.now();
  function update(now) {
    const elapsed = now - startTime;
    const progress= Math.min(elapsed / duration, 1);
    const ease    = 1 - Math.pow(1 - progress, 3);
    const value   = start + (target - start) * ease;
    el.textContent = value.toFixed(decimals);
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

function renderRecentTable(rankings) {
  const tbody = document.getElementById('recentTableBody');
  if (!tbody) return;
  if (!rankings.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-3)">No student data yet — load sample data in Settings</td></tr>`;
    return;
  }
  tbody.innerHTML = rankings.map(r => {
    const stats = Analytics.studentStats(r.student.id);
    return `<tr>
      <td>
        <div class="student-cell">
          ${avatarEl(r.student)}
          <div>
            <div class="student-name">${r.student.firstName} ${r.student.lastName}</div>
            <div class="student-id">${r.student.id}</div>
          </div>
        </div>
      </td>
      <td><span class="subject-tag">${r.student.class}</span></td>
      <td>${ringCell(r.avg, 'sm')}</td>
      <td>${gradeB(r.grade)}</td>
      <td>${trendBadge(stats.trend, stats.trendDelta)}</td>
      <td>${statusBadge(r.avg)}</td>
    </tr>`;
  }).join('');
}

/* ══════════════════════════════════════════════════════════ */
/*  STUDENTS PAGE                                             */
/* ══════════════════════════════════════════════════════════ */
let studentsPage = 1;
const studentsPerPage = 10;

function renderStudents(page = 1) {
  studentsPage = page;
  const searchVal = (document.getElementById('studentSearch')?.value || '').toLowerCase();
  const classFilter = document.getElementById('filterClass')?.value || '';
  const gradeFilter = document.getElementById('filterGrade')?.value || '';

  // Populate class filter
  const classSelect = document.getElementById('filterClass');
  if (classSelect) {
    const current = classSelect.value;
    classSelect.innerHTML = '<option value="">All Classes</option>' +
      getClasses().map(c => `<option value="${c}" ${c === current ? 'selected' : ''}>${c}</option>`).join('');
  }

  // Show shimmer while computing
  Shimmer.show('studentsTableBody', 9, 8);

  requestAnimationFrame(() => {
  let students = getStudents();
  if (searchVal)   students = students.filter(s =>
    `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(searchVal));
  if (classFilter) students = students.filter(s => s.class === classFilter);
  if (gradeFilter) students = students.filter(s => Analytics.getGrade(Analytics.overallAverage(s.id)) === gradeFilter);

  const total = students.length;
  const start = (page - 1) * studentsPerPage;
  const paged = students.slice(start, start + studentsPerPage);

  document.getElementById('studentsCount').textContent = `${total} student${total !== 1 ? 's' : ''}`;

  const tbody = document.getElementById('studentsTableBody');
  if (!paged.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text-3)">No students found</td></tr>`;
  } else {
    tbody.innerHTML = paged.map(s => {
      const avg   = Analytics.overallAverage(s.id);
      const grade = Analytics.getGrade(avg);
      const stats = Analytics.studentStats(s.id);
      const subjects = getSubjects();
      return `<tr>
        <td><input type="checkbox" class="row-check" data-id="${s.id}" /></td>
        <td style="font-weight:700;color:var(--text-3);font-size:12px">${s.id}</td>
        <td>
          <div class="student-cell">
            ${avatarEl(s)}
            <div>
              <div class="student-name">${s.firstName} ${s.lastName}</div>
              <div class="student-id">${s.gender} · ${s.class}</div>
            </div>
          </div>
        </td>
        <td><span class="subject-tag">${s.class}</span></td>
        <td style="min-width:60px">${ringCell(avg, 'sm')}</td>
        <td>${gradeB(grade)}</td>
        <td><span style="font-size:12px;color:var(--text-3)">${subjects.length} subjects</span></td>
        <td>${trendBadge(stats.trend, stats.trendDelta)}</td>
        <td>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-ghost" onclick="viewStudentDetail('${s.id}')" title="View"><i class="fas fa-eye"></i></button>
            <button class="btn btn-sm btn-outline" onclick="openMarksModal('${s.id}')" title="Marks"><i class="fas fa-pen-to-square"></i></button>
            <button class="btn btn-sm btn-ghost" onclick="openEditStudent('${s.id}')" title="Edit"><i class="fas fa-edit"></i></button>
            <button class="btn btn-sm" style="background:var(--red-soft);color:var(--red);border:1px solid #fecaca" onclick="deleteStudentConfirm('${s.id}')" title="Delete"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>`;
    }).join('');
  }

  // Pagination
  const pages = Math.ceil(total / studentsPerPage);
  const paginEl = document.getElementById('pagination');
  if (paginEl) {
    paginEl.innerHTML = '';
    for (let i = 1; i <= pages; i++) {
      const btn = document.createElement('button');
      btn.className = `page-btn ${i === page ? 'active' : ''}`;
      btn.textContent = i;
      btn.onclick = () => renderStudents(i);
      paginEl.appendChild(btn);
    }
  }
  }); // end rAF
}

/* ── Student Modal ── */
let editingStudentId = null;

function openAddStudent() {
  editingStudentId = null;
  document.getElementById('studentModalTitle').textContent = 'Add Student';
  document.getElementById('studentFirstName').value = '';
  document.getElementById('studentLastName').value  = '';
  document.getElementById('studentId').value        = '(auto)';
  document.getElementById('studentClass').value     = '';
  document.getElementById('studentDob').value       = '';
  document.getElementById('studentGender').value    = 'Male';
  document.getElementById('studentEmail').value     = '';
  document.getElementById('studentParent').value    = '';
  openModal('studentModal');
}

function openEditStudent(id) {
  const s = getStudent(id);
  if (!s) return;
  editingStudentId = id;
  document.getElementById('studentModalTitle').textContent = 'Edit Student';
  document.getElementById('studentFirstName').value = s.firstName;
  document.getElementById('studentLastName').value  = s.lastName;
  document.getElementById('studentId').value        = s.id;
  document.getElementById('studentClass').value     = s.class;
  document.getElementById('studentDob').value       = s.dob;
  document.getElementById('studentGender').value    = s.gender;
  document.getElementById('studentEmail').value     = s.email;
  document.getElementById('studentParent').value    = s.parent;
  openModal('studentModal');
}

function saveStudent() {
  const firstName = document.getElementById('studentFirstName').value.trim();
  const lastName  = document.getElementById('studentLastName').value.trim();
  const cls       = document.getElementById('studentClass').value.trim();
  if (!firstName || !lastName || !cls) {
    showToast('Please fill in First Name, Last Name and Class.', 'error');
    return;
  }
  const data = {
    firstName, lastName, class: cls,
    dob:    document.getElementById('studentDob').value,
    gender: document.getElementById('studentGender').value,
    email:  document.getElementById('studentEmail').value,
    parent: document.getElementById('studentParent').value,
  };
  if (editingStudentId) {
    updateStudent(editingStudentId, data);
    showToast('Student updated successfully!', 'success');
  } else {
    addStudent(data);
    showToast('Student added successfully!', 'success');
  }
  closeModal('studentModal');
  renderStudents(studentsPage);
  updateClassSelects();
}

function deleteStudentConfirm(id) {
  const s = getStudent(id);
  if (!s) return;
  if (confirm(`Delete ${s.firstName} ${s.lastName}? This will also remove all their marks.`)) {
    deleteStudent(id);
    showToast('Student deleted.', 'info');
    renderStudents(studentsPage);
  }
}

/* ── Student Detail Modal → now opens Kinetic Profile ── */
function viewStudentDetail(id) {
  openKineticProfile(id);
}

/* ══════════════════════════════════════════════════════════ */
/*  MARKS PAGE                                                */
/* ══════════════════════════════════════════════════════════ */
function renderMarksGrid() {
  const term      = document.getElementById('marksTerm')?.value || 'Term 1';
  const classFilter = document.getElementById('marksClass')?.value || '';
  let students    = getStudents();
  if (classFilter) students = students.filter(s => s.class === classFilter);

  const grid = document.getElementById('marksGrid');
  if (!grid) return;

  if (!students.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-users"></i><h3>No students found</h3><p>Add students first or load sample data from Settings</p></div>`;
    return;
  }

  const subjects = getSubjects();
  grid.innerHTML = students.map((s, idx) => {
    const avg    = Analytics.termAverage(s.id, term);
    const grade  = avg !== null ? Analytics.getGrade(avg) : '—';
    const color  = Analytics.avatarColor(s.firstName + s.lastName);
    const stats  = Analytics.studentStats(s.id);
    const trend  = stats ? stats.trend : 'flat';
    const trendIcon = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
    const trendClr  = trend === 'up' ? 'var(--green)' : trend === 'down' ? 'var(--red)' : 'var(--text-3)';
    const animDelay = `${idx * 0.06}s`;
    const ringColor = avg !== null ? NeonRing.colorFor(avg) : '#7b88b5';

    return `<div class="marks-card marks-card-float" style="--card-delay:${animDelay}">

      <!-- HORIZONTAL BANNER: avatar + name + ring side by side -->
      <div class="marks-card-banner">
        <div class="marks-card-avatar-block" style="background:linear-gradient(135deg,${color}dd,${color}77)">
          <div class="marks-card-initials">${Analytics.initials(s)}</div>
          <div class="marks-card-avatar-glow" style="background:${color}"></div>
        </div>
        <div class="marks-card-info">
          <div class="marks-card-name">${s.firstName} ${s.lastName}</div>
          <div class="marks-card-meta">
            <span class="marks-card-class-tag">${s.class}</span>
            <span class="marks-card-trend" style="color:${trendClr}">${trendIcon} ${trend.charAt(0).toUpperCase() + trend.slice(1)}</span>
          </div>
        </div>
        <div class="marks-card-ring-col">
          ${avg !== null ? NeonRing.html(avg, grade, ringColor, 'md') : `<span style="font-size:20px;color:var(--text-3);font-weight:800">—</span>`}
        </div>
      </div>

      <!-- SUBJECT LIST -->
      <div class="marks-subject-list">
        ${subjects.map(sub => {
          const score = getMarkValue(s.id, term, sub);
          const sc    = score !== null ? Analytics.getGradeColor(score) : 'var(--text-4)';
          const pct   = score !== null ? score : 0;
          return `<div class="marks-subject-row-new">
            <span class="marks-subject-name-new">${sub}</span>
            <div class="marks-bar-track">
              <div class="marks-bar-fill" style="width:${pct}%;background:${sc};box-shadow:0 0 6px ${sc}77"></div>
            </div>
            <span class="marks-score-new" style="color:${sc}">${score !== null ? score : '—'}</span>
          </div>`;
        }).join('')}
      </div>

      <!-- FOOTER: average + edit button -->
      <div class="marks-card-footer">
        <div class="marks-card-avg">
          <span class="marks-avg-label">Average</span>
          <span class="marks-avg-val" style="color:${ringColor}">${avg !== null ? avg.toFixed(1) + '%' : '—'}</span>
          ${avg !== null ? gradeB(grade) : ''}
        </div>
        <button class="btn btn-sm btn-primary marks-edit-btn" onclick="openMarksModal('${s.id}')">
          <i class="fas fa-pen-to-square"></i> Edit Marks
        </button>
      </div>

    </div>`;
  }).join('');

  // Animate bar fills after DOM paint — reset to 0 first so transition fires
  requestAnimationFrame(() => {
    grid.querySelectorAll('.marks-bar-fill').forEach(bar => {
      const target = bar.style.width;
      bar.style.width = '0%';
      requestAnimationFrame(() => { bar.style.width = target; });
    });
  });
}

/* ── Marks Modal ── */
let marksStudentId = null;

function openMarksModal(studentId) {
  marksStudentId = studentId;
  const s    = getStudent(studentId);
  if (!s) return;
  document.getElementById('marksModalTitle').textContent = `Marks — ${s.firstName} ${s.lastName}`;
  document.getElementById('marksStudentName').value      = `${s.firstName} ${s.lastName} (${s.class})`;

  const term = document.getElementById('marksTermSelect')?.value || 'Term 1';
  renderMarksInputs(studentId, term);
  openModal('marksModal');
}

function renderMarksInputs(studentId, term) {
  const subjects = getSubjects();
  document.getElementById('marksInputGrid').innerHTML = subjects.map(sub => {
    const val = getMarkValue(studentId, term, sub);
    return `<div class="marks-input-item">
      <label>${sub}</label>
      <input type="number" class="score-input" data-subject="${sub}" min="0" max="100"
        value="${val !== null ? val : ''}" placeholder="0–100"
        oninput="updateMarksSummary()">
    </div>`;
  }).join('');
  updateMarksSummary();
}

function updateMarksSummary() {
  const inputs  = document.querySelectorAll('#marksInputGrid .score-input');
  const scores  = Array.from(inputs).map(i => parseFloat(i.value)).filter(v => !isNaN(v));
  const avg     = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const grade   = Analytics.getGrade(avg);
  const passing = scores.filter(v => v >= DB.settings.passMark).length;
  const color   = Analytics.getGradeColor(avg);

  document.getElementById('marksSummary').innerHTML = `
    <div class="summary-item"><div class="summary-value" style="color:${color}">${avg.toFixed(1)}%</div><div class="summary-label">Average</div></div>
    <div class="summary-item"><div class="summary-value">${gradeB(grade)}</div><div class="summary-label">Grade</div></div>
    <div class="summary-item"><div class="summary-value" style="color:var(--green)">${passing}</div><div class="summary-label">Subjects Passed</div></div>
    <div class="summary-item"><div class="summary-value" style="color:var(--red)">${scores.length - passing}</div><div class="summary-label">Subjects Failed</div></div>
    <div class="summary-item"><div class="summary-value">${scores.length}/${getSubjects().length}</div><div class="summary-label">Entered</div></div>`;
}

function saveMarks() {
  if (!marksStudentId) return;
  const term    = document.getElementById('marksTermSelect').value;
  const inputs  = document.querySelectorAll('#marksInputGrid .score-input');
  let saved = 0;
  inputs.forEach(inp => {
    const subject = inp.dataset.subject;
    const score   = inp.value.trim();
    if (score !== '') {
      const num = Math.max(0, Math.min(100, parseFloat(score)));
      setMark(marksStudentId, term, subject, num);
      saved++;
    }
  });
  showToast(`Saved ${saved} mark${saved !== 1 ? 's' : ''} for ${term}`, 'success');
  closeModal('marksModal');
  renderMarksGrid();
}

/* ══════════════════════════════════════════════════════════ */
/*  ANALYSIS PAGE                                             */
/* ══════════════════════════════════════════════════════════ */
function renderAnalysisPage() {
  populateStudentSelect('analysisStudent');
}

function renderStudentAnalysis(studentId) {
  if (!studentId) return;
  const stats = Analytics.studentStats(studentId);
  if (!stats) return;
  const { student } = stats;
  const color = Analytics.avatarColor(student.firstName + student.lastName);
  const cat   = Analytics.getPerformanceCategory(stats.overallAvg);

  document.getElementById('analysisContent').innerHTML = `
    <div class="analysis-header-card">
      <div class="analysis-avatar" style="background:${color}">${Analytics.initials(student)}</div>
      <div>
        <div class="analysis-name">${student.firstName} ${student.lastName}</div>
        <div class="analysis-meta">${student.id} · ${student.class} · ${student.gender}</div>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
          <span style="background:rgba(255,255,255,0.2);padding:4px 12px;border-radius:20px;font-size:13px;font-weight:600">
            <i class="fas ${cat.icon}"></i> ${cat.label}
          </span>
          <span style="background:rgba(255,255,255,0.15);padding:4px 12px;border-radius:20px;font-size:13px">
            Class Rank: #${stats.classRank} of ${stats.classSize}
          </span>
        </div>
      </div>
      <div class="analysis-stats">
        <div class="analysis-stat"><div class="analysis-stat-value">${stats.overallAvg.toFixed(1)}%</div><div class="analysis-stat-label">Overall</div></div>
        <div class="analysis-stat"><div class="analysis-stat-value">${stats.overallGrade}</div><div class="analysis-stat-label">Grade</div></div>
        <div class="analysis-stat"><div class="analysis-stat-value">${stats.gpa}</div><div class="analysis-stat-label">GPA</div></div>
        <div class="analysis-stat"><div class="analysis-stat-value">${stats.percentile}%ile</div><div class="analysis-stat-label">Percentile</div></div>
        <div class="analysis-stat"><div class="analysis-stat-value">${stats.subjectsPassed}/${getSubjects().length}</div><div class="analysis-stat-label">Passed</div></div>
        <div class="analysis-stat">${NeonRing.html(stats.overallAvg, stats.overallGrade, NeonRing.colorFor(stats.overallAvg), 'lg')}</div>
      </div>
    </div>

    <div class="charts-row" style="margin-top:20px">
      <div class="chart-card chart-lg">
        <div class="chart-header"><div><h3>Subject Averages</h3><p>Performance across all subjects</p></div></div>
        <div class="chart-body"><canvas id="analysis-bar-${studentId}"></canvas></div>
      </div>
      <div class="chart-card chart-sm">
        <div class="chart-header"><div><h3>Skill Radar</h3><p>Strength overview</p></div></div>
        <div class="chart-body"><canvas id="analysis-radar-${studentId}"></canvas></div>
      </div>
    </div>

    <div class="charts-row">
      <div class="chart-card chart-full">
        <div class="chart-header"><div><h3>Term Progress</h3><p>Average score each term</p></div></div>
        <div class="chart-body"><canvas id="analysis-line-${studentId}"></canvas></div>
      </div>
    </div>

    <div class="charts-row">
      <div class="chart-card" style="flex:1;min-width:200px">
        <div class="chart-header"><div><h3>Insights</h3></div></div>
        <div style="display:flex;flex-direction:column;gap:12px;padding:4px">
          ${buildInsights(stats)}
        </div>
      </div>
      <div class="table-card" style="flex:2;min-width:300px;box-shadow:none;border:1px solid var(--border)">
        <div class="table-header"><h3>Term-by-Term Breakdown</h3></div>
        <table class="data-table">
          <thead><tr><th>Subject</th>${TERMS.map(t=>`<th>${t}</th>`).join('')}<th>Avg</th><th>Grade</th></tr></thead>
          <tbody>${stats.subjectStats.map(ss=>`<tr>
            <td style="font-weight:600">${ss.subject}</td>
            ${TERMS.map(t=>{const v=getMarkValue(student.id,t,ss.subject);return`<td style="font-weight:700;color:${v!==null?Analytics.getGradeColor(v):'var(--text-3)'}">${v!==null?v:'—'}</td>`;}).join('')}
            <td>${scoreBar(ss.avg)}</td>
            <td>${gradeB(ss.grade)}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>
    </div>`;

  setTimeout(() => {
    Charts.renderStudentSubjectBar(`analysis-bar-${studentId}`, studentId);
    Charts.renderStudentRadar(`analysis-radar-${studentId}`, studentId);
    Charts.renderStudentTermLine(`analysis-line-${studentId}`, studentId);
  }, 80);
}

function buildInsights(stats) {
  const items = [];
  if (stats.trend === 'up')   items.push({ icon:'fa-arrow-trend-up',   color:'var(--green)',  text:`Improving trend — up <strong>${Math.abs(stats.trendDelta).toFixed(1)}%</strong> since last term` });
  if (stats.trend === 'down') items.push({ icon:'fa-arrow-trend-down', color:'var(--red)',    text:`Declining trend — down <strong>${Math.abs(stats.trendDelta).toFixed(1)}%</strong> since last term` });
  if (stats.bestSubject)      items.push({ icon:'fa-star',              color:'var(--yellow)', text:`Strongest in <strong>${stats.bestSubject.subject}</strong> (${stats.bestSubject.avg.toFixed(1)}%)` });
  if (stats.worstSubject)     items.push({ icon:'fa-circle-exclamation',color:'var(--orange)', text:`Needs focus on <strong>${stats.worstSubject.subject}</strong> (${stats.worstSubject.avg.toFixed(1)}%)` });
  items.push({ icon:'fa-users', color:'var(--blue)', text:`Class rank: <strong>#${stats.classRank}</strong> out of ${stats.classSize} students` });
  items.push({ icon:'fa-graduation-cap', color:'var(--purple)', text:`GPA: <strong>${stats.gpa}</strong> / 4.0` });
  return items.map(i => `
    <div style="display:flex;align-items:flex-start;gap:10px;padding:10px;border-radius:10px;background:var(--surface-2)">
      <i class="fas ${i.icon}" style="color:${i.color};margin-top:2px;font-size:15px"></i>
      <span style="font-size:13px;color:var(--text-2);line-height:1.5">${i.text}</span>
    </div>`).join('');
}

/* ══════════════════════════════════════════════════════════ */
/*  TRENDS PAGE                                               */
/* ══════════════════════════════════════════════════════════ */
function renderTrendsPage() {
  // Populate subject dropdown
  const sel = document.getElementById('trendSubject');
  if (sel) {
    const current = sel.value || 'all';
    sel.innerHTML = '<option value="all">All Subjects</option>' +
      getSubjects().map(s => `<option value="${s}" ${s===current?'selected':''}>${s}</option>`).join('');
  }

  Charts.renderTrendLineChart(document.getElementById('trendSubject')?.value || 'all');
  Charts.renderHeatmapChart();

  // Improvement list
  const improved = Analytics.mostImproved(7);
  document.getElementById('improvementList').innerHTML = improved.length
    ? improved.map((x, i) => {
        const avg   = Analytics.overallAverage(x.student.id);
        const color = NeonRing.colorFor(avg);
        const grade = Analytics.getGrade(avg);
        return `<div class="improvement-item">
          <div class="improvement-rank">${i+1}</div>
          ${NeonRing.html(avg, grade, color, 'sm')}
          <div style="flex:1">
            <div style="font-size:13px;font-weight:600;color:var(--text)">${x.student.firstName} ${x.student.lastName}</div>
            <div style="font-size:11px;color:var(--text-3)">${x.student.class}</div>
          </div>
          <div class="improvement-score"><i class="fas fa-arrow-up"></i> +${x.delta.toFixed(1)}%</div>
        </div>`;}).join('')
    : '<div class="empty-state" style="padding:30px 0"><i class="fas fa-chart-line"></i><p>No trend data yet</p></div>';
}

/* ══════════════════════════════════════════════════════════ */
/*  RANKINGS PAGE                                             */
/* ══════════════════════════════════════════════════════════ */
function renderRankings() {
  const term  = document.getElementById('rankingTerm')?.value  || 'all';
  const cls   = document.getElementById('rankingClass')?.value || '';
  updateClassSelects();

  const tFilter = term === 'all' ? null : term;
  const rankings = Analytics.getRankings(tFilter, cls || null);

  // Podium (top 3)
  const podium = document.getElementById('podiumSection');
  if (rankings.length >= 1) {
    const medals = ['🥇','🥈','🥉'];
    const order  = rankings.length >= 3 ? [1, 0, 2] : rankings.map((_, i) => i); // 2nd, 1st, 3rd layout
    const top3   = rankings.slice(0, 3);
    podium.innerHTML = order.map(oi => {
      const r = top3[oi];
      if (!r) return '';
      const color = Analytics.avatarColor(r.student.firstName + r.student.lastName);
      return `<div class="podium-card rank-${oi+1}">
        <div class="podium-rank-badge">RANK #${r.rank}</div>
        <div class="podium-medal">${medals[oi]}</div>
        <div class="podium-avatar" style="background:${color}">${Analytics.initials(r.student)}</div>
        <div class="podium-name">${r.student.firstName} ${r.student.lastName}</div>
        <div class="podium-class">${r.student.class}</div>
        <div class="podium-score">${r.avg.toFixed(1)}%</div>
        ${gradeB(r.grade)}
      </div>`;
    }).join('');
  } else {
    podium.innerHTML = '<div class="empty-state"><i class="fas fa-trophy"></i><p>No ranking data yet</p></div>';
  }

  // Full table
  const tbody = document.getElementById('rankingsTableBody');
  if (!rankings.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--text-3)">No data</td></tr>';
    return;
  }
  const badgeClass = r => r === 1 ? 'rank-1-badge' : r === 2 ? 'rank-2-badge' : r === 3 ? 'rank-3-badge' : 'rank-other-badge';
  tbody.innerHTML = rankings.map(r => `<tr>
    <td><div class="rank-badge-pill ${badgeClass(r.rank)}">${r.rank}</div></td>
    <td>
      <div class="student-cell">
        ${avatarEl(r.student)}
        <div>
          <div class="student-name">${r.student.firstName} ${r.student.lastName}</div>
          <div class="student-id">${r.student.id}</div>
        </div>
      </div>
    </td>
    <td><span class="subject-tag">${r.student.class}</span></td>
    <td style="min-width:64px">${ringCell(r.avg, 'sm')}</td>
    <td>${gradeB(r.grade)}</td>
    <td><span style="font-weight:700;color:var(--green)">${r.subjectsPassed}</span> / ${getSubjects().length}</td>
    <td>${rankBadge(r.rank, r.avg)}</td>
  </tr>`).join('');
}

function rankBadge(rank, avg) {
  if (rank === 1) return `<span style="background:#fef3c7;color:#92400e;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700"><i class="fas fa-crown"></i> Gold</span>`;
  if (rank === 2) return `<span style="background:#f1f5f9;color:#475569;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700"><i class="fas fa-medal"></i> Silver</span>`;
  if (rank === 3) return `<span style="background:#fff7ed;color:#9a3412;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700"><i class="fas fa-medal"></i> Bronze</span>`;
  if (avg >= 80)  return `<span style="background:var(--blue-soft);color:var(--blue);padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">Honours</span>`;
  if (avg < DB.settings.passMark) return `<span style="background:var(--red-soft);color:var(--red);padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">At Risk</span>`;
  return `<span style="background:var(--surface-2);color:var(--text-3);padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">Pass</span>`;
}

/* ══════════════════════════════════════════════════════════ */
/*  REPORTS PAGE                                              */
/* ══════════════════════════════════════════════════════════ */
function renderReportsPage() {
  populateStudentSelect('reportStudent');
}

/* ══════════════════════════════════════════════════════════ */
/*  SETTINGS PAGE                                             */
/* ══════════════════════════════════════════════════════════ */
function renderSettings() {
  const s = getSettings();
  document.getElementById('settingSchoolName').value = s.schoolName;
  document.getElementById('settingYear').value       = s.year;
  document.getElementById('settingPassMark').value   = s.passMark;
  renderSubjectsList();
  renderGradeScale();
}

function renderSubjectsList() {
  const subjects = getSubjects();
  document.getElementById('subjectsList').innerHTML = `<div class="subjects-list">${
    subjects.map(s => `<div class="subject-item">
      <span>${s}</span>
      <button class="subject-delete" onclick="removeSubjectUI('${s}')"><i class="fas fa-xmark"></i></button>
    </div>`).join('')
  }</div>`;
}

function renderGradeScale() {
  document.getElementById('gradeScale').innerHTML = DB.settings.gradingScale.map(g => `
    <div class="grade-scale-row">
      <span class="grade-scale-letter" style="color:${g.color}">${g.letter}</span>
      <span class="grade-scale-range">${g.min}% – ${g.max}%</span>
      <span style="font-size:12px;color:var(--text-3)">${g.points.toFixed(1)} pts</span>
    </div>`).join('');
}

// Settings save is handled by app.js window.saveSettings override

function addSubject() {
  const input = document.getElementById('newSubject');
  const name  = input.value.trim();
  if (!name) return;
  if (addSubjectToSettings(name)) {
    input.value = '';
    renderSubjectsList();
    showToast(`Subject "${name}" added.`, 'success');
  } else {
    showToast('Subject already exists.', 'warning');
  }
}

function removeSubjectUI(name) {
  if (confirm(`Remove subject "${name}"? All marks for this subject will be deleted.`)) {
    removeSubject(name);
    renderSubjectsList();
    showToast(`Subject "${name}" removed.`, 'info');
  }
}

// clearAllData and exportData handled by window-level overrides in app.js

/* ── Helpers ── */
function updateClassSelects() {
  const classes = getClasses();
  ['filterClass','marksClass','rankingClass'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const current = el.value;
    el.innerHTML = `<option value="">All Classes</option>` +
      classes.map(c => `<option value="${c}" ${c===current?'selected':''}>${c}</option>`).join('');
  });
}

function populateStudentSelect(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const current = el.value;
  el.innerHTML = `<option value="">Select a Student…</option>` +
    getStudents().map(s => `<option value="${s.id}" ${s.id===current?'selected':''}>${s.firstName} ${s.lastName} (${s.class})</option>`).join('');
  if (current) el.value = current;
}
