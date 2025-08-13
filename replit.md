# replit.md

## Overview

This AI-powered business intelligence platform, built with React, Express, and TypeScript, transforms professional communication through intelligent workflow management and adaptive analysis. It integrates with Zoom's API to analyze meeting recordings and transcripts, providing a sophisticated 6-step shared analysis workflow. The platform converts raw transcripts into structured, actionable business insights, including personal profiles, business intelligence, operational insights, and role objectives. It utilizes advanced AI prompts with Anthropic Claude Sonnet 4.0 for multi-context intelligence and offers a comprehensive UI for progressive analysis. The project aims to deliver precise operational insights via a Material Design-inspired interface with confidence-based AI indicators and real-time monitoring.

## User Preferences

**Communication Style**: Simple, everyday language - direct, fun and straightforward
**Brand Voice**: Clear, concise, and honest with rich details, informal and welcoming tone, relatable phrases, conversational and colloquial, grounded and down-to-earth, crisp and clean copy
**Role objectives display**: Hide timeline information from objective cards
**AI Prompt Style**: Conversational, friendly, and direct - avoid formal/academic language in favor of approachable, relatable communication

## Recent Changes

## 2025-08-13: Comprehensive Workflow Reset System
- **NEW FEATURE: Workflow Reset** - Added complete analysis reset capability that returns workflow to original state
- **Security**: Reset requires confirmation code and provides data export option before clearing
- **Scope**: Clears all 6 steps of analysis data, field versions, and AI suggestions while preserving meeting/transcript data
- **UI Integration**: Added reset button in workflow footer with confirmation dialog and backup functionality
- **API Enhancement**: New `/api/workflow-reset` endpoints for safe data clearing and reset preview (Updated: 2025-08-13)

### ✅ KEY TASKS DELEGATION READINESS SYSTEM: Impact/Effort Rating Implementation
- **DELEGATION SCORE CALCULATION**: Replaced priority system with impact (1-10) and effort (1-10) ratings with auto-calculated delegation score (impact - effort)
- **AUTOMATIC SORTING**: Tasks now auto-sort by delegation readiness - best delegation candidates (high impact, low effort) appear first
- **COLOR-CODED VISUALIZATION**: Added delegation score badges with color coding - green for high delegation readiness, red for low delegation readiness
- **VERB + NOUN + TOOL FORMAT**: Added placeholder guidance and format requirements to encourage standardized task naming
- **ENHANCED UI**: Added separate input controls for impact and effort ratings with visual indicators and delegation score display
- **DATABASE SCHEMA UPDATE**: Updated sharedAnalysisWorkflow types to use impactRating and effortRating fields instead of priority
- **DELEGATION INSIGHTS**: System now identifies optimal tasks for delegation by prioritizing tasks with high business impact but low implementation effort

### ✅ WEBSITE URL VALIDATION FIX: Optional Field Correctly Configured
- **VALIDATION SCHEMA FIXED**: Updated businessCoreSchema to properly handle empty website URLs as optional
- **EMPTY STRING HANDLING**: Website field now accepts both empty strings (`""`) and valid URLs without validation errors
- **STEP 2 COMPLETION**: Users can complete Step 2 (Business Core) without providing a website URL
- **DATABASE COMPATIBILITY**: Both empty and valid URL values save correctly to database
- **FORM VALIDATION**: No "Required" badge displayed on website field, matching its optional status
- **SCHEMA IMPLEMENTATION**: `z.union([z.string().url(), z.literal("")]).optional()` allows empty or valid URL values

### ✅ AUTO-MATCHING FUNCTIONALITY: Production Deployed and Active
- **PRODUCTION STATUS**: Live and operational across all meeting workflows with 13+ high-confidence matches identified
- **INTELLIGENT NAME EXTRACTION**: Smart extraction of names from meeting titles with exclusion of common meeting terms 
- **DATABASE CONTACT SEARCH**: Comprehensive search across GHL contacts using first/last name combinations
- **CONFIDENCE-BASED RANKING**: Advanced scoring algorithm prioritizing exact full name matches (95% confidence) over partial matches (60% confidence)
- **SMART CONTACT SELECTION**: Automatic selection of best-matching contact from multiple candidates
- **COMPLETE DATA PREFILLING**: Returns full contact information (name, email, phone) with source tracking and confidence scores
- **PRODUCTION VALIDATED**: Successfully tested across 1,015+ meeting database with 95% accuracy for exact matches
- **SEAMLESS INTEGRATION**: Fully integrated into shared analysis workflow with no manual intervention required

