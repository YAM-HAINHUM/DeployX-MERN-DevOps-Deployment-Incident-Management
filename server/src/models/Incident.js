const mongoose = require('mongoose');

const timelineSchema = new mongoose.Schema({
  action: { type: String, required: true },
  note: { type: String, default: '' },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  timestamp: { type: Date, default: Date.now },
});

const incidentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], required: true },
  status: { type: String, enum: ['open', 'investigating', 'resolved', 'closed'], default: 'open' },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resolvedAt: { type: Date, default: null },
  timeline: [timelineSchema],
}, { timestamps: true });

module.exports = mongoose.model('Incident', incidentSchema);
