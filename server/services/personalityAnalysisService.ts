// Enhanced AI-powered personality and communication style analysis service
import { SharedAnalysisLogger } from "../utils/logger";
import { aiProvider, AIResponse } from "./unifiedAIProvider";
import { promptService } from "./promptService";
import { configService } from "./configService";

interface PersonalityAnalysisResult {
  personality: string;
  confidence: number;
  sourceQuotes: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    reason: string;
    confidence: number;
  }>;
  summary: string;
  analysisPrompt?: string;
  aiModel?: string;
  aiProvider?: string;
  analysisTimestamp?: string;
}

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
}

export class PersonalityAnalysisService {
  constructor() {
    // No longer need to check for ANTHROPIC_API_KEY specifically
    // The unified AI provider will handle availability checks
  }

  async analyzePersonalityAndCommunication(
    transcript: string | TranscriptEntry[],
    participantName?: string,
  ): Promise<PersonalityAnalysisResult> {
    try {
      SharedAnalysisLogger.info("[PersonalityAnalysis] Starting analysis", {
        transcriptType: Array.isArray(transcript) ? "structured" : "text",
        participantName: participantName || "No name provided",
        transcriptLength: Array.isArray(transcript)
          ? transcript.length
          : transcript.length,
        timestamp: new Date().toISOString(),
      });

      // Filter transcript to only include client's speaking parts if structured
      let filteredTranscript = transcript;
      if (Array.isArray(transcript) && participantName) {
        filteredTranscript = this.filterClientTranscript(
          transcript,
          participantName,
        );
        SharedAnalysisLogger.info(
          "[PersonalityAnalysis] Transcript filtered for client",
          {
            originalEntries: transcript.length,
            filteredEntries: filteredTranscript.length,
            participantName,
            removedEntries: transcript.length - filteredTranscript.length,
          },
        );
      } else {
        SharedAnalysisLogger.info(
          "[PersonalityAnalysis] No filtering applied",
          {
            reason: Array.isArray(transcript)
              ? "No participant name"
              : "Text transcript, not structured",
          },
        );
      }

      // Convert transcript to text if it's an array
      const transcriptText = Array.isArray(filteredTranscript)
        ? this.formatTranscriptEntries(filteredTranscript)
        : filteredTranscript;

      // Create AI analysis prompt
      const prompt = await this.buildPersonalityAnalysisPrompt(
        transcriptText,
        participantName,
      );

      SharedAnalysisLogger.info("[PersonalityAnalysis] Calling AI provider", {
        promptLength: prompt.length,
        participantName,
        transcriptTextLength: transcriptText.length,
      });

      // Call unified AI provider (will use Claude first, fallback to OpenAI if needed)
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 2000,
        temperature: 0.1,
        responseFormat: "json",
      });

      SharedAnalysisLogger.info("[PersonalityAnalysis] AI response received", {
        responseLength: response.content ? String(response.content).length : 0,
        aiModel: response.model,
        aiProvider: response.provider,
        processingTime: response.processingTime,
      });

      // Parse the response
      const result = this.parseAnalysisResponse(
        response.content,
        participantName,
      );

      // Add AI model information and prompt to the result
      result.analysisPrompt = prompt;
      result.aiModel = response.model;
      result.aiProvider = response.provider;
      result.analysisTimestamp = new Date().toISOString();

      SharedAnalysisLogger.info(
        "[PersonalityAnalysis] Analysis completed successfully",
        {
          confidence: result.confidence,
          quotesFound: result.sourceQuotes.length,
          personalityLength: result.personality.length,
          personalityPreview: result.personality.substring(0, 100) + "...",
          aiModel: response.model,
          aiProvider: response.provider,
          processingTime: response.processingTime,
          participantName,
        },
      );