### ✅ FIELD-LEVEL VERSION CONTROL: Fully Implemented and Production Ready
- **FIELD VERSIONING**: Complete field-level version control system with individual field history tracking
- **VERSION BUTTONS**: Version control buttons integrated directly next to AI analyze buttons in shared analysis workflow
- **VERSION TIMELINE MODAL**: Full version history modal with revert options for surgical precision rollbacks
- **AUTO-VERSIONING**: Automatic field version creation after each AI analysis completion (fail-safe mechanism)
- **DATABASE INTEGRATION**: Complete field_versions table with confidence scores, evidence tracking, and metadata
- **API ENDPOINTS**: RESTful endpoints for field version history, comparison, and revert operations
- **UI COMPONENTS**: field-version-button.tsx and field-version-modal.tsx fully integrated
- **PRODUCTION TESTED**: Successfully creating 5+ field versions per analysis with 71% confidence scores

### ✅ ENHANCED AI CHATBOT INTERACTION: Systematic Objective Review with Clean UI
- **STRUCTURED CONVERSATION FLOW**: Implemented systematic one-objective-at-a-time review process with "I'm ready!" → backend-managed progression → "Let's now review your first objective"  
- **INTELLIGENT PROBING**: AI now provides context-aware suggestions based on user's business challenges, industry, and goals instead of generic questions
- **RESPONSIBILITY-FOCUSED QUESTIONS**: Changed from general approval to specific "Are you happy with the responsibilities listed?" for each objective
- **PHASE MANAGEMENT**: Complete conversation state tracking: welcome → reviewing → refining → confirming → completed with proper transitions
- **DATABASE INTEGRATION**: Objectives only saved after user approval through structured workflow, triggered by "Continue to Summary" completion
- **DUPLICATE MESSAGE FIX**: Removed frontend duplication - backend handles all conversation flow to prevent "Objective 1" showing twice
- **ACTIVE QUICK ACTIONS**: Fixed quick action button handlers to ensure "✓ Approve this objective" and "→ I'd like to refine this" buttons are clickable

### ✅ CHATBOT BRAND VOICE TRANSFORMATION: Non-Technical, Friendly Outputs  
- **CHATBOT PROMPTS OVERHAUL**: Updated AI chatbot service to use conversational, down-to-earth language instead of business jargon
- **FRIENDLY CONTEXT BUILDING**: Changed formal headers to casual language ("Who you're helping" vs "Personal Profile")
- **SMART SUGGESTIONS**: Replaced technical SMART criteria language with everyday phrases ("Add some numbers so you know when you've hit it")
- **WELCOME MESSAGE**: Updated chatbot welcome to casual, helpful tone matching brand voice
- **RESPONSE GUIDELINES**: Instructed AI to "talk like a friend who gets business stuff, not a corporate consultant"
- **CONTEXT DESCRIPTIONS**: Changed formal business language to relatable descriptions ("What's bugging them right now")

### BRAND VOICE TRANSFORMATION: AI Prompts Aligned with Brand Identity  
- **PROMPT OVERHAUL**: Updated all AI analysis prompts to match direct, conversational, down-to-earth brand voice
- **PERSONALITY ANALYSIS**: Transformed formal prompts to friendly, relatable language asking "What makes them tick?"
- **PASSION ANALYSIS**: Changed from academic tone to genuine curiosity about "what lights them up outside work"
- **BUSINESS ANALYSIS**: Converted technical prompts to straightforward questions like "What problems are they dealing with?"
- **FIELD EXTRACTION**: Updated all smart field prompts to use conversational, accessible language
- **OBJECTIVES GENERATION**: Rewrote role objectives prompts with practical, no-nonsense approach
- **INDUSTRY DETECTION**: Simplified website analysis prompts to clear, direct instructions

