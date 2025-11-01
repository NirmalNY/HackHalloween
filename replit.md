# AgentMail SDK Dashboard

## Overview

This is a full-stack web application that provides a dashboard interface for managing email inboxes and messages using the AgentMail SDK. The application allows users to create temporary email inboxes, send and receive test emails, and optionally sync received emails to Google Drive for storage. It serves as a developer-focused productivity tool for testing and managing email workflows.

## User Preferences

Preferred communication style: Simple, everyday language.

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
  - `inboxes`: Stores created email inbox information (id, email, domain, agentmail_inbox_id, created_at)
  - `emails`: Stores received emails with metadata (id, inbox_id, agentmail_message_id, from, subject, body, html_body, received_at, synced_to_drive, drive_file_id, metadata)
- Zod schema validation using `drizzle-zod` for runtime type checking
- Migration files stored in `./migrations/` directory

**Current Implementation**
- In-memory Map-based storage for rapid development
- UUID generation for record IDs
- Future-ready for PostgreSQL via Neon serverless driver (already configured)

### Authentication and Authorization

**Replit Connectors Authentication**
- Uses Replit's connector system for third-party API authentication
- AgentMail API key retrieved via Replit connectors with `REPL_IDENTITY` or `WEB_REPL_RENEWAL` tokens
- Google Drive OAuth credentials managed through Replit connectors
- Token refresh logic built into Google Drive client to handle expiration
- No user authentication system (single-user dashboard application)

### External Dependencies

**Third-Party APIs**
- **AgentMail API**: Core email service for creating temporary inboxes, sending emails, and receiving messages
  - SDK: `agentmail` npm package (v0.1.4)
  - Authentication: API key via Replit connectors
  - Key operations: `createInbox()`, `sendEmail()`, `listMessages()`

- **Google Drive API**: Optional integration for syncing received emails as text files
  - SDK: `googleapis` npm package
  - Authentication: OAuth 2.0 via Replit connectors with automatic token refresh
  - Operations: Folder creation/retrieval, file upload with metadata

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