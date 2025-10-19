# replit.md

## Overview

This AI-powered business intelligence platform enhances professional communication by integrating with Zoom to analyze meeting recordings and transcripts. It converts these into structured, actionable business insights, generating personal profiles, business intelligence, operational insights, and role objectives using advanced AI. The platform features a comprehensive UI for progressive analysis, aiming to deliver precise operational insights via a Material Design-inspired interface with confidence-based AI indicators and real-time monitoring. The project's vision is to improve workflow and adaptive analysis in professional communication.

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
- **UI/UX**: Dashboard, Meeting Management, Analytics Views, Setup, Meeting Debug Center, and a 3-phase smart form system for progressive analysis and industry adaptation, with dynamic field templates and adaptive UI themes.

### Backend
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM (Neon Database for serverless PostgreSQL)
- **Session Management**: Built-in handling
- **API Design**: RESTful API endpoints
- **Data Storage**: Persistent PostgreSQL with automatic sample data seeding

### Core Features
- **Project Structure**: `client/`, `server/`, `shared/`, `migrations/`, `dist/`
- **Database Schema**: Includes Users, Zoom Credentials, Meetings, Transcripts, Analyses, sync history, schedules, opportunity mappings, and analysis share links. Tracks `ai_model` and `ai_provider`. Complete Step 3 operational fields (14 total) fully integrated in both shared analysis and interactive workflows.
- **Analysis Options Modal**: Offers "View Analysis" or "Clear & Re-analyze" for meetings with existing analysis.
- **Unified AI Provider**: Intelligent fallback system (Claude API first, then OpenAI GPT-4o) with consistent interface and automatic prompt translation.
- **Zoom Integration**: Server-to-server authentication, automated meeting sync (recordings, transcripts, participant emails), VTT transcript processing, secure credential management, and Smart Meeting Lifecycle Management. Meetings page includes pagination with backend search.
- **GoHighLevel CRM Integration**: Server-to-server API access, contact and opportunity synchronization, intelligent email-based matching, and real-time sync status.
- **Analytics Engine**: Calculates talk time, sentiment analysis, keywords, action items, personality traits, passions, tech comfort, free time activities, reading habits, and comprehensive business overviews. Includes SMART core role objectives.
- **AI Analysis Features**: Confidence-based AI filtering, auto-filling, re-analysis, JSON parsing recovery, intelligent auto-population with evidence tooltips. Enhanced 12-month goals and Current Challenges analysis. Clickable brain icons reveal complete analysis transparency. Step 2 fields properly display individual accordions for each source quote.
- **Core Role Objectives (Step 4)**: Enhanced generation using comprehensive context, SMART objectives with hidden timebound targets, deduplication, and prioritization.
- **Core Role Outcomes Format (Step 5)**: Key Tasks analysis structured to generate exactly 4 mandatory categories (Communication, Bookkeeping, Operations/Compliance, Systems/Processes) with detailed success explanations and tasks following "Verb Noun Tool Frequency" format.
- **Delegation Readiness System**: Tasks rated by impact and effort, generating a delegation score.
- **Field-Level Version Control**: Tracks individual field history with revert options.
- **TradieVA Strategy Session Automation**: Automatic detection and processing of TradieVA Strategy Session transcripts, triggering AI analysis and generating shared analysis links.
- **Automated Shared Analysis Link System**: Webhook-based triggering from GoHighLevel, smart contact matching, secure link generation, and multi-channel notifications.
- **Analysis Prompts Configuration System**: Dynamic AI prompt management with UI-based editing, version control, and rollback capability for all 24 AI analysis prompts.
- **Database-Driven Progressive Form System**: Fully configurable typeform-style analysis form that dynamically loads field definitions from the database. Automatic step completion logic when Core Role Objectives are approved, marking Steps 1-3 as complete. Enhanced GHL contact ID lookup using email fallback for proper redirect handling.
- **CRO Bot Webhook Integration**: Send meeting transcripts to Customer Success Chatbot (effortless-cro.replit.app) with automatic conversation creation, chat URL generation, and webhook status tracking. Includes retry mechanism and response storage.

### System Design Choices
- **Performance Optimization**: Lazy loading, split Dashboard API with caching, reduced bundle size.
- **Scalability**: Designed for serverless deployment and efficient handling of large datasets.
- **Real-time Updates**: WebSocket-based communication for AI analysis progress; automatic polling for background analysis completion.
- **Security**: Production-grade session management, secure cookie handling, sensitive data redaction.
- **Role-Based Access Control**: 'admin' and 'manager' roles with dynamic navigation and route protection.
- **Production Error Handling**: Enhanced JavaScript error prevention, Zoom API rate limiting, robust error message handling.
- **TypeScript Type Safety**: Comprehensive type assertions for Drizzle ORM JSON columns.
- **Enhanced Sentry.io Error Monitoring**: Advanced error tracking with comprehensive tagging, severity-based logging, and session replay.
- **Background Analysis**: Automatic extraction of business array fields for shared workflows with empty data.
- **Dynamic Form Updates**: React Hook Form with key-based re-rendering strategy for immediate form updates.
- **AI Metadata Field Naming**: Consistent "Analysis" suffix naming convention for AI metadata fields.
- **Database-Driven AI Prompts**: All AI analysis services fetch prompts from the database with fallback to hardcoded prompts.

## External Dependencies

- **@neondatabase/serverless**: Serverless PostgreSQL connection.
- **drizzle-orm**: Type-safe ORM for PostgreSQL.
- **@tanstack/react-query**: Server state management.
- **@radix-ui/\***: Accessible UI component primitives.
- **tailwindcss**: Utility-first CSS framework.
- **Zoom API v2**: For meeting data, recordings, and server-to-server OAuth.
- **Anthropic Claude**: Primary AI model (claude-sonnet-4-20250514).
- **OpenAI**: Fallback AI model (gpt-4o).
- **GoHighLevel API**: For CRM integration and calendar event linking.
- **Wouter**: Client-side routing.
- **Vite**: Frontend build tool.
- **Mailtrap Email Sending API**: For email delivery.
- **Sentry.io**: For comprehensive error monitoring, performance tracking, and session replay.