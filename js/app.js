/* ═══════════════════════════════════════════════════════════
   APP MODULE — Bootstrap, event wiring, global handlers
   ═══════════════════════════════════════════════════════════ */

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  // Load persisted data first (fast, synchronous)
  loadData();

  // If no students, silently load sample data
  if (DB.students.length === 0) {
    _loadSampleData();
  }

  // Populate all dropdowns
  updateClassSelects();

  // ── Show page shell immediately (no charts yet) ──
  // Paint the KPI numbers and table instantly, defer heavy charts
  _renderDashboardFast();

  // Make the active page visible NOW
  document.getElementById('page-dashboard').classList.add('active');
  document.querySelector('.nav-item[data-page="dashboard"]')?.classList.add('active');

  // ── Hide loader after minimum brand moment ──
  setTimeout(() => {
    document.getElementById('loader').classList.add('hidden');

    // Render charts AFTER loader is gone and first paint is done
    DeferredRender.schedule(() => Charts.renderSubjectChart('bar'),        80);
    DeferredRender.schedule(() => Charts.renderGradeDistChart(),           60);
    DeferredRender.schedule(() => Charts.renderPassFailChart(),            60);
    DeferredRender.schedule(() => Charts.renderTermProgressChart(),        60);
    DeferredRender.schedule(() => {
      // Sparklines last — all other charts must be mounted first
      Charts.renderSparkline('sparkline1', [18,20,19,23,21,25,24], '#4f79f6');
      Charts.renderSparkline('sparkline2', [62,65,64,67,66,69,70], '#22c55e');
      Charts.renderSparkline('sparkline3', [80,83,85,82,88,87,91], '#a855f7');
      Charts.renderSparkline('sparkline4', [5,4,6,5,3,4,3],        '#f97316');
    }, 40);

  }, 1600);

  // Start ambient effects
  initEffects();

  wireEvents();
});

