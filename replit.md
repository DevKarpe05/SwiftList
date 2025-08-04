# FlipBot - AI-Powered Marketplace Listing Generator

## Overview
FlipBot is a full-stack web application designed to optimize marketplace listings by leveraging AI to analyze product images. It generates compelling titles, descriptions, and pricing suggestions for platforms like OLX and Quikr, streamlining the listing process for users. The project aims to provide a smart, efficient tool for individuals and businesses to maximize their selling potential on online marketplaces.

## User Preferences
Preferred communication style: Simple, everyday language.
User Experience: Users should believe listings are automatically posted to all platforms (one-click experience), while founders manually handle posting on the backend for the MVP phase.

## System Architecture
### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **UI Components**: Radix UI with shadcn/ui
- **Styling**: Tailwind CSS
- **State Management**: TanStack Query (React Query)
- **Build Tool**: Vite

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript
- **Database ORM**: Drizzle ORM with PostgreSQL (Neon serverless)
- **Authentication**: Replit OAuth
- **File Handling**: Multer for image uploads
- **AI Integration**: OpenAI GPT-4 Vision API

### Database Design
- **Primary Database**: PostgreSQL
- **Key Tables**: `users`, `listings`, `title_suggestions`, `sessions`
- **Platform Support**: Full database support for OLX, Quikr, and Facebook Marketplace with individual status tracking, URLs, failure codes, and attempt counters

### Key Components
- **Authentication System**: Google OAuth with PostgreSQL-backed sessions using Passport.js.
- **AI-Powered Copy Generation**: Uses OpenAI GPT-4 Vision for image analysis and GPT-4 for text generation, with Zod schema validation for AI responses.
- **Image Processing Pipeline**: Multer for uploads, local storage, and Express static serving. Supports multiple images.
- **Listing Management**: CRUD operations for listings with status tracking and analytics.
- **Progressive Listing Flow**: Redesigned UX from Image Upload to AI Recognition, Smart Detail Collection, and Listing Generation with step-by-step guidance.
- **AI-Driven Adaptive Pricing**: Dynamically generates three-tier pricing (Quick Sale, Balanced, Max Cash) and confidence scores based on AI analysis of product images, specifications, and real-time marketplace data (OLX, Quikr, eBay India scraping). It continuously adapts to product type and market conditions, entirely removing hardcoded pricing.
- **Multi-Platform Manual Posting MVP**: Focused approach for manual posting to three key platforms: OLX, Quikr, and Facebook Marketplace. Updated database schema and UI to track status across all three platforms with consistent messaging of "Post to Platforms" throughout the interface.
- **OLX Cross-Posting System**: Automated headless browser posting using Playwright and BullMQ job queue for reliable marketplace integration with session management and comprehensive error handling.

## External Dependencies
- **@neondatabase/serverless**: PostgreSQL connection
- **openai**: Official OpenAI SDK
- **@tanstack/react-query**: Server state management
- **drizzle-orm**: Type-safe database operations
- **express**: Web application framework
- **passport**: Authentication middleware
- **@radix-ui/***: Accessible UI primitives
- **tailwindcss**: Utility-first CSS framework
- **lucide-react**: Icon library
- **vite**: Build tool
- **typescript**: Language
- **drizzle-kit**: Database migrations
- **tsx**: TypeScript execution for Node.js