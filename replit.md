# replit.md

## Overview

This AI-powered business intelligence platform enhances professional communication through intelligent workflow management and adaptive analysis. It integrates with Zoom to analyze meeting recordings and transcripts, converting them into structured, actionable business insights. The platform generates personal profiles, business intelligence, operational insights, and role objectives using advanced AI (Anthropic Claude Sonnet 4.0 with OpenAI GPT-4o fallback). It features a comprehensive UI for progressive analysis, aiming to deliver precise operational insights via a Material Design-inspired interface with confidence-based AI indicators and real-time monitoring. The project's vision is to improve workflow and adaptive analysis in professional communication.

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
- **Database Schema**: Includes Users, Zoom Credentials, Meetings, Transcripts, Analyses, sync history, schedules, opportunity mappings, and analysis share links. Complete Step 3 operational fields (14 total) fully integrated in both shared analysis and interactive workflows: currentChallenges, goals12Months, timeAllocation (4 fields), teamStructure (2 fields), busyImpact (6 fields), plus the 7 new operational insights: currentTools, processImprovements, efficiencyMetrics, workflowOptimization, technologyGaps, resourceConstraints, performanceBottlenecks. Tracks `ai_model` and `ai_provider`.
- **Unified AI Provider**: Intelligent fallback system (Claude API first, then OpenAI GPT-4o) with consistent interface and automatic prompt translation.
- **Zoom Integration**: Server-to-server authentication, automated meeting sync (recordings, transcripts, participant emails), VTT transcript processing, and secure credential management. Smart Meeting Lifecycle Management.
- **GoHighLevel CRM Integration**: Server-to-server API access, contact and opportunity synchronization, intelligent email-based matching, and real-time sync status.
- **Analytics Engine**: Calculates talk time, sentiment analysis, keywords, action items, personality traits, passions, tech comfort, free time activities, reading habits, and comprehensive business overviews. Includes SMART core role objectives.
- **AI Analysis Features**: Confidence-based AI filtering, auto-filling, re-analysis, JSON parsing recovery, intelligent auto-population with evidence tooltips. Enhanced 12-month goals and Current Challenges analysis. Clickable brain icons reveal complete analysis transparency (AI prompts, transcript quotes with reasoning, model details).
- **Comprehensive Metadata Structure**: All analysis steps (Step 1, Step 2, Step 3) generate and store detailed AI metadata including confidence scores, data sources, analysis prompts, source quotes, AI model details, and timestamps. Step 1 fields (passions, personality, techComfortLevel, freeTimeActivities, currentReading) now maintain proper nested details objects with complete metadata for UI consumption.
- **Improved Core Role Objectives (Step 4)**: Enhanced generation using comprehensive context, SMART objectives with hidden timebound targets, deduplication, and prioritization.
- **Core Role Outcomes Format (Step 5)**: Key Tasks analysis restructured to generate exactly 4 mandatory categories (Communication, Bookkeeping, Operations/Compliance, Systems/Processes) with detailed success explanations and tasks following "Verb Noun Tool Frequency" format. Includes category-based UI display with success explanations that connect tasks to business outcomes.
- **Delegation Readiness System**: Tasks rated by impact and effort, generating a delegation score.
- **Field-Level Version Control**: Tracks individual field history with revert options.
- **TradieVA Strategy Session Automation**: Automatic detection and processing of TradieVA Strategy Session transcripts, triggering AI analysis and generating shared analysis links.
- **Automated Shared Analysis Link System**: Webhook-based triggering from GoHighLevel, smart contact matching, secure link generation, and multi-channel notifications.
- **Email Service**: Configured with Mailtrap Email Sending API.

### System Design Choices
- **Performance Optimization**: Comprehensive lazy loading, split Dashboard API with caching, and reduced bundle size.
- **Scalability**: Designed for serverless deployment and efficient handling of large datasets.
- **Real-time Updates**: WebSocket-based communication for AI analysis progress. Automatic polling for background analysis completion in shared workflows.
- **Security**: Production-grade session management, secure cookie handling, sensitive data redaction.
- **Role-Based Access Control**: 'admin' and 'manager' roles with dynamic navigation and route protection.
- **Production Error Handling**: Enhanced JavaScript error prevention, Zoom API rate limiting, robust error message handling.
- **Enhanced Sentry.io Error Monitoring (APP.EVA)**: Advanced error tracking across frontend and backend with comprehensive tagging, severity-based logging, component-specific loggers, user feedback widget, PII data collection, console logging integration, session replay, breadcrumb tracking, and performance monitoring.
- **Background Analysis**: Automatic extraction of business array fields (client types, company values, software tools) for shared workflows with empty data, ensuring real transcript data is always displayed.
- **Dynamic Form Updates**: React Hook Form with key-based re-rendering strategy to ensure forms update immediately when background data arrives, eliminating the need for page reloads.
- **UnifiedMetadataGenerator**: Provides consistent metadata generation across all analysis steps with comprehensive field configurations and proper nested structure preservation for UI consumption.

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