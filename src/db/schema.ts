import {
  pgTable,
  text,
  timestamp,
  uuid,
  json,
  pgEnum,
} from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";

import type { UIMessage } from "ai";

export const db = drizzle(process.env.DATABASE_URL!);

export const appsTable = pgTable("apps", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().default("Unnamed App"),
  description: text("description").notNull().default("No description"),
  gitRepo: text("git_repo").notNull(), // GitHub repository URL
  createdAt: timestamp("created_at").notNull().defaultNow(),
  baseId: text("base_id").notNull().default("nextjs-dkjfgdf"),
  previewDomain: text("preview_domain").unique(), // *.9gent.com subdomain
  githubRepoId: text("github_repo_id"), // GitHub repository ID for API calls
  cloudflareProjectName: text("cloudflare_project_name"), // Cloudflare Pages project name
});

export const appPermissions = pgEnum("app_user_permission", [
  "read",
  "write",
  "admin",
]);

export const appUsers = pgTable("app_users", {
  userId: text("user_id").notNull(),
  appId: uuid("app_id")
    .notNull()
    .references(() => appsTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  permissions: appPermissions("permissions"),
  githubUsername: text("github_username"), // GitHub username for repository access
  githubAccessToken: text("github_access_token"), // GitHub personal access token
  githubAccessTokenId: text("github_access_token_id"), // Token identifier
});

export const messagesTable = pgTable("messages", {
  id: text("id").primaryKey(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  appId: uuid("app_id")
    .notNull()
    .references(() => appsTable.id),
  message: json("message").notNull().$type<UIMessage>(),
});

export const appDeployments = pgTable("app_deployments", {
  appId: uuid("app_id")
    .notNull()
    .references(() => appsTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  deploymentId: text("deployment_id").notNull(),
  commit: text("commit").notNull(), // sha of the commit
});
