/* ═══════════════════════════════════════════════════════════
   DATA MODULE — Storage, CRUD, State
   ═══════════════════════════════════════════════════════════ */

const DB = {
  // ── Settings ──
  settings: {
    schoolName: 'Springfield Academy',
    year: '2025–2026',
    passMark: 50,
    subjects: ['Mathematics', 'English', 'Science', 'History', 'Geography', 'Computer Science', 'Physical Education', 'Art'],
    gradingScale: [
      { letter: 'A+', min: 90, max: 100, points: 4.0, color: '#22c55e' },
      { letter: 'A',  min: 80, max: 89,  points: 4.0, color: '#22c55e' },
      { letter: 'B',  min: 70, max: 79,  points: 3.0, color: '#4f79f6' },
      { letter: 'C',  min: 60, max: 69,  points: 2.0, color: '#eab308' },
      { letter: 'D',  min: 50, max: 59,  points: 1.0, color: '#f97316' },
      { letter: 'F',  min: 0,  max: 49,  points: 0.0, color: '#ef4444' },
    ]
  },

  // ── Students ──
  students: [],

  // ── Marks ── { studentId, term, subject, score }
  marks: [],

  // ── Next ID counter ──
  nextId: 1000,
};

/* ── Persistence ── */
const DATA_VERSION = 2; // bump this to force regeneration of sample data

function saveData() {
  localStorage.setItem('eduAnalytics_db', JSON.stringify({ ...DB, _v: DATA_VERSION }));
}

function loadData() {
  try {
    const stored = localStorage.getItem('eduAnalytics_db');
    if (stored) {
      const parsed = JSON.parse(stored);
      // If old version, discard and regenerate
      if ((parsed._v || 1) < DATA_VERSION) {
        localStorage.removeItem('eduAnalytics_db');
        return;
      }
      Object.assign(DB.settings, parsed.settings || {});
      DB.students = parsed.students || [];
      DB.marks    = parsed.marks    || [];
      DB.nextId   = parsed.nextId   || 1000;
    }
  } catch(e) { console.warn('Failed to load data:', e); }
}

/* ── Student CRUD ── */
function generateId() {
  return 'STU-' + String(DB.nextId++).padStart(4, '0');
}

function addStudent(data) {
  const student = {
    id:        generateId(),
    firstName: data.firstName.trim(),
    lastName:  data.lastName.trim(),
    class:     data.class.trim(),
    dob:       data.dob || '',
    gender:    data.gender || 'Male',
    email:     data.email || '',
    parent:    data.parent || '',
    createdAt: new Date().toISOString(),
  };
  DB.students.push(student);
  saveData();
  return student;
}

function updateStudent(id, data) {
  const idx = DB.students.findIndex(s => s.id === id);
  if (idx === -1) return null;
  DB.students[idx] = { ...DB.students[idx], ...data };
  saveData();
  return DB.students[idx];
}

function deleteStudent(id) {
  DB.students = DB.students.filter(s => s.id !== id);
  DB.marks    = DB.marks.filter(m => m.studentId !== id);
  saveData();
}

function getStudent(id) {
  return DB.students.find(s => s.id === id) || null;
}

function getStudents() { return [...DB.students]; }

/* ── Marks CRUD ── */
function setMark(studentId, term, subject, score) {
  const existing = DB.marks.findIndex(
    m => m.studentId === studentId && m.term === term && m.subject === subject
  );
  const entry = { studentId, term, subject, score: parseFloat(score) || 0 };
  if (existing >= 0) { DB.marks[existing] = entry; }
  else               { DB.marks.push(entry); }
  saveData();
}

function getMarks(studentId, term = null) {
  return DB.marks.filter(m =>
    m.studentId === studentId && (term ? m.term === term : true)
  );
}

function getMarkValue(studentId, term, subject) {
  const m = DB.marks.find(m => m.studentId === studentId && m.term === term && m.subject === subject);
  return m ? m.score : null;
}

function getAllMarks() { return [...DB.marks]; }

/* ── Subjects ── */
function getSubjects() { return [...DB.settings.subjects]; }

function addSubjectToSettings(name) {
  if (!DB.settings.subjects.includes(name)) {
    DB.settings.subjects.push(name);
    saveData();
    return true;
  }
  return false;
}

function removeSubject(name) {
  DB.settings.subjects = DB.settings.subjects.filter(s => s !== name);
  DB.marks = DB.marks.filter(m => m.subject !== name);
  saveData();
}

/* ── Classes ── */
function getClasses() {
  return [...new Set(DB.students.map(s => s.class).filter(Boolean))].sort();
}

/* ── Terms ── */
const TERMS = ['Term 1', 'Term 2', 'Term 3'];

