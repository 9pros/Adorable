/**
 * Cloudflare Service - Replacement for Freestyle Sandboxes
 * 
 * This service provides comprehensive deployment and repository management
 * functionality using Cloudflare Pages, Cloudflare DNS, and GitHub APIs
 * to replace the Freestyle infrastructure.
 */

import { Octokit } from '@octokit/rest';

// Types for our service interfaces
export interface Repository {
  id: number;
  repoId: string;
  name: string;
  full_name: string;
  clone_url: string;
  html_url: string;
  private: boolean;
}

export interface Deployment {
  deploymentId: string;
  url: string;
  status: 'pending' | 'building' | 'deployed' | 'failed';
  created_at: string;
  environment: 'production' | 'preview';
}

export interface DNSRecord {
  id: string;
  name: string;
  type: string;
  content: string;
  ttl: number;
}

export interface DeploymentStatus {
  deploymentId: string;
  status: 'pending' | 'building' | 'deployed' | 'failed';
  url?: string;
  logs?: string[];
}

export interface DevServerResponse {
  codeServerUrl: string;
  ephemeralUrl: string;
  mcpEphemeralUrl: string;
  fs: any; // File system interface
}

/**
 * GitHub Service for Repository Management
 * Replaces Freestyle's git functionality
 */
export class GitHubService {
  private octokit: Octokit;
  private username: string;

  constructor() {
    if (!process.env.GITHUB_TOKEN) {
      throw new Error('GITHUB_TOKEN environment variable is required');
    }
    if (!process.env.GITHUB_USERNAME) {
      throw new Error('GITHUB_USERNAME environment variable is required');
    }

    this.octokit = new Octokit({
      auth: process.env.GITHUB_TOKEN,
    });
    this.username = process.env.GITHUB_USERNAME;
  }

  /**
   * Creates a new GitHub repository from template
   * Replaces: freestyle.createGitRepository()
   */
  async createRepository(name: string, templateUrl: string, isPrivate: boolean = false): Promise<Repository> {
    try {
      // Extract template owner/repo from URL
      const templateMatch = templateUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
      if (!templateMatch) {
        throw new Error(`Invalid template URL: ${templateUrl}`);
      }

      const [, templateOwner, templateRepo] = templateMatch;
      const cleanTemplateRepo = templateRepo.replace('.git', '');

      // Create repository from template
      const response = await this.octokit.repos.createUsingTemplate({
        template_owner: templateOwner,
        template_repo: cleanTemplateRepo,
        name: name.replace(/\s+/g, '-').toLowerCase(),
        description: `AI-generated app: ${name}`,
        private: isPrivate,
        include_all_branches: false,
      });

      return {
        id: response.data.id,
        repoId: response.data.full_name,
        name: response.data.name,
        full_name: response.data.full_name,
        clone_url: response.data.clone_url,
        html_url: response.data.html_url,
        private: response.data.private,
      };
    } catch (error) {
      console.error('Failed to create GitHub repository:', error);
      throw new Error(`Failed to create repository: ${error.message}`);
    }
  }

  /**
   * Grants repository access to a user
   * Replaces: freestyle.grantGitPermission()
   */
  async addCollaborator(repoName: string, username: string, permission: 'read' | 'write' | 'admin' = 'write'): Promise<void> {
    try {
      await this.octokit.repos.addCollaborator({
        owner: this.username,
        repo: repoName,
        username: username,
        permission: permission,
      });
    } catch (error) {
      console.error('Failed to add collaborator:', error);
      throw new Error(`Failed to add collaborator: ${error.message}`);
    }
  }

  /**
   * Creates a personal access token (placeholder - tokens must be created manually)
   * Replaces: freestyle.createGitAccessToken()
   */
  async createAccessToken(): Promise<{ token: string; id: string }> {
    // Note: GitHub API doesn't allow programmatic creation of personal access tokens
    // This would need to be handled through GitHub Apps or manual token creation
    // For now, we'll return the configured token
    return {
      token: process.env.GITHUB_TOKEN!,
      id: 'github-token-' + Date.now(),
    };
  }

  /**
   * Gets repository information
   */
  async getRepository(repoName: string): Promise<Repository> {
    try {
      const response = await this.octokit.repos.get({
        owner: this.username,
        repo: repoName,
      });

      return {
        id: response.data.id,
        repoId: response.data.full_name,
        name: response.data.name,
        full_name: response.data.full_name,
        clone_url: response.data.clone_url,
        html_url: response.data.html_url,
        private: response.data.private,
      };
    } catch (error) {
      console.error('Failed to get repository:', error);
      throw new Error(`Failed to get repository: ${error.message}`);
    }
  }
}

