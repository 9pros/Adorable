<p align="center">
  <img src="icon.png" alt="description" width="75">
</p>

# Adorable

Open-source version of **Lovable** - an AI agent that can make websites and apps through a chat interface.

Adorable is powered by Cloudflare Pages for deployment and GitHub for version control, providing a scalable platform for AI-generated applications.

## Features

- Chat interface for interacting with AI code assistants
- Patch-based code editing with user approval
- Git integration for version control
- Preview capabilities for code changes

## Setup Instructions

### Dependencies

- Node.js
- PostgreSQL database ([Neon](https://neon.tech) is easy and has a good free tier)
- Redis (for caching and session management)
- Anthropic API key
- Cloudflare API token
- GitHub access token
- Morph API key (optional)

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/freestyle-sh/adorable
   cd adorable
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set up API keys

   You'll need to get API tokens from Cloudflare and GitHub for deployment functionality.

4. Set up environment variables:
   Create a `.env` file in the root directory with the following variables:

   ```
   # Database
   DATABASE_URL=postgresql://username:password@localhost:5432/adorable

   # Anthropic API
   ANTHROPIC_API_KEY=your_anthropic_api_key

   # Cloudflare API
   CLOUDFLARE_API_TOKEN=your_cloudflare_api_token
   CLOUDFLARE_ZONE_ID=your_zone_id
   CLOUDFLARE_ACCOUNT_ID=your_account_id

   # GitHub API
   GITHUB_TOKEN=your_github_personal_access_token
   GITHUB_USERNAME=your_github_username

   # Domain Configuration
   ROOT_DOMAIN=9gent.com
   SUBDOMAIN_PATTERN=*.9gent.com
   ```

5. Initialize the database:

   ```bash
   npx drizzle-kit push
   ```

6. Set up Redis

The easiest way to run Redis locally is with Docker:

```bash
docker run --name adorable-redis -p 6379:6379 -d redis
```

This will start a Redis server on port 6379. If you already have Redis running, you can skip this step.

Add the following to your `.env` file (if not already present):

```env
REDIS_URL=redis://localhost:6379
```

6. Set up [Stack Auth](https://stack-auth.com)

Go to the [Stack Auth dashboard](https://app.stack-auth.com) and create a new application. In Configuration > Domains, enable `Allow all localhost callbacks for development` to be able to sign in locally.

You'll need to add the following environment variables to your `.env` file:

```env
NEXT_PUBLIC_STACK_PROJECT_ID=<your-project-id>
NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY=<your-publishable-client-key>
STACK_SECRET_SERVER_KEY=<your-secret-server-key>
```

7. Configure Cloudflare Domain

Ensure your 9gent.com domain is configured in Cloudflare:

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Add your domain (9gent.com) if not already added
3. Update your domain's nameservers to Cloudflare's nameservers
4. Get your Zone ID from the domain overview page
5. Get your Account ID from any Cloudflare page sidebar

The system will automatically create subdomains on *.9gent.com for published apps.

8. Add Morph for Fast Apply (optional)

Get a Morph API key from [morphllm.com](https://morphllm.com) and add it to your `.env` file to enable the fast edit tool:

```env
MORPH_API_KEY=<your-morph-api-key>
```

This automatically enables the Morph fast edit tool which provides faster code modifications.

9. Run the development server:

   ```bash
   npm run dev
   ```

10. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Developer Documentation

- [Forking Guide](./docs/forking.md) - Comprehensive guide for developers working with this codebase

## Deployment

For production deployment to Cloudflare Pages:

```bash
npm run build
```

The app will be automatically deployed to Cloudflare Pages when you publish apps through the interface. User-generated applications will be available on subdomains of 9gent.com (e.g., `myapp.9gent.com`).

For manual deployment of the main application to 9gent.com:

```bash
npx wrangler pages deploy out --project-name=adorable-main
```
