/* ═══════════════════════════════════════════════════════════
   REPORTS MODULE — PDF generation & CSV export
   ═══════════════════════════════════════════════════════════ */

function generateClassReport() {
  const stats    = Analytics.classStats();
  const school   = DB.settings.schoolName;
  const year     = DB.settings.year;
  const students = getStudents();
  const subjects = getSubjects();

  if (!stats || !students.length) {
    showToast('No data available to generate report.', 'warning');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 0;

  // ── Header Bar ──
  doc.setFillColor(79, 121, 246);
  doc.rect(0, 0, pageW, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18); doc.setFont('helvetica', 'bold');
  doc.text('CLASS PERFORMANCE REPORT', margin, 14);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text(`${school}  ·  Academic Year: ${year}  ·  Generated: ${new Date().toLocaleDateString()}`, margin, 24);

  y = 44;

  // ── Summary Stats ──
  doc.setTextColor(26, 32, 64);
  doc.setFontSize(12); doc.setFont('helvetica', 'bold');
  doc.text('Summary Statistics', margin, y); y += 8;

  const summaryItems = [
    ['Total Students',   stats.studentCount],
    ['Class Average',    stats.avg.toFixed(1) + '%'],
    ['Highest Score',    stats.max.toFixed(1) + '%'],
    ['Lowest Score',     stats.min.toFixed(1) + '%'],
    ['Median Score',     stats.median.toFixed(1) + '%'],
    ['Std Deviation',    stats.stdDev.toFixed(1)],
    ['Pass Rate',        stats.passRate + '%'],
    ['At-Risk Students', stats.atRisk.length],
  ];

  const colW = (pageW - margin * 2) / 4;
  summaryItems.forEach((item, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x   = margin + col * colW;
    const cy  = y + row * 20;
    doc.setFillColor(240, 244, 255);
    doc.roundedRect(x, cy - 5, colW - 4, 16, 3, 3, 'F');
    doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 121, 246);
    doc.text(String(item[1]), x + 4, cy + 5);
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.setTextColor(136, 146, 180);
    doc.text(String(item[0]), x + 4, cy + 10);
  });

  y += 50;

  // ── Grade Distribution ──
  doc.setFontSize(12); doc.setFont('helvetica', 'bold');
  doc.setTextColor(26, 32, 64);
  doc.text('Grade Distribution', margin, y); y += 8;

  const grades  = Object.entries(stats.gradeDist);
  const gradeW  = (pageW - margin * 2) / grades.length;
  grades.forEach(([g, count], i) => {
    const x  = margin + i * gradeW;
    const pct= stats.studentCount ? (count / stats.studentCount * 100).toFixed(1) : '0.0';
    doc.setFillColor(240, 244, 255);
    doc.roundedRect(x, y - 5, gradeW - 3, 18, 3, 3, 'F');
    doc.setFontSize(13); doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 121, 246);
    doc.text(`${count}`, x + 4, y + 5);
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.setTextColor(136, 146, 180);
    doc.text(`${g} (${pct}%)`, x + 4, y + 11);
  });

  y += 28;

  // ── Subject Averages ──
  doc.setFontSize(12); doc.setFont('helvetica', 'bold');
  doc.setTextColor(26, 32, 64);
  doc.text('Subject Averages', margin, y); y += 8;

  stats.subjectAverages.forEach((sa, i) => {
    const barMaxW = pageW - margin * 2 - 60;
    const barFill = (sa.avg / 100) * barMaxW;
    const grade   = Analytics.getGrade(sa.avg);
    doc.setFontSize(10); doc.setFont('helvetica', 'normal');
    doc.setTextColor(74, 82, 128);
    doc.text(sa.subject.substring(0, 20), margin, y + 3);
    doc.setFillColor(226, 232, 248);
    doc.roundedRect(margin + 55, y - 3, barMaxW, 8, 2, 2, 'F');
    doc.setFillColor(79, 121, 246);
    doc.roundedRect(margin + 55, y - 3, Math.max(barFill, 2), 8, 2, 2, 'F');
    doc.setFontSize(9); doc.setFont('helvetica', 'bold');
    doc.setTextColor(26, 32, 64);
    doc.text(`${sa.avg.toFixed(1)}%  ${grade}`, margin + 55 + barMaxW + 3, y + 3);
    y += 11;
    if (y > 270) { doc.addPage(); y = 20; }
  });

  y += 6;

  // ── Top 10 Students ──
  doc.setFontSize(12); doc.setFont('helvetica', 'bold');
  doc.setTextColor(26, 32, 64);
  doc.text('Top 10 Students', margin, y); y += 8;

  const ranked = stats.ranked.slice(0, 10);
  // Table header
  doc.setFillColor(79, 121, 246);
  doc.rect(margin, y - 4, pageW - margin * 2, 10, 'F');
  doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
  doc.text('Rank', margin + 2, y + 2);
  doc.text('Student Name',        margin + 16, y + 2);
  doc.text('Class',               margin + 80, y + 2);
  doc.text('Average',             margin + 120, y + 2);
  doc.text('Grade',               margin + 155, y + 2);
  y += 12;

  ranked.forEach((r, i) => {
    if (i % 2 === 0) {
      doc.setFillColor(248, 250, 255);
      doc.rect(margin, y - 4, pageW - margin * 2, 10, 'F');
    }
    doc.setTextColor(74, 82, 128); doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text(`#${i + 1}`, margin + 2, y + 2);
    doc.text(`${r.student.firstName} ${r.student.lastName}`, margin + 16, y + 2);
    doc.text(r.student.class, margin + 80, y + 2);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(79, 121, 246);
    doc.text(`${r.avg.toFixed(1)}%`, margin + 120, y + 2);
    doc.setTextColor(34, 197, 94);
    doc.text(Analytics.getGrade(r.avg), margin + 155, y + 2);
    y += 10;
    if (y > 270) { doc.addPage(); y = 20; }
  });

  // ── Footer ──
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFillColor(240, 244, 255);
    doc.rect(0, 285, pageW, 12, 'F');
    doc.setTextColor(136, 146, 180); doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text(`${school} — EduAnalytics Pro`, margin, 292);
    doc.text(`Page ${i} of ${pageCount}`, pageW - margin - 20, 292);
  }

  doc.save(`class-report-${new Date().toISOString().slice(0,10)}.pdf`);
  showToast('Class report generated!', 'success');
}

