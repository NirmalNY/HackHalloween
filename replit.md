# Golden Email Manager

## Overview

This is a full-stack web application that provides a dashboard interface for managing email inboxes and messages using the AgentMail SDK. The application allows users to create temporary email inboxes, send and receive test emails, automatically organize emails into Google Drive folders based on AI-analyzed content and keywords (replacing the previous sender-based organization), supports toggling between Google Drive and database as data sources, handles email attachments with inline preview, groups emails by conversation threads, features AI-powered capabilities including auto-reply and intelligent question-answering that parses PDF/document contents, includes an archive system to organize emails into separate Inbox and Archive folders, and automatically requests clarification from senders when the filing destination is uncertain. It serves as a developer-focused productivity tool for testing and managing email workflows with intelligent automation.

## User Preferences

Preferred communication style: Simple, everyday language.

## Key Features

### Email Management
- **Inbox Creation**: Automatically creates AgentMail inbox on first load
- **Send & Receive**: Send test emails and receive messages from any sender
- **Email Threading**: Groups emails by conversation thread with expandable/collapsible UI
- **Dual Data Sources**: Toggle between PostgreSQL database and Google Drive as data source
- **Archive System**: Archive emails to declutter inbox while keeping them accessible in a separate Archive view
- **Read/Unread Tracking**: Visual distinction for unread emails with blue background and bold text; emails automatically marked as read when opened

### Google Drive Integration
- **Automatic Sync**: Emails automatically sync to Google Drive upon receipt
- **Intelligent Topic-Based Organization**: AI analyzes email content and organizes files by topic instead of sender (e.g., "Project Alpha", "Budget Reports", "Customer Support")
- **Smart Folder Matching**: Searches existing folders to group related emails together, even from different senders
- **Attachment Support**: Handles PDF, PNG, and other file types with inline preview
- **Unified Experience**: Attachments visible in both Database and Drive modes
- **Clarification System**: When topic is unclear, automatically requests clarification from sender and files email in "General" folder

### AI-Powered Auto-Reply & Intelligent Document Assistant
- **Smart Responses**: AI generates personalized confirmation emails based on message content
- **Intelligent Email Filing**: AI analyzes email content to suggest topic-based folder names for automatic organization
- **Folder Topic Suggestions**: Identifies 1-3 relevant topics from email content with confidence scoring
- **Smart Folder Reuse**: Matches emails to existing topic folders to keep related content together
- **Clarification Requests**: Automatically asks senders for filing preferences when topic is uncertain (confidence < 0.7)
- **Question Detection & Answering**: AI detects when emails ask questions (e.g., "What's the annual rent?") and parses PDF/text documents to provide intelligent answers
- **Document Request Detection**: AI automatically detects when emails are requesting documents/files to be sent as attachments
- **PDF Parsing**: Extracts text from PDF files to answer specific questions about document contents
- **Intelligent Search**: Searches Google Drive by company name, subject line, or content keywords
- **Automatic Attachments**: Downloads and attaches matching documents to email replies (for document requests)
- **Toggle On/Off**: Easy switch to enable/disable auto-reply per inbox
- **OpenAI Integration**: Uses GPT-4o-mini via Replit AI Integrations (no API key needed)
- **Automatic Processing**: Answers questions, files emails, and sends documents immediately when requests arrive

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server, chosen for fast HMR and optimized builds
- Wouter for lightweight client-side routing (single-page application pattern)

**UI Component System**
- shadcn/ui component library (New York style variant) for consistent, accessible UI components
- Radix UI primitives as the foundation for complex components (dialogs, dropdowns, tooltips, etc.)
- Tailwind CSS for utility-first styling with custom design tokens
- Class Variance Authority (CVA) for managing component variants

**Design System**
- Modern dashboard aesthetic inspired by Linear, Vercel, and Stripe
- Typography: Inter for UI elements, JetBrains Mono for monospace content
- Custom CSS variables for theming with light/dark mode support
- Elevation system using transparent overlays for hover/active states

**State Management**
- TanStack Query (React Query) for server state management, data fetching, and caching
- Custom query client with infinite stale time and disabled refetch-on-focus for development efficiency
- Local React state for UI-specific concerns (selected email, form inputs)

**Component Architecture**
- Page components in `client/src/pages/` (Home, NotFound)
- Reusable UI cards in `client/src/components/` (CreateInboxCard, EmailListCard, EmailDetailCard, etc.)
- Shared UI primitives in `client/src/components/ui/`
- Example components for development in `client/src/components/examples/`

### Backend Architecture

**Server Framework**
- Express.js for HTTP server and API routing
- TypeScript for type safety across the stack
- Custom middleware for request logging and JSON body parsing with raw buffer preservation

