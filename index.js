const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const inquirer = require('inquirer');
const config = require('./config');
const logger = require('./utils/logger');

const oceanService = require('./services/oceanService');
const prospeoService = require('./services/prospeoService');
const brevoService = require('./services/brevoService');

/**
 * Orchestrates the entire outreach pipeline.
 * Data flows sequentially from stage to stage.
 */
async function runPipeline(seedDomain) {
  logger.info(`Starting Automated Outreach Pipeline for seed domain: ${seedDomain}`);
  logger.info(`Mock Mode: ${config.useMockData ? 'ENABLED' : 'DISABLED'}`);

  try {
    // STAGE 1: Ocean.io
    // Input: single domain string
    // Output: array of strings (lookalike domains)
    logger.info('\n--- STAGE 1: Ocean.io ---');
    const domains = await oceanService.getLookalikeCompanies(seedDomain);
    logger.success(`Found ${domains.length} lookalike domains.`);
    logger.info(`Domains: ${domains.join(', ')}`);

    if (domains.length === 0) {
      logger.warning('No lookalike domains found. Exiting.');
      return;
    }

    // STAGE 2: Prospeo
    // Input: array of strings (lookalike domains)
    // Output: array of objects representing decision makers (with linkedin URLs)
    logger.info('\n--- STAGE 2: Prospeo ---');
    const decisionMakers = await prospeoService.getDecisionMakers(domains);
    logger.success(`Found ${decisionMakers.length} decision makers.`);

    if (decisionMakers.length === 0) {
      logger.warning('No decision makers found. Exiting.');
      return;
    }

    // STAGE 3: EazyReach (Bypassed)
    // Updated requirement: EazyReach is no longer providing credits.
    // We use Prospeo directly for emails.
    const verifiedContacts = decisionMakers.filter(contact => contact.email);
    logger.success(`Prospeo provided emails for ${verifiedContacts.length} contacts.`);

    if (verifiedContacts.length === 0) {
      logger.warning('No verified emails were provided by Prospeo. Exiting.');
      return;
    }

    // Deduplication Step
    // Ensures no duplicate emails are processed if multiple APIs return identical people
    // Also filters out masked emails (containing '*') returned by Prospeo
    const uniqueContactsMap = new Map();
    verifiedContacts.forEach(contact => {
      if (contact.email && !contact.email.includes('*')) {
        const uniqueKey = contact.linkedinUrl || `${contact.name}@${contact.companyDomain}`;
        uniqueContactsMap.set(uniqueKey, contact);
      }
    });
    const uniqueContacts = Array.from(uniqueContactsMap.values());
    logger.info(`\nDeduplication: ${verifiedContacts.length - uniqueContacts.length} duplicates or masked emails removed. ${uniqueContacts.length} unique, verified contacts remain.`);

    // SAFETY CHECKPOINT
    // Displays summary table and explicitly asks human for permission before sending actual emails
    logger.info('\n--- SAFETY CHECKPOINT ---');
    console.log('\n--- Contact Summary ---');
    console.table(uniqueContacts.map(c => ({
      Name: c.name,
      Title: c.title,
      Company: c.companyDomain,
      Email: c.email
    })));
    console.log('-----------------------\n');

    const { confirmSend } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmSend',
        message: `Are you sure you want to send outreach emails to these ${uniqueContacts.length} contacts?`,
        default: false
      }
    ]);

    if (!confirmSend) {
      logger.warning('Outreach aborted by user at safety checkpoint.');
      return;
    }

    // STAGE 4: Brevo
    // Input: array of unique, verified contacts
    // Output: success payload from Brevo API
    logger.info('\n--- STAGE 4: Brevo ---');
    const result = await brevoService.sendOutreachEmails(uniqueContacts);
    logger.success('\n🎉 Outreach pipeline completed successfully!');

  } catch (err) {
    logger.error('Pipeline failed with an error:', err.message);
    process.exit(1);
  }
}

// CLI configuration
const argv = yargs(hideBin(process.argv))
  .option('domain', {
    alias: 'd',
    type: 'string',
    description: 'Seed company domain (e.g. stripe.com)',
    demandOption: true
  })
  .argv;

// Validate and sanitize the domain input
let domain = argv.domain
  .replace(/^https?:\/\//, '')  // Strip protocol
  .replace(/\/.*$/, '')          // Strip paths
  .trim()
  .toLowerCase();

if (!domain || !domain.includes('.')) {
  logger.error(`Invalid domain: "${argv.domain}". Please provide a valid domain like "stripe.com".`);
  process.exit(1);
}

runPipeline(domain);
