import { db } from "./db";
import { users, meetings, transcripts, analyses } from "@shared/schema";
import { eq } from "drizzle-orm";

/**
 * Comprehensive deployment safety check to log environment and prevent crashes
 */
function logDeploymentContext(): void {
  console.log('🔍 === DEPLOYMENT SAFETY CHECK ===');
  console.log('Environment Variables:');
  console.log('  NODE_ENV:', process.env.NODE_ENV || 'undefined');
  console.log('  REPLIT_DEPLOYMENT:', process.env.REPLIT_DEPLOYMENT || 'undefined');
  console.log('  REPLIT_ENVIRONMENT:', process.env.REPLIT_ENVIRONMENT || 'undefined');
  console.log('  DEPLOYMENT_ID:', process.env.DEPLOYMENT_ID || 'undefined');
  console.log('  REPL_DEPLOYMENT:', process.env.REPL_DEPLOYMENT || 'undefined');
  console.log('  ENVIRONMENT:', process.env.ENVIRONMENT || 'undefined');
  console.log('  ENV:', process.env.ENV || 'undefined');
  console.log('  DATABASE_URL exists:', !!process.env.DATABASE_URL);
  
  if (process.env.DATABASE_URL) {
    try {
      const dbUrl = new URL(process.env.DATABASE_URL);
      console.log('  DATABASE_HOST:', dbUrl.hostname);
      console.log('  DATABASE_IS_REPLIT:', dbUrl.hostname.includes('replit.com'));
    } catch (e) {
      console.log('  DATABASE_URL_PARSE_ERROR:', e instanceof Error ? e.message : 'unknown');
    }
  }
  
  console.log('=================================');
}

/**
 * Checks if the current environment should initialize sample data
 * Returns false for production environments or when real users exist
 */
function shouldInitializeSampleData(): boolean {
  // CRITICAL: Check for explicit production data initialization override
  if (process.env.INITIALIZE_PRODUCTION_DATA === 'true') {
    console.log('⚠️ ============================================');
    console.log('⚠️ PRODUCTION DATA INITIALIZATION OVERRIDE ACTIVE');
    console.log('⚠️ INITIALIZE_PRODUCTION_DATA=true detected');
    console.log('⚠️ Sample data WILL be initialized in production');
    console.log('⚠️ This should only be used for initial production setup');
    console.log('⚠️ Remove this flag after initialization to prevent data loss');
    console.log('⚠️ ============================================');
    return true;
  }
  
  // CRITICAL: Never initialize sample data under ANY of these conditions (unless override is active)
  
  // Condition 1: Any production environment indicator
  const productionIndicators = [
    process.env.NODE_ENV === 'production',
    process.env.REPLIT_ENVIRONMENT === 'production',
    process.env.REPLIT_DEPLOYMENT === 'true',
    process.env.ENVIRONMENT === 'production',
    process.env.ENV === 'production',
    !!process.env.DEPLOYMENT_ID,
    !!process.env.REPL_DEPLOYMENT
  ];

  if (productionIndicators.some(indicator => indicator)) {
    console.log('🚫 PRODUCTION ENVIRONMENT DETECTED - Sample data initialization BLOCKED');
    console.log('Production indicators found:', {
      NODE_ENV: process.env.NODE_ENV,
      REPLIT_ENVIRONMENT: process.env.REPLIT_ENVIRONMENT,
      REPLIT_DEPLOYMENT: process.env.REPLIT_DEPLOYMENT,
      DEPLOYMENT_ID: !!process.env.DEPLOYMENT_ID,
      REPL_DEPLOYMENT: !!process.env.REPL_DEPLOYMENT
    });
    console.log('💡 To initialize data in production, set INITIALIZE_PRODUCTION_DATA=true');
    return false;
  }

  // Condition 2: Database host indicates production/deployment
  if (process.env.DATABASE_URL) {
    try {
      const dbUrl = new URL(process.env.DATABASE_URL);
      const isProductionDB = dbUrl.hostname.includes('neon.tech') || 
                            dbUrl.hostname.includes('replit.com') ||
                            dbUrl.hostname.includes('aws') ||
                            dbUrl.hostname.includes('vercel');
      
      if (isProductionDB) {
        console.log('🚫 PRODUCTION DATABASE DETECTED - Sample data initialization BLOCKED');
        console.log('Database host:', dbUrl.hostname);
        return false;
      }
    } catch (e) {
      console.log('⚠️ Could not parse DATABASE_URL, defaulting to safe mode (no sample data)');
      return false;
    }
  }

  // Condition 3: Only allow if explicitly in local development
  const isLocalDevelopment = process.env.NODE_ENV === 'development' && 
                             !process.env.REPLIT_ENVIRONMENT &&
                             !process.env.REPLIT_DEPLOYMENT &&
                             !process.env.DATABASE_URL?.includes('.neon.tech');

  if (!isLocalDevelopment) {
    console.log('🚫 NOT LOCAL DEVELOPMENT - Sample data initialization BLOCKED');
    return false;
  }
  
  console.log('✅ Local development environment confirmed, sample data initialization ALLOWED');
  return true;
}

