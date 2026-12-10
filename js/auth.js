/* ═══════════════════════════════════════════════════════════
   AUTH MODULE — Role-based access control
   Roles:
     admin   → full system editing (demo access)
     student → enter name     → can only edit own kinetic profile
   ═══════════════════════════════════════════════════════════ */

const Auth = {

  /* ── Session storage keys ── */
  _ROLE_KEY:    'edu_role',
  _NAME_KEY:    'edu_name',
  _STUID_KEY:   'edu_student_id',

  /* ── Current session ── */
  role:      null,   // 'admin' | 'student' | null
  name:      null,   // display name
  studentId: null,   // matched student ID (student role only)

  /* ── Init: restore from sessionStorage ── */
  init() {
    this.role      = sessionStorage.getItem(this._ROLE_KEY)   || null;
    this.name      = sessionStorage.getItem(this._NAME_KEY)   || null;
    this.studentId = sessionStorage.getItem(this._STUID_KEY)  || null;
  },

  /* ── Persist session ── */
  _save() {
    sessionStorage.setItem(this._ROLE_KEY,   this.role      || '');
    sessionStorage.setItem(this._NAME_KEY,   this.name      || '');
    sessionStorage.setItem(this._STUID_KEY,  this.studentId || '');
  },

  /* ── Login as admin (demo role; replace with server authentication for production) ── */
  loginAdmin() {
    this.role      = 'admin';
    this.name      = 'Admin';
    this.studentId = null;
    this._save();
    return true;
  },

  /* ── Login as student ── */
  loginStudent(fullName) {
    const trimmed = fullName.trim();
    if (!trimmed) return { ok: false, msg: 'Please enter your name.' };

    // Try to match against student records (case-insensitive)
    const students = getStudents();
    const match = students.find(s =>
      `${s.firstName} ${s.lastName}`.toLowerCase() === trimmed.toLowerCase()
    );

    this.role      = 'student';
    this.name      = match ? `${match.firstName} ${match.lastName}` : trimmed;
    this.studentId = match ? match.id : null;
    this._save();
    return { ok: true, matched: !!match };
  },

  /* ── Logout ── */
  logout() {
    this.role = null; this.name = null; this.studentId = null;
    sessionStorage.removeItem(this._ROLE_KEY);
    sessionStorage.removeItem(this._NAME_KEY);
    sessionStorage.removeItem(this._STUID_KEY);
  },

  /* ── Is logged in ── */
  isLoggedIn() { return !!this.role; },
  isAdmin()    { return this.role === 'admin'; },
  isStudent()  { return this.role === 'student'; },

  /* ─────────────────────────────────────────────────────────
     PERMISSION CHECKS
     ───────────────────────────────────────────────────────── */

  /* Can edit system data: add/remove students, marks, settings */
  canEditSystem() {
    return this.role === 'admin';
  },

  /* Can edit a specific student's kinetic profile customisation */
  canEditProfile(studentId) {
    if (this.role === 'admin') return true;
    // Students can only edit their own profile
    if (this.role === 'student' && this.studentId && this.studentId === studentId) return true;
    return false;
  },

  /* Can view the page at all (all logged-in users) */
  canView() { return !!this.role; },

  /* ── Utility: show a "no permission" toast ── */
  denyToast(action = 'perform this action') {
    showToast(`Access denied — only admins can ${action}.`, 'error', 4000);
  },
};
