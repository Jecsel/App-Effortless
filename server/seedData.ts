import { db } from "./db";
import { users, meetings, transcripts, analyses } from "@shared/schema";
import { eq } from "drizzle-orm";

/**
 * Checks if the current environment should initialize sample data
 * Returns false for production environments or when real users exist
 */
function shouldInitializeSampleData(): boolean {
  // Never initialize in production
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  
  // Only initialize if explicitly in development
  if (process.env.NODE_ENV !== 'development') {
    return false;
  }
  
  // Additional check for Replit deployment environment
  if (process.env.REPLIT_DEPLOYMENT === 'true' || process.env.REPLIT_ENVIRONMENT === 'production') {
    return false;
  }
  
  return true;
}

export async function initializeSampleData() {
  // Comprehensive environment checks to prevent deployment crashes
  if (!shouldInitializeSampleData()) {
    console.log('⏭️ Skipping sample data initialization (production environment detected)');
    return;
  }

  try {
    // Check if any real users already exist (production users)
    const existingRealUsers = await db.select().from(users).limit(5);
    if (existingRealUsers.some(user => user.username.includes('@'))) {
      console.log('👥 Real production users detected, skipping sample data initialization');
      return;
    }

    // Check if sample data already exists
    const existingMeetings = await db.select().from(meetings).limit(1);
    if (existingMeetings.length > 0) {
      console.log('📋 Sample data already exists, skipping initialization');
      return;
    }

    console.log('🔄 Initializing sample data for development environment...');

    // Check if demo user already exists and handle gracefully
    const existingUsers = await db.select().from(users).where(eq(users.username, 'demo')).limit(1);
    let sampleUser;
    
    if (existingUsers.length > 0) {
      sampleUser = existingUsers[0];
      console.log('👤 Using existing demo user');
    } else {
      try {
        // Create a sample user only if it doesn't exist
        [sampleUser] = await db.insert(users).values({
          username: "demo",
          password: "demo123", // This is just for demonstration purposes
        }).returning();
        console.log('👤 Created demo user for sample data');
      } catch (userCreationError: any) {
        // Handle duplicate key error gracefully
        if (userCreationError.code === '23505' || userCreationError.message?.includes('unique')) {
          console.log('👤 Demo user already exists (handled duplicate key error), fetching existing user...');
          const fetchedUsers = await db.select().from(users).where(eq(users.username, 'demo')).limit(1);
          if (fetchedUsers.length > 0) {
            sampleUser = fetchedUsers[0];
          } else {
            console.log('❌ Unable to create or fetch demo user, skipping sample data initialization');
            return;
          }
        } else {
          throw userCreationError; // Re-throw if it's not a duplicate key error
        }
      }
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