const mongoose = require('mongoose');
const { summarize } = require('../utils/grading');

const subjectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  score: { type: Number, required: true, min: [0, 'Marks cannot be below 0.'], max: [100, 'Marks cannot be above 100.'] }
}, { _id: false });

const studentSchema = new mongoose.Schema({
  studentID: { type: String, required: [true, 'Student ID is required.'], unique: true, trim: true },
  firstname: { type: String, required: [true, 'Firstname is required.'], trim: true },
  surname: { type: String, required: [true, 'Surname is required.'], trim: true },
  address: { type: String, default: '', trim: true },
  gender: { type: String, enum: ['Female', 'Male', 'Other'], default: 'Female' },
  dob: { type: String, default: '', trim: true },
  mobile: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true },

  // Guardian details (the form calls this "Guidance / Guardian")
  guardian: {
    relation: { type: String, default: 'Father' },
    firstname: { type: String, default: '' },
    surname: { type: String, default: '' },
    address: { type: String, default: '' },
    mobile: { type: String, default: '' },
    email: { type: String, default: '' }
  },

  // Academic course details
  course: { type: String, default: '' },
  courseCode: { type: String, default: '' },
  faculty: { type: String, default: '' },
  deanOfFaculty: { type: String, default: '' },
  programLeader: { type: String, default: '' },
  courseTutor: { type: String, default: '' },

  // Student status dropdowns
  status: {
    home: { type: Boolean, default: true },
    oversea: { type: Boolean, default: false },
    accommodation: { type: Boolean, default: true },
    exchange: { type: Boolean, default: false },
    scholarship: { type: Boolean, default: true }
  },

  subjects: [subjectSchema],

  // Always computed on the server from `subjects` - never trusted from the client
  totalScore: { type: Number, default: 0 },
  average: { type: Number, default: 0 },
  ranking: { type: String, default: 'Pending' },

  // Sample records that the public demo account may see
  isDemo: { type: Boolean, default: false },

  createdAt: { type: Date, default: Date.now }
});

// Recalculate before every validation/save.
// (Mongoose 9 hooks don't take `next` - a plain function is enough.)
studentSchema.pre('validate', function () {
  const { totalScore, average, ranking } = summarize(this.subjects);
  this.totalScore = totalScore;
  this.average = average;
  this.ranking = ranking;
});

module.exports = mongoose.model('Student', studentSchema);
