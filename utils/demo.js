// Optional public demo: set DEMO_EMAIL and DEMO_PASSWORD to create a view-only
// account with a few made-up students.
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Student = require('../models/Student');

const NAMES = [
  ['Arun', 'Kumar', 'Male'], ['Divya', 'Ramesh', 'Female'], ['Karthik', 'Selvam', 'Male'],
  ['Meena', 'Prakash', 'Female'], ['Rahul', 'Nair', 'Male'], ['Sneha', 'Iyer', 'Female']
];
const MARKS = [[82, 76, 91], [65, 71, 68], [55, 49, 61], [88, 93, 90], [42, 47, 40], [30, 38, 35]];
const SUBJECTS = ['JavaScript', 'Spreadsheet', 'System Analysis'];

const sampleStudents = () => NAMES.map(([firstname, surname, gender], i) => ({
  studentID: `DEMO00${i + 1}`,
  firstname,
  surname,
  gender,
  course: 'BSc Information Systems',
  courseCode: 'DEMO101',
  email: `${firstname.toLowerCase()}@example.com`,
  subjects: SUBJECTS.map((name, j) => ({ name, score: MARKS[i][j] })),
  isDemo: true
}));

module.exports = async function setupDemo() {
  const email = (process.env.DEMO_EMAIL || '').trim().toLowerCase();
  const password = process.env.DEMO_PASSWORD || '';
  if (!email || !password) return;

  const existing = await User.findOne({ email });
  if (existing && existing.role !== 'demo') {
    console.warn('DEMO_EMAIL belongs to a normal account. Choose a different email.');
    return;
  }
  if (!existing) {
    await User.create({ name: 'Demo Viewer', email, password: await bcrypt.hash(password, 10), role: 'demo' });
    console.log('Demo account created.');
  }
  if ((await Student.countDocuments({ isDemo: true })) === 0) {
    await Student.create(sampleStudents());
    console.log('Sample students added.');
  }
};
