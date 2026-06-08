require('dotenv').config();

module.exports = {
  oceanApiKey: process.env.OCEAN_API_KEY,
  prospeoApiKey: process.env.PROSPEO_API_KEY,
  brevoApiKey: process.env.BREVO_API_KEY,
  brevoSenderName: process.env.BREVO_SENDER_NAME || 'Your Name',
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || 'you@yourdomain.com',
  useMockData: process.env.USE_MOCK_DATA === 'true',
  logLevel: process.env.LOG_LEVEL || 'info',
};
