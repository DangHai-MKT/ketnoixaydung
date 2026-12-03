import {pgTable,uuid,text,timestamp,jsonb} from 'drizzle-orm/pg-core';
import type {ProgressPhoto} from '../../lib/projects/progress';
export const projectProgress=pgTable('project_progress',{
  id:uuid('id').primaryKey(),projectId:uuid('project_id').notNull(),versionId:uuid('version_id').notNull(),basedOnId:uuid('based_on_id'),
  sellerId:uuid('seller_id').notNull(),stage:text('stage').notNull(),work:text('work').notNull().default(''),
  nextStep:text('next_step').notNull().default(''),nextDate:text('next_date').notNull().default(''),
  status:text('status').notNull(),photos:jsonb('photos').$type<ProgressPhoto[]>().notNull().default([]),
  submittedAt:timestamp('submitted_at',{withTimezone:true}).notNull().defaultNow(),
  approvedAt:timestamp('approved_at',{withTimezone:true}),reviewedBy:uuid('reviewed_by'),reason:text('reason').notNull().default(''),
  commandHash:text('command_hash').notNull(),
});
export const projectProgressReminders=pgTable('project_progress_reminders',{
  key:text('key').primaryKey(),createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
});
