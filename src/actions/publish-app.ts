"use server";

import { getUser } from "@/auth/stack-auth";
import { appDeployments, appsTable, appUsers } from "@/db/schema";
import { db } from "@/db/schema";
import { cloudflare } from "@/lib/cloudflare";
import { eq, sql } from "drizzle-orm";
import {
  adjectives,
  animals,
  uniqueNamesGenerator,
} from "unique-names-generator";

export async function publishApp({ appId }: { appId: string }) {
  const user = await getUser();

  if (!user) {
    throw new Error("User not found");
  }

  const app = await db
    .select({
      app: appsTable,
      users: sql<
        Array<{
          userId: string;
        }>
      >`json_agg(${appUsers})`.as("users"),
    })
    .from(appsTable)
    .where(eq(appsTable.id, appId))
    .leftJoin(appUsers, eq(appUsers.appId, appsTable.id))
    .groupBy(appsTable.id)
    .limit(1)
    .then((res) => res.at(0));

  if (!app) {
    throw new Error("App not found");
  }

  if (!app.users) {
    throw new Error("No users found for this app");
  }

  if (!app.users.some((user) => user.userId === user.userId)) {
    throw new Error("User does not have permission to publish this app");
  }

  let previewDomain = app.app.previewDomain;
  if (app.app.previewDomain === null) {
    const domainPrefix = uniqueNamesGenerator({
      dictionaries: [adjectives, animals],
      separator: "",
      length: 2,
    });
    const domain = `${domainPrefix}.9gent.com`;

    console.log("Generated domain:", domain);

    await db
      .update(appsTable)
      .set({ previewDomain: domain })
      .where(eq(appsTable.id, appId))
      .execute();

    previewDomain = domain;
  }

  if (!previewDomain) {
    throw new Error("Preview domain is not set. This should not happen.");
  }

  try {
    // Deploy to Cloudflare Pages using the new service
    const deploymentResult = await cloudflare.deployToCloudflarePages({
      projectName: app.app.cloudflareProjectName || app.app.id,
      githubRepoId: app.app.githubRepoId!,
      subdomain: previewDomain.replace('.9gent.com', ''),
    });

    // Insert deployment record
    await db.insert(appDeployments).values({
      appId: app.app.id,
      deploymentId: deploymentResult.deploymentId,
      createdAt: new Date(),
      commit: "latest",
    });

    console.log("Deployment successful:", {
      deploymentId: deploymentResult.deploymentId,
      domain: previewDomain,
    });

    return {
      success: true,
      domain: `https://${previewDomain}`,
      deploymentId: deploymentResult.deploymentId,
    };
  } catch (error) {
    console.error("Deployment failed:", error);
    throw new Error(`Failed to deploy application: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
