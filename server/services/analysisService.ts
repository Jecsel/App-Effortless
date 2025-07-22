interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp: string;
  duration?: number;
}

interface AnalysisResult {
  talkTimeRatio: number;
  sentimentScore: number;
  sentimentBreakdown: {
    positive: number;
    neutral: number;
    negative: number;
  };
  keywords: Array<{
    word: string;
    count: number;
    relevance: number;
  }>;
  actionItems: Array<{
    item: string;
    priority: 'high' | 'medium' | 'low';
    context: string;
  }>;
}

export class AnalysisService {
  private salesKeywords = [
    'pricing', 'price', 'cost', 'budget', 'investment',
    'contract', 'agreement', 'proposal', 'quote',
    'timeline', 'deadline', 'implementation',
    'integration', 'api', 'security', 'compliance',
    'support', 'training', 'onboarding',
    'features', 'functionality', 'benefits',
    'roi', 'return', 'value', 'savings'
  ];

  private positiveWords = [
    'great', 'excellent', 'love', 'perfect', 'amazing',
    'fantastic', 'wonderful', 'impressed', 'interested',
    'excited', 'yes', 'absolutely', 'definitely'
  ];

  private negativeWords = [
    'concerned', 'worried', 'problem', 'issue', 'difficult',
    'expensive', 'costly', 'no', 'not', 'cannot', 'impossible',
    'disappointed', 'frustrated', 'confused'
  ];

  private actionTriggers = [
    'follow up', 'send', 'schedule', 'meeting', 'call',
    'email', 'document', 'proposal', 'demo', 'presentation',
    'need to', 'should', 'will', 'next step'
  ];

  analyzeTranscript(transcript: TranscriptEntry[], participants: Array<{name: string, email?: string}>): AnalysisResult {
    const totalEntries = transcript.length;
    if (totalEntries === 0) {
      return this.getEmptyAnalysis();
    }

    // Identify customer vs salesperson
    const customerNames = participants.filter(p => !this.isSalesperson(p.name)).map(p => p.name);
    
    const customerEntries = transcript.filter(entry => 
      customerNames.some(name => entry.speaker.toLowerCase().includes(name.toLowerCase()))
    );
    
    const talkTimeRatio = (customerEntries.length / totalEntries) * 100;

    // Sentiment analysis
    const sentimentBreakdown = this.analyzeSentiment(transcript);
    const sentimentScore = this.calculateOverallSentiment(sentimentBreakdown);

    // Keyword extraction
    const keywords = this.extractKeywords(transcript);

    // Action items
    const actionItems = this.extractActionItems(transcript);

    return {
      talkTimeRatio,
      sentimentScore,
      sentimentBreakdown,
      keywords,
      actionItems,
    };
  }

  private isSalesperson(name: string): boolean {
    const salesTitles = ['sales', 'account', 'business', 'rep', 'manager'];
    const nameLower = name.toLowerCase();
    return salesTitles.some(title => nameLower.includes(title));
  }

  private analyzeSentiment(transcript: TranscriptEntry[]): { positive: number; neutral: number; negative: number } {
    let positiveCount = 0;
    let negativeCount = 0;
    let neutralCount = 0;

    for (const entry of transcript) {
      const text = entry.text.toLowerCase();
      let sentiment = 'neutral';

      const positiveMatches = this.positiveWords.filter(word => text.includes(word)).length;
      const negativeMatches = this.negativeWords.filter(word => text.includes(word)).length;

      if (positiveMatches > negativeMatches) {
        sentiment = 'positive';
      } else if (negativeMatches > positiveMatches) {
        sentiment = 'negative';
      }

      switch (sentiment) {
        case 'positive':
          positiveCount++;
          break;
        case 'negative':
          negativeCount++;
          break;
        default:
          neutralCount++;
      }
    }

    const total = transcript.length;
    return {
      positive: Math.round((positiveCount / total) * 100),
      neutral: Math.round((neutralCount / total) * 100),
      negative: Math.round((negativeCount / total) * 100),
    };
  }

  private calculateOverallSentiment(breakdown: { positive: number; neutral: number; negative: number }): number {
    // Scale: 1-10, where 10 is most positive
    const score = 1 + (breakdown.positive / 100) * 9 - (breakdown.negative / 100) * 4;
    return Math.max(1, Math.min(10, Math.round(score * 10) / 10));
  }

  private extractKeywords(transcript: TranscriptEntry[]): Array<{ word: string; count: number; relevance: number }> {
    const wordCounts = new Map<string, number>();
    const allText = transcript.map(entry => entry.text.toLowerCase()).join(' ');

    // Count sales-related keywords
    for (const keyword of this.salesKeywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      const matches = (allText.match(regex) || []).length;
      if (matches > 0) {
        wordCounts.set(keyword, matches);
      }
    }

    // Convert to array and calculate relevance
    const keywords = Array.from(wordCounts.entries())
      .map(([word, count]) => ({
        word,
        count,
        relevance: this.calculateRelevance(word, count, transcript.length),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return keywords;
  }

  private calculateRelevance(word: string, count: number, totalEntries: number): number {
    // Simple relevance calculation based on frequency and importance
    const frequency = count / totalEntries;
    const importance = this.getWordImportance(word);
    return Math.round((frequency * importance) * 100) / 100;
  }

  private getWordImportance(word: string): number {
    const highImportance = ['pricing', 'contract', 'integration', 'security'];
    const mediumImportance = ['timeline', 'support', 'features', 'training'];
    
    if (highImportance.includes(word)) return 1.0;
    if (mediumImportance.includes(word)) return 0.7;
    return 0.5;
  }

  private extractActionItems(transcript: TranscriptEntry[]): Array<{ item: string; priority: 'high' | 'medium' | 'low'; context: string }> {
    const actionItems = [];

    for (const entry of transcript) {
      const text = entry.text.toLowerCase();
      
      for (const trigger of this.actionTriggers) {
        if (text.includes(trigger)) {
          const priority = this.determinePriority(entry.text);
          actionItems.push({
            item: this.extractActionFromText(entry.text, trigger),
            priority,
            context: `Mentioned by ${entry.speaker} at ${entry.timestamp}`,
          });
        }
      }
    }

    // Remove duplicates and limit to top 5
    const uniqueActions = actionItems.filter((item, index, self) =>
      index === self.findIndex(other => other.item === item.item)
    );

    return uniqueActions.slice(0, 5);
  }

  private determinePriority(text: string): 'high' | 'medium' | 'low' {
    const urgentWords = ['urgent', 'asap', 'immediately', 'critical', 'important'];
    const textLower = text.toLowerCase();
    
    if (urgentWords.some(word => textLower.includes(word))) {
      return 'high';
    }
    
    if (textLower.includes('soon') || textLower.includes('next week')) {
      return 'medium';
    }
    
    return 'low';
  }

  private extractActionFromText(text: string, trigger: string): string {
    // Simple extraction - could be enhanced with NLP
    const sentences = text.split(/[.!?]/);
    const relevantSentence = sentences.find(sentence => 
      sentence.toLowerCase().includes(trigger)
    );
    
    if (relevantSentence) {
      return relevantSentence.trim().slice(0, 100) + (relevantSentence.length > 100 ? '...' : '');
    }
    
    return `Action related to: ${trigger}`;
  }

  private getEmptyAnalysis(): AnalysisResult {
    return {
      talkTimeRatio: 0,
      sentimentScore: 5.0,
      sentimentBreakdown: { positive: 0, neutral: 100, negative: 0 },
      keywords: [],
      actionItems: [],
    };
  }
}

export const analysisService = new AnalysisService();
