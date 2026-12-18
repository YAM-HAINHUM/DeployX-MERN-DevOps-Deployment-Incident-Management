const mongoose = require('mongoose');

const environmentSchema = new mongoose.Schema({
  name: { type: String, enum: ['development', 'staging', 'production'], required: true },
  url: { type: String, required: true },
  healthCheckUrl: { type: String, default: '' },
  status: { type: String, enum: ['healthy', 'unhealthy', 'unknown'], default: 'unknown' },
  lastChecked: { type: Date, default: null },
  responseTime: { type: Number, default: null },
});

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  type: { type: String, enum: ['api', 'frontend', 'database', 'worker', 'other'], default: 'api' },
  environments: [environmentSchema],
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