export async function initializeSampleData() {
  // Always log deployment context for maximum visibility
  logDeploymentContext();
  
  // Check for explicit production override FIRST
  const hasProductionOverride = process.env.INITIALIZE_PRODUCTION_DATA === 'true';
  
  // ULTIMATE FAIL-SAFE: Block ALL sample data in ANY Replit deployment environment (unless override is active)
  if (process.env.REPLIT_ENVIRONMENT && !hasProductionOverride) {
    console.log('🚫 ULTIMATE FAIL-SAFE: REPLIT_ENVIRONMENT detected - COMPLETELY BLOCKING sample data');
    console.log('   This is a Replit deployment environment, NO sample data will be initialized');
    return;
  }
  
  // Comprehensive environment checks to prevent deployment crashes
  if (!shouldInitializeSampleData()) {
    console.log('⏭️ Skipping sample data initialization (production environment detected)');
    return;
  }

  try {
    // CRITICAL FAIL-SAFE: Check database state before any operations
    console.log('🔍 Performing critical database safety check...');
    
    // Layer 1: Check if ANY users exist (most important check)
    const allUsers = await db.select().from(users).limit(1);
    if (allUsers.length > 0) {
      console.log('🚫 CRITICAL SAFETY: Database contains existing users - SAMPLE DATA BLOCKED');
      console.log('   User count check: Found existing users, this is NOT a fresh database');
      return;
    }

    // Layer 2: Double-check specifically for demo user (race condition protection)
    const demoUserCheck = await db.select().from(users).where(eq(users.username, 'demo')).limit(1);
    if (demoUserCheck.length > 0) {
      console.log('🚫 CRITICAL SAFETY: Demo user already exists - SAMPLE DATA BLOCKED');
      return;
    }

    // Layer 2: Check if any real users already exist (production users)
    const existingRealUsers = await db.select().from(users).limit(5);
    if (existingRealUsers.some(user => user.username.includes('@'))) {
      console.log('👥 Real production users detected, skipping sample data initialization');
      return;
    }

    // Layer 3: Check if sample data already exists
    const existingMeetings = await db.select().from(meetings).limit(1);
    if (existingMeetings.length > 0) {
      console.log('📋 Sample data already exists, skipping initialization');
      return;
    }

    console.log('🔄 Initializing sample data for development environment...');

    // Enhanced user creation with multiple fallback strategies
    let sampleUser;
    
    try {
      // Strategy 1: Check if demo user exists first
      const existingDemoUsers = await db.select().from(users).where(eq(users.username, 'demo')).limit(1);
      
      if (existingDemoUsers.length > 0) {
        sampleUser = existingDemoUsers[0];
        console.log('👤 Using existing demo user');
      } else {
        // Strategy 2: Attempt to create demo user with upsert-like behavior
        try {
          [sampleUser] = await db.insert(users).values({
            username: "demo",
            password: "demo123", // This is just for demonstration purposes
          }).returning();
          console.log('👤 Created demo user for sample data');
        } catch (userCreationError: any) {
          // Strategy 3: Handle any database constraint errors
          console.log('⚠️ User creation error:', userCreationError.message);
          
          if (userCreationError.code === '23505' || 
              userCreationError.message?.includes('unique') ||
              userCreationError.message?.includes('duplicate') ||
              userCreationError.constraint?.includes('unique')) {
            
            console.log('👤 Demo user constraint violation detected, attempting to fetch existing user...');
            
            // Try to fetch the existing user again (race condition handling)
            const refetchedUsers = await db.select().from(users).where(eq(users.username, 'demo')).limit(1);
            if (refetchedUsers.length > 0) {
              sampleUser = refetchedUsers[0];
              console.log('👤 Successfully retrieved existing demo user after constraint error');
            } else {
              console.log('❌ Unable to create or fetch demo user, database might be in inconsistent state');
              console.log('❌ Skipping sample data initialization to prevent deployment crash');
              return;
            }
          } else {
            // For any other database error, don't crash the app
            console.error('❌ Unexpected database error during user creation:', userCreationError.message);
            console.log('❌ Skipping sample data initialization to prevent deployment crash');
            return;
          }
        }
      }
    } catch (dbError: any) {
      // Catch-all for any database connection or query errors
      console.error('❌ Database error during sample data initialization:', dbError.message);
      console.log('❌ Skipping sample data initialization to prevent deployment crash');
      return;
    }

    // Final validation that we have a valid sample user before proceeding
    if (!sampleUser || !sampleUser.id) {
      console.log('❌ No valid sample user available, skipping sample data initialization');
      return;
    }

  // Sample meetings data
  const sampleMeetings = [
    {
      userId: sampleUser.id,
      zoomMeetingId: "12345678901",
      title: "Sales Call - Acme Corp Discovery",
      startTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      duration: 2700, // 45 minutes
      participants: [
        { name: "John Smith", email: "john@company.com" },
        { name: "Sarah Johnson", email: "sarah@acmecorp.com" },
        { name: "Mike Wilson", email: "mike@acmecorp.com" }
      ],
      status: "completed" as const,
    },
    {
      userId: sampleUser.id,
      zoomMeetingId: "12345678902",
      title: "Product Demo - TechStart Inc",
      startTime: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      duration: 3600, // 60 minutes
      participants: [
        { name: "John Smith", email: "john@company.com" },
        { name: "Emily Chen", email: "emily@techstart.com" },
        { name: "David Kim", email: "david@techstart.com" }
      ],
      status: "completed" as const,
    },
    {
      userId: sampleUser.id,
      zoomMeetingId: "12345678903",
      title: "Follow-up Call - GlobalTech Solutions",
      startTime: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1 week ago
      duration: 1800, // 30 minutes
      participants: [
        { name: "John Smith", email: "john@company.com" },
        { name: "Robert Brown", email: "robert@globaltech.com" }
      ],
      status: "completed" as const,
    }
  ];

    // Create sample meetings with additional error handling
    for (const meetingData of sampleMeetings) {
      try {
        const [meeting] = await db.insert(meetings).values(meetingData).returning();

        // Create sample transcript
        const sampleTranscriptContent = generateSampleTranscript(meetingData.title, meetingData.participants);
        const [transcript] = await db.insert(transcripts).values({
          meetingId: meeting.id,
          content: sampleTranscriptContent,
          rawText: sampleTranscriptContent.map(entry => `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`).join('\n'),
        }).returning();

        // Create sample analysis
        const analysis = generateSampleAnalysis(sampleTranscriptContent, meetingData.participants);
        await db.insert(analyses).values({
          meetingId: meeting.id,
          ...analysis,
        });
      } catch (meetingError: any) {
        console.log(`⚠️ Failed to create sample meeting "${meetingData.title}":`, meetingError.message);
        // Continue with other meetings even if one fails
      }
    }
    
    console.log('✅ Sample data initialization completed successfully');
  } catch (error: any) {
    console.error('❌ Sample data initialization failed:', error.message || error);
    // Don't throw the error - let the app continue without sample data
  }
}

