import { Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { parse } from 'url';
import { salesAnalysisService } from './salesAnalysisService';
import { storage } from '../storage';

interface ClientConnection {
  ws: WebSocket;
  meetingId?: number;
  analysisId?: string;
}

class WebSocketService {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, ClientConnection> = new Map();
  
  initialize(server: Server) {
    this.wss = new WebSocketServer({ 
      noServer: true
    });

    // Handle HTTP upgrade for WebSocket connections
    server.on('upgrade', (request, socket, head) => {
      const pathname = request.url || '';
      
      // Only handle WebSocket paths that start with /ws
      if (pathname.startsWith('/ws')) {
        this.wss!.handleUpgrade(request, socket, head, (ws) => {
          this.wss!.emit('connection', ws, request);
        });
      } else {
        socket.destroy();
      }
    });

    this.wss.on('connection', (ws, request) => {
      const parsedUrl = parse(request.url || '', true);
      const pathname = parsedUrl.pathname || '';
      
      console.log('WebSocket connection attempt to:', pathname);
      
      // Generate client ID
      const clientId = this.generateClientId();
      
      // Handle different WebSocket endpoints
      if (pathname.startsWith('/ws/analysis/')) {
        const meetingId = parseInt(pathname.split('/').pop() || '0');
        this.handleAnalysisConnection(ws, clientId, meetingId);
      } else if (pathname.startsWith('/ws/sync')) {
        this.handleSyncConnection(ws, clientId);
      } else {
        this.handleGeneralConnection(ws, clientId);
      }

      // Store client connection
      this.clients.set(clientId, { ws });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log(`WebSocket client ${clientId} disconnected`);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error for client', clientId, ':', error);
        this.clients.delete(clientId);
      });
    });
  }

  private generateClientId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  private handleAnalysisConnection(ws: WebSocket, clientId: string, meetingId: number) {
    console.log(`Analysis WebSocket connected for meeting ${meetingId}, client: ${clientId}`);
    
    // Update client connection with meeting ID
    const client = this.clients.get(clientId);
    if (client) {
      client.meetingId = meetingId;
    }

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'start_analysis') {
          await this.startAnalysisWithProgress(ws, meetingId);
        }
      } catch (error) {
        console.error('Error processing analysis WebSocket message:', error);
        this.sendMessage(ws, {
          type: 'error',
          data: { message: 'Failed to process message' }
        });
      }
    });
  }

  private handleSyncConnection(ws: WebSocket, clientId: string) {
    console.log(`Sync WebSocket connected, client: ${clientId}`);
    
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'sync_status_request') {
          // Send current sync status
          this.sendSyncStatus(ws);
        }
      } catch (error) {
        console.error('Error processing sync WebSocket message:', error);
      }
    });
  }

  private handleGeneralConnection(ws: WebSocket, clientId: string) {
    console.log(`General WebSocket connected, client: ${clientId}`);
    
    // Send welcome message
    this.sendMessage(ws, {
      type: 'welcome',
      data: { clientId, timestamp: Date.now() }
    });
  }

  private async startAnalysisWithProgress(ws: WebSocket, meetingId: number) {
    try {
      // Get transcript
      const transcript = await storage.getTranscriptByMeetingId(meetingId);
      if (!transcript || !transcript.rawText) {
        this.sendMessage(ws, {
          type: 'error',
          data: { message: 'No transcript available for analysis' }
        });
        return;
      }

      // Start analysis with progress callbacks
      const progressCallback = (step: string, progress: number) => {
        this.sendMessage(ws, {
          type: 'analysis_progress',
          data: { step, progress, status: 'running' }
        });
      };

      // Send initial progress
      progressCallback('Starting analysis...', 0);

      // Simulate analysis steps with progress updates
      const steps = [
        'Analyzing conversation structure...',
        'Extracting business insights...',
        'Processing company values...',
        'Analyzing talent requirements...',
        'Finalizing analysis results...'
      ];

      for (let i = 0; i < steps.length; i++) {
        progressCallback(steps[i], (i + 1) * 20);
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate processing time
      }

      // Perform actual analysis
      const analysis = await salesAnalysisService.analyzeTradieVAMeeting(transcript.rawText);

      // Save analysis to database
      await storage.createSalesAnalysis({
        meetingId,
        ...analysis
      });

      // Send completion
      this.sendMessage(ws, {
        type: 'analysis_progress',
        data: { 
          step: 'Analysis completed!', 
          progress: 100, 
          status: 'completed',
          result: analysis
        }
      });

    } catch (error) {
      console.error('Error during analysis:', error);
      this.sendMessage(ws, {
        type: 'analysis_progress',
        data: { 
          step: 'Analysis failed', 
          progress: 0, 
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  private sendMessage(ws: WebSocket, message: any) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        ...message,
        timestamp: Date.now()
      }));
    }
  }

  private sendSyncStatus(ws: WebSocket) {
    // This would get actual sync status from sync service
    this.sendMessage(ws, {
      type: 'sync_status',
      data: {
        isRunning: false,
        lastSync: new Date().toISOString(),
        nextSync: new Date(Date.now() + 15 * 60 * 1000).toISOString()
      }
    });
  }

  // Broadcast message to all clients or specific subset
  broadcast(message: any, filter?: (client: ClientConnection) => boolean) {
    this.clients.forEach((client) => {
      if (!filter || filter(client)) {
        this.sendMessage(client.ws, message);
      }
    });
  }

  // Broadcast to clients connected to specific meeting analysis
  broadcastToMeeting(meetingId: number, message: any) {
    this.broadcast(message, (client) => client.meetingId === meetingId);
  }

  getConnectedClients(): number {
    return this.clients.size;
  }
}

export const webSocketService = new WebSocketService();

// Initialize WebSocket server
export function registerWebSocketHandlers(server: Server) {
  webSocketService.initialize(server);
  console.log('WebSocket service initialized');
}