/* ── Individual Student Report ── */
function generateStudentReport() {
  const studentId = document.getElementById('reportStudent')?.value;
  if (!studentId) { showToast('Please select a student.', 'warning'); return; }

  const stats  = Analytics.studentStats(studentId);
  if (!stats)  { showToast('No data for this student.', 'warning'); return; }
  const { student } = stats;
  const school = DB.settings.schoolName;
  const year   = DB.settings.year;

  const { jsPDF } = window.jspdf;
  const doc  = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW= doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 0;

  // Header
  doc.setFillColor(79, 121, 246);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18); doc.setFont('helvetica', 'bold');
  doc.text('STUDENT REPORT CARD', margin, 14);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text(`${school}  ·  ${year}  ·  ${new Date().toLocaleDateString()}`, margin, 24);
  doc.setFontSize(12); doc.setFont('helvetica', 'bold');
  doc.text(`${student.firstName} ${student.lastName}`, margin, 33);

  y = 50;

  // Student Info
  doc.setTextColor(26, 32, 64);
  doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.text('Student Information', margin, y); y += 8;

  const infoItems = [
    ['Student ID', student.id], ['Class', student.class],
    ['Gender', student.gender], ['Email', student.email || '—'],
  ];
  infoItems.forEach(([label, val], i) => {
    const x = margin + (i % 2) * 90;
    if (i % 2 === 0 && i > 0) y += 14;
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(136, 146, 180);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 32, 64);
    doc.text(String(val), x, y + 6);
  });
  y += 20;

  // Performance Summary
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 32, 64);
  doc.text('Performance Summary', margin, y); y += 8;

  const perfItems = [
    ['Overall Average', stats.overallAvg.toFixed(1) + '%'],
    ['Grade',           stats.overallGrade],
    ['GPA',             stats.gpa + ' / 4.0'],
    ['Class Rank',      `#${stats.classRank} of ${stats.classSize}`],
    ['Percentile',      stats.percentile + '%'],
    ['Subjects Passed', `${stats.subjectsPassed} / ${getSubjects().length}`],
  ];

  const colW = (pageW - margin * 2) / 3;
  perfItems.forEach(([label, val], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x   = margin + col * colW;
    const cy  = y + row * 18;
    doc.setFillColor(240, 244, 255);
    doc.roundedRect(x, cy - 4, colW - 4, 14, 2, 2, 'F');
    doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(79, 121, 246);
    doc.text(String(val), x + 3, cy + 4);
    doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(136, 146, 180);
    doc.text(label, x + 3, cy + 9);
  });
  y += 44;

  // Marks Table
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 32, 64);
  doc.text('Marks Breakdown', margin, y); y += 8;

  // Table header
  doc.setFillColor(79, 121, 246);
  doc.rect(margin, y - 4, pageW - margin * 2, 10, 'F');
  doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
  const cols = ['Subject', 'Term 1', 'Term 2', 'Term 3', 'Average', 'Grade'];
  const cxs  = [margin+2, margin+48, margin+78, margin+108, margin+138, margin+165];
  cols.forEach((c, i) => doc.text(c, cxs[i], y + 2));
  y += 12;

  stats.subjectStats.forEach((ss, i) => {
    if (i % 2 === 0) { doc.setFillColor(248, 250, 255); doc.rect(margin, y-4, pageW-margin*2, 10, 'F'); }
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(74, 82, 128);
    doc.text(ss.subject.substring(0, 18), cxs[0], y + 2);
    TERMS.forEach((t, ti) => {
      const v = getMarkValue(student.id, t, ss.subject);
      doc.setFont('helvetica', v !== null && v < DB.settings.passMark ? 'bold' : 'normal');
      doc.setTextColor(v !== null && v < DB.settings.passMark ? 239 : 74, v !== null && v < DB.settings.passMark ? 68 : 82, 128);
      doc.text(v !== null ? String(v) : '—', cxs[ti+1], y + 2);
    });
    doc.setFont('helvetica', 'bold'); doc.setTextColor(79, 121, 246);
    doc.text(ss.avg.toFixed(1) + '%', cxs[4], y + 2);
    doc.setTextColor(34, 197, 94);
    doc.text(ss.grade, cxs[5], y + 2);
    y += 10;
  });

  y += 6;
  // Term averages
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 32, 64);
  doc.text('Term Averages', margin, y); y += 6;
  stats.termAverages.forEach(ta => {
    if (ta.avg === null) return;
    const barMaxW = 80;
    const barFill = (ta.avg / 100) * barMaxW;
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(74, 82, 128);
    doc.text(ta.term, margin, y + 3);
    doc.setFillColor(226, 232, 248); doc.roundedRect(margin + 26, y - 2, barMaxW, 7, 2, 2, 'F');
    doc.setFillColor(79, 121, 246); doc.roundedRect(margin + 26, y - 2, Math.max(barFill, 1), 7, 2, 2, 'F');
    doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 32, 64);
    doc.text(`${ta.avg.toFixed(1)}%`, margin + 112, y + 3);
    y += 12;
  });

  // Footer
  doc.setFillColor(240, 244, 255);
  doc.rect(0, 285, pageW, 12, 'F');
  doc.setTextColor(136, 146, 180); doc.setFontSize(8); doc.setFont('helvetica', 'normal');
  doc.text(`${school} — EduAnalytics Pro`, margin, 292);
  doc.text('Page 1 of 1', pageW - margin - 20, 292);

  doc.save(`report-${student.firstName}-${student.lastName}-${new Date().toISOString().slice(0,10)}.pdf`);
  showToast(`Report generated for ${student.firstName} ${student.lastName}!`, 'success');
}

