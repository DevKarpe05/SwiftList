import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Eye, ExternalLink, User, DollarSign, Tag, Clock, Image as ImageIcon } from "lucide-react";
import { format } from "date-fns";

type CreationLog = {
  id: string;
  listingId: string | null;
  userId: string;
  originalImageUrl: string;
  userSelectedTitle: string | null;
  userModifiedDescription: string | null;
  userSelectedPrice: string | null;
  userSelectedCategory: string | null;
  aiDetectedProduct: string | null;
  aiGeneratedTitles: string[] | null;
  aiGeneratedDescription: string | null;
  aiSuggestedPrices: {
    quickPrice?: number;
    medianPrice?: number;
    maxPrice?: number;
  } | null;
  aiDetectedCategory: string | null;
  aiDetectedBrand: string | null;
  aiDetectedModel: string | null;
  aiConfidenceScore: string | null;
  sessionData: any | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
};

export default function AdminPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isAdmin = (user as any)?.isAdmin;

  const { data: creationLogs, isLoading: logsLoading } = useQuery({
    queryKey: ['/api/admin/creation-logs'],
    enabled: isAuthenticated,
  });

  if (isLoading || logsLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-pink-500 rounded-lg flex items-center justify-center mx-auto mb-4 animate-pulse">
            <span className="text-white font-bold">A</span>
          </div>
          <p className="text-slate-600">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Admin Access Required</h1>
          <p className="text-slate-600">
            {!isAuthenticated 
              ? "Please log in with admin credentials to access this dashboard."
              : "You do not have admin privileges to access this dashboard."
            }
          </p>
          <Button 
            className="mt-4"
            onClick={() => window.location.href = "/admin-login"}
          >
            Admin Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            Admin Dashboard
          </h1>
          <p className="text-lg text-slate-600">
            Review all listing creation inputs and AI outputs for manual posting
          </p>
        </div>

        <div className="mb-6">
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="text-sm">
              Total Entries: {creationLogs?.length || 0}
            </Badge>
            <Badge variant="outline" className="text-sm">
              Current User: {user?.email}
            </Badge>
          </div>
        </div>

        {!creationLogs || creationLogs.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Eye className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-medium text-slate-900 mb-2">No listing data yet</h3>
              <p className="text-slate-600">
                Listing creation data will appear here as users create listings.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {creationLogs.map((log: CreationLog) => (
              <Card key={log.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg font-medium text-slate-900">
                        {log.userSelectedTitle || log.aiDetectedProduct || "Untitled Listing"}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-1">
                        <User className="w-4 h-4" />
                        {log.user.firstName} {log.user.lastName} ({log.user.email})
                        <Separator orientation="vertical" className="h-4" />
                        <Clock className="w-4 h-4" />
                        {format(new Date(log.createdAt), "MMM d, yyyy 'at' h:mm a")}
                      </CardDescription>
                    </div>
                    {log.listingId && (
                      <Badge variant="secondary">
                        ID: {log.listingId.slice(-8)}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-6">
                  {/* Image Section */}
                  <div>
                    <h4 className="font-medium text-slate-900 mb-2 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4" />
                      Original Image
                    </h4>
                    <div className="w-32 h-32 bg-slate-100 rounded-lg overflow-hidden">
                      <img 
                        src={log.originalImageUrl} 
                        alt="Product" 
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* User Inputs vs AI Outputs */}
                  <div className="grid md:grid-cols-2 gap-6">
                    {/* User Inputs */}
                    <div>
                      <h4 className="font-medium text-slate-900 mb-3 text-green-700">User Final Choices</h4>
                      <div className="space-y-3 text-sm">
                        <div>
                          <span className="font-medium text-slate-700">Title:</span>
                          <p className="text-slate-600 mt-1">{log.userSelectedTitle || "Not specified"}</p>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Description:</span>
                          <p className="text-slate-600 mt-1 line-clamp-3">
                            {log.userModifiedDescription || "Not specified"}
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div>
                            <span className="font-medium text-slate-700">Price:</span>
                            <p className="text-slate-600">₹{log.userSelectedPrice || "Not set"}</p>
                          </div>
                          <div>
                            <span className="font-medium text-slate-700">Category:</span>
                            <p className="text-slate-600">{log.userSelectedCategory || "Not set"}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* AI Generated */}
                    <div>
                      <h4 className="font-medium text-slate-900 mb-3 text-blue-700">AI Generated Suggestions</h4>
                      <div className="space-y-3 text-sm">
                        <div>
                          <span className="font-medium text-slate-700">Detected Product:</span>
                          <p className="text-slate-600 mt-1">{log.aiDetectedProduct || "Not detected"}</p>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Generated Titles:</span>
                          <div className="mt-1 space-y-1">
                            {log.aiGeneratedTitles ? (
                              log.aiGeneratedTitles.slice(0, 3).map((title, idx) => (
                                <p key={idx} className="text-slate-600 text-xs bg-slate-50 px-2 py-1 rounded">
                                  {title}
                                </p>
                              ))
                            ) : (
                              <p className="text-slate-600">None generated</p>
                            )}
                          </div>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Suggested Prices:</span>
                          <div className="flex gap-2 mt-1">
                            {log.aiSuggestedPrices?.quickPrice && (
                              <Badge variant="outline" className="text-xs">
                                Quick: ₹{log.aiSuggestedPrices.quickPrice}
                              </Badge>
                            )}
                            {log.aiSuggestedPrices?.medianPrice && (
                              <Badge variant="outline" className="text-xs">
                                Market: ₹{log.aiSuggestedPrices.medianPrice}
                              </Badge>
                            )}
                            {log.aiSuggestedPrices?.maxPrice && (
                              <Badge variant="outline" className="text-xs">
                                Max: ₹{log.aiSuggestedPrices.maxPrice}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-4">
                          <div>
                            <span className="font-medium text-slate-700">Brand:</span>
                            <p className="text-slate-600">{log.aiDetectedBrand || "Unknown"}</p>
                          </div>
                          <div>
                            <span className="font-medium text-slate-700">Model:</span>
                            <p className="text-slate-600">{log.aiDetectedModel || "Unknown"}</p>
                          </div>
                        </div>
                        {log.aiConfidenceScore && (
                          <div>
                            <span className="font-medium text-slate-700">AI Confidence:</span>
                            <p className="text-slate-600">{log.aiConfidenceScore}/100</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Manual Posting Action */}
                  <div className="pt-4 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-slate-600">
                        Ready for manual posting to OLX, Quikr, Facebook Marketplace
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="w-4 h-4 mr-1" />
                          Copy Details
                        </Button>
                        {log.listingId && (
                          <Button size="sm" variant="default">
                            Mark as Posted
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}