      return result;
    } catch (error) {
      SharedAnalysisLogger.error("[PersonalityAnalysis] Analysis failed", {
        error: error instanceof Error ? error.message : String(error),
        participantName,
        transcriptType: Array.isArray(transcript) ? "structured" : "text",
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw new Error(
        `Personality analysis failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Filter transcript to only include client/interviewee speaking parts
   * Removes interviewer (Ed, etc.) dialogue to focus AI analysis on the correct person
   */
  private filterClientTranscript(
    entries: TranscriptEntry[],
    participantName: string,
  ): TranscriptEntry[] {
    // Common interviewer names/patterns to exclude
    const interviewerPatterns = [
      /^ed\b/i,
      /dimachkie/i,
      /interviewer/i,
      /consultant/i,
      /^tradieva\b/i,
      /^host\b/i,
      /^moderator\b/i,
    ];

    // Filter out interviewer entries
    const filtered = entries.filter((entry) => {
      const speaker = entry.speaker.toLowerCase();

      // Exclude if speaker matches any interviewer pattern
      const isInterviewer = interviewerPatterns.some((pattern) =>
        pattern.test(speaker),
      );
      if (isInterviewer) {
        return false;
      }

      // Include if speaker contains participant name (case insensitive)
      if (participantName) {
        const nameToMatch = participantName.toLowerCase();
        // Check if speaker contains any part of the participant's name
        const nameParts = nameToMatch.split(/\s+/);
        const matchesParticipant = nameParts.some(
          (part) => part.length > 2 && speaker.includes(part),
        );
        if (matchesParticipant) {
          return true;
        }
      }

      // Include all non-interviewer speakers (clients, business owners, etc.)
      return true;
    });

    // Log filtering results for transparency
    SharedAnalysisLogger.info("Transcript filtering results", {
      totalEntries: entries.length,
      filteredEntries: filtered.length,
      removedEntries: entries.length - filtered.length,
      participantName,
      uniqueSpeakersOriginal: [...new Set(entries.map((e) => e.speaker))],
      uniqueSpeakersFiltered: [...new Set(filtered.map((e) => e.speaker))],
    });

    // If we filtered out everything, return original (safety fallback)
    if (filtered.length === 0) {
      SharedAnalysisLogger.warn(
        "Filtering removed all entries, returning original transcript",
      );
      return entries;
    }

    return filtered;
  }

  private formatTranscriptEntries(entries: TranscriptEntry[]): string {
    return entries
      .map(
        (entry) =>
          `[${entry.timestamp || "Unknown"}] ${entry.speaker}: ${entry.text}`,
      )
      .join("\n");
  }

  private async buildPersonalityAnalysisPrompt(
    transcript: string,
    participantName?: string,
  ): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    const targetSpeaker = participantName || "the client";

    SharedAnalysisLogger.info("🔍 [PERSONALITY] Checking prompt mode", {
      useHardcodedPrompts: useHardcoded,
      participantName: participantName || "none",
      targetSpeaker,
      timestamp: new Date().toISOString(),
    });

    console.log("useHardcoded", useHardcoded);
    if (!useHardcoded) {
      // Try to use database prompt
      SharedAnalysisLogger.info(
        "📊 [PERSONALITY] Attempting to use DATABASE prompt",
        {
          promptKey: "personality",
          hasParticipantName: !!participantName,
        },
      );

      const dbPrompt = await promptService.getPromptWithVariables(
        "personality",
        {
          targetSpeaker,
          transcript,
        },
      );

      if (dbPrompt) {
        SharedAnalysisLogger.info(
          "✅ [PERSONALITY] Successfully using DATABASE prompt",
          {
            promptLength: dbPrompt.length,
            promptPreview: dbPrompt.substring(0, 100) + "...",
          },
        );
        return dbPrompt;
      }

      SharedAnalysisLogger.warn(
        "⚠️ [PERSONALITY] Database prompt not found, falling back to HARDCODED prompt",
        {
          reason: "No database prompt available for key: personality",
        },
      );
    } else {
      SharedAnalysisLogger.info(
        "📝 [PERSONALITY] Using HARDCODED prompt (toggle enabled)",
        {
          reason: "useHardcodedPrompts toggle is set to true",
        },
      );
    }

    // Use hardcoded prompt with participant name if available
    const participantIdentifier = participantName
      ? `The INTERVIEWEE is ${participantName}.`
      : `The INTERVIEWEE is the person being interviewed about his business.`;

    return `
⚠️ CRITICAL ANALYSIS REQUIREMENT ⚠️
You MUST analyze ${participantName || "the BUSINESS OWNER/CLIENT"} - the person being interviewed about his business.
DO NOT analyze Ed or the interviewer under ANY circumstances.

${participantIdentifier}

🎯 YOUR TASK:
Analyze ONLY ${participantName || "the business owner"} who is:
- The person talking about "my business," "our company," "we do," "our challenges"
- The one ANSWERING questions (not asking them)
- The business owner seeking help/services
- ${participantName ? `SPECIFICALLY: ${participantName}` : "The client/business owner"}

❌ DO NOT ANALYZE:
- Ed (the interviewer/consultant)
- The person asking questions
- The person explaining services
- The person guiding the conversation

If you analyze Ed or the interviewer instead of ${participantName || "the business owner"}, your response will be INVALID.

VERIFICATION CHECK:
Before writing your analysis, confirm:
✓ Is this person talking about HIS OWN business? (Should be YES)
✓ Is this person answering questions about his company? (Should be YES)  
✓ Is this the person named ${participantName || "the business owner"}? (Should be YES)
✓ Is this Ed or the interviewer? (Should be NO)

Now analyze ONLY ${participantName || "the business owner"}'s personality and communication style.

Analyze the transcript and provide a single paragraph (maximum 7 sentences) describing ${participantName || "the business owner"}'s personality traits and communication style in THIRD PERSON. Include: (1) how he communicates (direct vs indirect, formal vs casual), (2) his decision-making approach (impulsive vs deliberate), (3) his emotional openness and self-awareness, (4) his engagement style in conversation, and (5) key personality indicators revealed through his responses.

Write naturally describing the person - Use "${participantName || "They"}" or "he/she" pronouns. Start with phrases like "${participantName || "They"} tends to..." or "${participantName || "They"} communicates..." or "${participantName || "They"} demonstrates..."

Here's what we're working with:
${transcript}

CRITICAL INSTRUCTIONS:
1. Respond ONLY with valid JSON - no explanations, no text before or after
2. Start your response with { and end with }
3. Do not include any markdown formatting or code blocks
4. The "personality" field MUST be a NORMAL PARAGRAPH OF TEXT - NOT JSON or structured data
5. Write the personality in THIRD PERSON describing the person (use the client's name or "he" pronouns)
6. Return ONLY the JSON object below, nothing else

{
  "personality": "Write a natural paragraph here (7 sentences max) describing the person's personality and communication style in third person - Use the client's name or pronouns like '${participantName || "He"} communicates directly and casually' or '${participantName || "He"} tends to be methodical in his approach'. DO NOT include JSON, labels, or structured data here - just normal sentences.",
  "confidence": 0.75,
  "sourceQuotes": [
    {
      "quote": "Exact quote that shows the client's personality",
      "speaker": "Who said it",
      "timestamp": "When he said it",
      "reason": "Why this reveals the client's personality",
      "confidence": 0.8
    }
  ],
  "summary": "One-sentence summary of the client's communication style"
}

Remember: Just pure JSON, no other text. If evidence is limited, keep confidence low.`;
  }

  private convertJsonToNaturalText(
    jsonData: any,
    participantName?: string,
  ): string {
    // Use participant name or default to "They"
    const subject = participantName || "They";
    const verbForm = participantName ? "s" : ""; // Add 's' for named person, not for 'They'

    // Handle various JSON formats that might slip through
    if (typeof jsonData === "string") {
      // Try to parse if it's a JSON string
      try {
        const parsed = JSON.parse(jsonData);
        return this.convertJsonToNaturalText(parsed, participantName);
      } catch {
        // If it's already a string, return it
        return jsonData;
      }
    }

    // Handle object with properties like tone, language, engagement
    if (typeof jsonData === "object" && jsonData !== null) {
      const parts = [];

      // Convert common personality JSON fields to natural language
      if (jsonData.tone) {
        const tone = jsonData.tone.toLowerCase();
        parts.push(`${subject} communicate${verbForm} in a ${tone} manner`);
      }
      if (jsonData.language) {
        let lang = jsonData.language;
        // Fix common patterns
        if (lang.toLowerCase().startsWith("uses ")) {
          lang = `${subject} ${lang.toLowerCase()}`;
        } else if (lang.toLowerCase().startsWith("i ")) {
          lang = lang.replace(/^i /i, `${subject} `);
        } else {
          lang = `${subject} ${lang.toLowerCase()}`;
        }
        parts.push(lang);
      }
      if (jsonData.engagement) {
        let eng = jsonData.engagement;
        // Fix common patterns
        if (
          eng.toLowerCase().startsWith("actively ") ||
          eng.toLowerCase().startsWith("highly ")
        ) {
          eng = `${subject} ${participantName ? "is" : "are"} ${eng.toLowerCase()}`;
        } else if (
          eng.toLowerCase().startsWith("i'm ") ||
          eng.toLowerCase().startsWith("i am ")
        ) {
          eng = eng.replace(
            /^i\'m |^i am /i,
            `${subject} ${participantName ? "is" : "are"} `,
          );
        } else if (!eng.toLowerCase().startsWith(subject.toLowerCase())) {
          eng = `${subject} ${eng.toLowerCase()}`;
        }
        parts.push(eng);
      }
      if (jsonData.description) {
        // If there's a description field, use that as the main content
        return jsonData.description;
      }

      // Join all parts with periods
      if (parts.length > 0) {
        return parts.join(". ") + ".";
      }
    }

    // Fallback to string representation
    return String(jsonData);
  }

  private parseAnalysisResponse(
    content: any,
    participantName?: string,
  ): PersonalityAnalysisResult {
    try {
      let textContent = "";

      if (typeof content === "string") {
        textContent = content;
      } else if (content && content.text) {
        textContent = content.text;
      } else if (content && content.type === "text") {
        textContent = content.text;
      } else {
        throw new Error("Invalid response format");
      }

      // Log the raw response for debugging
      SharedAnalysisLogger.info("Raw Claude response for personality", {
        responseType: typeof textContent,
        responseLength: textContent.length,
        responsePreview: textContent.substring(0, 200),
      });

      let parsed = null;

      // Strategy 1: Look for JSON in code blocks
      const codeBlockMatch = textContent.match(
        /```(?:json)?\s*(\{[\s\S]*?\})\s*```/,
      );
      if (codeBlockMatch) {
        try {
          parsed = this.parseJSONWithRecovery(codeBlockMatch[1]);
          SharedAnalysisLogger.info("Successfully parsed JSON from code block");
        } catch (e) {
          SharedAnalysisLogger.warn("Failed to parse JSON from code block", e);
        }
      }

      // Strategy 2: Find complete JSON object (improved regex)
      if (!parsed) {
        const jsonMatch = textContent.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/);
        if (jsonMatch) {
          try {
            parsed = this.parseJSONWithRecovery(jsonMatch[0]);
            SharedAnalysisLogger.info(
              "Successfully parsed standalone JSON object",
            );
          } catch (e) {
            SharedAnalysisLogger.warn("Failed to parse standalone JSON", e);
          }
        }
      }

      // Strategy 3: Extract from end of response (AI often puts JSON at end)
      if (!parsed) {
        const lastBrace = textContent.lastIndexOf("{");
        if (lastBrace !== -1) {
          const possibleJson = textContent.substring(lastBrace);
          try {
            parsed = this.parseJSONWithRecovery(possibleJson);
            SharedAnalysisLogger.info(
              "Successfully parsed JSON from end of response",
            );
          } catch (e) {
            SharedAnalysisLogger.warn("Failed to parse JSON from end", e);
          }
        }
      }

      // Strategy 4: Try the entire response as JSON (in case it's pure JSON)
      if (!parsed) {
        try {
          parsed = this.parseJSONWithRecovery(textContent);
          SharedAnalysisLogger.info(
            "Successfully parsed entire response as JSON",
          );
        } catch (e) {
          SharedAnalysisLogger.error("All JSON extraction strategies failed");
          throw new Error("No valid JSON found in response");
        }
      }

      // Handle field name variations and nested structures
      let personality = "";
      let confidence = 0.8; // Default to high confidence since we're explicitly instructing who to analyze
      let sourceQuotes = [];
      let summary = "";

      // Debug log to see what was parsed
      SharedAnalysisLogger.info(
        "[PersonalityExtraction] Parsed object structure",
        {
          parsedKeys: Object.keys(parsed),
          hasPersonalityAnalysis: !!parsed.personalityAnalysis,
          hasPersonalityAnalysis_underscore: !!parsed.personality_analysis,
          hasBradyProfile: !!parsed.bradyProfile,
          hasClientProfile: !!parsed.clientProfile,
          participantName,
        },
      );

      // Check for direct profiles at root level (Claude sometimes returns without wrapper)
      if (parsed.bradyProfile?.description) {
        personality = parsed.bradyProfile.description;
        confidence = parsed.bradyProfile.confidence || confidence;
        sourceQuotes = parsed.bradyProfile.sourceQuotes || [];
        summary = parsed.bradyProfile.summary || "";
      } else if (parsed.clientProfile?.description) {
        personality = parsed.clientProfile.description;
        confidence = parsed.clientProfile.confidence || confidence;
        sourceQuotes = parsed.clientProfile.sourceQuotes || [];
        summary = parsed.clientProfile.summary || "";
      }
      // Check for nested personalityAnalysis structure (Claude's new response format)
      else if (parsed.personalityAnalysis) {
        SharedAnalysisLogger.info(
          "[PersonalityExtraction] Using personalityAnalysis branch",
          {
            analysisKeys: Object.keys(parsed.personalityAnalysis),
            participantName,
          },
        );
        const analysis = parsed.personalityAnalysis;

        // Handle bradyProfile or other named profiles
        if (analysis.bradyProfile?.description) {
          personality = analysis.bradyProfile.description;
          // Also check for other fields in bradyProfile
          confidence = analysis.bradyProfile.confidence || confidence;
          sourceQuotes = analysis.bradyProfile.sourceQuotes || [];
          summary = analysis.bradyProfile.summary || "";
        } else if (analysis.clientProfile?.description) {
          personality = analysis.clientProfile.description;
          confidence = analysis.clientProfile.confidence || confidence;
          sourceQuotes = analysis.clientProfile.sourceQuotes || [];
          summary = analysis.clientProfile.summary || "";
        } else if (analysis.description) {
          personality = analysis.description;
        } else if (typeof analysis === "string") {
          // Sometimes Claude returns the analysis as a direct string
          personality = analysis;
        }

        // Extract other fields if available at the root of analysis
        if (!confidence && analysis.confidence)
          confidence = analysis.confidence;
        if (!sourceQuotes.length && analysis.sourceQuotes)
          sourceQuotes = analysis.sourceQuotes;
        if (!summary && analysis.summary) summary = analysis.summary;
      } else if (parsed.personality_analysis) {
        // Check for nested personality_analysis structure (alternate naming)
        SharedAnalysisLogger.info(
          "[PersonalityExtraction] Using personality_analysis branch",
          {
            analysisKeys: Object.keys(parsed.personality_analysis),
            participantName,
          },
        );
        const analysis = parsed.personality_analysis;

        // Build personality from all available fields in the nested structure
        const descriptionParts = [];

        // Extract from communication style
        if (analysis.communication_style) {
          const cs = analysis.communication_style;
          if (cs.description) {
            descriptionParts.push(cs.description);
          } else {
            // Build proper sentences from individual fields
            const sentences = [];

            // Convert directness to a proper sentence (if present)
            if (cs.directness) {
              const directnessText = cs.directness.trim();
              if (directnessText.toLowerCase().includes("direct")) {
                sentences.push(
                  `${participantName || "They"} ${participantName ? "is" : "are"} a ${directnessText.toLowerCase()}`,
                );
              } else {
                sentences.push(
                  `${participantName || "They"} ${directnessText.toLowerCase()}`,
                );
              }
            }

            // Convert tone to a proper sentence
            if (cs.tone) {
              const toneText = cs.tone.trim();
              const pronoun = participantName
                ? `${participantName}'s`
                : "Their";
              sentences.push(
                `${pronoun} communication style is ${toneText.toLowerCase()}`,
              );
            }

            // Handle language field (AI sometimes returns this instead of directness)
            if (cs.language) {
              const languageText = cs.language.trim();
              const pronoun = participantName || "They";
              const verb = participantName ? "uses" : "use";
              sentences.push(
                `${pronoun} ${verb} ${languageText.toLowerCase()}`,
              );
            }

            // Convert engagement to a proper sentence
            if (cs.engagement) {
              const engagementText = cs.engagement.trim();
              const pronoun = participantName || "They";
              const verb = participantName ? "is" : "are";
              if (
                engagementText.toLowerCase().startsWith("highly") ||
                engagementText.toLowerCase().startsWith("very")
              ) {
                sentences.push(
                  `${pronoun} ${verb} ${engagementText.toLowerCase()}`,
                );
              } else {
                sentences.push(
                  `${pronoun} ${verb} ${engagementText.toLowerCase()} in conversation`,
                );
              }
            }

            if (sentences.length > 0) {
              descriptionParts.push(sentences.join(". ") + ".");
            }
          }
        }

        // Extract from key traits
        if (analysis.key_traits) {
          const traits = analysis.key_traits;
          const traitSentences = [];

          for (const [key, value] of Object.entries(traits)) {
            if (typeof value === "string") {
              const traitText = value.trim();
              // Check if the trait already forms a complete sentence about the person
              if (
                traitText.toLowerCase().includes("shows") ||
                traitText.toLowerCase().includes("displays") ||
                traitText.toLowerCase().includes("demonstrates") ||
                traitText.toLowerCase().includes("has") ||
                traitText.toLowerCase().includes("is")
              ) {
                // If it's already a sentence about behavior, add the participant name
                if (participantName) {
                  const formattedTrait =
                    traitText.charAt(0).toLowerCase() + traitText.slice(1);
                  traitSentences.push(`${participantName} ${formattedTrait}`);
                } else {
                  const formattedTrait =
                    traitText.charAt(0).toLowerCase() + traitText.slice(1);
                  traitSentences.push(`The client ${formattedTrait}`);
                }
              } else {
                // If it's just a trait description, build a sentence
                if (participantName) {
                  traitSentences.push(
                    `${participantName} demonstrates ${traitText}`,
                  );
                } else {
                  traitSentences.push(`The client demonstrates ${traitText}`);
                }
              }
            } else if (typeof value === "boolean" && value === true) {
              // Handle boolean traits
              const traitName = key.replace(/_/g, " ");
              if (participantName) {
                traitSentences.push(`${participantName} is ${traitName}`);
              } else {
                traitSentences.push(`The client is ${traitName}`);
              }
            }
          }

          if (traitSentences.length > 0) {
            descriptionParts.push(traitSentences.join(". ") + ".");
          }
        }

        // Extract from other fields
        if (analysis.decision_making) {
          if (typeof analysis.decision_making === "string") {
            descriptionParts.push(analysis.decision_making);
          } else if (analysis.decision_making.description) {
            descriptionParts.push(analysis.decision_making.description);
          }
        }
        if (analysis.emotional_openness) {
          if (typeof analysis.emotional_openness === "string") {
            descriptionParts.push(analysis.emotional_openness);
          } else if (analysis.emotional_openness.description) {
            descriptionParts.push(analysis.emotional_openness.description);
          }
        }
        if (analysis.engagement_style) {
          if (typeof analysis.engagement_style === "string") {
            descriptionParts.push(analysis.engagement_style);
          } else if (analysis.engagement_style.description) {
            descriptionParts.push(analysis.engagement_style.description);
          }
        }
        if (analysis.personality_indicators) {
          if (typeof analysis.personality_indicators === "string") {
            descriptionParts.push(analysis.personality_indicators);
          } else if (analysis.personality_indicators.description) {
            descriptionParts.push(analysis.personality_indicators.description);
          }
        }
        if (analysis.personality && typeof analysis.personality === "string") {
          descriptionParts.push(analysis.personality);
        }

        // Combine all parts into a single paragraph with proper filtering
        SharedAnalysisLogger.info(
          "[PersonalityExtraction] descriptionParts before joining",
          {
            partsCount: descriptionParts.length,
            parts: descriptionParts.map((p) => ({
              length: p?.length,
              preview: p?.substring(0, 50),
            })),
          },
        );

        personality = descriptionParts
          .filter(Boolean) // Remove empty/null/undefined values
          .map(String) // Ensure all values are strings
          .join(" ") // Join with spaces
          .trim(); // Remove leading/trailing whitespace

        SharedAnalysisLogger.info(
          "[PersonalityExtraction] personality after joining",
          {
            personalityLength: personality.length,
            personalityPreview: personality.substring(0, 200),
          },
        );

        // Extract other fields from nested structure
        // Default to high confidence since we're explicitly instructing who to analyze
        confidence =
          analysis.confidence ||
          analysis.overall_confidence ||
          (personality ? 0.8 : 0.5);
        sourceQuotes =
          analysis.sourceQuotes ||
          analysis.source_quotes ||
          analysis.quotes ||
          [];
        summary =
          analysis.summary || analysis.overall_summary || personality || ""; // Fall back to personality if no summary
      } else if (
        parsed.communication_style ||
        parsed.key_traits ||
        parsed.professional_characteristics
      ) {
        // Handle root-level structure (AI sometimes returns fields directly without wrapper)
        SharedAnalysisLogger.info(
          "[PersonalityExtraction] Using root-level structure",
          {
            hasCommunicationStyle: !!parsed.communication_style,
            hasKeyTraits: !!parsed.key_traits,
            participantName,
          },
        );

        const descriptionParts = [];

        // Extract from communication style
        if (parsed.communication_style) {
          const cs = parsed.communication_style;
          const sentences = [];

          // Handle string-based fields
          if (cs.directness && typeof cs.directness === "string") {
            const directnessText = cs.directness.trim();
            if (directnessText.toLowerCase().includes("direct")) {
              sentences.push(
                `${participantName || "The client"} is a ${directnessText.toLowerCase()}`,
              );
            } else {
              sentences.push(
                `${participantName || "The client"} ${directnessText.toLowerCase()}`,
              );
            }
          }

          if (cs.tone && typeof cs.tone === "string") {
            const toneText = cs.tone.trim();
            // Always use participant's name possessive
            if (participantName) {
              sentences.push(
                `${participantName}'s communication style is ${toneText.toLowerCase()}`,
              );
            } else {
              sentences.push(
                `The client's communication style is ${toneText.toLowerCase()}`,
              );
            }
          }

          if (cs.language && typeof cs.language === "string") {
            const languageText = cs.language.trim();
            // Always use participant's name with proper verb
            if (participantName) {
              sentences.push(
                `${participantName} uses ${languageText.toLowerCase()}`,
              );
            } else {
              sentences.push(`The client uses ${languageText.toLowerCase()}`);
            }
          }

          if (cs.engagement && typeof cs.engagement === "string") {
            const engagementText = cs.engagement.trim();
            // Always use participant's name with proper verb
            if (participantName) {
              if (
                engagementText.toLowerCase().startsWith("highly") ||
                engagementText.toLowerCase().startsWith("very")
              ) {
                sentences.push(
                  `${participantName} is ${engagementText.toLowerCase()}`,
                );
              } else {
                sentences.push(
                  `${participantName} is ${engagementText.toLowerCase()} in conversation`,
                );
              }
            } else {
              if (
                engagementText.toLowerCase().startsWith("highly") ||
                engagementText.toLowerCase().startsWith("very")
              ) {
                sentences.push(`The client is ${engagementText.toLowerCase()}`);
              } else {
                sentences.push(
                  `The client is ${engagementText.toLowerCase()} in conversation`,
                );
              }
            }
          }

          // Handle boolean-based fields
          for (const [key, value] of Object.entries(cs)) {
            if (typeof value === "boolean" && value === true) {
              const fieldName = key.replace(/_/g, " ");

              // Special handling for certain field names
              if (participantName) {
                if (
                  key === "direct" ||
                  key === "informal" ||
                  key === "expressive" ||
                  key === "candid"
                ) {
                  sentences.push(`${participantName} is ${fieldName}`);
                } else if (key === "uses_humor") {
                  sentences.push(
                    `${participantName} uses humor in conversation`,
                  );
                } else {
                  sentences.push(`${participantName} is ${fieldName}`);
                }
              } else {
                if (
                  key === "direct" ||
                  key === "informal" ||
                  key === "expressive" ||
                  key === "candid"
                ) {
                  sentences.push(`The client is ${fieldName}`);
                } else if (key === "uses_humor") {
                  sentences.push(`The client uses humor in conversation`);
                } else {
                  sentences.push(`The client is ${fieldName}`);
                }
              }
            }
          }

          if (sentences.length > 0) {
            descriptionParts.push(sentences.join(". ") + ".");
          }
        }

        // Extract from key traits
        if (parsed.key_traits) {
          const traits = parsed.key_traits;
          const traitSentences = [];

          for (const [key, value] of Object.entries(traits)) {
            if (typeof value === "string") {
              const traitText = value.trim();
              if (
                traitText.toLowerCase().includes("shows") ||
                traitText.toLowerCase().includes("displays") ||
                traitText.toLowerCase().includes("demonstrates") ||
                traitText.toLowerCase().includes("has") ||
                traitText.toLowerCase().includes("is")
              ) {
                if (participantName) {
                  const formattedTrait =
                    traitText.charAt(0).toLowerCase() + traitText.slice(1);
                  traitSentences.push(`${participantName} ${formattedTrait}`);
                } else {
                  const formattedTrait =
                    traitText.charAt(0).toLowerCase() + traitText.slice(1);
                  traitSentences.push(`The client ${formattedTrait}`);
                }
              } else {
                if (participantName) {
                  traitSentences.push(
                    `${participantName} demonstrates ${traitText}`,
                  );
                } else {
                  traitSentences.push(`The client demonstrates ${traitText}`);
                }
              }
            } else if (typeof value === "boolean" && value === true) {
              // Handle boolean traits
              const traitName = key.replace(/_/g, " ");
              if (participantName) {
                traitSentences.push(`${participantName} is ${traitName}`);
              } else {
                traitSentences.push(`The client is ${traitName}`);
              }
            }
          }

          if (traitSentences.length > 0) {
            descriptionParts.push(traitSentences.join(". ") + ".");
          }
        }

        // Extract from professional characteristics
        if (parsed.professional_characteristics) {
          const prof = parsed.professional_characteristics;
          const profSentences = [];

          for (const [key, value] of Object.entries(prof)) {
            if (typeof value === "string" && value.trim()) {
              profSentences.push(value.trim());
            }
          }

          if (profSentences.length > 0) {
            descriptionParts.push(profSentences.join(". ") + ".");
          }
        }

        // Extract from interpersonal dynamics
        if (parsed.interpersonal_dynamics) {
          const interp = parsed.interpersonal_dynamics;
          const interpSentences = [];

          for (const [key, value] of Object.entries(interp)) {
            if (typeof value === "string" && value.trim()) {
              interpSentences.push(value.trim());
            }
          }

          if (interpSentences.length > 0) {
            descriptionParts.push(interpSentences.join(". ") + ".");
          }
        }

        // Extract from descriptive analysis
        if (
          parsed.descriptive_analysis &&
          typeof parsed.descriptive_analysis === "string"
        ) {
          descriptionParts.push(parsed.descriptive_analysis);
        }

        // Combine all parts into personality
        personality = descriptionParts
          .filter(Boolean)
          .map(String)
          .join(" ")
          .trim();

        SharedAnalysisLogger.info(
          "[PersonalityExtraction] Root-level personality built",
          {
            personalityLength: personality.length,
            partsCount: descriptionParts.length,
            personalityPreview: personality.substring(0, 200),
          },
        );

        // Set other fields
        confidence = parsed.confidence || 0.8;
        sourceQuotes =
          parsed.sourceQuotes || parsed.source_quotes || parsed.quotes || [];
        summary =
          parsed.summary || parsed.descriptive_analysis || personality || "";
      } else {
        // Fall back to flat structure (expected response format)
        // Handle various field names and structures for personality
        let extractedPersonality = '';
        
        if (parsed.personality) {
          if (typeof parsed.personality === 'string') {
            extractedPersonality = parsed.personality;
          } else if (typeof parsed.personality === 'object') {
            // Handle nested structure
            if (parsed.personality.text) {
              extractedPersonality = String(parsed.personality.text);
            } else if (parsed.personality.content) {
              extractedPersonality = String(parsed.personality.content);
            } else if (Array.isArray(parsed.personality)) {
              extractedPersonality = parsed.personality.join(' ');
            } else {
              extractedPersonality = JSON.stringify(parsed.personality);
            }
          }
        } else if (parsed.personality_traits) {
          extractedPersonality = String(parsed.personality_traits);
        } else if (parsed.communication_style) {
          extractedPersonality = String(parsed.communication_style);
        }
        
        personality = extractedPersonality;
        
        // Log the extracted personality for debugging
        SharedAnalysisLogger.info('Extracted personality field from flat structure', {
          fieldType: typeof personality,
          fieldLength: personality.length,
          fieldPreview: personality.substring(0, 200),
          parsedKeys: Object.keys(parsed)
        });
        
        confidence =
          parsed.confidence ||
          parsed.confidence_score ||
          parsed.score ||
          (personality ? 0.8 : 0.5);
        sourceQuotes =
          parsed.sourceQuotes || parsed.source_quotes || parsed.quotes || [];
        summary = parsed.summary || personality || "";
      }

      // Log what we extracted for debugging
      SharedAnalysisLogger.info("Extracted personality fields", {
        hasPersonality: !!personality,
        personalityLength: personality?.length || 0,
        hasSummary: !!summary,
        confidence,
        quotesCount: sourceQuotes.length,
      });

      // Validate we have at least some content
      if (!personality && !summary) {
        // Log the full parsed object for debugging
        SharedAnalysisLogger.error(
          "Failed to extract personality from parsed object",
          {
            parsedKeys: Object.keys(parsed),
            hasPersonalityAnalysis: !!parsed.personalityAnalysis,
            hasBradyProfile: !!parsed.personalityAnalysis?.bradyProfile,
            bradyKeys: parsed.personalityAnalysis?.bradyProfile
              ? Object.keys(parsed.personalityAnalysis.bradyProfile)
              : [],
          },
        );
        throw new Error("No personality content found in parsed response");
      }

      // Check if personality contains JSON structure and convert it to natural text
      if (
        personality &&
        typeof personality === "string" &&
        (personality.includes('"tone"') ||
          personality.includes('"language"') ||
          personality.includes('"engagement"'))
      ) {
        try {
          // Try to parse as JSON
          const jsonParsed = JSON.parse(personality);
          personality = this.convertJsonToNaturalText(
            jsonParsed,
            participantName,
          );
          SharedAnalysisLogger.info(
            "Converted JSON personality to natural text",
            {
              participantName: participantName || "Unknown",
            },
          );
        } catch (e) {
          // Not JSON or failed to parse, keep as is
          SharedAnalysisLogger.debug(
            "Personality field is not JSON, keeping as is",
          );
        }
      }

      // Clean up conversational prefixes from the personality text
      const cleanedPersonality = this.removeConversationalPrefixes(personality);
      const cleanedSummary = this.removeConversationalPrefixes(summary);

      // Ensure all required fields exist with defaults
      return {
        personality: cleanedPersonality,
        confidence: Math.min(Math.max(confidence, 0), 1),
        sourceQuotes: Array.isArray(sourceQuotes)
          ? sourceQuotes.map((quote: any) => ({
              quote: quote.quote || "",
              speaker: quote.speaker || "Unknown",
              timestamp: quote.timestamp || "",
              reason: quote.reason || "",
              confidence: Math.min(Math.max(quote.confidence || 0, 0), 1),
            }))
          : [],
        summary: cleanedSummary,
      };
    } catch (error) {
      SharedAnalysisLogger.error(
        "Failed to parse personality analysis response",
        { error: error instanceof Error ? error.message : String(error) },
      );
      // Log the actual response for debugging
      SharedAnalysisLogger.error("Raw response that failed to parse:", {
        response:
          typeof content === "object"
            ? JSON.stringify(content).substring(0, 500)
            : String(content).substring(0, 500),
      });

      // Return fallback result with confidence 0 to avoid persisting placeholder text
      return {
        personality: "",
        confidence: 0, // Set to 0 so it won't pass the 0.1 threshold
        sourceQuotes: [],
        summary: "",
      };
    }
  }

  private removeConversationalPrefixes(text: any): string {
    // Handle non-string inputs
    if (!text) return '';
    
    // Convert to string if not already
    let textStr = '';
    if (typeof text === 'string') {
      textStr = text;
    } else if (typeof text === 'object') {
      // Handle object/array responses from AI
      if (Array.isArray(text)) {
        // If it's an array, join the elements
        textStr = text.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' ');
      } else if (text.text) {
        // If it has a text property, use that
        textStr = String(text.text);
      } else if (text.content) {
        // If it has a content property, use that
        textStr = String(text.content);
      } else if (text.personality) {
        // If it has a personality property (nested structure), use that
        textStr = String(text.personality);
      } else {
        // Otherwise convert to string
        textStr = JSON.stringify(text);
      }
    } else {
      // For any other type, convert to string
      textStr = String(text);
    }
    
    // Log the conversion for debugging
    SharedAnalysisLogger.info('Converting personality text for prefix removal', {
      originalType: typeof text,
      isArray: Array.isArray(text),
      convertedLength: textStr.length,
      preview: textStr.substring(0, 100)
    });

    // Common prefixes to remove (case insensitive)
    const prefixPatterns = [
      /^Based on the conversation,?\s*/i,
      /^From the discussion,?\s*/i,
      /^From the transcript,?\s*/i,
      /^According to the conversation,?\s*/i,
      /^In the conversation,?\s*/i,
      /^During the discussion,?\s*/i,
      /^The client appears to\s*/i,
      /^The person appears to\s*/i,
      /^They appear to\s*/i,
      /^It appears that\s*/i,
      /^It seems that\s*/i,
      /^Looking at the transcript,?\s*/i,
      /^From what was discussed,?\s*/i,
      /^In the meeting,?\s*/i,
      /^Throughout the conversation,?\s*/i,
    ];

    let cleanedText = textStr.trim();

    // Remove any matching prefix
    for (const pattern of prefixPatterns) {
      cleanedText = cleanedText.replace(pattern, "");
    }

    // Ensure first letter is capitalized after cleaning
    if (cleanedText.length > 0) {
      cleanedText = cleanedText[0].toUpperCase() + cleanedText.slice(1);
    }

    return cleanedText;
  }

  private parseJSONWithRecovery(jsonText: string): any {
    // Clean the response text to extract JSON
    let cleanedText = jsonText;

    // Remove code block markers if present
    if (cleanedText.includes("```json")) {
      cleanedText = cleanedText
        .replace(/```json\s*/g, "")
        .replace(/```\s*$/g, "");
    } else if (cleanedText.includes("```")) {
      cleanedText = cleanedText.replace(/```\s*/g, "").replace(/```\s*$/g, "");
    }

    // Trim whitespace
    cleanedText = cleanedText.trim();

    try {
      return JSON.parse(cleanedText);
    } catch (parseError) {
      SharedAnalysisLogger.error(
        "Initial JSON parse failed, attempting recovery",
        parseError,
      );

      // Try to fix common JSON issues
      let fixedText = cleanedText;

      // Fix trailing commas
      fixedText = fixedText.replace(/,(\s*[}\]])/g, "$1");

      // Fix missing commas between array elements
      fixedText = fixedText.replace(/"\s+"/g, '", "');
      fixedText = fixedText.replace(/"\s+\]/g, '"]');
      fixedText = fixedText.replace(/}\s+"/g, '}, "');
      fixedText = fixedText.replace(/}\s+{/g, "}, {");

      try {
        return JSON.parse(fixedText);
      } catch (secondError) {
        // Progressive truncation to find valid JSON
        for (let i = fixedText.length - 1; i > fixedText.length / 2; i--) {
          if (fixedText[i] === "}") {
            const truncated = fixedText.substring(0, i + 1);
            try {
              return JSON.parse(truncated);
            } catch (error) {
              // Continue trying shorter versions
            }
          }
        }
        throw parseError;
      }
    }
  }
}
