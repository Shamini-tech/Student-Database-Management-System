const express = require('express');
const mongoose = require('mongoose');
const Student = require('../models/Student');
const auth = require('../middleware/authMiddleware');

const router = express.Router();

// CHANGED: Instead of forcing admin for everything globally, 
// we only enforce standard authentication globally using `auth`.
router.use(auth);

const TEXT_FIELDS = [
  'studentID', 'firstname', 'surname', 'address', 'gender', 'dob', 'mobile', 'email',
  'course', 'courseCode', 'faculty', 'deanOfFaculty', 'programLeader', 'courseTutor'
];
const GUARDIAN_FIELDS = ['relation', 'firstname', 'surname', 'address', 'mobile', 'email'];
const STATUS_FIELDS = ['home', 'oversea', 'accommodation', 'exchange', 'scholarship'];

// Whitelist what the client may set (stops totals/ranking/_id being injected)
function pickStudent(body = {}) {
  const out = {};
  for (const key of TEXT_FIELDS) {
    if (typeof body[key] === 'string') out[key] = body[key].trim();
  }
  if (body.guardian && typeof body.guardian === 'object') {
    out.guardian = {};
    for (const key of GUARDIAN_FIELDS) {
      if (typeof body.guardian[key] === 'string') out.guardian[key] = body.guardian[key].trim();
    }
  }
  if (body.status && typeof body.status === 'object') {
    out.status = {};
    for (const key of STATUS_FIELDS) {
      if (typeof body.status[key] === 'boolean') out.status[key] = body.status[key];
    }
  }
  if (Array.isArray(body.subjects)) {
    out.subjects = body.subjects
      .filter(s => s && typeof s.name === 'string')
      .map(s => ({ name: s.name.trim(), score: Number(s.score) }));
  }
  return out;
}

function handleError(res, err) {
  if (err.code === 11000) {
    return res.status(409).json({ message: 'A student with that Student ID already exists.' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map(e => e.message).join(' ') });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for "${err.path}".` });
  }
  console.error(err);
  res.status(500).json({ message: 'Server error' });
}

function checkId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid student id.' });
  }
  next();
}

// List all students (newest first) - Accessible by any logged-in user
router.get('/', async (req, res) => {
  try {
    res.json(await Student.find().sort({ createdAt: -1 }));
  } catch (err) {
    handleError(res, err);
  }
});

// Add a student - Accessible by any logged-in user
router.post('/', async (req, res) => {
  try {
    const student = new Student(pickStudent(req.body));
    await student.save();
    res.status(201).json(student);
  } catch (err) {
    handleError(res, err);
  }
});

// Update a student - Accessible by any logged-in user
router.put('/:id', checkId, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    student.set(pickStudent(req.body));
    await student.save();          // runs validation + recalculates totals
    res.json(student);
  } catch (err) {
    handleError(res, err);
  }
});

// Delete a student - Accessible by any logged-in user
router.delete('/:id', checkId, async (req, res) => {
  try {
    const deleted = await Student.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Student not found.' });
    res.json({ message: 'Student deleted successfully' });
  } catch (err) {
    handleError(res, err);
  }
});

module.exports = router;