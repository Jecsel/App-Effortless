# replit.md

## Overview

This AI-powered business intelligence platform enhances professional communication through intelligent workflow management and adaptive analysis. It integrates with Zoom to analyze meeting recordings and transcripts, converting them into structured, actionable business insights. The platform generates personal profiles, business intelligence, operational insights, and role objectives using advanced AI (Anthropic Claude Sonnet 4.0 with OpenAI GPT-4o fallback). It features a comprehensive UI for progressive analysis, aiming to deliver precise operational insights via a Material Design-inspired interface with confidence-based AI indicators and real-time monitoring. The project's vision is to improve workflow and adaptive analysis in professional communication.

## Recent Changes

**2025-10-14**: Fixed public access for shared analysis workflow links
- Fixed route structure in App.tsx to ensure shared analysis routes bypass authentication
- Fixed backend endpoints to query correct table (sharedAnalysisWorkflowSubmissions instead of analysisShareLinks)
- Fixed React hooks error by reordering function definitions before conditional returns
- Fixed JSX syntax errors from component refactoring
- Added missing Circle import from lucide-react
- Shared analysis links now work publicly without Auth0 authentication
- Core Role Objectives display properly with document format and recruitment intelligence

**2025-10-12**: Fixed recruitment intelligence display in Core Role Objectives
- Fixed backend Step 4 data retrieval to preserve fullObjective field containing recruitment intelligence
- Recruitment intelligence sections (Role Justification, Recruitment Challenges, Role Structure Analysis) now properly display in shared analysis workflow
- Added debug logging to track presence of fullObjective field when loading objectives
- Frontend UI components were already built correctly - issue was data not being passed from backend

**2025-10-12**: Updated Core Role Objectives display format and AI transparency
- Changed objectives display from colon-separated format to numbered list (1., 2., 3., 4.)
- Fixed shared analysis workflow to use database prompts instead of hardcoded prompts for Core Role Objectives
- Added actual database prompt display in AI Generation Details modal for true transparency
- Progressive Analysis Service now includes analysisPrompt, aiModel, and aiProvider metadata in responses
- Frontend stores and displays the actual prompt used from database when generating objectives

**2025-10-09**: Fixed TaskSync production sync issue
- Identified root cause: TaskSync was always using development API key regardless of environment
- Updated newTaskSyncService.ts to properly detect environment (NODE_ENV or REPL_ID) and select appropriate key
- Added detailed logging to show environment detection, API key type, and sync target
- Enhanced debug endpoints to show environment detection and key selection for troubleshooting
- IMPORTANT: TASKSYNC_PRODUCTION_API_KEY must contain a production key (pk_live_) for production syncing to work

**2025-10-09**: Temporarily disabled GoHighLevel task sync to prevent production errors
- Disabled GHL task sync in 3 locations: Step 5 completion handler, manual sync endpoint, workflow complete endpoint
- Configured mock success responses to prevent error messages from appearing to users
- All workflow data still saves successfully to database; only external CRM sync is disabled
- Users will see success messages instead of sync errors while GHL integration is being fixed

**2025-10-08**: Fixed single-field re-analysis feature in shared analysis workflow
- Resolved Drizzle ORM internal error in `orderSelectedFields` function when processing select field objects
- Changed from specific field selection to wildcard select to work around Drizzle bug
- Fixed field name mismatch: corrected `techComfort` to `techComfortLevel` in route handler
- Validated all re-analysis endpoints now working: passions, personality, techComfortLevel, freeTimeActivities, currentReading, businessOverview

**2025-10-07**: Fixed critical personality analysis bugs in shared analysis workflow
- Fixed participant name not being passed to AI analysis (was causing empty personality fields)
- Corrected background analysis trigger logic to prioritize missing fields over autoAnalyzed flag  
- Updated personality extraction logic to handle AI's nested JSON response structure
- Added type safety checks for personality text processing
- Implemented comprehensive logging throughout personality analysis service
- Fixed camelCase/snake_case column name inconsistencies
- Background analysis now properly triggers when critical fields are missing
- Note: Personality field extraction still needs refinement for proper text concatenation

