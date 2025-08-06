import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import Navigation from '@/components/Navigation';
import ImageAutoListingFixed from '@/components/ImageAutoListingFixed';
import StatsOverview from '@/components/StatsOverview';
import ListingsDashboard from '@/components/ListingsDashboard';
import { ImageEnhancer } from '@/components/ImageEnhancer';
import Messages from '@/pages/Messages';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Upload, Zap, MessageCircle, BarChart3, Settings } from 'lucide-react';

export default function Home() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('create');

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/auth/google";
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
      <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Main Tab Navigation */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-8">
            <TabsTrigger value="create" data-testid="tab-create" className="flex items-center gap-2">
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">Create Listings</span>
            </TabsTrigger>
            <TabsTrigger value="enhance" data-testid="tab-enhance" className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              <span className="hidden sm:inline">Enhance Images</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" data-testid="tab-analytics" className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Analytics</span>
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages" className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Messages</span>
            </TabsTrigger>
            <TabsTrigger value="manage" data-testid="tab-manage" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Manage</span>
            </TabsTrigger>
          </TabsList>

          {/* Create Listings Tab */}
          <TabsContent value="create" className="space-y-8">
            <section id="upload-section">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-slate-900 mb-4">
                  Turn Your Photos Into Profitable Listings
                </h1>
                <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                  Upload a product photo and we'll automatically post your optimized listing 
                  to OLX, Quikr, and Facebook Marketplace within minutes.
                </p>
              </div>
              
              <ImageAutoListingFixed />
            </section>
          </TabsContent>

          {/* Enhance Images Tab */}
          <TabsContent value="enhance">
            <ImageEnhancer />
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-8">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-slate-900 mb-4">
                Analytics & Performance
              </h1>
              <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                Track your listing performance and marketplace success
              </p>
            </div>
            
            {/* Stats Overview */}
            <StatsOverview />
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages">
            <Messages />
          </TabsContent>

          {/* Manage Listings Tab */}
          <TabsContent value="manage" className="space-y-8">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-slate-900 mb-4">
                Manage Your Listings
              </h1>
              <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                View, edit, and manage all your marketplace listings
              </p>
            </div>
            
            {/* Dashboard Section */}
            <section id="dashboard-section">
              <ListingsDashboard />
            </section>
          </TabsContent>
        </Tabs>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-2 py-2 safe-area-pb">
        <div className="flex justify-around">
          <Button
            variant={activeTab === 'create' ? 'default' : 'ghost'}
            size="sm"
            className="flex flex-col items-center space-y-1 h-auto py-2 px-3"
            onClick={() => setActiveTab('create')}
            data-testid="mobile-nav-create"
          >
            <Upload className="w-4 h-4" />
            <span className="text-xs font-medium">Create</span>
          </Button>
          <Button
            variant={activeTab === 'enhance' ? 'default' : 'ghost'}
            size="sm"
            className="flex flex-col items-center space-y-1 h-auto py-2 px-3"
            onClick={() => setActiveTab('enhance')}
            data-testid="mobile-nav-enhance"
          >
            <Zap className="w-4 h-4" />
            <span className="text-xs font-medium">Enhance</span>
          </Button>
          <Button
            variant={activeTab === 'analytics' ? 'default' : 'ghost'}
            size="sm"
            className="flex flex-col items-center space-y-1 h-auto py-2 px-3"
            onClick={() => setActiveTab('analytics')}
            data-testid="mobile-nav-analytics"
          >
            <BarChart3 className="w-4 h-4" />
            <span className="text-xs font-medium">Stats</span>
          </Button>
          <Button
            variant={activeTab === 'messages' ? 'default' : 'ghost'}
            size="sm"
            className="flex flex-col items-center space-y-1 h-auto py-2 px-3"
            onClick={() => setActiveTab('messages')}
            data-testid="mobile-nav-messages"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="text-xs font-medium">Messages</span>
          </Button>
          <Button
            variant={activeTab === 'manage' ? 'default' : 'ghost'}
            size="sm"
            className="flex flex-col items-center space-y-1 h-auto py-2 px-3"
            onClick={() => setActiveTab('manage')}
            data-testid="mobile-nav-manage"
          >
            <Settings className="w-4 h-4" />
            <span className="text-xs font-medium">Manage</span>
          </Button>
        </div>
      </nav>
    </div>
  );
}