/* ── EVENT WIRING ── */
function wireEvents() {

  // ── Sidebar navigation ──
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const page = item.dataset.page;
      if (page) {
        pageFlash();
        setTimeout(() => navigateTo(page), 60);
      }
      // Close mobile menu
      document.getElementById('sidebar').classList.remove('mobile-open');
    });
  });

  // ── View-all links ──
  document.querySelectorAll('a[data-page]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const page = link.dataset.page;
      if (page) navigateTo(page);
    });
  });

  // ── Sidebar toggle (desktop collapse) ──
  document.getElementById('sidebarToggle')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('collapsed');
  });

  // ── Mobile menu button ──
  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('mobile-open');
  });

  // ── Quick add / main add button ──
  document.getElementById('quickAddBtn')?.addEventListener('click', openAddStudent);
  document.getElementById('addStudentBtn')?.addEventListener('click', openAddStudent);

  // ── Dashboard term filter ──
  document.getElementById('dashboardTerm')?.addEventListener('change', renderDashboard);

  // ── Student search & filters ──
  document.getElementById('studentSearch')?.addEventListener('input', debounce(() => renderStudents(1), 300));
  document.getElementById('filterClass')?.addEventListener('change', () => renderStudents(1));
  document.getElementById('filterGrade')?.addEventListener('change', () => renderStudents(1));
  document.getElementById('clearFilters')?.addEventListener('click', () => {
    document.getElementById('studentSearch').value = '';
    document.getElementById('filterClass').value   = '';
    document.getElementById('filterGrade').value   = '';
    renderStudents(1);
  });

  // ── Select all checkbox ──
  document.getElementById('selectAll')?.addEventListener('change', e => {
    document.querySelectorAll('.row-check').forEach(cb => cb.checked = e.target.checked);
  });

  // ── Marks page filters ──
  document.getElementById('marksTerm')?.addEventListener('change', renderMarksGrid);
  document.getElementById('marksClass')?.addEventListener('change', renderMarksGrid);

  // ── Marks modal term change ──
  document.getElementById('marksTermSelect')?.addEventListener('change', () => {
    if (marksStudentId) renderMarksInputs(marksStudentId, document.getElementById('marksTermSelect').value);
  });

  // ── Analysis student select ──
  document.getElementById('analysisStudent')?.addEventListener('change', e => {
    renderStudentAnalysis(e.target.value);
  });

  // ── Trend subject select ──
  document.getElementById('trendSubject')?.addEventListener('change', e => {
    Charts.renderTrendLineChart(e.target.value);
  });

  // ── Rankings filters ──
  document.getElementById('rankingTerm')?.addEventListener('change', renderRankings);
  document.getElementById('rankingClass')?.addEventListener('change', renderRankings);

  // ── Chart type toggle (bar/radar on dashboard) ──
  document.querySelectorAll('.chart-btn[data-chart]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chart-btn[data-chart]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Charts.renderSubjectChart(btn.dataset.chart);
    });
  });

  // ── Global search ──
  document.getElementById('globalSearch')?.addEventListener('input', debounce(e => {
    const q = e.target.value.trim().toLowerCase();
    if (!q) return;
    const match = getStudents().find(s =>
      `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(q)
    );
    if (match) {
      navigateTo('students');
      document.getElementById('studentSearch').value = e.target.value;
      renderStudents(1);
    }
  }, 400));

  // ── Close modals on backdrop click ──
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });

  // ── Keyboard shortcuts ──
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      document.getElementById('globalSearch')?.focus();
    }
  });

  // ── Settings: new subject on Enter ──
  document.getElementById('newSubject')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') addSubject();
  });

  // ── Import placeholder ──
  document.getElementById('importBtn')?.addEventListener('click', () => {
    showToast('Import via Settings > Load Sample Data or use JSON export.', 'info');
  });
}

/* ── Debounce helper ── */
function debounce(fn, delay) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

/* ── Fast dashboard (no charts — just KPIs + table) ── */
function _renderDashboardFast() {
  const stats = Analytics.classStats();
  if (!stats) return;

  animateCounter('kpi-total', DB.students.length);
  animateCounter('kpi-avg',   stats.avg, 1);

  document.getElementById('kpi-top').textContent =
    stats.topPerformer
      ? `${stats.topPerformer.student.firstName} ${stats.topPerformer.student.lastName[0]}.`
      : '—';
  document.getElementById('kpi-top-score').innerHTML =
    `<i class="fas fa-crown"></i> ${stats.topPerformer ? stats.topPerformer.avg.toFixed(1) + '%' : '—'}`;

  animateCounter('kpi-at-risk', stats.atRisk.length);
  document.getElementById('kpi-risk-pct').innerHTML =
    `<i class="fas fa-triangle-exclamation"></i> ${Math.round((stats.atRisk.length / stats.studentCount) * 100)}% of class`;

  const avgTrend = document.getElementById('kpi-avg-trend');
  if (avgTrend) {
    avgTrend.innerHTML   = `<i class="fas fa-chart-line"></i> ${stats.passRate}% pass rate`;
    avgTrend.className   = `kpi-trend ${stats.passRate >= 70 ? 'up' : 'down'}`;
  }

  // Render the recent table (pure HTML, no canvas)
  const recent = Analytics.getRankings(null).slice(0, 8);
  renderRecentTable(recent);
}

/* ── Global function overrides (settings page calls) ── */
window.saveSettings = function() {
  const data = {
    schoolName: document.getElementById('settingSchoolName')?.value || DB.settings.schoolName,
    year:       document.getElementById('settingYear')?.value       || DB.settings.year,
    passMark:   parseInt(document.getElementById('settingPassMark')?.value) || 50,
  };
  Object.assign(DB.settings, data);
  saveData();
  showToast('Settings saved!', 'success');
};

window.loadSampleData = function() {
  if (!confirm('This will replace all current data with sample data. Continue?')) return;
  const count = window._loadSampleData();
  updateClassSelects();
  renderStudents();
  showToast(`Loaded ${count} sample students with marks!`, 'success');
  navigateTo('dashboard');
};

window.clearAllData = function() {
  if (!confirm('Clear ALL data? This cannot be undone.')) return;
  DB.students = [];
  DB.marks    = [];
  DB.nextId   = 1000;
  saveData();
  updateClassSelects();
  renderStudents();
  showToast('All data cleared.', 'info');
  navigateTo('dashboard');
};

window.exportData = function() {
  exportDataJSON();
  showToast('Data exported as JSON!', 'success');
};

window.exportCSV = function() {
  _doExportCSV();
  showToast('Data exported as CSV!', 'success');
};

/* ── Auto-refresh charts on resize ── */
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const activePage = document.querySelector('.page.active')?.id?.replace('page-', '');
    if (activePage === 'dashboard') Charts.renderAllDashboard();
    if (activePage === 'trends')    { Charts.renderTrendLineChart(); Charts.renderHeatmapChart(); }
  }, 300);
});


/* ══════════════════════════════════════════════════════════
   TOPBAR NEON CLOCK — always-visible, updates every second
══════════════════════════════════════════════════════════ */
(function initTopbarClock() {

  const DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  let prevDigits = { h1:'', h2:'', m1:'', m2:'' };

  function setDigit(id, val) {
    const el = document.getElementById(id);
    if (!el || el.textContent === val) return;
    el.classList.remove('flipping');
    // force reflow so animation restarts
    void el.offsetWidth;
    el.classList.add('flipping');
    el.textContent = val;
    el.addEventListener('animationend', () => el.classList.remove('flipping'), { once: true });
  }

  function tick() {
    const now  = new Date();
    let   h    = now.getHours();
    const m    = now.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;                          // 12-hour format

    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');

    setDigit('tc-h1', hh[0]);
    setDigit('tc-h2', hh[1]);
    setDigit('tc-m1', mm[0]);
    setDigit('tc-m2', mm[1]);

    const ampmEl = document.getElementById('tc-ampm');
    if (ampmEl) ampmEl.textContent = ampm;

    // Date label: Mon, 30 Aug
    const dateEl = document.getElementById('tc-date');
    if (dateEl) {
      dateEl.textContent =
        DAYS[now.getDay()].slice(0,3) + ', ' +
        now.getDate() + ' ' + MONTHS[now.getMonth()];
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { tick(); setInterval(tick, 1000); });
  } else {
    tick();
    setInterval(tick, 1000);
  }

})();