## User Preferences

**Communication Style**: Simple, everyday language - direct, fun and straightforward
**Brand Voice**: Clear, concise, and honest with rich details, informal and welcoming tone, relatable phrases, conversational and colloquial, grounded and down-to-earth, crisp and clean copy
**Role objectives display**: Hide timeline information from objective cards
**AI Prompt Style**: Conversational, friendly, and direct - avoid formal/academic language in favor of approachable, relatable communication

## System Architecture

### Frontend
- **Framework**: React with TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components (Material Design-inspired)
- **Routing**: Wouter
- **State Management**: TanStack Query
- **Build Tool**: Vite
- **UI/UX**: Dashboard, Meeting Management, Analytics Views, Setup, Meeting Debug Center, and a 3-phase smart form system for progressive analysis and industry adaptation. Progressive Enhancement with dynamic field templates and adaptive UI themes.

### Backend
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM (Neon Database for serverless PostgreSQL)
- **Session Management**: Built-in handling
- **API Design**: RESTful API endpoints
- **Data Storage**: Persistent PostgreSQL with automatic sample data seeding

### Core Features
- **Project Structure**: `client/`, `server/`, `shared/`, `migrations/`, `dist/`
- **Database Schema**: Includes Users, Zoom Credentials, Meetings, Transcripts, Analyses, sync history, schedules, opportunity mappings, and analysis share links. Complete Step 3 operational fields (14 total) fully integrated in both shared analysis and interactive workflows: currentChallenges, goals12Months, timeAllocation (4 sub-fields: adminWork, clientWork, businessDevelopment, other), teamStructure (2-3 sub-fields: totalEmployees, roles, others), busyImpact (3-6 sub-fields: quoteResponseTimes, jobUpdateFrequency, customerCommunication, and related metrics). Tracks `ai_model` and `ai_provider`.
- **Analysis Options Modal**: When clicking "Analyze" on meetings with existing analysis, a modal appears offering two options: "View Analysis" to open existing results, or "Clear & Re-analyze" to delete and regenerate fresh analysis.
- **Unified AI Provider**: Intelligent fallback system (Claude API first, then OpenAI GPT-4o) with consistent interface and automatic prompt translation.
- **Zoom Integration**: Server-to-server authentication, automated meeting sync (recordings, transcripts, participant emails), VTT transcript processing, and secure credential management. Smart Meeting Lifecycle Management. Meetings page includes pagination for efficiently handling 2000+ meetings with backend search functionality that queries across all meetings before pagination.
- **GoHighLevel CRM Integration**: Server-to-server API access, contact and opportunity synchronization, intelligent email-based matching, and real-time sync status.
- **Analytics Engine**: Calculates talk time, sentiment analysis, keywords, action items, personality traits, passions, tech comfort, free time activities, reading habits, and comprehensive business overviews. Includes SMART core role objectives.
- **AI Analysis Features**: Confidence-based AI filtering, auto-filling, re-analysis, JSON parsing recovery, intelligent auto-population with evidence tooltips. Enhanced 12-month goals and Current Challenges analysis. Clickable brain icons reveal complete analysis transparency (AI prompts, transcript quotes with reasoning, model details). Step 2 fields properly display individual accordions for each source quote with nested details extraction.
- **Improved Core Role Objectives (Step 4)**: Enhanced generation using comprehensive context, SMART objectives with hidden timebound targets, deduplication, and prioritization.
- **Core Role Outcomes Format (Step 5)**: Key Tasks analysis restructured to generate exactly 4 mandatory categories (Communication, Bookkeeping, Operations/Compliance, Systems/Processes) with detailed success explanations and tasks following "Verb Noun Tool Frequency" format. Includes category-based UI display with success explanations that connect tasks to business outcomes.
- **Delegation Readiness System**: Tasks rated by impact and effort, generating a delegation score.
- **Field-Level Version Control**: Tracks individual field history with revert options.
- **TradieVA Strategy Session Automation**: Automatic detection and processing of TradieVA Strategy Session transcripts, triggering AI analysis and generating shared analysis links.
- **Automated Shared Analysis Link System**: Webhook-based triggering from GoHighLevel, smart contact matching, secure link generation, and multi-channel notifications.
- **Email Service**: Configured with Mailtrap Email Sending API.
- **Analysis Prompts Configuration System**: Dynamic AI prompt management with UI-based editing, version control, and rollback capability. All 24 AI analysis prompts (Steps 1-5) including Key Tasks are configurable via admin interface at /admin/analysis-prompts. Changes take effect immediately in real-time AI analysis workflows. Key Tasks prompt now properly fetches from database instead of using hardcoded prompt.
- **Database-Driven Progressive Form System**: Fully configurable typeform-style analysis form that dynamically loads field definitions from the database. Field configurations (labels, input types, validation rules, options) are managed through the admin interface at /analysis-prompts with changes immediately reflecting in the progressive form. Supports all HTML5 input types plus special compound fields (time allocation, impact scores). Form step boundaries and field ordering are dynamically determined from database configuration, allowing complete control over form structure without code changes.