function generateSampleTranscript(title: string, participants: Array<{name: string, email?: string}>) {
  const salesPerson = participants.find(p => p.email?.includes('@company.com'))?.name || "John Smith";
  const customer = participants.find(p => !p.email?.includes('@company.com'))?.name || "Customer";
  
  return [
    { speaker: salesPerson, text: "Thanks for joining today's call. I'm excited to discuss how our solution can help your business grow.", timestamp: "00:00:30" },
    { speaker: customer, text: "Thank you for setting this up. We're really interested in learning more about your platform.", timestamp: "00:00:45" },
    { speaker: salesPerson, text: "Before we dive in, could you tell me about your current challenges with your existing solution?", timestamp: "00:01:00" },
    { speaker: customer, text: "We're struggling with integration issues and the pricing model doesn't scale well with our growth.", timestamp: "00:01:15" },
    { speaker: salesPerson, text: "I understand those pain points. Many of our customers faced similar challenges before switching to our platform.", timestamp: "00:01:30" },
    { speaker: customer, text: "That's encouraging to hear. What makes your solution different?", timestamp: "00:01:45" },
    { speaker: salesPerson, text: "Our API-first approach means seamless integration, and our pricing scales linearly with your usage. Let me show you a demo.", timestamp: "00:02:00" },
    { speaker: customer, text: "This looks very promising. The interface is much cleaner than what we're using now.", timestamp: "00:05:30" },
    { speaker: salesPerson, text: "What timeline are you looking at for making a decision?", timestamp: "00:08:45" },
    { speaker: customer, text: "We'd like to move forward by the end of next quarter. Can you send over a proposal?", timestamp: "00:09:00" },
    { speaker: salesPerson, text: "Absolutely. I'll prepare a customized proposal based on your requirements and send it over by tomorrow.", timestamp: "00:09:15" },
    { speaker: customer, text: "Perfect. We're excited about the next steps.", timestamp: "00:09:30" }
  ];
}

function generateSampleAnalysis(transcript: any[], participants: Array<{name: string, email?: string}>) {
  const customerEntries = transcript.filter(entry => 
    !participants.find(p => p.email?.includes('@company.com'))?.name?.includes(entry.speaker)
  );
  
  const talkTimeRatio = (customerEntries.length / transcript.length) * 100;
  
  return {
    talkTimeRatio: Math.round(talkTimeRatio),
    sentimentScore: 7.8,
    sentimentBreakdown: {
      positive: 65,
      neutral: 30,
      negative: 5
    },
    keywords: [
      { word: "integration", count: 3, relevance: 0.9 },
      { word: "pricing", count: 2, relevance: 0.8 },
      { word: "platform", count: 4, relevance: 0.7 },
      { word: "solution", count: 3, relevance: 0.6 },
      { word: "api", count: 2, relevance: 0.8 }
    ],
    actionItems: [
      { item: "Send customized proposal by tomorrow", priority: "high" as const, context: "Mentioned by John Smith at 00:09:15" },
      { item: "Follow up on integration requirements", priority: "medium" as const, context: "Discussed during demo section" }
    ]
  };
}