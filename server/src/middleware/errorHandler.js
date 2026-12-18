const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let statusCode = err.statusCode || err.status || 500;
  let message = statusCode >= 500 ? 'Internal server error' : (err.message || 'Request failed');

  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource ID';
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'Value';
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((error) => error.message).join(', ');
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body';
  }

  const safeMessage = String(message).replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]');
  if (statusCode >= 500) {
    const safeStack = String(err.stack || safeMessage)
      .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]');
    console.error(`API error ${req.method} ${req.path}: ${safeStack}`);
  }

  res.status(statusCode).json({ message: safeMessage });
};

module.exports = errorHandler;