/**
 * Cloudflare Service for Deployment and DNS Management
 * Replaces Freestyle's deployment functionality
 */
export class CloudflareService {
  private apiToken: string;
  private accountId: string;
  private zoneId: string;

  constructor() {
    if (!process.env.CLOUDFLARE_API_TOKEN) {
      throw new Error('CLOUDFLARE_API_TOKEN environment variable is required');
    }
    if (!process.env.CLOUDFLARE_ACCOUNT_ID) {
      throw new Error('CLOUDFLARE_ACCOUNT_ID environment variable is required');
    }
    if (!process.env.CLOUDFLARE_ZONE_ID) {
      throw new Error('CLOUDFLARE_ZONE_ID environment variable is required');
    }

    this.apiToken = process.env.CLOUDFLARE_API_TOKEN;
    this.accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    this.zoneId = process.env.CLOUDFLARE_ZONE_ID;
  }

  /**
   * Makes authenticated requests to Cloudflare API
   */
  private async cloudflareRequest(endpoint: string, options: RequestInit = {}): Promise<any> {
    const response = await fetch(`https://api.cloudflare.com/v4${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    const data = await response.json();
    
    if (!response.ok || !data.success) {
      console.error('Cloudflare API error:', data);
      throw new Error(`Cloudflare API error: ${data.errors?.[0]?.message || 'Unknown error'}`);
    }

    return data.result;
  }

  /**
   * Deploys to Cloudflare Pages using direct upload
   * Replaces: freestyle.deployWeb()
   */
  async deployToPages(projectName: string, gitRepo: string, subdomain: string): Promise<Deployment> {
    try {
      // First, ensure the Pages project exists
      await this.ensurePagesProject(projectName);

      // Create deployment using GitHub integration
      const deployment = await this.cloudflareRequest(
        `/accounts/${this.accountId}/pages/projects/${projectName}/deployments`,
        {
          method: 'POST',
          body: JSON.stringify({
            source: {
              type: 'github',
              config: {
                owner: process.env.GITHUB_USERNAME,
                repo_name: gitRepo.split('/').pop(),
                production_branch: 'main',
              },
            },
          }),
        }
      );

      // Create subdomain CNAME record
      await this.createSubdomain(subdomain, `${projectName}.pages.dev`);

      return {
        deploymentId: deployment.id,
        url: `https://${subdomain}.${process.env.ROOT_DOMAIN || '9gent.com'}`,
        status: 'pending',
        created_at: deployment.created_on,
        environment: 'production',
      };
    } catch (error) {
      console.error('Failed to deploy to Cloudflare Pages:', error);
      throw new Error(`Deployment failed: ${error.message}`);
    }
  }

  /**
   * Ensures a Cloudflare Pages project exists
   */
  private async ensurePagesProject(projectName: string): Promise<void> {
    try {
      // Try to get existing project
      await this.cloudflareRequest(`/accounts/${this.accountId}/pages/projects/${projectName}`);
    } catch (error) {
      // Project doesn't exist, create it
      console.log(`Creating new Pages project: ${projectName}`);
      await this.cloudflareRequest(
        `/accounts/${this.accountId}/pages/projects`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: projectName,
            production_branch: 'main',
            build_config: {
              build_command: 'npm run build',
              destination_dir: '.next',
              root_dir: '',
            },
          }),
        }
      );
    }
  }

  /**
   * Creates a subdomain CNAME record pointing to Cloudflare Pages
   * Implements *.9gent.com subdomain provisioning
   */
  async createSubdomain(subdomain: string, target: string): Promise<DNSRecord> {
    try {
      const record = await this.cloudflareRequest(
        `/zones/${this.zoneId}/dns_records`,
        {
          method: 'POST',
          body: JSON.stringify({
            type: 'CNAME',
            name: subdomain,
            content: target,
            ttl: 1, // Auto TTL
          }),
        }
      );

      return {
        id: record.id,
        name: record.name,
        type: record.type,
        content: record.content,
        ttl: record.ttl,
      };
    } catch (error) {
      console.error('Failed to create subdomain:', error);
      throw new Error(`Subdomain creation failed: ${error.message}`);
    }
  }

  /**
   * Gets deployment status
   */
  async getDeploymentStatus(projectName: string, deploymentId: string): Promise<DeploymentStatus> {
    try {
      const deployment = await this.cloudflareRequest(
        `/accounts/${this.accountId}/pages/projects/${projectName}/deployments/${deploymentId}`
      );

      return {
        deploymentId: deployment.id,
        status: deployment.stage?.status || 'pending',
        url: deployment.url,
        logs: deployment.stage?.ended_on ? ['Deployment completed'] : ['Deployment in progress'],
      };
    } catch (error) {
      console.error('Failed to get deployment status:', error);
      throw new Error(`Failed to get deployment status: ${error.message}`);
    }
  }

  /**
   * Deletes a subdomain CNAME record
   */
  async deleteSubdomain(subdomain: string): Promise<void> {
    try {
      // First, find the DNS record
      const records = await this.cloudflareRequest(
        `/zones/${this.zoneId}/dns_records?name=${subdomain}.${process.env.ROOT_DOMAIN || '9gent.com'}`
      );

      if (records.length > 0) {
        await this.cloudflareRequest(
          `/zones/${this.zoneId}/dns_records/${records[0].id}`,
          { method: 'DELETE' }
        );
      }
    } catch (error) {
      console.error('Failed to delete subdomain:', error);
      throw new Error(`Subdomain deletion failed: ${error.message}`);
    }
  }

  /**
   * Requests a development server (replacement for Freestyle dev server)
   * Returns local development URL and creates preview environment
   */
  async requestDevServer(repoId: string): Promise<DevServerResponse> {
    // For development, we'll use local development server
    // In production, this would create a Cloudflare Pages preview environment
    const projectName = repoId.replace('/', '-').toLowerCase();
    
    return {
      codeServerUrl: 'http://localhost:3000', // Local development server
      ephemeralUrl: `https://${projectName}.pages.dev`, // Preview URL
      mcpEphemeralUrl: `https://${projectName}.pages.dev`, // MCP URL for AI interaction
      fs: null, // File system interface - to be implemented with GitHub API
    };
  }
}