/* ── Settings (write) — managed by app.js window.saveSettings override ── */
function getSettings() { return { ...DB.settings }; }

/* ── Sample Data Loader ── */
function _loadSampleData() {
  // Clear existing
  DB.students = [];
  DB.marks    = [];
  DB.nextId   = 1000;

  const firstNames = ['Emma','Liam','Olivia','Noah','Ava','Elijah','Sophia','James','Isabella','Oliver',
                      'Mia','William','Charlotte','Benjamin','Amelia','Lucas','Harper','Mason','Evelyn','Logan',
                      'Abigail','Ethan','Emily','Michael','Elizabeth','Alexander','Sofia','Daniel','Avery','Jacob'];
  const lastNames  = ['Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Wilson','Taylor',
                      'Anderson','Thomas','Jackson','White','Harris','Martin','Thompson','Moore','Allen','Young'];
  const classes    = ['Grade 9A','Grade 9B','Grade 10A','Grade 10B','Grade 11A'];

  // Generate 25 students
  for (let i = 0; i < 25; i++) {
    const student = addStudent({
      firstName: firstNames[i],
      lastName:  lastNames[i % lastNames.length],
      class:     classes[i % classes.length],
      dob:       `200${5 + (i%4)}-${String((i%12)+1).padStart(2,'0')}-15`,
      gender:    i % 3 === 0 ? 'Female' : 'Male',
      email:     `${firstNames[i].toLowerCase()}.${lastNames[i % lastNames.length].toLowerCase()}@school.edu`,
      parent:    `${lastNames[i % lastNames.length]} Family`,
    });

    // Generate marks with realistic, varied data showing clear term-over-term trends
    // Each student has a "trajectory": improving, declining, peak-then-drop, steady, or rocky
    const trajectories = ['improving','declining','peak','steady','rocky'];
    const traj = trajectories[i % trajectories.length];

    // Seeded pseudo-random for reproducibility
    const seed = (n) => Math.abs(Math.sin(i * 97 + n * 43) * 10000) % 1;

    TERMS.forEach((term, ti) => {
      DB.settings.subjects.forEach((subject, si) => {
        // Base talent per student (40–85)
        const base = 40 + (((i * 13) + (si * 7)) % 46);

        // Per-subject strength/weakness offset (-12 to +12)
        const subjectBias = Math.round((seed(si) - 0.5) * 24);

        // Term trend delta — large enough to be visually clear
        let termDelta = 0;
        if (traj === 'improving') {
          // +6 to +12 per term
          termDelta = ti * (7 + Math.round(seed(ti + 1) * 5));
        } else if (traj === 'declining') {
          // -5 to -10 per term
          termDelta = ti * -(6 + Math.round(seed(ti + 2) * 4));
        } else if (traj === 'peak') {
          // Rise then fall: T1 low, T2 peak, T3 back down
          termDelta = ti === 0 ? 0 : ti === 1 ? 14 + Math.round(seed(3) * 6) : 4 + Math.round(seed(4) * 4);
        } else if (traj === 'steady') {
          // Small random oscillation ±4
          termDelta = Math.round((seed(ti + 5) - 0.5) * 8);
        } else {
          // Rocky: big swings each term
          const swings = [0, -10, 8, -6, 12, -8];
          termDelta = swings[ti] || 0;
        }

        // Small random noise ±5 for realism
        const noise = Math.round((seed(si + ti + 7) - 0.5) * 10);

        let score = Math.round(base + subjectBias + termDelta + noise);
        score = Math.max(10, Math.min(100, score));
        setMark(student.id, term, subject, score);
      });
    });
  }

  saveData();
  return DB.students.length;
}

/* ── Export / Import ── */
function exportDataJSON() {
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'eduanalytics-backup.json';
  a.click();
  URL.revokeObjectURL(url);
}

// Alias for internal use
window._loadSampleData = _loadSampleData;

/* ── CSV export implementation (named _doExportCSV to avoid collision with app.js wrapper) ── */
function _doExportCSV() {
  const subjects = getSubjects();
  const terms    = TERMS;
  const rows     = [['ID','Name','Class','Gender',
    ...terms.flatMap(t => subjects.map(s => `${t} - ${s}`)),
    'Overall Average','Grade'
  ]];

  DB.students.forEach(s => {
    const row = [s.id, `${s.firstName} ${s.lastName}`, s.class, s.gender];
    terms.forEach(t => {
      subjects.forEach(sub => {
        const v = getMarkValue(s.id, t, sub);
        row.push(v !== null ? v : '');
      });
    });
    const stats = Analytics.studentStats(s.id);
    row.push(stats.overallAvg.toFixed(1));
    row.push(stats.overallGrade);
    rows.push(row);
  });

  const csv  = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'student-marks.csv';
  a.click();
  URL.revokeObjectURL(url);
}
