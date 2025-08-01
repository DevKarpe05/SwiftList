# FlipBot - AI-Powered Marketplace Listing Generator

## Overview
FlipBot is a full-stack web application designed to optimize marketplace listings by leveraging AI to analyze product images. It generates compelling titles, descriptions, and pricing suggestions for platforms like OLX and Quikr, aiming to streamline the selling process and enhance listing quality for users.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **UI/UX**: Radix UI primitives and shadcn/ui for components, styled with Tailwind CSS, utilizing custom design tokens.
- **State Management**: TanStack Query for server state.
- **Build**: Vite.

### Backend
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Database ORM**: Drizzle ORM with PostgreSQL (configured for Neon serverless).
- **Authentication**: Replit OAuth with session-based authentication.
- **File Handling**: Multer for image uploads (local storage).
- **AI Integration**: OpenAI GPT-4 Vision API for image analysis and copy generation.

### Database Design
- **Primary Database**: PostgreSQL (Neon serverless).
- **ORM**: Drizzle.
- **Key Tables**: `users`, `listings`, `title_suggestions`, `sessions`.

### Core Features & Technical Implementations
- **Authentication**: Replit OAuth, PostgreSQL-backed sessions, HTTP-only cookies, CSRF protection.
- **AI-Powered Copy Generation**: Uses OpenAI's GPT-4 Vision for image analysis and GPT-4 for text generation, outputting structured JSON validated by Zod.
- **Image Processing**: Multer handles uploads (max 10MB, JPEG/PNG/WebP), stored locally and served via Express static middleware. Supports multiple image uploads (up to 5).
- **Listing Management**: CRUD operations with status tracking (draft, active, pending, archived).
- **Pure LLM Pricing with Real Comparables**: Completely algorithm-free pricing system using OpenAI GPT-4 with real marketplace data integration. Fetches actual listings from OLX/Quikr/eBay as comparables, then uses pure LLM analysis for luxury-aware pricing. No depreciation formulas or hardcoded ranges - only AI market expertise with real data. Handles luxury items (Rolex ₹2-15L, premium electronics) with proper valuation.
- **Marketplace Posting**: Automated headless browser posting (e.g., OLX) with session management, CAPTCHA detection, retry logic (BullMQ queue), and error classification.
- **Progressive Listing Flow**: A redesigned user experience that guides users step-by-step: Image Upload → AI Recognition → Smart Detail Collection (category-adaptive forms) → Generate Output.

## External Dependencies

- **@neondatabase/serverless**: PostgreSQL connection.
- **openai**: Official OpenAI SDK.
- **@tanstack/react-query**: Server state management.
- **drizzle-orm**: ORM.
- **express**: Web framework.
- **passport**: Authentication middleware.
- **@radix-ui/**, **tailwindcss**, **class-variance-authority**, **lucide-react**: UI and styling.
- **vite**, **typescript**, **drizzle-kit**, **tsx**: Development tools.
- **BullMQ**: Job queue for background processing.
- **Playwright**: Headless browser automation for marketplace posting.
- **axios**, **cheerio**: Web scraping for market data.