const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/rateLimiter');
const mockData = require('../mocks/prospeo.json');

/**
 * Service to interact with Prospeo API
 * Takes an array of domains and returns decision makers with LinkedIn URLs and verified emails.
 */
async function getDecisionMakers(domains) {
  if (config.useMockData) {
    logger.info(`[MOCK] Fetching decision makers for ${domains.length} domains from Prospeo...`);
    return mockData;
  }

  try {
    logger.info(`Fetching decision makers for ${domains.length} domains from Prospeo...`);
    const allDecisionMakers = [];
    const personIdsToEnrich = [];

    // Stage 1: Search for decision makers using correct filters
    for (const domain of domains) {
      try {
        await new Promise(resolve => setTimeout(resolve, 5000)); // 5 seconds to stay strictly under Prospeo rate limits

        const response = await withRetry(() =>
          axios.post(
            'https://api.prospeo.io/search-person',
            {
              "filters": {
                "person_search": {
                  "include": [domain]
                },
                "person_seniority": {
                  "include": ["C-Suite", "Vice President"]
                }
              }
            },
            {
              headers: {
                'X-KEY': config.prospeoApiKey,
                'Content-Type': 'application/json'
              }
            }
          ),
          4 // Pass 4 so it prints exactly 3 warnings before throwing
        );

        const prospects = response.data.results || [];
        // Only collect up to 5 decision makers per domain to conserve API credits & rate limits
        const topProspects = prospects.slice(0, 5);

        topProspects.forEach(p => {
          if (p?.person?.person_id) {
            personIdsToEnrich.push({
              identifier: p.person.person_id, // Use person_id as identifier
              person_id: p.person.person_id,
              name: p.person.full_name || 'Unknown',
              title: p.person.current_job_title || 'Unknown',
              linkedinUrl: p.person.linkedin_url,
              companyDomain: p.company?.domain || domain,
            });
          }
        });
      } catch (err) {
        if (err.response && err.response.status === 429) {
          logger.warning('Prospeo API rate limit reached / Out of credits. Auto-falling back to Mock Mode for Prospeo.');
          return mockData;
        }
        const errorDetail = err.response && err.response.data ? JSON.stringify(err.response.data) : err.message;
        logger.error(`Failed to fetch decision makers for domain ${domain}: ${errorDetail}`);
        continue;
      }
    }

    // Stage 2: Bulk enrich to get actual emails
    logger.info(`Found ${personIdsToEnrich.length} decision makers. Enriching to find emails...`);

    // Chunk into arrays of 50 (Prospeo bulk limit)
    for (let i = 0; i < personIdsToEnrich.length; i += 50) {
      const chunk = personIdsToEnrich.slice(i, i + 50);
      try {
        await new Promise(resolve => setTimeout(resolve, 5000)); // Sleep between chunks

        const enrichPayload = {
          data: chunk.map(p => ({
            identifier: p.identifier,
            person_id: p.person_id
          }))
        };

        const response = await withRetry(() =>
          axios.post(
            'https://api.prospeo.io/bulk-enrich-person',
            enrichPayload,
            {
              headers: {
                'X-KEY': config.prospeoApiKey,
                'Content-Type': 'application/json'
              }
            }
          ),
          4 // Pass 4 so it prints exactly 3 warnings before throwing
        );

        const enrichedResults = response.data.matched || [];

        // Map enriched emails back to our prospect data
        chunk.forEach(prospect => {
          const enriched = enrichedResults.find(r => r.identifier === prospect.identifier);
          if (enriched && !enriched.error && enriched.person?.email?.email) {
            allDecisionMakers.push({
              name: prospect.name,
              title: prospect.title,
              linkedinUrl: prospect.linkedinUrl,
              companyDomain: prospect.companyDomain,
              email: enriched.person.email.email
            });
          } else {
            // If no verified email is found, push with null so we can filter later
            allDecisionMakers.push({
              ...prospect,
              email: null
            });
          }
        });

      } catch (err) {
        if (err.response && err.response.status === 429) {
          logger.warning('Prospeo API rate limit reached / Out of credits during enrichment. Auto-falling back to Mock Mode.');
          return mockData;
        }
        const errorDetail = err.response && err.response.data ? JSON.stringify(err.response.data) : err.message;
        logger.error(`Failed bulk enrich chunk: ${errorDetail}`);
      }
    }

    return allDecisionMakers;
  } catch (error) {
    logger.error('Failed to fetch from Prospeo: ' + error.message);
    throw error;
  }
}

module.exports = {
  getDecisionMakers
};
