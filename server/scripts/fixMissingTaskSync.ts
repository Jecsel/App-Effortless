#!/usr/bin/env tsx
/**
 * Migration Script: Fix Missing TaskSync for Completed Analyses
 * 
 * This script handles contacts who completed their analysis before real-time
 * TaskSync triggers were implemented. It finds contacts with key tasks but
 * incomplete step 5 status and syncs them to TaskSync.
 */

import { eq, and, isNotNull, sql } from 'drizzle-orm';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions } from '../../shared/schema';
import { taskSyncService } from '../services/taskSyncService';

interface ContactSyncData {
  name: string;
  email: string;
  phone: string;
  company: string;
  tasks: Array<{
    title: string;
    description: string;
    status: 'pending';
    priority: 'low' | 'medium' | 'high';
    estimatedHours: number | null;
    tags: string[];
  }>;
}

async function fixMissingTaskSync() {
  console.log('🔍 Finding contacts with tasks but missing TaskSync...');
  
  try {
    // Find contacts with tasks but incomplete step 5 (using SQL for JSON query)
    const affectedContacts = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(
        and(
          isNotNull(sharedAnalysisWorkflowSubmissions.keyTasks),
          sql`json_array_length(key_tasks) > 0`,
          sql`(step_completion_status->>'step5')::boolean = false`
        )
      );

    console.log(`📊 Found ${affectedContacts.length} contacts needing sync fix`);

    let successCount = 0;
    let errorCount = 0;

    for (const contact of affectedContacts) {
      try {
        // VALIDATION: Skip contacts with 0 tasks
        if (!contact.keyTasks || !Array.isArray(contact.keyTasks) || contact.keyTasks.length === 0) {
          console.log(`⏭️ Skipping ${contact.fullName || 'Unknown'} - no key tasks to sync`);
          continue;
        }

        console.log(`🔄 Syncing ${contact.fullName} (${contact.keyTasks.length} tasks)...`);

        // Prepare contact data for sync
        const contactSyncData: ContactSyncData = {
          name: contact.fullName || 'Unknown Contact',
          email: contact.email || '',
          phone: contact.mobile || '',
          company: contact.website || '',
          tasks: contact.keyTasks.map((task: any) => ({
            title: typeof task === 'string' ? task : task.title || task.name,
            description: typeof task === 'string' 
              ? `Auto-generated from migration sync` 
              : task.description || `Task: ${task.title || task.name}`,
            status: 'pending' as const,
            priority: (task.priority as 'low' | 'medium' | 'high') || 'medium' as const,
            estimatedHours: task.estimatedHours || null,
            tags: ['migration-sync', 'backfill', 'auto-generated']
          }))
        };

        // Trigger sync
        await taskSyncService.syncContact(contactSyncData);

        // Update step 5 completion status using SQL for JSON update
        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set({
            stepCompletionStatus: sql`jsonb_set(step_completion_status::jsonb, '{step5}', 'true'::jsonb)`,
            lastModifiedAt: new Date()
          })
          .where(eq(sharedAnalysisWorkflowSubmissions.id, contact.id));

        console.log(`✅ Successfully synced ${contact.fullName} (${contactSyncData.tasks.length} tasks)`);
        successCount++;

      } catch (error) {
        console.error(`❌ Failed to sync ${contact.fullName}:`, error);
        errorCount++;
      }
    }

    console.log('\n📋 Migration Summary:');
    console.log(`✅ Successfully synced: ${successCount} contacts`);
    console.log(`❌ Failed to sync: ${errorCount} contacts`);
    console.log(`📊 Total processed: ${affectedContacts.length} contacts`);

  } catch (error) {
    console.error('💥 Migration script failed:', error);
    process.exit(1);
  }
}

// Run the migration (ESM compatible)
const isMainModule = process.argv[1].endsWith('fixMissingTaskSync.ts');
if (isMainModule) {
  fixMissingTaskSync()
    .then(() => {
      console.log('🎉 Migration completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Migration failed:', error);
      process.exit(1);
    });
}

export { fixMissingTaskSync };