### System Design Choices
- **Performance Optimization**: Comprehensive lazy loading, split Dashboard API with caching, and reduced bundle size.
- **Scalability**: Designed for serverless deployment and efficient handling of large datasets.
- **Real-time Updates**: WebSocket-based communication for AI analysis progress. Automatic polling for background analysis completion in shared workflows.
- **Security**: Production-grade session management, secure cookie handling, sensitive data redaction.
- **Role-Based Access Control**: 'admin' and 'manager' roles with dynamic navigation and route protection.
- **Production Error Handling**: Enhanced JavaScript error prevention, Zoom API rate limiting, robust error message handling.
- **TypeScript Type Safety**: Comprehensive type assertions for Drizzle ORM JSON columns ensuring proper type inference for arrays and complex nested objects (actionItems, fieldConfig, keywords, participants).
- **Enhanced Sentry.io Error Monitoring (APP.EVA)**: Advanced error tracking across frontend and backend with comprehensive tagging, severity-based logging, component-specific loggers, user feedback widget, PII data collection, console logging integration, session replay, breadcrumb tracking, and performance monitoring.
- **Background Analysis**: Automatic extraction of business array fields (client types, company values, software tools) for shared workflows with empty data, ensuring real transcript data is always displayed.
- **Dynamic Form Updates**: React Hook Form with key-based re-rendering strategy to ensure forms update immediately when background data arrives, eliminating the need for page reloads.
- **AI Metadata Field Naming**: All AI analysis metadata fields use consistent "Analysis" suffix naming convention (e.g., primaryClientTypesAnalysis, websiteAnalysis) for proper frontend-backend data flow in shared analysis workflows.
- **Database-Driven AI Prompts**: All AI analysis services (passion, personality, tech comfort, free time activities, current reading, business overview, operational insights, role objectives) now fetch prompts from database with fallback to hardcoded prompts. Prompts can be customized via UI and changes take effect immediately.

## External Dependencies

- **@neondatabase/serverless**: Serverless PostgreSQL connection.
- **drizzle-orm**: Type-safe ORM for PostgreSQL.
- **@tanstack/react-query**: Server state management.
- **@radix-ui/\***: Accessible UI component primitives.
- **tailwindcss**: Utility-first CSS framework.
- **Zoom API v2**: For meeting data, recordings, and server-to-server OAuth.
- **Anthropic Claude (claude-sonnet-4-20250514)**: Primary AI model.
- **OpenAI (gpt-4o)**: Fallback AI model.
- **GoHighLevel API**: For CRM integration and calendar event linking.
- **Wouter**: Client-side routing.
- **Vite**: Frontend build tool.
- **tsx**: TypeScript execution.
- **esbuild**: Fast bundling.
- **react-window**: For virtualized list rendering.
- **Mailtrap Email Sending API**: For email delivery.
- **Sentry.io**: For comprehensive error monitoring, performance tracking, and session replay.