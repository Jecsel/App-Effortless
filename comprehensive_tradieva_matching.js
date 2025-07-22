#!/usr/bin/env tsx

/**
 * Comprehensive TradieVA Meeting Matching Script
 * 
 * This script identifies and matches all unlinked TradieVA meetings with GHL contacts
 * using multiple strategies including title extraction, email matching, and phone matching.
 */

import { db } from './server/db.js';
import { meetings, ghlContacts, meetingClientLinks } from './shared/schema.js';
import { eq, and, notExists, sql, ilike, or } from 'drizzle-orm';

class ComprehensiveTradieVAMatcher {
  
  /**
   * Extract name from meeting title using enhanced patterns
   */
  extractNameFromTitle(title) {
    // Remove common prefixes and suffixes
    let cleanTitle = title
      .replace(/^(TradieVA|BuildersVA|ContractorVA)\s*(Strategy Session|Follow Up|Kick|Email Implementation Call|Interview)\s*/i, '')
      .replace(/\s*\((Video|Website|APB)\)\s*/gi, '')
      .replace(/\s*-\s*/, '')
      .trim();
    
    // Handle numbered sessions (e.g., "James Hearn 2")
    cleanTitle = cleanTitle.replace(/\s+\d+\s*$/, '');
    
    // Extract names after dash or colon
    const dashMatch = cleanTitle.match(/[-:]\s*(.+?)(\s*\(|$)/);
    if (dashMatch && dashMatch[1]) {
      return dashMatch[1].trim();
    }
    
    // If no dash, use the whole cleaned title
    return cleanTitle.length > 0 ? cleanTitle : null;
  }
  
  /**
   * Find contact by name with fuzzy matching
   */
  async findContactByNameFuzzy(extractedName) {
    if (!extractedName || extractedName.length < 3) return null;
    
    const normalizedName = extractedName.toLowerCase().trim();
    
    // Strategy 1: Exact first + last name match
    const nameParts = normalizedName.split(/\s+/);
    if (nameParts.length >= 2) {
      const firstName = nameParts[0];
      const lastName = nameParts[nameParts.length - 1];
      
      let contacts = await db.select()
        .from(ghlContacts)
        .where(and(
          ilike(ghlContacts.firstName, firstName),
          ilike(ghlContacts.lastName, lastName)
        ));
      
      if (contacts.length > 0) {
        return { contact: contacts[0], confidence: 95, method: 'exact_name' };
      }
    }
    
    // Strategy 2: First name match with partial last name
    if (nameParts.length >= 2) {
      const firstName = nameParts[0];
      const lastName = nameParts[nameParts.length - 1];
      
      let contacts = await db.select()
        .from(ghlContacts)
        .where(and(
          ilike(ghlContacts.firstName, firstName),
          ilike(ghlContacts.lastName, `${lastName}%`)
        ));
      
      if (contacts.length > 0) {
        return { contact: contacts[0], confidence: 85, method: 'partial_name' };
      }
    }
    
    // Strategy 3: Combined name search in firstName field
    let contacts = await db.select()
      .from(ghlContacts)
      .where(ilike(ghlContacts.firstName, `%${normalizedName}%`));
    
    if (contacts.length > 0) {
      return { contact: contacts[0], confidence: 75, method: 'combined_name' };
    }
    
    // Strategy 4: Email contains name
    if (nameParts.length >= 2) {
      const firstName = nameParts[0];
      const lastName = nameParts[nameParts.length - 1];
      
      contacts = await db.select()
        .from(ghlContacts)
        .where(or(
          ilike(ghlContacts.email, `%${firstName}%`),
          ilike(ghlContacts.email, `%${lastName}%`)
        ));
      
      if (contacts.length > 0) {
        return { contact: contacts[0], confidence: 70, method: 'email_name' };
      }
    }
    
    return null;
  }
  
  /**
   * Create meeting-client link
   */
  async createMeetingLink(meetingId, contactId, confidence, method) {
    try {
      await db.insert(meetingClientLinks).values({
        meetingId,
        ghlContactId: contactId,
        relationshipType: 'participant',
        confidenceScore: confidence,
        matchMethod: method,
        verifiedByUser: false
      });
      return true;
    } catch (error) {
      console.error(`Error creating link for meeting ${meetingId}:`, error.message);
      return false;
    }
  }
  
  /**
   * Process all unlinked TradieVA meetings
   */
  async processUnlinkedMeetings() {
    console.log('🔍 Starting comprehensive TradieVA meeting matching...\n');
    
    // Get all unlinked TradieVA meetings
    const unlinkedMeetings = await db.select()
      .from(meetings)
      .where(and(
        ilike(meetings.title, '%TradieVA%'),
        notExists(
          db.select()
            .from(meetingClientLinks)
            .where(eq(meetingClientLinks.meetingId, meetings.id))
        )
      ));
    
    console.log(`📊 Found ${unlinkedMeetings.length} unlinked TradieVA meetings`);
    
    const results = [];
    let successCount = 0;
    let highConfidenceCount = 0;
    
    for (const meeting of unlinkedMeetings) {
      const extractedName = this.extractNameFromTitle(meeting.title);
      
      if (!extractedName) {
        results.push({
          meetingId: meeting.id,
          title: meeting.title,
          extractedName: 'N/A',
          matchedContact: null,
          confidence: 0,
          method: 'no_extraction',
          success: false
        });
        continue;
      }
      
      console.log(`🔍 Processing: "${meeting.title}" → Extracted: "${extractedName}"`);
      
      // Try to find matching contact
      const match = await this.findContactByNameFuzzy(extractedName);
      
      if (match) {
        const success = await this.createMeetingLink(
          meeting.id,
          match.contact.id,
          match.confidence,
          match.method
        );
        
        if (success) {
          successCount++;
          if (match.confidence >= 85) {
            highConfidenceCount++;
          }
          
          console.log(`✅ Matched: ${extractedName} → ${match.contact.firstName} ${match.contact.lastName} (${match.contact.email}) - ${match.confidence}% confidence`);
        }
        
        results.push({
          meetingId: meeting.id,
          title: meeting.title,
          extractedName,
          matchedContact: match.contact,
          confidence: match.confidence,
          method: match.method,
          success
        });
      } else {
        console.log(`❌ No match found for: ${extractedName}`);
        
        results.push({
          meetingId: meeting.id,
          title: meeting.title,
          extractedName,
          matchedContact: null,
          confidence: 0,
          method: 'not_found',
          success: false
        });
      }
      
      // Small delay to prevent overwhelming the system
      if (results.length % 10 === 0) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    // Summary
    console.log('\n🎯 COMPREHENSIVE MATCHING RESULTS');
    console.log('========================================');
    console.log(`📊 Total processed: ${unlinkedMeetings.length}`);
    console.log(`✅ Successfully matched: ${successCount}`);
    console.log(`🎯 High confidence (85%+): ${highConfidenceCount}`);
    console.log(`❌ No matches found: ${unlinkedMeetings.length - successCount}`);
    console.log(`📈 Success rate: ${Math.round((successCount / unlinkedMeetings.length) * 100)}%`);
    
    // Show failed matches for manual review
    const failedMatches = results.filter(r => !r.success && r.extractedName !== 'N/A');
    if (failedMatches.length > 0) {
      console.log('\n❌ FAILED MATCHES (Manual Review Required):');
      failedMatches.forEach(result => {
        console.log(`   - "${result.extractedName}" from "${result.title}"`);
      });
    }
    
    return {
      totalProcessed: unlinkedMeetings.length,
      successCount,
      highConfidenceCount,
      failedCount: unlinkedMeetings.length - successCount,
      results
    };
  }
}

// Run the matching process
async function main() {
  try {
    const matcher = new ComprehensiveTradieVAMatcher();
    const results = await matcher.processUnlinkedMeetings();
    
    console.log('\n🏁 Comprehensive TradieVA matching completed!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during comprehensive matching:', error);
    process.exit(1);
  }
}

main();