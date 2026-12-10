/* ═══════════════════════════════════════════════════════════
   ANALYTICS MODULE — Performance calculations & trend detection
   ═══════════════════════════════════════════════════════════ */

const Analytics = {

  /* ── Grade from score ── */
  getGrade(score) {
    const scale = DB.settings.gradingScale;
    for (const g of scale) {
      if (score >= g.min && score <= g.max) return g.letter;
    }
    return 'F';
  },

  getGradeColor(score) {
    const scale = DB.settings.gradingScale;
    for (const g of scale) {
      if (score >= g.min && score <= g.max) return g.color;
    }
    return '#ef4444';
  },

  getGradePoints(score) {
    const scale = DB.settings.gradingScale;
    for (const g of scale) {
      if (score >= g.min && score <= g.max) return g.points;
    }
    return 0;
  },

  isPassing(score) {
    return score >= DB.settings.passMark;
  },

  /* ── Student term average ── */
  termAverage(studentId, term) {
    const subjects = getSubjects();
    const scores   = subjects.map(s => getMarkValue(studentId, term, s)).filter(v => v !== null);
    if (!scores.length) return null;
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  },

  /* ── Student overall average (all terms) ── */
  overallAverage(studentId) {
    const avgs = TERMS.map(t => this.termAverage(studentId, t)).filter(v => v !== null);
    if (!avgs.length) return 0;
    return avgs.reduce((a, b) => a + b, 0) / avgs.length;
  },

  /* ── Subject average across all students ── */
  subjectAverage(subject, term = null) {
    const students = getStudents();
    const scores = students.flatMap(s => {
      if (term) {
        const v = getMarkValue(s.id, term, subject);
        return v !== null ? [v] : [];
      } else {
        return TERMS.map(t => getMarkValue(s.id, t, subject)).filter(v => v !== null);
      }
    });
    if (!scores.length) return 0;
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  },

  /* ── Full student statistics object ── */
  studentStats(studentId) {
    const student  = getStudent(studentId);
    if (!student) return null;
    const subjects = getSubjects();

    const termAverages = TERMS.map(t => ({
      term: t,
      avg:  this.termAverage(studentId, t),
    }));

    const overallAvg   = this.overallAverage(studentId);
    const overallGrade = this.getGrade(overallAvg);

    // Subject-wise averages
    const subjectStats = subjects.map(sub => {
      const scores = TERMS.map(t => getMarkValue(studentId, t, sub)).filter(v => v !== null);
      const avg    = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      return { subject: sub, avg, grade: this.getGrade(avg), scores };
    });

    // Best / Worst subject
    const withScores   = subjectStats.filter(s => s.avg > 0);
    const bestSubject  = withScores.length ? withScores.reduce((a, b) => a.avg > b.avg ? a : b) : null;
    const worstSubject = withScores.length ? withScores.reduce((a, b) => a.avg < b.avg ? a : b) : null;

    // Trend: compare last two terms
    const validTermAvgs = termAverages.filter(t => t.avg !== null);
    let trend = 'flat', trendDelta = 0;
    if (validTermAvgs.length >= 2) {
      const last = validTermAvgs[validTermAvgs.length - 1].avg;
      const prev = validTermAvgs[validTermAvgs.length - 2].avg;
      trendDelta = last - prev;
      if (trendDelta > 2)      trend = 'up';
      else if (trendDelta < -2) trend = 'down';
    }

    // GPA (4.0 scale)
    const allScores = getAllMarks().filter(m => m.studentId === studentId).map(m => m.score);
    const gpa = allScores.length
      ? allScores.reduce((a, b) => a + this.getGradePoints(b), 0) / allScores.length
      : 0;

    // Pass/fail per subject
    const subjectsPassed = subjectStats.filter(s => s.avg >= DB.settings.passMark).length;
    const subjectsFailed = subjects.length - subjectsPassed;

    // Percentile rank in class
    const classStudents = getStudents().filter(s => s.class === student.class);
    const classAvgs     = classStudents.map(s => this.overallAverage(s.id)).sort((a, b) => a - b);
    const rank          = classAvgs.filter(a => a <= overallAvg).length;
    const percentile    = classAvgs.length > 1 ? Math.round((rank / classAvgs.length) * 100) : 100;

    return {
      student, overallAvg, overallGrade,
      termAverages, subjectStats,
      bestSubject, worstSubject,
      trend, trendDelta,
      gpa: gpa.toFixed(2),
      subjectsPassed, subjectsFailed,
      percentile,
      classRank:  classStudents.length - rank + 1,
      classSize:  classStudents.length,
    };
  },

  /* ── Class statistics ── */
  classStats(term = null, className = null) {
    let students = getStudents();
    if (className) students = students.filter(s => s.class === className);
    if (!students.length) return null;

    const avgs = students.map(s => term ? this.termAverage(s.id, term) : this.overallAverage(s.id))
                         .filter(v => v !== null && v > 0);

    if (!avgs.length) return null;

    const avg    = avgs.reduce((a, b) => a + b, 0) / avgs.length;
    const sorted = [...avgs].sort((a, b) => a - b);
    const max    = sorted[sorted.length - 1];
    const min    = sorted[0];

    // Standard deviation
    const variance = avgs.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / avgs.length;
    const stdDev   = Math.sqrt(variance);

    // Median
    const mid    = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

    // Grade distribution
    const gradeDist = { 'A+': 0, 'A': 0, 'B': 0, 'C': 0, 'D': 0, 'F': 0 };
    avgs.forEach(a => { const g = this.getGrade(a); if (gradeDist[g] !== undefined) gradeDist[g]++; });

    // Pass rate
    const passed   = avgs.filter(a => a >= DB.settings.passMark).length;
    const passRate = Math.round((passed / avgs.length) * 100);

    // Subject averages
    const subjectAverages = getSubjects().map(sub => ({
      subject: sub,
      avg:     this.subjectAverage(sub, term),
    }));

    // Ranked students
    const ranked = students
      .map(s => ({ student: s, avg: term ? this.termAverage(s.id, term) : this.overallAverage(s.id) }))
      .filter(x => x.avg !== null && x.avg > 0)
      .sort((a, b) => b.avg - a.avg);

    // Top performer
    const topPerformer = ranked[0] || null;

    // At-risk students (below pass mark)
    const atRisk = students.filter(s => {
      const a = term ? this.termAverage(s.id, term) : this.overallAverage(s.id);
      return a !== null && a < DB.settings.passMark;
    });

    // Term progress (all terms)
    const termProgress = TERMS.map(t => ({
      term: t,
      avg:  students.reduce((sum, s) => {
        const a = this.termAverage(s.id, t);
        return sum + (a || 0);
      }, 0) / students.length,
    }));

    return {
      studentCount: students.length,
      avg, max, min, stdDev, median, passRate,
      gradeDist, subjectAverages,
      topPerformer, atRisk, ranked, termProgress,
    };
  },

  /* ── Most Improved Students (Term-over-Term) ── */
  mostImproved(topN = 5) {
    const students = getStudents();
    const improvements = students.map(s => {
      const t1 = this.termAverage(s.id, 'Term 1');
      const t3 = this.termAverage(s.id, 'Term 3') || this.termAverage(s.id, 'Term 2');
      if (t1 === null || t3 === null) return null;
      return { student: s, delta: t3 - t1, t1, t3 };
    }).filter(Boolean);

    return improvements
      .sort((a, b) => b.delta - a.delta)
      .slice(0, topN);
  },

  /* ── Trend data for line chart ── */
  termTrendData(subject = null) {
    const students = getStudents();
    return TERMS.map(term => {
      if (subject) {
        // Per-subject average across all students for this term
        const scores = students
          .map(s => getMarkValue(s.id, term, subject))
          .filter(v => v !== null);
        return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      } else {
        // Overall class average for this term
        const avgs = students
          .map(s => this.termAverage(s.id, term))
          .filter(v => v !== null);
        return avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : 0;
      }
    });
  },

  /* ── Rankings ── */
  getRankings(term = null, className = null) {
    let students = getStudents();
    if (className) students = students.filter(s => s.class === className);

    return students
      .map(s => {
        const avg = term && term !== 'all'
          ? this.termAverage(s.id, term)
          : this.overallAverage(s.id);

        // Correct subjectsPassed: per-subject average compared to pass mark
        const subjectsPassed = getSubjects().filter(sub => {
          if (term && term !== 'all') {
            // For a single term: use that term's mark for the subject
            const v = getMarkValue(s.id, term, sub);
            return v !== null && v >= DB.settings.passMark;
          } else {
            // For all terms: use the subject's average across all terms
            const scores = TERMS.map(t => getMarkValue(s.id, t, sub)).filter(v => v !== null);
            if (!scores.length) return false;
            const subAvg = scores.reduce((a, b) => a + b, 0) / scores.length;
            return subAvg >= DB.settings.passMark;
          }
        }).length;

        return {
          student: s,
          avg:     avg || 0,
          grade:   this.getGrade(avg || 0),
          subjectsPassed,
        };
      })
      .filter(x => x.avg > 0)
      .sort((a, b) => b.avg - a.avg)
      .map((x, i) => ({ ...x, rank: i + 1 }));
  },

  /* ── Performance category ── */
  getPerformanceCategory(avg) {
    if (avg >= 90) return { label: 'Outstanding', color: '#22c55e',  icon: 'fa-star'          };
    if (avg >= 80) return { label: 'Excellent',   color: '#4f79f6',  icon: 'fa-circle-check'  };
    if (avg >= 70) return { label: 'Good',        color: '#14b8a6',  icon: 'fa-thumbs-up'     };
    if (avg >= 60) return { label: 'Average',     color: '#eab308',  icon: 'fa-minus-circle'  };
    if (avg >= 50) return { label: 'Satisfactory',color: '#f97316',  icon: 'fa-triangle-exclamation' };
    return              { label: 'At Risk',       color: '#ef4444',  icon: 'fa-circle-xmark'  };
  },

  /* ── Stable student check ──
     A student is "Stable" if their term-over-term trend delta is within ±4 points
     AND they are passing (avg >= passMark).
     Stable students unlock the video background feature on their profile.
  ── */
  isStableStudent(studentId) {
    const stats = this.studentStats(studentId);
    if (!stats) return false;
    const passing = stats.overallAvg >= DB.settings.passMark;
    const stable  = stats.trend === 'flat';   // trend 'flat' = |delta| <= 2
    return passing && stable;
  },

  /* ── Avatar color palette ── */
  avatarColor(name) {
    const colors = ['#4f79f6','#a855f7','#22c55e','#f97316','#14b8a6','#ef4444','#eab308','#3a5fd4'];
    let hash = 0;
    for (const c of name) hash = (hash << 5) - hash + c.charCodeAt(0);
    return colors[Math.abs(hash) % colors.length];
  },

  initials(student) {
    return ((student.firstName[0] || '') + (student.lastName[0] || '')).toUpperCase();
  },
};
