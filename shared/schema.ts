import { pgTable, text, serial, integer, boolean, timestamp, json, real } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const zoomCredentials = pgTable("zoom_credentials", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  // OAuth fields
  zoomUserId: text("zoom_user_id"), // Zoom user ID from OAuth
  zoomAccountId: text("zoom_account_id"), // Account ID from OAuth response
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenExpiry: timestamp("token_expiry"),
  scope: text("scope"), // Granted scopes
  // Legacy Server-to-Server fields (for backward compatibility)
  accountId: text("account_id"),
  clientId: text("client_id"),
  clientSecret: text("client_secret"),
  authType: text("auth_type").notNull().default("oauth"), // 'oauth' or 'server_to_server' or 'account'
  isAccountAdmin: boolean("is_account_admin").default(false), // Track if this is account-level access
  createdAt: timestamp("created_at").defaultNow(),
});

// New table to track all users in a Zoom account
export const zoomAccountUsers = pgTable("zoom_account_users", {
  id: serial("id").primaryKey(),
  zoomAccountId: text("zoom_account_id").notNull(), // Which account they belong to
  zoomUserId: text("zoom_user_id").notNull(), // Individual Zoom user ID
  email: text("email").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  displayName: text("display_name"),
  userType: text("user_type"), // 'basic', 'licensed', 'on_prem'
  status: text("status"), // 'active', 'inactive', 'pending'
  department: text("department"),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const meetings = pgTable("meetings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(), // Our app user who owns the credential
  zoomUserId: text("zoom_user_id"), // Which Zoom user hosted the meeting
  zoomAccountId: text("zoom_account_id"), // Which Zoom account the meeting belongs to
  zoomMeetingId: text("zoom_meeting_id").notNull(),
  title: text("title").notNull(),
  startTime: timestamp("start_time").notNull(),
  duration: integer("duration").notNull(), // in seconds
  participants: json("participants").$type<Array<{name: string, email?: string}>>().notNull(),
  status: text("status").notNull(), // 'analyzing', 'completed', 'failed'
  createdAt: timestamp("created_at").defaultNow(),
});

export const transcripts = pgTable("transcripts", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  content: json("content").$type<Array<{
    speaker: string;
    text: string;
    timestamp: string;
    duration?: number;
  }>>().notNull(),
  rawText: text("raw_text").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const analyses = pgTable("analyses", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  talkTimeRatio: real("talk_time_ratio").notNull(), // percentage of customer talk time
  sentimentScore: real("sentiment_score").notNull(), // 1-10 scale
  sentimentBreakdown: json("sentiment_breakdown").$type<{
    positive: number;
    neutral: number;
    negative: number;
  }>().notNull(),
  keywords: json("keywords").$type<Array<{
    word: string;
    count: number;
    relevance: number;
  }>>().notNull(),
  actionItems: json("action_items").$type<Array<{
    item: string;
    priority: 'high' | 'medium' | 'low';
    context: string;
  }>>().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertZoomCredentialsSchema = createInsertSchema(zoomCredentials).pick({
  userId: true,
  zoomUserId: true,
  zoomAccountId: true,
  accessToken: true,
  refreshToken: true,
  tokenExpiry: true,
  scope: true,
  accountId: true,
  clientId: true,
  clientSecret: true,
  authType: true,
});

// Separate schemas for different auth types
export const insertOAuthCredentialsSchema = createInsertSchema(zoomCredentials).pick({
  userId: true,
  zoomUserId: true,
  zoomAccountId: true,
  accessToken: true,
  refreshToken: true,
  tokenExpiry: true,
  scope: true,
  authType: true,
});

export const insertServerToServerCredentialsSchema = createInsertSchema(zoomCredentials).pick({
  userId: true,
  accountId: true,
  clientId: true,
  clientSecret: true,
  authType: true,
  isAccountAdmin: true,
});

export const insertZoomAccountUsersSchema = createInsertSchema(zoomAccountUsers).pick({
  zoomAccountId: true,
  zoomUserId: true,
  email: true,
  firstName: true,
  lastName: true,
  displayName: true,
  userType: true,
  status: true,
  department: true,
});

export const insertMeetingSchema = createInsertSchema(meetings).pick({
  userId: true,
  zoomUserId: true,
  zoomAccountId: true,
  zoomMeetingId: true,
  title: true,
  startTime: true,
  duration: true,
  participants: true,
  status: true,
});

export const insertTranscriptSchema = createInsertSchema(transcripts).pick({
  meetingId: true,
  content: true,
  rawText: true,
});

export const insertAnalysisSchema = createInsertSchema(analyses).pick({
  meetingId: true,
  talkTimeRatio: true,
  sentimentScore: true,
  sentimentBreakdown: true,
  keywords: true,
  actionItems: true,
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  zoomCredentials: many(zoomCredentials),
  meetings: many(meetings),
}));

export const zoomCredentialsRelations = relations(zoomCredentials, ({ one }) => ({
  user: one(users, {
    fields: [zoomCredentials.userId],
    references: [users.id],
  }),
}));

export const meetingsRelations = relations(meetings, ({ one, many }) => ({
  user: one(users, {
    fields: [meetings.userId],
    references: [users.id],
  }),
  transcript: one(transcripts),
  analysis: one(analyses),
}));

export const transcriptsRelations = relations(transcripts, ({ one }) => ({
  meeting: one(meetings, {
    fields: [transcripts.meetingId],
    references: [meetings.id],
  }),
}));

export const analysesRelations = relations(analyses, ({ one }) => ({
  meeting: one(meetings, {
    fields: [analyses.meetingId],
    references: [meetings.id],
  }),
}));

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertZoomCredentials = z.infer<typeof insertZoomCredentialsSchema>;
export type ZoomCredentials = typeof zoomCredentials.$inferSelect;
export type InsertZoomAccountUsers = z.infer<typeof insertZoomAccountUsersSchema>;
export type ZoomAccountUsers = typeof zoomAccountUsers.$inferSelect;
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;
export type Meeting = typeof meetings.$inferSelect;
export type InsertTranscript = z.infer<typeof insertTranscriptSchema>;
export type Transcript = typeof transcripts.$inferSelect;
export type InsertAnalysis = z.infer<typeof insertAnalysisSchema>;
export type Analysis = typeof analyses.$inferSelect;
