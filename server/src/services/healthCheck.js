const axios = require('axios');

const performHealthCheck = async (url) => {
  const timeout = parseInt(process.env.HEALTH_CHECK_TIMEOUT) || 5000;
  const start = Date.now();
  try {
    const response = await axios.get(url, {
      timeout,
      validateStatus: (status) => status < 500,
      maxRedirects: 3,
    });
    const responseTime = Date.now() - start;
    return {
      status: response.status < 400 ? 'healthy' : 'unhealthy',
      responseTime,
      statusCode: response.status,
    };
  } catch (err) {
    return {
      status: 'unhealthy',
      responseTime: Date.now() - start,
      statusCode: null,
      error: err.message,
    };
  }
};

module.exports = { performHealthCheck };
