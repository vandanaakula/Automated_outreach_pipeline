# Automated Outreach Pipeline

A Node.js command-line application that automates the entire B2B outreach process. Provide a single seed domain, and this pipeline will:
1. Find lookalike companies (via Ocean.io)
2. Identify C-suite and VP decision makers with verified emails (via Prospeo)
3. Send personalized outreach (via Brevo)

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
Copy `.env.example` to `.env` and fill in your API keys and Sender settings.
```bash
cp .env.example .env
```

**Required Variables in `.env`:**
*   `OCEAN_API_KEY`: Your Ocean.io API Key.
*   `PROSPEO_API_KEY`: Your Prospeo API Key.
*   `BREVO_API_KEY`: Your Brevo API Key.
*   `BREVO_SENDER_NAME`: The name you want emails to appear from.
*   `BREVO_SENDER_EMAIL`: The authorized sender email address in Brevo.
*   `USE_MOCK_DATA`: Set to `false` to consume actual credits and hit the real APIs.

## Mock Mode
By default, `USE_MOCK_DATA=true` is set in `.env.example`. This allows you to test the pipeline end-to-end without consuming actual API credits. When you are ready for production, set `USE_MOCK_DATA=false`.

## Usage
Run the pipeline by providing a seed domain:
```bash
npm start -- --domain example.com
# or
node index.js --domain example.com
```
          Architecture

          Seed Domain
               │
         Ocean.io API
               │
    Lookalike Companies
               │
         Prospeo API
               │
 Decision Makers + Emails
               │
      Deduplication
               │
     Safety Checkpoint
               │
          Brevo API
               │
       Outreach Emails