**API Structure**
- RESTful API endpoints under `/api` prefix
- Endpoints for inbox management (`POST /api/inboxes`, `GET /api/inboxes`, `GET /api/inboxes/:id`)
- Endpoints for email operations (`GET /api/inboxes/:id/emails`, `POST /api/inboxes/:id/sync`, etc.)
- Endpoints for sending emails and syncing to Google Drive

**Data Storage**
- In-memory storage implementation (`MemStorage` class) for development and testing
- Interface-based storage abstraction (`IStorage`) allowing for future database implementations
- Schema definitions shared between client and server via `shared/schema.ts`

**Build & Deployment**
- Development: `tsx` for running TypeScript directly with hot reload
- Production: esbuild for bundling server code, Vite for bundling client assets
- Separate build outputs: server in `dist/`, client in `dist/public/`

### Data Storage Solutions

**Database Schema**
- Drizzle ORM configured for PostgreSQL with schema-first approach
- Two main tables:
  - `inboxes`: Stores created email inbox information (id, email, domain, agentmail_inbox_id, auto_reply_enabled, created_at)
  - `emails`: Stores received emails with metadata (id, inbox_id, agentmail_message_id, thread_id, from, subject, body, html_body, received_at, synced_to_drive, drive_file_id, attachments, metadata, archived, read)
- Archive field: Boolean with default false, omitted from insert schema to use database default
- Read field: Boolean with default false, omitted from insert schema to use database default
- Zod schema validation using `drizzle-zod` for runtime type checking
- Migration files stored in `./migrations/` directory

**Current Implementation**
- PostgreSQL database storage (DbStorage) via Neon serverless driver
- UUID generation for record IDs
- Data persists between application restarts
- In-memory storage (MemStorage) available as fallback if database issues occur

### Authentication and Authorization

**Replit Connectors Authentication**
- Uses Replit's connector system for third-party API authentication
- AgentMail API key retrieved via Replit connectors with `REPL_IDENTITY` or `WEB_REPL_RENEWAL` tokens
- Google Drive OAuth credentials managed through Replit connectors
- Token refresh logic built into Google Drive client to handle expiration
- No user authentication system (single-user dashboard application)

### External Dependencies

**Third-Party APIs**
- **AgentMail API**: Core email service for creating temporary inboxes, sending emails, receiving messages, and auto-replying
  - SDK: `agentmail` npm package (v0.1.4)
  - Authentication: API key via Replit connectors
  - Key operations: `createInbox()`, `sendEmail()`, `listMessages()`, `replyToEmail()`

- **Google Drive API**: Automatic email organization and storage with intelligent topic-based folder structure
  - SDK: `googleapis` npm package
  - Authentication: OAuth 2.0 via Replit connectors with automatic token refresh
  - Operations: Folder creation/retrieval, file upload with metadata, folder search by keywords
  - Folder structure: `AgentMail Emails / {inbox email} / {AI-suggested topic} / files`
  - Intelligent filing: AI analyzes content to determine topics, searches for existing matching folders
  - Clarification system: Sends auto-reply when topic is unclear (confidence < 0.7), files in "General" folder
  - Supports: Email bodies (.txt files) and attachments (PDF, PNG, etc.)

- **OpenAI API**: AI-powered email auto-reply, intelligent filing, and document retrieval via Replit AI Integrations
  - Model: GPT-4o-mini for cost-effective, fast responses
  - Authentication: Managed through Replit AI Integrations (no API key needed)
  - Operations:
    - Analyze email content to suggest topic-based folder names
    - Generate clarification questions when filing destination is uncertain
    - Generate personalized confirmation emails based on incoming message content
    - Detect document retrieval requests in email content
    - Parse search queries for company names, subjects, and keywords
    - Generate contextual replies with document lists

**Database**
- **Neon Serverless PostgreSQL**: Configured but not currently active (in-memory storage used instead)
  - Driver: `@neondatabase/serverless` (v0.10.4)
  - ORM: Drizzle ORM (v0.39.1)
  - Connection via `DATABASE_URL` environment variable

**Development Tools**
- Replit-specific plugins for development: cartographer, dev-banner, runtime-error-modal
- Google Fonts CDN for Inter and JetBrains Mono typography

**Key Dependencies**
- React ecosystem: `react@18`, `react-dom@18`, `@tanstack/react-query@5`
- UI components: `@radix-ui/*` primitives, `lucide-react` for icons
- Form handling: `react-hook-form@7`, `@hookform/resolvers@3`, `zod` validation
- Styling: `tailwindcss@3`, `class-variance-authority`, `clsx`, `tailwind-merge`
- Date handling: `date-fns@3`