import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, LogOut, MessageCircle } from "lucide-react";

interface NavigationProps {
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}

export default function Navigation({ activeTab, setActiveTab }: NavigationProps) {
  const { user, isAuthenticated } = useAuth();

  const { data: unreadCount } = useQuery<{ count: number }>({
    queryKey: ['/api/messages/unread-count'],
    enabled: isAuthenticated,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const handleLogout = () => {
    window.location.href = "/api/auth/logout";
  };

  const handleTabClick = (tab: string) => {
    if (setActiveTab) {
      setActiveTab(tab);
    }
  };

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-pink-500 rounded-lg flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-xl font-bold text-slate-900">FlipBot</span>
            </div>
            <div className="hidden md:flex items-center space-x-6 ml-8">
              <Button
                variant="ghost"
                onClick={() => handleTabClick('create')}
                className={`text-slate-700 hover:text-purple-600 transition-colors font-medium ${
                  activeTab === 'create' ? 'text-purple-600' : ''
                }`}
                data-testid="nav-create"
              >
                Create Listings
              </Button>
              <Button
                variant="ghost"
                onClick={() => handleTabClick('enhance')}
                className={`text-slate-700 hover:text-purple-600 transition-colors font-medium flex items-center gap-1 ${
                  activeTab === 'enhance' ? 'text-purple-600' : ''
                }`}
                data-testid="nav-enhance"
              >
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">AI</span>
                Enhance Images
              </Button>
              <Button
                variant="ghost"
                onClick={() => handleTabClick('messages')}
                className={`text-slate-700 hover:text-purple-600 transition-colors font-medium flex items-center gap-2 ${
                  activeTab === 'messages' ? 'text-purple-600' : ''
                }`}
                data-testid="nav-messages"
              >
                <MessageCircle className="w-4 h-4" />
                Messages
                {unreadCount && unreadCount.count > 0 && (
                  <Badge variant="destructive" className="px-1.5 py-0 text-xs h-5 min-w-5 rounded-full">
                    {unreadCount.count}
                  </Badge>
                )}
              </Button>
              <Button
                variant="ghost"
                onClick={() => handleTabClick('manage')}
                className={`text-slate-700 hover:text-purple-600 transition-colors font-medium ${
                  activeTab === 'manage' ? 'text-purple-600' : ''
                }`}
                data-testid="nav-manage"
              >
                Manage
              </Button>
              <Button
                variant="ghost"
                onClick={() => handleTabClick('analytics')}
                className={`text-slate-700 hover:text-purple-600 transition-colors font-medium ${
                  activeTab === 'analytics' ? 'text-purple-600' : ''
                }`}
                data-testid="nav-analytics"
              >
                Analytics
              </Button>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            {user && (
              <div className="flex items-center space-x-3">
                <span className="text-sm font-medium text-slate-700">
                  {(user as any)?.firstName || (user as any)?.email || 'User'}
                </span>
                {(user as any)?.profileImageUrl && (
                  <img 
                    src={(user as any).profileImageUrl} 
                    alt="User avatar" 
                    className="w-8 h-8 rounded-full object-cover border border-slate-200" 
                  />
                )}
              </div>
            )}
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleLogout}
              className="text-slate-500 hover:text-slate-700"
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}