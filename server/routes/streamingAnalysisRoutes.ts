import { Router } from 'express';
import { storage } from '../storage';
import { salesAnalysisService } from '../services/salesAnalysisService';

const router = Router();

// Server-sent events for streaming analysis progress
router.get('/meetings/:meetingId/analyze-stream', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ message: 'Invalid meeting ID' });
  }

  // Set up Server-Sent Events with enhanced headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control',
    'X-Accel-Buffering': 'no' // Disable Nginx buffering
  });

  // Handle client disconnection
  req.on('close', () => {
    console.log('Client disconnected from streaming analysis');
  });

  req.on('error', (error) => {
    console.error('Streaming request error:', error);
  });

  const sendProgress = (step: string, progress: number, details?: string) => {
    const data = {
      step,
      progress,
      details,
      timestamp: new Date().toISOString()
    };
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    sendProgress('initializing', 0, 'Starting analysis...');

    // Check if transcript exists
    sendProgress('checking_transcript', 10, 'Checking for transcript data...');
    
    const transcript = await storage.getTranscriptByMeetingId(meetingId);

    if (!transcript || !transcript.rawText) {
      sendProgress('error', 0, 'No transcript found for this meeting');
      res.write(`event: error\ndata: ${JSON.stringify({ message: 'No transcript available for this meeting. Transcripts are required for AI analysis.' })}\n\n`);
      return res.end();
    }

    sendProgress('preparing_analysis', 25, 'Preparing AI analysis...');

    // Check if analysis already exists
    const existing = await salesAnalysisService.getAnalysisForMeeting(meetingId);

    if (existing) {
      sendProgress('analysis_exists', 100, 'Analysis already completed');
      res.write(`event: complete\ndata: ${JSON.stringify(existing)}\n\n`);
      return res.end();
    }

    sendProgress('ai_processing', 50, 'Running AI analysis on transcript...');

    // Start the analysis (this takes time)
    const analysisPromise = salesAnalysisService.analyzeTradieVAMeeting(meetingId);
    
    // Simulate progress updates during AI processing
    let progressCount = 55;
    const progressInterval = setInterval(() => {
      if (progressCount < 90) {
        progressCount += 5;
        const steps = [
          'Analyzing current challenges...',
          'Extracting company values...',
          'Identifying role specifications...',
          'Building job description...',
          'Creating talent profile...',
          'Calculating confidence scores...'
        ];
        const stepIndex = Math.floor((progressCount - 55) / 6);
        const currentStep = steps[stepIndex] || 'Finalizing analysis...';
        sendProgress('ai_processing', progressCount, currentStep);
      }
    }, 2000);

    try {
      const result = await analysisPromise;
      clearInterval(progressInterval);
      
      sendProgress('saving_results', 95, 'Saving analysis results...');
      
      // Analysis is automatically saved by the service
      sendProgress('complete', 100, 'Analysis completed successfully!');
      
      res.write(`event: complete\ndata: ${JSON.stringify(result)}\n\n`);
      res.end();
      
    } catch (error) {
      clearInterval(progressInterval);
      console.error('Streaming analysis error:', error);
      
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      sendProgress('error', 0, `Analysis failed: ${errorMessage}`);
      res.write(`event: error\ndata: ${JSON.stringify({ message: errorMessage })}\n\n`);
      res.end();
    }

  } catch (error) {
    console.error('Streaming analysis setup error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    sendProgress('error', 0, `Failed to start analysis: ${errorMessage}`);
    res.write(`event: error\ndata: ${JSON.stringify({ message: errorMessage })}\n\n`);
    res.end();
  }
});

export { router as streamingAnalysisRoutes };