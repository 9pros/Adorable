"use server";

import { getUser } from "@/auth/stack-auth";
import { appsTable, appUsers } from "@/db/schema";
import { db } from "@/db/schema";
import { cloudflare } from "@/lib/cloudflare";
import { templates } from "@/lib/templates";
import { memory, builderAgent } from "@/mastra/agents/builder";
import { sendMessageWithStreaming } from "@/lib/internal/stream-manager";

export async function createApp({
  initialMessage,
  templateId,
}: {
  initialMessage?: string;
  templateId: string;
}) {
  console.time("get user");
  const user = await getUser();
  console.timeEnd("get user");

  if (!templates[templateId]) {
    throw new Error(
      `Template ${templateId} not found. Available templates: ${Object.keys(templates).join(", ")}`
    );
  }

  console.time("git");
  // Create GitHub repository from template
  const repo = await cloudflare.createGitRepository({
    name: initialMessage || "Unnamed App",
    public: true,
    source: {
      type: "git",
      url: templates[templateId].repo,
    },
  });

  // Grant repository access (using GitHub username from user profile)
  await cloudflare.grantGitPermission({
    identityId: user.githubUsername || process.env.GITHUB_USERNAME!,
    repoId: repo.repoId,
    permission: "write",
  });

  // Create access token (GitHub token management)
  const token = await cloudflare.createGitAccessToken({
    identityId: user.githubUsername || process.env.GITHUB_USERNAME!,
  });

  console.timeEnd("git");

  console.time("dev server");
  // Request Cloudflare development server with preview domain
  const { mcpEphemeralUrl, fs } = await cloudflare.requestDevServer({
    repoId: repo.repoId,
  });
  console.timeEnd("dev server");

  console.time("database: create app");
  const app = await db.transaction(async (tx) => {
    const appInsertion = await tx
      .insert(appsTable)
      .values({
        gitRepo: repo.repoId,
        githubRepoId: repo.repoId,
        cloudflareProjectName: repo.name,
        previewDomain: `${repo.name}.9gent.com`,
        name: initialMessage,
      })
      .returning();

    await tx
      .insert(appUsers)
      .values({
        appId: appInsertion[0].id,
        userId: user.userId,
        permissions: "admin",
        githubAccessToken: token.token,
        githubAccessTokenId: token.id,
        githubUsername: user.githubUsername || process.env.GITHUB_USERNAME!,
      })
      .returning();

    return appInsertion[0];
  });
  console.timeEnd("database: create app");

  console.time("mastra: create thread");
  await memory.createThread({
    threadId: app.id,
    resourceId: app.id,
  });
  console.timeEnd("mastra: create thread");

  if (initialMessage) {
    console.time("send initial message");

    // Send the initial message using the same infrastructure as the chat API
    await sendMessageWithStreaming(builderAgent, app.id, mcpEphemeralUrl, fs, {
      id: crypto.randomUUID(),
      parts: [
        {
          text: initialMessage,
          type: "text",
        },
      ],
      role: "user",
    });

    console.timeEnd("send initial message");
  }

  return app;
}
