# replit.md

## Overview

This is a full-stack Zoom sales call analytics application built with React, Express, and TypeScript. The application integrates with Zoom's API to fetch meeting recordings and transcripts, then performs AI-powered analysis to extract sales insights like talk time ratios, sentiment analysis, keywords, and action items.

The core purpose is to provide advanced AI analysis of sales calls, converting raw transcripts into structured, actionable insights for challenges, goals, team structure, and impact analysis. This includes sophisticated AI prompts using Anthropic Claude with multi-source intelligence (Sales Analysis Modal + transcript + industry benchmarks) and a comprehensive UI for interaction. The project aims to deliver precise operational insights and enhance user experience through advanced AI integration.

## User Preferences

Preferred communication style: Simple, everyday language.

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
- **Database Schema**: Users, Zoom Credentials, Meetings, Transcripts, Analyses, along with tables for sync history, sync schedules, opportunity mappings, and analysis share links.
- **Zoom Integration**: Server-to-server authentication, automated meeting sync (recordings, transcripts, participant emails), VTT transcript processing, and secure credential management via Replit Secrets.
- **GoHighLevel CRM Integration**: Server-to-server API access, contact and opportunity synchronization, intelligent email-based matching, confidence scoring, and real-time sync status.
- **Analytics Engine**: Calculates customer vs. sales rep talk time, performs sentiment analysis, extracts keywords, and detects action items. Features advanced AI analysis for personality, passions, tech comfort, free time activities, and current reading. Also includes comprehensive business overview analysis (website, industry, description, running length, client types, values, tools, social media) and core role objectives (SMART criteria).
- **UI Components**: Dashboard, Meeting Management, Analytics Views, Setup, Meeting Debug Center, and a comprehensive 3-phase smart form system for progressive analysis and industry adaptation.
- **AI Analysis Features**: Confidence-based AI filtering and auto-filling, re-analysis functionality, JSON parsing recovery, and intelligent auto-population of fields with evidence tooltips. Enhanced 12-month goals analysis with transcript-based extraction prioritized over industry suggestions.
- **Enhanced Operational Insights**: Two-tier goal system prioritizing transcript-based goals as primary source with industry-specific AI-generated suggestions as secondary. Includes confidence indicators and source attribution.
- **Improved Core Role Objectives (Step 4)**: Enhanced objective generation using comprehensive context from all previous steps (personal profile, business core, operational insights). Features SMART objectives with measurable metrics, hidden timebound targets, and dependencies. Intelligent deduplication and prioritization based on challenges, industry context, and AI analysis.

### System Design Choices
- **Progressive Enhancement**: Three-phase system (Foundation, Intelligence, Industry Adaptation) with dynamic field templates and adaptive UI themes.
- **Scalability**: Designed for serverless deployment and efficient handling of large datasets via virtual scrolling and optimized database queries.
- **Real-time Updates**: WebSocket-based communication for AI analysis progress and live status monitoring.
- **Security**: Production-grade session management, secure cookie handling, and automatic sensitive data redaction in logs.
- **Deployment Safety**: Multiple layers of sample data initialization safety checks and environment detection.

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