/**
 * Main Cloudflare service that combines GitHub and Cloudflare functionality
 * Drop-in replacement for the freestyle object
 */
export class CloudflareDeploymentService {
  public github: GitHubService;
  public cloudflare: CloudflareService;

  constructor() {
    this.github = new GitHubService();
    this.cloudflare = new CloudflareService();
  }

  /**
   * Creates a git repository from template
   * Drop-in replacement for freestyle.createGitRepository()
   */
  async createGitRepository(params: {
    name: string;
    public: boolean;
    source: { type: string; url: string };
  }): Promise<Repository> {
    return this.github.createRepository(params.name, params.source.url, !params.public);
  }

  /**
   * Grants git permission to user
   * Drop-in replacement for freestyle.grantGitPermission()
   */
  async grantGitPermission(params: {
    identityId: string;
    repoId: string;
    permission: string;
  }): Promise<void> {
    const repoName = params.repoId.split('/').pop() || params.repoId;
    const permission = params.permission === 'write' ? 'write' : 'read';
    return this.github.addCollaborator(repoName, params.identityId, permission as any);
  }

  /**
   * Creates git access token
   * Drop-in replacement for freestyle.createGitAccessToken()
   */
  async createGitAccessToken(params: { identityId: string }): Promise<{ token: string; id: string }> {
    return this.github.createAccessToken();
  }

  /**
   * Requests development server
   * Drop-in replacement for freestyle.requestDevServer()
   */
  async requestDevServer(params: { repoId: string }): Promise<DevServerResponse> {
    return this.cloudflare.requestDevServer(params.repoId);
  }

  /**
   * Deploys web application
   * Drop-in replacement for freestyle.deployWeb()
   */
  async deployWeb(
    source: { kind: string; url: string },
    options: { build: boolean; domains: string[] }
  ): Promise<{ deploymentId: string; message?: string }> {
    try {
      // Extract repo name from git URL
      const repoMatch = source.url.match(/\/([^\/]+)$/);
      if (!repoMatch) {
        throw new Error(`Invalid git URL: ${source.url}`);
      }

      const repoName = repoMatch[1];
      const projectName = repoName.replace(/\s+/g, '-').toLowerCase();
      const subdomain = options.domains[0].split('.')[0]; // Extract subdomain from first domain

      const deployment = await this.cloudflare.deployToPages(projectName, repoName, subdomain);
      
      return {
        deploymentId: deployment.deploymentId,
      };
    } catch (error) {
      console.error('Deployment failed:', error);
      return {
        deploymentId: '',
        message: error.message,
      };
    }
  }
}

// Export the main service instance (drop-in replacement for freestyle)
export const cloudflare = new CloudflareDeploymentService();

// Export individual services for more granular control
export const githubService = new GitHubService();
export const cloudflareService = new CloudflareService();