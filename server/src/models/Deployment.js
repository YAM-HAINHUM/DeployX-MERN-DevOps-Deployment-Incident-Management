const mongoose = require('mongoose');

const deploymentSchema = new mongoose.Schema({
  version: { type: String, required: true, trim: true },
  environment: { type: String, enum: ['development', 'staging', 'production'], required: true },
  status: { type: String, enum: ['pending', 'running', 'success', 'failed', 'rolled_back'], default: 'pending' },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
  deployedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  notes: { type: String, default: '' },
  commitHash: { type: String, default: '' },
  duration: { type: Number, default: null },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('Deployment', deploymentSchema);
