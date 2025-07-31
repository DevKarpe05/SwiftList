import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import ImageAutoListingFixed from "@/components/ImageAutoListingFixed";
import ListingsDashboard from "@/components/ListingsDashboard";
import StatsOverview from "@/components/StatsOverview";
import CopyExamples from "@/components/CopyExamples";
import { OlxSessionManager } from "@/components/OlxSessionManager";
import { TestingDashboard } from "@/components/TestingDashboard";
import { OlxPostingToggle } from "@/components/OlxPostingToggle";
import { OlxSetupGuide } from "@/components/OlxSetupGuide";
import { isUnauthorizedError } from "@/lib/authUtils";

export default function Home() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-pink-500 rounded-lg flex items-center justify-center mx-auto mb-4 animate-pulse-glow">
            <span className="text-white font-bold">F</span>
          </div>
          <p className="text-slate-600">Loading FlipBot...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect in useEffect
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Upload Section */}
        <section id="upload-section" className="mb-12">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-slate-900 mb-4">
              Turn Your Photos Into Profitable Listings
            </h1>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Upload a product photo and let our AI generate optimized titles, descriptions, 
              and pricing for OLX and Quikr marketplaces.
            </p>
          </div>
          
          <ImageAutoListingFixed />
        </section>

        {/* Copy Examples */}
        <section id="copy-examples" className="mb-12">
          <CopyExamples />
        </section>

        {/* Stats Overview */}
        <StatsOverview />
        
        {/* OLX Setup & Session Management - Collapsed for cleaner UI */}
        <details className="mb-8">
          <summary className="cursor-pointer font-medium text-slate-700 hover:text-slate-900 mb-4">
            🔧 OLX Setup & Testing (Click to expand)
          </summary>
          <div className="space-y-8 pl-4">
            <OlxPostingToggle />
            <OlxSetupGuide />
            <OlxSessionManager />
            <TestingDashboard />
          </div>
        </details>

        {/* Dashboard Section */}
        <section id="dashboard-section" className="mb-12">
          <ListingsDashboard />
        </section>
      </main>

      {/* Mobile Navigation (Bottom) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-4 py-2 safe-area-pb">
        <div className="flex justify-around">
          <button className="flex flex-col items-center space-y-1 text-purple-600">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
            <span className="text-xs font-medium">Upload</span>
          </button>
          <button className="flex flex-col items-center space-y-1 text-slate-500">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
            </svg>
            <span className="text-xs">Listings</span>
          </button>
          <button className="flex flex-col items-center space-y-1 text-slate-500">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
            <span className="text-xs">Analytics</span>
          </button>
          <button className="flex flex-col items-center space-y-1 text-slate-500">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
            </svg>
            <span className="text-xs">Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