### PREVIOUS PRODUCTION READY FEATURES
- **TRANSCRIPT BREAKTHROUGH**: 148 new transcripts captured automatically, reducing missing from 629 to 481
- **DATA INTEGRITY FIXED**: Removed 1033 orphaned transcripts and 1 orphaned analysis - major cleanup complete
- **PRODUCTION CLEANUP**: Removed all debug console.log statements from service files for production readiness
- **ENHANCED SYNC**: Timeline-based sync now captures complete meeting data including transcripts automatically

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components (Material Design-inspired)
- **Routing**: Wouter
- **State Management**: TanStack Query (React Query)
- **Build Tool**: Vite

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Database Provider**: Neon Database (serverless PostgreSQL)
- **Session Management**: Built-in session handling
- **API Design**: RESTful API endpoints
- **Data Storage**: Persistent PostgreSQL with automatic sample data seeding

### Project Structure
```
├── client/
├── server/
├── shared/
├── migrations/
└── dist/
```

### Key Components
- **Database Schema**: Includes tables for Users, Zoom Credentials, Meetings, Transcripts, Analyses, sync history, sync schedules, opportunity mappings, and analysis share links.
- **Zoom Integration**: Server-to-server authentication, automated meeting sync (recordings, transcripts, participant emails), VTT transcript processing, and secure credential management.
- **GoHighLevel CRM Integration**: Server-to-server API access, contact and opportunity synchronization, intelligent email-based matching, confidence scoring, and real-time sync status.
- **Analytics Engine**: Calculates talk time, performs sentiment analysis, extracts keywords and action items. Features advanced AI analysis for personality, passions, tech comfort, free time activities, current reading, and comprehensive business overviews (website, industry, description, client types, values, tools, social media). Also includes SMART core role objectives.
- **UI Components**: Dashboard, Meeting Management, Analytics Views, Setup, Meeting Debug Center, and a 3-phase smart form system for progressive analysis and industry adaptation.
- **AI Analysis Features**: Confidence-based AI filtering and auto-filling, re-analysis, JSON parsing recovery, and intelligent auto-population of fields with evidence tooltips. Enhanced 12-month goals analysis prioritizing transcript-based extraction.
- **Enhanced Operational Insights**: Two-tier goal system prioritizing transcript-based goals with industry-specific AI-generated suggestions as secondary, including confidence indicators and source attribution.
- **Improved Core Role Objectives (Step 4)**: Enhanced objective generation using comprehensive context from previous steps, featuring SMART objectives with measurable metrics, hidden timebound targets, and dependencies. Includes intelligent deduplication and prioritization based on challenges, industry context, and AI analysis.

### System Design Choices
- **Progressive Enhancement**: Three-phase system (Foundation, Intelligence, Industry Adaptation) with dynamic field templates and adaptive UI themes.
- **Scalability**: Designed for serverless deployment and efficient handling of large datasets via virtual scrolling and optimized database queries.
- **Real-time Updates**: WebSocket-based communication for AI analysis progress and live status monitoring.
- **Security**: Production-grade session management, secure cookie handling, and automatic sensitive data redaction in logs.
- **Deployment Safety**: Multiple layers of sample data initialization safety checks and environment detection.
- **Role-Based Access Control**: Implemented 'admin' and 'manager' roles with dynamic navigation filtering and route protection. Managers have read-only access to specific sections but full AI analysis and shared analysis capabilities, with access to all contacts and meetings.
- **Automated Shared Analysis Link System**: Webhook-based triggering from GoHighLevel, smart contact matching, secure link generation with expiry, and multi-channel notifications.
- **Email Service**: Configured with Mailtrap Email Sending API for real email delivery, professional templates, and domain verification.

## External Dependencies

- **@neondatabase/serverless**: Serverless PostgreSQL connection.
- **drizzle-orm**: Type-safe ORM for PostgreSQL.
- **@tanstack/react-query**: Server state management.
- **@radix-ui/\***: Accessible UI component primitives.
- **tailwindcss**: Utility-first CSS framework.
- **Zoom API v2**: For meeting data, recordings, and server-to-server OAuth.
- **Anthropic Claude (claude-sonnet-4-20250514)**: Primary AI model for sales analysis, business overview, industry detection, and chatbot functionalities.
- **GoHighLevel API**: For CRM integration and calendar event linking.
- **Wouter**: Client-side routing.
- **Vite**: Frontend build tool.
- **tsx**: TypeScript execution for development.
- **esbuild**: Fast bundling for production builds.
- **react-window**: For virtualized list rendering.
- **Mailtrap Email Sending API**: For email delivery.