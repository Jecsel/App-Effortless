import express from 'express';
import { UnifiedVersionControlService } from '../services/unifiedVersionControlService';
import { FieldVersionControlService } from '../services/fieldVersionControlService';
import { requireAuth } from '../auth';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, analysisShareLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = express.Router();

// Test endpoint to create sample field versions for demonstration
router.post('/create-test-data', requireAuth, async (req, res) => {
  try {
    console.log('🧪 Creating test field version data...');
    
    // Find a test meeting and create a share link
    const testShareToken = 'test_field_version_demo_token';
    const testMeetingId = 2531; // Using existing meeting from logs
    
    // Create or update test submission
    const existingSubmission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, testShareToken))
      .limit(1);

    if (existingSubmission.length === 0) {
      // Create test submission
      await db.insert(sharedAnalysisWorkflowSubmissions).values({
        meetingId: testMeetingId,
        fullName: 'John Smith',
        email: 'john@example.com',
        passions: 'Technology',
        personality: 'Analytical',
        createdAt: new Date(),
        lastModifiedAt: new Date()
      });
    }

    // Create test field versions to demonstrate the system
    const testChanges = [
      {
        fieldPath: 'personalProfile.passions',
        fieldName: 'Passions & Interests',
        stepNumber: 1,
        oldValue: null,
        newValue: 'Technology',
        changeDescription: 'Initial form entry',
        changeReason: 'User filled out form manually'
      }
    ];

    // Create initial version
    await UnifiedVersionControlService.trackWorkflowChanges({
      shareToken: testShareToken,
      meetingId: testMeetingId,
      stepNumber: 1,
      changes: testChanges,
      changeSource: 'user-input'
    });

    // Create an AI-enhanced version  
    const aiEnhancedChanges = [
      {
        fieldPath: 'personalProfile.passions',
        fieldName: 'Passions & Interests',
        stepNumber: 1,
        oldValue: 'Technology',
        newValue: 'Technology, entrepreneurship, helping small businesses grow through innovative solutions',
        changeDescription: 'AI enhanced passions analysis from transcript',
        changeReason: 'AI detected additional passion themes in meeting transcript',
        aiConfidence: 0.85,
        aiSourceQuotes: [
          {
            quote: "I'm really passionate about helping small businesses leverage technology to grow",
            speaker: "John Smith",
            relevance: 0.9
          },
          {
            quote: "What I love about entrepreneurship is solving real problems with innovative solutions", 
            speaker: "John Smith",
            relevance: 0.8
          }
        ]
      }
    ];

    await UnifiedVersionControlService.trackWorkflowChanges({
      shareToken: testShareToken,
      meetingId: testMeetingId,
      stepNumber: 1,
      changes: aiEnhancedChanges,
      changeSource: 'ai-analysis',
      userId: req.user?.id
    });

    // Create a user edit version
    const userEditChanges = [
      {
        fieldPath: 'personalProfile.passions',
        fieldName: 'Passions & Interests',
        fieldValue: 'Technology, entrepreneurship, helping small businesses grow through innovative solutions, mentoring young professionals',
        changeDescription: 'User added mentoring aspect',
        changeReason: 'User manually added additional passion area'
      }
    ];

    await UnifiedVersionControlService.trackWorkflowChanges({
      shareToken: testShareToken,
      meetingId: testMeetingId,
      stepNumber: 1,
      changes: userEditChanges,
      changeSource: 'user-input',
      userId: req.user?.id
    });

    console.log('✅ Test field version data created successfully');
    
    res.json({
      success: true,
      message: 'Test field version data created',
      testShareToken,
      testMeetingId
    });

  } catch (error) {
    console.error('❌ Failed to create test data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create test data',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Test endpoint to get field version history
router.get('/history/:shareToken/:fieldPath', requireAuth, async (req, res) => {
  try {
    const { shareToken, fieldPath } = req.params;
    console.log(`🔍 Fetching field history for ${fieldPath} in ${shareToken}`);
    
    const history = await FieldVersionControlService.getFieldHistory(
      shareToken,
      fieldPath,
      0 // meetingId not needed for shareToken queries
    );
    
    res.json({
      success: true,
      fieldPath,
      shareToken,
      history
    });

  } catch (error) {
    console.error('❌ Failed to fetch field history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch field history',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Test rollback endpoint
router.post('/rollback/:shareToken/:fieldPath/:versionNumber', requireAuth, async (req, res) => {
  try {
    const { shareToken, fieldPath, versionNumber } = req.params;
    console.log(`🔄 Rolling back ${fieldPath} to version ${versionNumber}`);
    
    const result = await FieldVersionControlService.rollbackField(
      0, // meetingId not needed for shareToken
      fieldPath,
      parseInt(versionNumber),
      shareToken,
      req.user?.id
    );
    
    res.json({
      success: true,
      message: `Rolled back ${fieldPath} to version ${versionNumber}`,
      result
    });

  } catch (error) {
    console.error('❌ Failed to rollback field:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to rollback field',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;