/* ── Analytics Report ── */
function generateAnalyticsReport() {
  const stats = Analytics.classStats();
  if (!stats) { showToast('No data available.', 'warning'); return; }

  const school = DB.settings.schoolName;
  const { jsPDF } = window.jspdf;
  const doc  = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW= doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 0;

  // Header
  doc.setFillColor(79, 121, 246);
  doc.rect(0, 0, pageW, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18); doc.setFont('helvetica', 'bold');
  doc.text('ANALYTICS REPORT', margin, 14);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text(`${school}  ·  ${new Date().toLocaleDateString()}`, margin, 24);
  y = 44;

  // KPIs
  doc.setTextColor(26, 32, 64);
  doc.setFontSize(12); doc.setFont('helvetica', 'bold');
  doc.text('Key Performance Indicators', margin, y); y += 8;

  const kpis = [
    ['Total Students', stats.studentCount, '#4f79f6'],
    ['Class Average',  stats.avg.toFixed(1) + '%', '#22c55e'],
    ['Pass Rate',      stats.passRate + '%', '#14b8a6'],
    ['At-Risk',        stats.atRisk.length, '#ef4444'],
    ['Highest Score',  stats.max.toFixed(1) + '%', '#a855f7'],
    ['Std Deviation',  stats.stdDev.toFixed(1), '#f97316'],
  ];
  const kpiW = (pageW - margin * 2) / kpis.length;
  kpis.forEach(([label, val, color], i) => {
    const x = margin + i * kpiW;
    const [r, g, b] = color === '#4f79f6' ? [79,121,246] : color === '#22c55e' ? [34,197,94] :
      color === '#14b8a6' ? [20,184,166] : color === '#ef4444' ? [239,68,68] :
      color === '#a855f7' ? [168,85,247] : [249,115,22];
    doc.setFillColor(r, g, b, 0.1);
    doc.setDrawColor(r, g, b);
    doc.roundedRect(x, y - 5, kpiW - 4, 20, 3, 3, 'FD');
    doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(r, g, b);
    doc.text(String(val), x + 4, y + 6);
    doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(136, 146, 180);
    doc.text(label, x + 4, y + 12);
  });
  y += 30;

  // Subject performance table
  doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 32, 64);
  doc.text('Subject Performance Across Terms', margin, y); y += 8;

  // Header row
  doc.setFillColor(79, 121, 246);
  doc.rect(margin, y - 4, pageW - margin * 2, 10, 'F');
  doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
  const hdrs = ['Subject', 'Term 1 Avg', 'Term 2 Avg', 'Term 3 Avg', 'Overall Avg', 'Grade', 'Trend'];
  const hx   = [margin+2, margin+52, margin+90, margin+128, margin+166, margin+196, margin+218];
  hdrs.forEach((h, i) => doc.text(h, hx[i], y + 2));
  y += 12;

  getSubjects().forEach((sub, i) => {
    const t1  = Analytics.subjectAverage(sub, 'Term 1');
    const t2  = Analytics.subjectAverage(sub, 'Term 2');
    const t3  = Analytics.subjectAverage(sub, 'Term 3');
    const oa  = (t1 + t2 + t3) / 3;
    const trend = t3 - t1;
    if (i % 2 === 0) { doc.setFillColor(248, 250, 255); doc.rect(margin, y-4, pageW-margin*2, 10, 'F'); }
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(74, 82, 128);
    doc.text(sub, hx[0], y + 2);
    [t1, t2, t3, oa].forEach((v, j) => doc.text(v.toFixed(1) + '%', hx[j+1], y + 2));
    doc.setFont('helvetica', 'bold'); doc.setTextColor(34, 197, 94);
    doc.text(Analytics.getGrade(oa), hx[5], y + 2);
    doc.setTextColor(trend > 0 ? 34 : 239, trend > 0 ? 197 : 68, trend > 0 ? 94 : 68);
    doc.text((trend > 0 ? '+' : '') + trend.toFixed(1) + '%', hx[6], y + 2);
    y += 10;
    if (y > 185) { doc.addPage(); y = 20; }
  });

  // Footer
  doc.setFillColor(240, 244, 255); doc.rect(0, 197, pageW, 10, 'F');
  doc.setTextColor(136, 146, 180); doc.setFontSize(8); doc.setFont('helvetica', 'normal');
  doc.text(`${school} — EduAnalytics Pro Analytics Report`, margin, 204);

  doc.save(`analytics-report-${new Date().toISOString().slice(0,10)}.pdf`);
  showToast('Analytics report generated!', 'success');
}
