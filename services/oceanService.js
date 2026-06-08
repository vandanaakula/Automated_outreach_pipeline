const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/rateLimiter');
const mockData = require('../mocks/ocean.json');

/**
 * Service to interact with Ocean.io API
 * Takes a seed domain and returns lookalike domains.
 */
async function getLookalikeCompanies(seedDomain) {
  // If USE_MOCK_DATA is true, return the sample JSON output instead of consuming credits
  if (config.useMockData) {
    logger.info(`[MOCK] Fetching lookalike companies from Ocean.io for ${seedDomain}...`);
    return mockData;
  }

  try {
    logger.info(`Fetching lookalike companies from Ocean.io for ${seedDomain}...`);
    
    const response = await withRetry(() =>
      axios.post(
        'https://api.ocean.io/v3/search/companies',
        {
          "size": 10,
          "companiesFilters": {
            "lookalikeDomains": [seedDomain]
          }
        },
        {
          headers: {
            'X-Api-Token': config.oceanApiKey,
            'Content-Type': 'application/json'
          }
        }
      )
    );
    
    // Extract domain from the companies array returned by the API
    const companies = response.data.companies || [];
    return companies.map(item => item?.company?.domain || item?.company?.website);
  } catch (error) {
    logger.error('Failed to fetch from Ocean.io: ' + error.message);
    throw error;
  }
}

module.exports = {
  getLookalikeCompanies
};
