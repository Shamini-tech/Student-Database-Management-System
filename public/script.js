(() => {
  'use strict';

  // ---- Auth guard -------------------------------------------------------
  const token = localStorage.getItem('token');
  if (!token) { location.replace('/login.html'); return; }

  const $ = id => document.getElementById(id);

  function logout() {
    localStorage.removeItem('token');
    location.replace('/login.html');
  }

  // ---- API helper -------------------------------------------------------
  async function api(path, options = {}) {
    const res = await fetch('/api' + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    });

    let data = null;
    try { data = await res.json(); } catch { /* non-JSON response */ }

    if (res.status === 401) { logout(); throw new Error('Session expired. Please log in again.'); }
    if (!res.ok) throw new Error((data && data.message) || `Request failed (${res.status})`);
    return data;
  }

  // ---- UI helpers -------------------------------------------------------
  let messageTimer;
  function showMessage(text, type = 'success', sticky = false) {
    const box = $('message');
    box.textContent = text;
    box.className = `message ${type}`;
    box.hidden = false;
    clearTimeout(messageTimer);
    if (!sticky) messageTimer = setTimeout(() => { box.hidden = true; }, 4000);
  }

  const TEXT_FIELDS = [
    'studentID', 'firstname', 'surname', 'address', 'gender', 'dob', 'mobile', 'email',
    'course', 'courseCode', 'faculty', 'deanOfFaculty', 'programLeader', 'courseTutor'
  ];
  const subjectInputs = () => [...document.querySelectorAll('.subject-score')];

  // ---- Totals (same thresholds as utils/grading.js; the server's value is what gets saved) ----
  function rankingFor(avg) {
    if (avg >= 70) return 'First Class';
    if (avg >= 60) return 'Second Class Upper';
    if (avg >= 50) return 'Second Class Lower';
    if (avg >= 40) return 'Third Class';
    return 'Fail';
  }

  function readSubjects() {
    return subjectInputs()
      .filter(input => input.value !== '')
      .map(input => ({ name: input.dataset.name, score: Number(input.value) }));
  }

  function calculateTotals() {
    const subjects = readSubjects();
    if (subjects.length === 0) {
      $('displayTotal').value = '';
      $('displayAvg').value = '';
      $('displayRanking').value = '';
      return;
    }
    const total = subjects.reduce((sum, s) => sum + s.score, 0);
    const avg = Math.round((total / subjects.length) * 100) / 100;
    $('displayTotal').value = total;
    $('displayAvg').value = avg + '%';
    $('displayRanking').value = rankingFor(avg);
  }

  // ---- Form <-> data ----------------------------------------------------
  const yes = id => $(id).value === 'Yes';
  const yesNo = flag => (flag ? 'Yes' : 'No');

  function collectForm() {
    const data = {};
    TEXT_FIELDS.forEach(id => { data[id] = $(id).value.trim(); });

    data.guardian = {
      relation: $('guardianRelation').value,
      firstname: $('guardianFirstname').value.trim(),
      surname: $('guardianSurname').value.trim(),
      address: $('guardianAddress').value.trim(),
      mobile: $('guardianMobile').value.trim(),
      email: $('guardianEmail').value.trim()
    };
    data.status = {
      home: yes('statusHome'),
      oversea: yes('statusOversea'),
      accommodation: yes('statusAccom'),
      exchange: yes('statusExchange'),
      scholarship: yes('statusScholarship')
    };
    data.subjects = readSubjects();
    return data;
  }

  function resetForm() {
    $('studentForm').reset();
    $('recordMongoId').value = '';
    $('btnSave').textContent = 'AddNew / Save';
    calculateTotals();
  }

  function fillForm(student) {
    TEXT_FIELDS.forEach(id => { $(id).value = student[id] ?? ''; });

    const g = student.guardian || {};
    $('guardianRelation').value = g.relation || 'Father';
    $('guardianFirstname').value = g.firstname || '';
    $('guardianSurname').value = g.surname || '';
    $('guardianAddress').value = g.address || '';
    $('guardianMobile').value = g.mobile || '';
    $('guardianEmail').value = g.email || '';

    const st = student.status || {};
    $('statusHome').value = yesNo(st.home ?? true);
    $('statusOversea').value = yesNo(st.oversea ?? false);
    $('statusAccom').value = yesNo(st.accommodation ?? true);
    $('statusExchange').value = yesNo(st.exchange ?? false);
    $('statusScholarship').value = yesNo(st.scholarship ?? true);

    const scores = new Map((student.subjects || []).map(s => [s.name, s.score]));
    subjectInputs().forEach(input => {
      input.value = scores.has(input.dataset.name) ? scores.get(input.dataset.name) : '';
    });

    $('recordMongoId').value = student._id;
    $('btnSave').textContent = 'Update Student';
    calculateTotals();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---- Records table ----------------------------------------------------
  let students = [];
  let isAdmin = false;

  function cell(text) {
    const td = document.createElement('td');
    td.textContent = text;   // textContent (not innerHTML) so stored names can't inject HTML
    return td;
  }

  function renderTable() {
    const body = $('recordsTableBody');
    body.replaceChildren();

    if (students.length === 0) {
      const tr = document.createElement('tr');
      const td = cell('No student records yet.');
      td.colSpan = 7;
      td.className = 'empty-row';
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }

    students.forEach(s => {
      const tr = document.createElement('tr');
      tr.append(
        cell(s.studentID),
        cell(`${s.firstname} ${s.surname}`),
        cell(s.course || '-'),
        cell(s.totalScore),
        cell(`${s.average}%`),
        cell(s.ranking)
      );

      const actions = document.createElement('td');
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'btn-edit';
      edit.textContent = isAdmin ? 'Edit' : 'View';
      edit.addEventListener('click', () => fillForm(s));

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-danger';
      del.textContent = 'Delete';
      del.addEventListener('click', () => deleteStudent(s));

      actions.append(edit);
      if (isAdmin) actions.append(del);
      tr.appendChild(actions);
      body.appendChild(tr);
    });
  }

  async function loadStudents() {
    try {
      students = await api('/students');
      renderTable();
    } catch (err) {
      showMessage(err.message, 'error', true);
    }
  }

  async function deleteStudent(s) {
    if (!confirm(`Delete ${s.firstname} ${s.surname} (${s.studentID})? This cannot be undone.`)) return;
    try {
      await api(`/students/${s._id}`, { method: 'DELETE' });
      if ($('recordMongoId').value === s._id) resetForm();
      showMessage('Student deleted.');
      await loadStudents();
    } catch (err) {
      showMessage(err.message, 'error');
    }
  }

  // ---- Events -----------------------------------------------------------
  $('studentForm').addEventListener('submit', async e => {
    e.preventDefault();

    const id = $('recordMongoId').value;
    const saveBtn = $('btnSave');
    saveBtn.disabled = true;

    try {
      await api(id ? `/students/${id}` : '/students', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(collectForm())
      });
      showMessage(id ? 'Student updated successfully.' : 'Student saved successfully.');
      resetForm();
      await loadStudents();
    } catch (err) {
      showMessage(err.message, 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  $('btnReset').addEventListener('click', resetForm);
  $('btnCalculate').addEventListener('click', calculateTotals);
  $('btnLogout').addEventListener('click', logout);
  subjectInputs().forEach(input => input.addEventListener('input', calculateTotals));

  // ---- Start-up: confirm the token is still valid, then load data -----------
  (async () => {
    try {
      const me = await api('/auth/me');
      $('userName').textContent = me.name;

      isAdmin = me.role === 'admin';
      if (!isAdmin) {
        $('studentForm').querySelectorAll('input, select, button').forEach(el => { el.disabled = true; });
        document.querySelector('.button-bar').style.display = 'none';
        // Grey example text would look like real values on a read-only record
        $('studentForm').querySelectorAll('input').forEach(el => { el.placeholder = ''; });
        if (me.role !== 'demo') {
          showMessage('Your account is not authorised to view student records. Ask an administrator to grant access.', 'error', true);
          return;
        }
        showMessage('View-only demo with made-up students. Click View on a record to see its details.', 'success', true);
      }
      await loadStudents();
    } catch (err) {
      showMessage(err.message, 'error', true);
    }
  })();
})();
