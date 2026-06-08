const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/rateLimiter');
const mockData = require('../mocks/brevo.json');

/**
 * Service to interact with Brevo API
 * Takes a list of verified contacts and sends automated emails.
 */
async function sendOutreachEmails(contacts) {
  // If USE_MOCK_DATA is true, return the sample JSON output without actually sending emails
  if (config.useMockData) {
    logger.info(`[MOCK] Sending ${contacts.length} emails via Brevo...`);
    return mockData;
  }

  try {
    logger.info(`Sending ${contacts.length} personalized emails via Brevo...`);
    
    // Transform contacts into Brevo payload
    const messages = contacts.map(contact => ({
      to: [{ email: contact.email, name: contact.name }],
      params: {
        FIRSTNAME: contact.name.split(' ')[0], // Pass dynamic variables to template
        COMPANY: contact.companyDomain
      }
    }));

    const payload = {
      sender: { name: config.brevoSenderName, email: config.brevoSenderEmail },
      messageVersions: messages,
      subject: "Connecting regarding {{params.COMPANY}}",
      htmlContent: `
        <p>Hi {{params.FIRSTNAME}},</p>
        <p>I was looking into {{params.COMPANY}} and was really impressed by your team's trajectory. We specialize in helping companies similar to yours scale their operations efficiently.</p>
        <p>I'd love to share a few ideas on how we could help {{params.COMPANY}} achieve even better results. Would you be open to a brief 10-minute chat next week?</p>
        <p>Best regards,<br/>${config.brevoSenderName}</p>
      `
    };

    const response = await withRetry(() =>
      axios.post(
        'https://api.brevo.com/v3/smtp/email',
        payload,
        {
          headers: {
            'api-key': config.brevoApiKey,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          }
        }
      )
    );

    return response.data;
  } catch (error) {
    logger.error('Failed to send emails via Brevo: ' + error.message);
    throw error;
  }
}

module.exports = {
  sendOutreachEmails
};
