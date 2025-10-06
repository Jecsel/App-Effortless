/**
 * Routes for handling general analysis generation and management
 */

import { Router } from 'express';
import { GeneralAnalysisService } from '../services/generalAnalysisService';
import { storage } from '../storage';
import { requireAuth } from '../auth';
import * as Sentry from '@sentry/node';
import { generalAnalysisRateLimiter, publicApiRateLimiter } from '../middleware/rateLimiter';
import { db } from '../db';
import { analysisPrompts, salesAnalyses } from '@shared/schema';
import { eq, desc, and } from 'drizzle-orm';

const router = Router();

/**
 * Generate general analysis for a meeting
 */
router.post('/api/general-analysis/generate/:meetingId', requireAuth, async (req: any, res: any) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const forceRegenerate = req.body?.forceRegenerate || false;
    
    // Get meeting and transcript
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    const transcript = await storage.getTranscriptByMeetingId(meetingId);
    if (!transcript || !transcript.rawText) {
      return res.status(400).json({ error: 'No transcript available for analysis' });
    }
    
    // Check if analysis already exists for this meeting
    const existingAnalysis = await storage.getAnalysisSubmissionByMeetingId(meetingId);
    
    if (existingAnalysis && !forceRegenerate) {
      console.log(`Analysis already exists for meeting ${meetingId}, returning existing analysis (ID: ${existingAnalysis.id})`);
      
      // Parse the general analysis if it exists
      let parsedAnalysis = null;
      if (existingAnalysis.generalAnalysis) {
        try {
          parsedAnalysis = JSON.parse(existingAnalysis.generalAnalysis);
        } catch (e) {
          console.error('Error parsing general analysis:', e);
        }
      }
      
      // Return the existing analysis
      return res.status(200).json({
        message: 'Using existing analysis for this meeting',
        submissionId: existingAnalysis.id,
        shareToken: existingAnalysis.shareToken,
        submission: existingAnalysis,
        analysis: parsedAnalysis,
        isExisting: true
      });
    }
    
    // Generate new analysis (either first time or forced regeneration)
    // Pass undefined for existingAnalysis when forceRegenerate is true
    const submission = await GeneralAnalysisService.generateGeneralAnalysis(
      meetingId, 
      forceRegenerate ? undefined : existingAnalysis
    );
    
    // If forceRegenerate is true and we successfully created a new analysis, delete the old one
    if (existingAnalysis && forceRegenerate && submission && submission.id) {
      try {
        console.log(`Force regenerated analysis for meeting ${meetingId}, now deleting old analysis (ID: ${existingAnalysis.id})`);
        await storage.deleteAnalysisSubmission(existingAnalysis.id);
        console.log(`Successfully deleted old analysis submission ID: ${existingAnalysis.id}`);
      } catch (deleteError) {
        // Log the error but don't fail the request - new analysis was created successfully
        console.error(`Warning: Failed to delete old analysis submission ID ${existingAnalysis.id}:`, deleteError);
        Sentry.captureException(deleteError, {
          tags: { 
            operation: 'forceRegenerate',
            meetingId: meetingId,
            oldAnalysisId: existingAnalysis.id,
            newAnalysisId: submission.id
          }
        });
      }
    }
    
    // Parse the general analysis if it exists
    let parsedAnalysis = null;
    if (submission.generalAnalysis) {
      try {
        parsedAnalysis = JSON.parse(submission.generalAnalysis);
      } catch (e) {
        console.error('Error parsing general analysis:', e);
      }
    }
    
    // Return the submission with ID and share token
    res.status(201).json({
      message: existingAnalysis ? 'Analysis regenerated successfully' : 'Analysis generated successfully',
      submissionId: submission.id,
      shareToken: submission.shareToken,
      submission,
      analysis: parsedAnalysis,
      isExisting: false
    });
    
  } catch (error) {
    console.error('Error generating general analysis:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to generate general analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get parsed general analysis for a meeting - PUBLIC ROUTE with rate limiting
 */
router.get('/api/general-analysis/meeting/:meetingId', generalAnalysisRateLimiter, async (req: any, res: any) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Get analysis submission for this meeting
    const submission = await storage.getAnalysisSubmissionByMeetingId(meetingId);
    
    if (!submission) {
      return res.status(404).json({ error: 'No analysis found for this meeting' });
    }
    
    // Helper function to safely parse JSON fields
    const safeJsonParse = (data: any) => {
      if (!data) return null;
      if (typeof data === 'object') return data; // Already parsed
      try {
        return JSON.parse(data);
      } catch (e) {
        console.error('Error parsing JSON field:', e);
        return null;
      }
    };
    
    // Parse the JSON fields 
    const personalDetails = safeJsonParse(submission.personalDetails);
    const businessDetails = safeJsonParse(submission.businessDetails);
    const operationDetails = safeJsonParse(submission.operationDetails);
    
    // Log to verify sourceQuotes are preserved during retrieval
    console.log('🔍 GET /api/general-analysis/meeting - Retrieving submission:');
    console.log(`   Meeting ID: ${meetingId}`);
    console.log(`   Submission ID: ${submission.id}`);
    
    if (personalDetails && Object.keys(personalDetails).length > 0) {
      const firstFieldKey = Object.keys(personalDetails)[0];
      const firstField = personalDetails[firstFieldKey];
      console.log(`   Sample field (personalDetails.${firstFieldKey}):`);
      if (firstField && typeof firstField === 'object' && 'metadata' in firstField) {
        console.log(`     Has metadata: ✅`);
        console.log(`     Has sourceQuotes: ${firstField.metadata?.sourceQuotes ? '✅' : '❌'}`);
        console.log(`     SourceQuotes count: ${firstField.metadata?.sourceQuotes?.length || 0}`);
      } else {
        console.log(`     Field structure: ${typeof firstField === 'object' ? 'object' : 'simple value'}`);
        console.log(`     Has metadata: ❌`);
      }
    }
    
    // Return complete data structure including all fields
    res.json({
      id: submission.id, // Include id field
      submissionId: submission.id, // Keep for backward compatibility
      meetingId: submission.meetingId, // Include meetingId
      generalAnalysis: submission.generalAnalysis, // Plain text field, no parsing needed
      personalDetails: personalDetails, // Contains sourceQuotes metadata
      businessDetails: businessDetails, // Contains sourceQuotes metadata
      operationDetails: operationDetails, // Contains sourceQuotes metadata
      coreRoleObjectives: submission.coreRoleObjectives, // Include core role objectives
      keyTasks: submission.keyTasks, // Include key tasks
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
      shareToken: submission.shareToken,
      // Legacy field for backward compatibility - null since we don't parse generalAnalysis as JSON anymore
      analysis: null
    });
    
  } catch (error) {
    console.error('Error retrieving general analysis:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to retrieve general analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Update specific step in general analysis - PUBLIC ROUTE with rate limiting
 */
router.patch('/api/general-analysis/:submissionId/step/:stepNumber', generalAnalysisRateLimiter, async (req: any, res: any) => {
  try {
    const submissionId = parseInt(req.params.submissionId);
    const stepNumber = parseInt(req.params.stepNumber);
    
    if (stepNumber < 1 || stepNumber > 5) {
      return res.status(400).json({ error: 'Invalid step number. Must be between 1 and 5' });
    }
    
    // Get the submission
    const submission = await storage.getAnalysisSubmissionById(submissionId);
    if (!submission) {
      return res.status(404).json({ error: 'Analysis submission not found' });
    }
    
    // Parse existing general analysis
    let generalAnalysis = null;
    if (submission.generalAnalysis) {
      try {
        generalAnalysis = JSON.parse(submission.generalAnalysis);
      } catch (e) {
        console.error('Error parsing general analysis:', e);
      }
    }
    
    if (!generalAnalysis) {
      return res.status(400).json({ error: 'No general analysis structure found' });
    }
    
    // Update the specific step
    const stepIndex = generalAnalysis.steps.findIndex((s: any) => s.step === stepNumber);
    if (stepIndex !== -1) {
      generalAnalysis.steps[stepIndex] = {
        ...generalAnalysis.steps[stepIndex],
        fields: { ...generalAnalysis.steps[stepIndex].fields, ...req.body.fields },
        isComplete: req.body.isComplete !== undefined ? req.body.isComplete : generalAnalysis.steps[stepIndex].isComplete,
        completedAt: req.body.isComplete ? new Date().toISOString() : generalAnalysis.steps[stepIndex].completedAt,
        lastModified: new Date().toISOString()
      };
    }
    
    // Save the updated analysis
    await storage.updateAnalysisSubmission(submissionId, {
      generalAnalysis: JSON.stringify(generalAnalysis)
    });
    
    res.json({
      message: `Step ${stepNumber} updated successfully`,
      step: generalAnalysis.steps[stepIndex]
    });
    
  } catch (error) {
    console.error('Error updating general analysis step:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to update analysis step',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get field analysis data for a meeting - PUBLIC ROUTE with rate limiting
 * Returns any AI-generated field values and metadata from sales analysis
 */
router.get('/api/general-analysis/meeting/:meetingId/field-analysis', generalAnalysisRateLimiter, async (req: any, res: any) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Initialize response object
    const fieldAnalysisData: any = {
      hasAnalysis: false,
      fields: {},
      salesAnalysis: null
    };
    
    // Try to get sales analysis data for this meeting
    try {
      const salesAnalysisResult = await db.select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .orderBy(desc(salesAnalyses.version))
        .limit(1);
      
      if (salesAnalysisResult.length > 0) {
        const salesData = salesAnalysisResult[0];
        fieldAnalysisData.hasAnalysis = true;
        fieldAnalysisData.salesAnalysis = salesData;
        
        // Map sales analysis fields to form fields with metadata
        // Step 1 - Personal Profile fields
        if (salesData.talentProfile) {
          const talentProfile = salesData.talentProfile as any;
          
          // Map personality traits
          if (talentProfile.personalityTraits?.length > 0) {
            fieldAnalysisData.fields.personality = {
              value: talentProfile.personalityTraits.join(', '),
              metadata: {
                dataSource: 'sales_analysis',
                confidence: talentProfile.confidenceScore || 0.8,
                evidence: talentProfile.keyQuotes || [],
                analysisDetails: {
                  model: 'sales_analysis',
                  timestamp: salesData.createdAt
                }
              }
            };
          }
          
          // Map work style preferences to passions/interests
          if (talentProfile.workStylePreferences?.length > 0) {
            fieldAnalysisData.fields.passions = {
              value: talentProfile.workStylePreferences,
              metadata: {
                dataSource: 'sales_analysis',
                confidence: talentProfile.confidenceScore || 0.8,
                evidence: talentProfile.keyQuotes || [],
                analysisDetails: {
                  model: 'sales_analysis',
                  timestamp: salesData.createdAt
                }
              }
            };
          }
        }
        
        // Step 2 - Business Details fields
        if (salesData.companyValues) {
          const companyValues = salesData.companyValues as any;
          
          if (companyValues.values?.length > 0) {
            fieldAnalysisData.fields.coreCompanyValues = {
              value: companyValues.values,
              metadata: {
                dataSource: 'sales_analysis',
                confidence: companyValues.confidenceScore || 0.85,
                evidence: companyValues.keyQuotes || [],
                analysisDetails: {
                  model: 'sales_analysis',
                  timestamp: salesData.createdAt
                }
              }
            };
          }
        }
        
        if (salesData.jobDescription) {
          const jobDesc = salesData.jobDescription as any;
          
          // Map company context to business description
          if (jobDesc.companyContext) {
            fieldAnalysisData.fields.businessDescription = {
              value: jobDesc.companyContext,
              metadata: {
                dataSource: 'sales_analysis',
                confidence: jobDesc.confidenceScore || 0.85,
                evidence: jobDesc.keyQuotes || [],
                analysisDetails: {
                  model: 'sales_analysis',
                  timestamp: salesData.createdAt
                }
              }
            };
          }
        }
        
        // Step 3 - Operational Insights fields
        if (salesData.currentChallenges) {
          const challenges = salesData.currentChallenges as any;
          
          if (challenges.challenges?.length > 0) {
            fieldAnalysisData.fields.currentChallenges = {
              value: challenges.challenges,
              metadata: {
                dataSource: 'sales_analysis',
                confidence: challenges.confidenceScore || 0.9,
                evidence: challenges.keyQuotes || [],
                analysisDetails: {
                  model: 'sales_analysis',
                  timestamp: salesData.createdAt
                }
              }
            };
          }
        }
        
        // Map role specifications to goals
        if (salesData.roleSpecifications) {
          const roleSpecs = salesData.roleSpecifications as any;
          
          if (roleSpecs.coreOutcomes?.length > 0) {
            fieldAnalysisData.fields.goals12Months = {
              value: roleSpecs.coreOutcomes,
              metadata: {
                dataSource: 'sales_analysis',
                confidence: roleSpecs.confidenceScore || 0.85,
                evidence: roleSpecs.keyQuotes || [],
                analysisDetails: {
                  model: 'sales_analysis',
                  timestamp: salesData.createdAt
                }
              }
            };
          }
        }
      }
    } catch (error) {
      console.log('No sales analysis data found for meeting:', meetingId);
    }
    
    res.json(fieldAnalysisData);
    
  } catch (error) {
    console.error('Error fetching field analysis data:', error);
    Sentry.captureException(error);
    res.status(500).json({
      error: 'Failed to fetch field analysis data',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get field definitions for progressive form - PUBLIC ROUTE
 * Returns field configurations from database or defaults if not yet configured
 */
router.get('/api/general-analysis/field-definitions', generalAnalysisRateLimiter, async (req: any, res: any) => {
  try {
    // Try to fetch field configurations from database for steps 1-3
    const dbFieldConfigs = await db.select()
      .from(analysisPrompts)
      .where(eq(analysisPrompts.isActive, true));
    
    // Filter and transform field configurations from steps 1-3
    const stepConfigs = dbFieldConfigs
      .filter(config => ['step1', 'step2', 'step3'].includes(config.category))
      .sort((a, b) => {
        // Sort by category (step) first, then by field_order
        if (a.category !== b.category) {
          const stepA = parseInt(a.category.replace('step', ''));
          const stepB = parseInt(b.category.replace('step', ''));
          return stepA - stepB;
        }
        // Within same step, sort by field_order (nulls last)
        const orderA = a.fieldOrder ?? 999;
        const orderB = b.fieldOrder ?? 999;
        return orderA - orderB;
      });
    
    if (stepConfigs.length > 0) {
      const fieldDefinitions: any[] = [];
      
      // Process each step's configurations
      stepConfigs.forEach(config => {
        if (config.fieldConfig) {
          const fieldConfig = typeof config.fieldConfig === 'string' 
            ? JSON.parse(config.fieldConfig) 
            : config.fieldConfig;
          
          // Determine step number from category
          const stepNumber = parseInt(config.category.replace('step', ''));
          
          // Transform database format to frontend format
          const transformedField = {
            step: stepNumber,
            fieldName: fieldConfig.fieldName || config.fieldName,
            label: fieldConfig.label || config.promptQuestion || '',
            type: fieldConfig.type || fieldConfig.inputType || 'text',
            placeholder: fieldConfig.placeholder,
            helper: fieldConfig.helperText || fieldConfig.helper,
            // Keep options as-is (objects or strings)
            options: fieldConfig.options || [],
            required: fieldConfig.required,
            validation: fieldConfig.validation,
            fieldOrder: config.fieldOrder // Include field order for future ordering needs
          };
          
          fieldDefinitions.push(transformedField);
        }
      });
      
      // Fields are already sorted by the database query (by category/step and field_order)
      // No additional sorting needed
      
      if (fieldDefinitions.length > 0) {
        return res.json({
          source: 'database',
          fields: fieldDefinitions
        });
      }
    }
    
    // Default field configurations if not in database
    const defaultFieldDefinitions = [
      // Step 1: Personal Profile (9 fields)
      { step: 1, fieldName: 'fullName', label: 'What is your full name?', type: 'text', placeholder: 'Enter your full name', helper: 'Your complete legal name' },
      { step: 1, fieldName: 'email', label: 'What is your email address?', type: 'email', placeholder: 'your@email.com', helper: 'We will use this for important communications' },
      { step: 1, fieldName: 'mobile', label: 'What is your mobile phone number?', type: 'tel', placeholder: '+1 (555) 123-4567', helper: 'Include country code for international numbers' },
      { step: 1, fieldName: 'birthday', label: 'When is your birthday?', type: 'date', placeholder: 'MM/DD/YYYY', helper: 'We use this to personalize your experience' },
      { step: 1, fieldName: 'personality', label: 'How would you describe your personality?', type: 'textarea', placeholder: 'Tell us about yourself...', helper: 'Describe your key personality traits and work style' },
      { step: 1, fieldName: 'passions', label: 'What are you passionate about?', type: 'list', placeholder: 'Add a passion...', helper: 'List your interests and what drives you' },
      { step: 1, fieldName: 'techComfortLevel', label: 'How comfortable are you with technology?', type: 'select', options: ['beginner', 'intermediate', 'advanced', 'expert'], helper: 'Select your technology proficiency level' },
      { step: 1, fieldName: 'freeTimeActivities', label: 'What do you like to do in your free time?', type: 'list', placeholder: 'Add an activity...', helper: 'List your hobbies and activities' },
      { step: 1, fieldName: 'currentReading', label: 'What are you currently reading or learning?', type: 'text', placeholder: 'Books, courses, topics...', helper: 'Share what you are currently studying or reading' },
      
      // Step 2: Business Details (8 fields)
      { step: 2, fieldName: 'website', label: 'What is your business website?', type: 'url', placeholder: 'https://www.example.com', helper: 'Your main business website URL' },
      { step: 2, fieldName: 'socialPages', label: 'What are your social media pages?', type: 'list', placeholder: 'Add a social media URL...', helper: 'List all your business social media profiles' },
      { step: 2, fieldName: 'industryType', label: 'What industry are you in?', type: 'text', placeholder: 'e.g., Technology, Healthcare, Retail...', helper: 'Your primary business industry or sector' },
      { step: 2, fieldName: 'businessDescription', label: 'How would you describe your business?', type: 'textarea', placeholder: 'Describe what your business does...', helper: 'Provide a brief description of your business and its core offerings' },
      { step: 2, fieldName: 'primaryClientTypes', label: 'Who are your primary clients?', type: 'list', placeholder: 'Add a client type...', helper: 'Describe your target customers or client segments' },
      { step: 2, fieldName: 'coreCompanyValues', label: 'What are your core company values?', type: 'list', placeholder: 'Add a core value...', helper: 'List the principles that guide your business' },
      { step: 2, fieldName: 'businessRunningLength', label: 'How long has your business been running?', type: 'text', placeholder: 'e.g., 5 years, Since 2018...', helper: 'When was your business established?' },
      { step: 2, fieldName: 'currentSoftwareTools', label: 'What software tools do you currently use?', type: 'list', placeholder: 'Add a software tool...', helper: 'List all the software and tools your business uses' },
      
      // Step 3: Operational Insights (12 fields)
      { step: 3, fieldName: 'currentChallenges', label: 'What are your current business challenges?', type: 'list', placeholder: 'Add a challenge...', helper: 'List the main obstacles your business is facing' },
      { step: 3, fieldName: 'goals12Months', label: 'What are your goals for the next 12 months?', type: 'list', placeholder: 'Add a goal...', helper: 'Define your business objectives for the coming year' },
      { step: 3, fieldName: 'timeAllocationData', label: 'How do you allocate your time?', type: 'allocation', helper: 'Percentage of time spent on different activities (must total 100%)' },
      { step: 3, fieldName: 'teamStructureData', label: 'What is your team structure?', type: 'textarea', placeholder: 'Describe your team and organizational structure...', helper: 'Include number of employees, departments, and reporting structure' },
      { step: 3, fieldName: 'busyImpactData', label: 'How does being busy impact your business?', type: 'impact', helper: 'Rate the impact on different areas of your business (1-10 scale)' },
      { step: 3, fieldName: 'currentTools', label: 'What tools are you currently using for operations?', type: 'list', placeholder: 'Add a tool...', helper: 'List operational and management tools' },
      { step: 3, fieldName: 'processImprovements', label: 'What processes need improvement?', type: 'list', placeholder: 'Add a process...', helper: 'Identify areas where efficiency could be improved' },
      { step: 3, fieldName: 'efficiencyMetrics', label: 'What efficiency metrics do you track?', type: 'list', placeholder: 'Add a metric...', helper: 'List KPIs and metrics you monitor' },
      { step: 3, fieldName: 'workflowOptimization', label: 'Which workflows need optimization?', type: 'list', placeholder: 'Add a workflow...', helper: 'Identify workflows that could be streamlined' },
      { step: 3, fieldName: 'technologyGaps', label: 'What technology gaps do you have?', type: 'list', placeholder: 'Add a gap...', helper: 'Areas where technology could help but is missing' },
      { step: 3, fieldName: 'resourceConstraints', label: 'What resource constraints do you face?', type: 'list', placeholder: 'Add a constraint...', helper: 'Limitations in budget, time, personnel, etc.' },
      { step: 3, fieldName: 'performanceBottlenecks', label: 'Where are your performance bottlenecks?', type: 'list', placeholder: 'Add a bottleneck...', helper: 'Identify what slows down your operations' },
    ];
    
    res.json({
      source: 'defaults',
      fields: defaultFieldDefinitions,
      message: 'Using default field definitions. Configure in admin panel to customize.'
    });
    
  } catch (error) {
    console.error('Error fetching field definitions:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to fetch field definitions',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST endpoint to analyze a meeting and generate general analysis
 * Requires authentication
 */
router.post('/api/general-analysis/analyze-meeting/:meetingId', requireAuth, async (req: any, res: any) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const forceRegenerate = req.body?.forceRegenerate || false;
    
    // Verify meeting exists
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    // Check if transcript exists
    const transcript = await storage.getTranscriptByMeetingId(meetingId);
    if (!transcript || !transcript.rawText) {
      return res.status(400).json({ error: 'No transcript available for analysis' });
    }
    
    // Check if analysis already exists for this meeting
    const existingAnalysis = await storage.getAnalysisSubmissionByMeetingId(meetingId);
    
    if (existingAnalysis && !forceRegenerate) {
      console.log(`Analysis already exists for meeting ${meetingId}, returning existing analysis (ID: ${existingAnalysis.id})`);
      
      // Return the existing analysis
      return res.status(200).json({
        message: 'Using existing analysis for this meeting',
        submissionId: existingAnalysis.id,
        shareToken: existingAnalysis.shareToken,
        submission: existingAnalysis,
        isExisting: true
      });
    }
    
    // Generate new analysis (either first time or forced regeneration)
    // Pass undefined for existingAnalysis when forceRegenerate is true
    const submission = await GeneralAnalysisService.generateGeneralAnalysis(
      meetingId, 
      forceRegenerate ? undefined : existingAnalysis
    );
    
    // If forceRegenerate is true and we successfully created a new analysis, delete the old one
    if (existingAnalysis && forceRegenerate && submission && submission.id) {
      try {
        console.log(`Force regenerated analysis for meeting ${meetingId}, now deleting old analysis (ID: ${existingAnalysis.id})`);
        await storage.deleteAnalysisSubmission(existingAnalysis.id);
        console.log(`Successfully deleted old analysis submission ID: ${existingAnalysis.id}`);
      } catch (deleteError) {
        // Log the error but don't fail the request - new analysis was created successfully
        console.error(`Warning: Failed to delete old analysis submission ID ${existingAnalysis.id}:`, deleteError);
        Sentry.captureException(deleteError, {
          tags: { 
            operation: 'forceRegenerate',
            meetingId: meetingId,
            oldAnalysisId: existingAnalysis.id,
            newAnalysisId: submission.id
          }
        });
      }
    }
    
    // Return the submission with ID and share token
    res.status(201).json({
      message: existingAnalysis ? 'Analysis regenerated successfully' : 'Analysis generated successfully',
      submissionId: submission.id,
      shareToken: submission.shareToken,
      submission,
      isExisting: false
    });
    
  } catch (error) {
    console.error('Error analyzing meeting:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to analyze meeting',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET endpoint to fetch analysis submission by ID
 * Requires authentication
 */
router.get('/api/general-analysis/submission/:submissionId', requireAuth, async (req: any, res: any) => {
  try {
    const submissionId = parseInt(req.params.submissionId);
    
    // Fetch the submission by ID
    const submission = await storage.getAnalysisSubmissionById(submissionId);
    
    if (!submission) {
      return res.status(404).json({ error: 'Analysis submission not found' });
    }
    
    // Return complete submission data
    // Frontend expects the data directly, not wrapped in submission object
    res.json(submission);
    
  } catch (error) {
    console.error('Error fetching submission:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to fetch submission',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET endpoint to fetch analysis submission by share token
 * PUBLIC ROUTE - No authentication required
 */
router.get('/api/general-analysis/share/:shareToken', publicApiRateLimiter, async (req: any, res: any) => {
  try {
    const shareToken = req.params.shareToken;
    
    // Fetch the submission by share token
    const submissions = await storage.getAnalysisSubmissionsByShareToken(shareToken);
    
    if (!submissions || submissions.length === 0) {
      return res.status(404).json({ error: 'Shared analysis not found' });
    }
    
    const submission = submissions[0];
    
    // Return submission data for public viewing
    res.json({
      submission: {
        id: submission.id,
        meetingId: submission.meetingId,
        generalAnalysis: submission.generalAnalysis,
        personalDetails: submission.personalDetails,
        businessDetails: submission.businessDetails,
        operationDetails: submission.operationDetails,
        coreRoleObjectives: submission.coreRoleObjectives,
        keyTasks: submission.keyTasks,
        createdAt: submission.createdAt,
        updatedAt: submission.updatedAt
      }
    });
    
  } catch (error) {
    console.error('Error fetching shared submission:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to fetch shared analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get analysis prompt for a specific field
 * PUBLIC ROUTE with rate limiting
 */
router.get('/api/general-analysis/prompts/:category/:fieldName', generalAnalysisRateLimiter, async (req: any, res: any) => {
  try {
    const { category, fieldName } = req.params;
    
    // Fetch the prompt from the database
    const prompt = await db.select()
      .from(analysisPrompts)
      .where(
        and(
          eq(analysisPrompts.category, category),
          eq(analysisPrompts.fieldName, fieldName),
          eq(analysisPrompts.isActive, true)
        )
      )
      .limit(1);
    
    if (prompt.length === 0) {
      // Try with just category if no exact field match
      const categoryPrompts = await db.select()
        .from(analysisPrompts)
        .where(
          and(
            eq(analysisPrompts.category, category),
            eq(analysisPrompts.isActive, true)
          )
        );
      
      // Look for a matching field in fieldConfig
      const matchingPrompt = categoryPrompts.find(p => {
        if (p.fieldConfig) {
          const config = typeof p.fieldConfig === 'string' 
            ? JSON.parse(p.fieldConfig) 
            : p.fieldConfig;
          return config.fieldName === fieldName;
        }
        return false;
      });
      
      if (matchingPrompt) {
        return res.json({
          prompt: matchingPrompt.promptTemplate,
          promptQuestion: matchingPrompt.promptQuestion,
          description: matchingPrompt.description,
          fieldName: matchingPrompt.fieldName,
          category: matchingPrompt.category
        });
      }
      
      return res.status(404).json({ 
        error: 'Analysis prompt not found',
        category,
        fieldName 
      });
    }
    
    res.json({
      prompt: prompt[0].promptTemplate,
      promptQuestion: prompt[0].promptQuestion,
      description: prompt[0].description,
      fieldName: prompt[0].fieldName,
      category: prompt[0].category
    });
    
  } catch (error) {
    console.error('Error fetching analysis prompt:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to fetch analysis prompt',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * PATCH endpoint to update specific fields in a submission
 * Requires authentication
 */
router.patch('/api/general-analysis/submission/:submissionId/field', requireAuth, async (req: any, res: any) => {
  try {
    const submissionId = parseInt(req.params.submissionId);
    
    // Verify submission exists
    const submission = await storage.getAnalysisSubmissionById(submissionId);
    if (!submission) {
      return res.status(404).json({ error: 'Analysis submission not found' });
    }
    
    // Extract fields to update from request body
    const fieldsToUpdate: any = {};
    
    // Check which fields are provided and update accordingly
    if (req.body.personalDetails !== undefined) {
      fieldsToUpdate.personalDetails = req.body.personalDetails;
    }
    if (req.body.businessDetails !== undefined) {
      fieldsToUpdate.businessDetails = req.body.businessDetails;
    }
    if (req.body.operationDetails !== undefined) {
      fieldsToUpdate.operationDetails = req.body.operationDetails;
    }
    if (req.body.coreRoleObjectives !== undefined) {
      fieldsToUpdate.coreRoleObjectives = req.body.coreRoleObjectives;
    }
    if (req.body.keyTasks !== undefined) {
      fieldsToUpdate.keyTasks = req.body.keyTasks;
    }
    if (req.body.generalAnalysis !== undefined) {
      fieldsToUpdate.generalAnalysis = req.body.generalAnalysis;
    }
    
    // Update specific fields
    const updatedSubmission = await storage.updateAnalysisSubmission(submissionId, fieldsToUpdate);
    
    if (!updatedSubmission) {
      return res.status(500).json({ error: 'Failed to update submission' });
    }
    
    // Return updated submission
    res.json({
      message: 'Submission fields updated successfully',
      submission: updatedSubmission
    });
    
  } catch (error) {
    console.error('Error updating submission fields:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to update submission fields',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;