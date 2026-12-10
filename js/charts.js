/* ═══════════════════════════════════════════════════════════
   CHARTS MODULE — All Chart.js instances
   ═══════════════════════════════════════════════════════════ */

const Charts = {
  instances: {},

  PALETTE: {
    blue:   '#4f79f6',
    green:  '#22c55e',
    purple: '#a855f7',
    orange: '#f97316',
    teal:   '#14b8a6',
    red:    '#ef4444',
    yellow: '#eab308',
    pink:   '#ec4899',
  },

  GRADIENT_BLUE:   ['rgba(79,121,246,0.25)', 'rgba(79,121,246,0)'],
  GRADIENT_GREEN:  ['rgba(34,197,94,0.25)',  'rgba(34,197,94,0)'],
  GRADIENT_PURPLE: ['rgba(168,85,247,0.25)', 'rgba(168,85,247,0)'],

  destroy(key) {
    if (this.instances[key]) {
      this.instances[key].destroy();
      delete this.instances[key];
    }
  },

  makeGradient(ctx, colors) {
    const g = ctx.createLinearGradient(0, 0, 0, 280);
    g.addColorStop(0,   colors[0]);
    g.addColorStop(1,   colors[1]);
    return g;
  },

  defaultFont() {
    return { family: "'Inter', sans-serif", size: 12 };
  },

  /* ── Subject Bar/Radar Chart ── */
  renderSubjectChart(type = 'bar') {
    this.destroy('subject');
    const ctx      = document.getElementById('subjectChart');
    if (!ctx) return;
    const subjects = getSubjects();
    const avgs     = subjects.map(s => Analytics.subjectAverage(s));
    const colors   = subjects.map((_, i) => Object.values(this.PALETTE)[i % 8]);

    const commonData = {
      labels:   subjects,
      datasets: [{
        label: 'Average Score',
        data:  avgs.map(v => +v.toFixed(1)),
        backgroundColor: type === 'bar'
          ? colors.map(c => c + '33')
          : colors.map(c => c + '44'),
        borderColor: colors,
        borderWidth: 2,
        borderRadius: type === 'bar' ? 8 : 0,
        pointBackgroundColor: colors,
        pointRadius: 5,
      }]
    };

    this.instances.subject = new Chart(ctx, {
      type,
      data: commonData,
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.raw.toFixed(1)}% — ${Analytics.getGrade(ctx.raw)}`
            }
          }
        },
        scales: type === 'bar' ? {
          y: {
            beginAtZero: true, max: 100,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { font: this.defaultFont(), callback: v => v + '%' },
          },
          x: { grid: { display: false }, ticks: { font: this.defaultFont() } }
        } : {
          r: {
            beginAtZero: true, max: 100,
            ticks: { display: false },
            grid: { color: 'rgba(0,0,0,0.08)' },
            pointLabels: { font: { size: 11 } }
          }
        },
        animation: { duration: 600, easing: 'easeOutQuart' }
      }
    });
  },

  /* ── Grade Distribution Doughnut ── */
  renderGradeDistChart() {
    this.destroy('gradeDist');
    const ctx   = document.getElementById('gradeDistChart');
    if (!ctx) return;
    const stats = Analytics.classStats();
    if (!stats) return;
    const dist  = stats.gradeDist;
    const labels= Object.keys(dist);
    const data  = Object.values(dist);
    const colors= ['#22c55e','#4ade80','#4f79f6','#eab308','#f97316','#ef4444'];

    this.instances.gradeDist = new Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 3, borderColor: '#fff', hoverBorderWidth: 4 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: 12, boxWidth: 12, font: this.defaultFont() }
          },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw} students` } }
        },
        animation: { animateRotate: true, duration: 700 }
      }
    });
  },

  /* ── Pass/Fail Doughnut ── */
  renderPassFailChart() {
    this.destroy('passFail');
    const ctx   = document.getElementById('passFailChart');
    if (!ctx) return;
    const stats = Analytics.classStats();
    if (!stats) { return; }
    const passed = Math.round((stats.passRate / 100) * stats.studentCount);
    const failed = stats.studentCount - passed;

    document.getElementById('passRateCenter').textContent = stats.passRate + '%';

    this.instances.passFail = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Pass', 'Fail'],
        datasets: [{ data: [passed, failed], backgroundColor: ['#22c55e','#ef4444'], borderWidth: 3, borderColor: '#fff' }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: { position: 'bottom', labels: { padding: 14, font: this.defaultFont() } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw} students` } }
        },
        animation: { animateRotate: true, duration: 700 }
      }
    });
  },

  /* ── Term Progress Line ── */
  renderTermProgressChart() {
    this.destroy('termProgress');
    const ctx = document.getElementById('termProgressChart');
    if (!ctx) return;

    // Build one dataset per subject so the chart shows rich multi-line data
    const subjects = getSubjects();
    const palette  = ['#4f79f6','#22c55e','#a855f7','#f97316','#14b8a6','#ef4444','#eab308','#ec4899'];

    // Also compute overall class average per term
    const overallData = Analytics.termTrendData();

    const subjectDatasets = subjects.map((sub, i) => {
      const data = Analytics.termTrendData(sub);
      return {
        label: sub,
        data:  data.map(v => +v.toFixed(1)),
        borderColor:     palette[i % palette.length],
        backgroundColor: 'transparent',
        tension: 0.42,
        borderWidth: 1.8,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: palette[i % palette.length],
        borderDash: [],
        order: 2,
      };
    });

    // Overall average as a bold highlighted line on top
    const overallDataset = {
      label: 'Class Average',
      data:  overallData.map(v => +v.toFixed(1)),
      borderColor:     '#4f79f6',
      backgroundColor: ctxObj => {
        const g = ctxObj.chart.ctx.createLinearGradient(0, 0, 0, 240);
        g.addColorStop(0, 'rgba(79,121,246,0.22)');
        g.addColorStop(1, 'rgba(79,121,246,0)');
        return g;
      },
      fill: true,
      tension: 0.42,
      borderWidth: 3.5,
      pointRadius: 7,
      pointHoverRadius: 10,
      pointBackgroundColor: '#fff',
      pointBorderColor: '#4f79f6',
      pointBorderWidth: 2.5,
      order: 1,
    };

    // Compute dynamic Y range with padding
    const allVals = [...overallData, ...subjects.flatMap(sub => Analytics.termTrendData(sub))].filter(v => v > 0);
    const yMin = Math.max(0,  Math.floor((Math.min(...allVals) - 8) / 5) * 5);
    const yMax = Math.min(100, Math.ceil((Math.max(...allVals) + 8) / 5) * 5);

    this.instances.termProgress = new Chart(ctx, {
      type: 'line',
      data: {
        labels: TERMS,
        datasets: [...subjectDatasets, overallDataset],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              padding: 12,
              font: this.defaultFont(),
              usePointStyle: true,
              pointStyleWidth: 8,
              filter: item => item.text === 'Class Average' || true,
            },
          },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}%`,
            },
          },
        },
        scales: {
          y: {
            min: yMin,
            max: yMax,
            grid: { color: 'rgba(0,0,0,0.05)', drawBorder: false },
            ticks: {
              font: this.defaultFont(),
              callback: v => v + '%',
              stepSize: 5,
            },
          },
          x: {
            grid: { display: false },
            ticks: { font: this.defaultFont() },
          },
        },
        animation: { duration: 900, easing: 'easeOutQuart' },
      },
    });
  },

  /* ── Trend Line Chart ── */
  renderTrendLineChart(subject = 'all') {
    this.destroy('trendLine');
    const ctx = document.getElementById('trendLineChart');
    if (!ctx) return;

    const colors = ['#4f79f6','#22c55e','#a855f7','#f97316','#14b8a6','#ef4444','#eab308','#ec4899'];

    const subjectList = subject === 'all' ? getSubjects() : [subject];

    const datasets = subjectList.map((sub, i) => {
      const data = Analytics.termTrendData(subject === 'all' ? sub : sub);
      return {
        label: sub,
        data:  data.map(v => +v.toFixed(1)),
        borderColor:        colors[i % colors.length],
        backgroundColor:    ctxObj => {
          const g = ctxObj.chart.ctx.createLinearGradient(0, 0, 0, 260);
          g.addColorStop(0, colors[i % colors.length] + '22');
          g.addColorStop(1, colors[i % colors.length] + '00');
          return g;
        },
        fill:    subject !== 'all',
        tension: 0.42,
        borderWidth: subject === 'all' ? 2.2 : 3,
        pointRadius: subject === 'all' ? 4 : 6,
        pointHoverRadius: subject === 'all' ? 6 : 9,
        pointBackgroundColor: subject === 'all' ? colors[i % colors.length] : '#fff',
        pointBorderColor:     colors[i % colors.length],
        pointBorderWidth:     2,
      };
    });

    // Dynamic Y range
    const allVals = datasets.flatMap(d => d.data).filter(v => v > 0);
    const yMin = allVals.length ? Math.max(0,  Math.floor((Math.min(...allVals) - 8) / 5) * 5) : 0;
    const yMax = allVals.length ? Math.min(100, Math.ceil((Math.max(...allVals) + 8) / 5) * 5) : 100;

    this.instances.trendLine = new Chart(ctx, {
      type: 'line',
      data: { labels: TERMS, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { padding: 14, font: this.defaultFont(), usePointStyle: true },
          },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}%` } },
        },
        scales: {
          y: {
            min: yMin, max: yMax,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { font: this.defaultFont(), callback: v => v + '%', stepSize: 5 },
          },
          x: { grid: { display: false }, ticks: { font: this.defaultFont() } },
        },
        animation: { duration: 800, easing: 'easeOutQuart' },
      },
    });
  },

  /* ── Heatmap (simulated via bar chart) ── */
  renderHeatmapChart() {
    this.destroy('heatmap');
    const ctx = document.getElementById('heatmapChart');
    if (!ctx) return;
    const subjects = getSubjects().slice(0, 6);
    const colors   = ['#4f79f6','#22c55e','#a855f7'];

    const datasets = TERMS.map((term, i) => ({
      label: term,
      data:  subjects.map(s => +Analytics.subjectAverage(s, term).toFixed(1)),
      backgroundColor: colors[i] + '99',
      borderColor:     colors[i],
      borderWidth: 2,
      borderRadius: 6,
    }));

    this.instances.heatmap = new Chart(ctx, {
      type: 'bar',
      data: { labels: subjects, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { padding: 14, font: this.defaultFont() } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}%` } }
        },
        scales: {
          y: {
            min: 0, max: 100,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { font: this.defaultFont(), callback: v => v + '%' },
          },
          x: { grid: { display: false }, ticks: { font: this.defaultFont() } }
        },
        animation: { duration: 600 }
      }
    });
  },

  /* ── Student Radar Chart ── */
  renderStudentRadar(canvasId, studentId) {
    this.destroy(canvasId);
    const ctx      = document.getElementById(canvasId);
    if (!ctx) return;
    const subjects = getSubjects();
    const avgs     = subjects.map(s => {
      const scores = TERMS.map(t => getMarkValue(studentId, t, s)).filter(v => v !== null);
      return scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : 0;
    });

    this.instances[canvasId] = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: subjects,
        datasets: [{
          label: 'Performance',
          data:  avgs,
          backgroundColor: 'rgba(79,121,246,0.18)',
          borderColor: '#4f79f6',
          pointBackgroundColor: '#4f79f6',
          pointRadius: 4,
          borderWidth: 2,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          r: {
            beginAtZero: true, max: 100,
            ticks: { display: false },
            grid: { color: 'rgba(0,0,0,0.08)' },
            pointLabels: { font: { size: 11 } }
          }
        },
        animation: { duration: 600 }
      }
    });
  },

  /* ── Student Term Progress Line ── */
  renderStudentTermLine(canvasId, studentId) {
    this.destroy(canvasId);
    const ctx  = document.getElementById(canvasId);
    if (!ctx) return;

    // One line per subject so the chart looks rich like the Trend Tracker
    const subjects = getSubjects();
    const palette  = ['#4f79f6','#22c55e','#a855f7','#f97316','#14b8a6','#ef4444','#eab308','#ec4899'];

    const subjectDatasets = subjects.map((sub, i) => ({
      label: sub,
      data:  TERMS.map(t => {
        const v = getMarkValue(studentId, t, sub);
        return v !== null ? v : null;
      }),
      borderColor:          palette[i % palette.length],
      backgroundColor:      'transparent',
      tension:              0.42,
      borderWidth:          1.8,
      pointRadius:          3,
      pointHoverRadius:     5,
      pointBackgroundColor: palette[i % palette.length],
      spanGaps:             true,
      order: 2,
    }));

    // Bold overall average line
    const termAvgData = TERMS.map(t => {
      const a = Analytics.termAverage(studentId, t);
      return a !== null ? +a.toFixed(1) : null;
    });

    const avgDataset = {
      label: 'Term Average',
      data:  termAvgData,
      borderColor: '#4f79f6',
      backgroundColor: ctxObj => {
        const g = ctxObj.chart.ctx.createLinearGradient(0, 0, 0, 200);
        g.addColorStop(0, 'rgba(79,121,246,0.22)');
        g.addColorStop(1, 'rgba(79,121,246,0)');
        return g;
      },
      fill: true,
      tension: 0.42,
      borderWidth: 3.5,
      pointRadius: 7,
      pointHoverRadius: 10,
      pointBackgroundColor: '#fff',
      pointBorderColor: '#4f79f6',
      pointBorderWidth: 2.5,
      spanGaps: true,
      order: 1,
    };

    // Dynamic Y range
    const allVals = [...subjectDatasets.flatMap(d => d.data), ...termAvgData].filter(v => v !== null && v > 0);
    const yMin = allVals.length ? Math.max(0,  Math.floor((Math.min(...allVals) - 8) / 5) * 5) : 0;
    const yMax = allVals.length ? Math.min(100, Math.ceil((Math.max(...allVals) + 8) / 5) * 5) : 100;

    this.instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: { labels: TERMS, datasets: [...subjectDatasets, avgDataset] },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              padding: 10, font: { size: 10, family: "'Inter', sans-serif" },
              usePointStyle: true,
              boxWidth: 8,
            },
          },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}%` } },
        },
        scales: {
          y: {
            min: yMin, max: yMax,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { font: this.defaultFont(), callback: v => v + '%', stepSize: 5 },
          },
          x: { grid: { display: false }, ticks: { font: this.defaultFont() } },
        },
        animation: { duration: 700, easing: 'easeOutQuart' },
      },
    });
  },

  /* ── Student Subject Bar ── */
  renderStudentSubjectBar(canvasId, studentId) {
    this.destroy(canvasId);
    const ctx      = document.getElementById(canvasId);
    if (!ctx) return;
    const subjects = getSubjects();
    const stats    = Analytics.studentStats(studentId);
    const avgs     = stats.subjectStats.map(s => +s.avg.toFixed(1));
    const colors   = avgs.map(v => Analytics.getGradeColor(v) + 'bb');
    const borders  = avgs.map(v => Analytics.getGradeColor(v));

    this.instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: subjects,
        datasets: [{
          label: 'Average Score',
          data: avgs,
          backgroundColor: colors,
          borderColor: borders,
          borderWidth: 2,
          borderRadius: 8,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ` ${ctx.raw}% — ${Analytics.getGrade(ctx.raw)}` } }
        },
        scales: {
          y: {
            beginAtZero: true, max: 100,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { font: this.defaultFont(), callback: v => v + '%' }
          },
          x: { grid: { display: false }, ticks: { font: this.defaultFont() } }
        },
        animation: { duration: 600 }
      }
    });
  },

  /* ── Sparklines (tiny) ── */
  renderSparkline(canvasId, data, color) {
    // Destroy any existing Chart instance to prevent "Canvas already in use" error
    this.destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    this.instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.map((_, i) => i),
        datasets: [{ data, borderColor: color, borderWidth: 2, pointRadius: 0, fill: false, tension: 0.4 }]
      },
      options: {
        responsive: false, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } },
        animation: { duration: 400 }
      }
    });
  },

  renderAllDashboard() {
    this.renderSubjectChart('bar');
    this.renderGradeDistChart();
    this.renderPassFailChart();
    this.renderTermProgressChart();
    // Sparklines: always destroy & recreate to avoid canvas-reuse errors
    this.renderSparkline('sparkline1', [18,20,19,23,21,25,24], '#4f79f6');
    this.renderSparkline('sparkline2', [62,65,64,67,66,69,70], '#22c55e');
    this.renderSparkline('sparkline3', [80,83,85,82,88,87,91], '#a855f7');
    this.renderSparkline('sparkline4', [5,4,6,5,3,4,3],        '#f97316');
  },

  renderAllDashboardNoSparklines() {
    this.renderSubjectChart('bar');
    this.renderGradeDistChart();
    this.renderPassFailChart();
    this.renderTermProgressChart();
  },
};
