import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Plus, ExternalLink, Edit, Trash2, RotateCcw, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import type { ListingWithSuggestions } from "@shared/schema";

export default function ListingsDashboard() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const { data: allListings, isLoading } = useQuery<ListingWithSuggestions[]>({
    queryKey: ['/api/listings'],
    retry: false,
  });

  // Filter out sold listings for user dashboard
  const listings = allListings?.filter(listing => !listing.isSold) || [];

  const retryMutation = useMutation({
    mutationFn: async ({ listingId, platform }: { listingId: string; platform: string }) => {
      const response = await apiRequest('POST', `/api/listings/retry`, { listingId, platform });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Reposting initiated",
        description: "We're automatically reposting your listing to the platform.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Retry failed",
        description: error instanceof Error ? error.message : "Failed to retry posting",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (listingId: string) => {
      const response = await apiRequest('DELETE', `/api/listings/${listingId}`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Listing deleted",
        description: "Your listing has been deleted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete listing",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'posted':
        return (
          <Badge className="status-posted">
            <span className="w-2 h-2 bg-current rounded-full mr-1"></span>
            Live
          </Badge>
        );
      case 'failed':
        return (
          <Badge className="status-failed">
            <span className="w-2 h-2 bg-current rounded-full mr-1"></span>
            Issue
          </Badge>
        );
      case 'pending_human':
        return (
          <Badge className="status-pending">
            <span className="w-2 h-2 bg-current rounded-full mr-1"></span>
            Processing
          </Badge>
        );
      default:
        return (
          <Badge className="status-pending">
            <span className="w-2 h-2 bg-current rounded-full mr-1"></span>
            Queued
          </Badge>
        );
    }
  };

  const filteredListings = listings?.filter(listing => {
    if (statusFilter === "all") return true;
    return listing.olxStatus === statusFilter || listing.quikrStatus === statusFilter || listing.facebookStatus === statusFilter;
  });

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) {
      return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    } else if (diffHours > 0) {
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else {
      return 'Just now';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-purple-600" />
          <p className="text-slate-600">Loading your listings...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-900">Your Listings</h2>
        <div className="flex items-center space-x-3">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="posted">Posted</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
          <Button className="flipbot-gradient">
            <Plus className="w-4 h-4 mr-2" />
            New Listing
          </Button>
        </div>
      </div>

      <Card>
        {!filteredListings || filteredListings.length === 0 ? (
          <CardContent className="p-12 text-center">
            <div className="mx-auto w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Plus className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-2">
              {statusFilter === "all" ? "No listings yet" : `No ${statusFilter} listings`}
            </h3>
            <p className="text-slate-500 mb-4">
              Upload your first product photo and we'll automatically post it to all major marketplaces.
            </p>
            <Button className="flipbot-gradient">
              <Plus className="w-4 h-4 mr-2" />
              Create First Listing
            </Button>
          </CardContent>
        ) : (
          <div className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3 px-6 text-sm font-medium text-slate-700">Product</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-slate-700">Price</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-slate-700">OLX</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-slate-700">Quikr</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-slate-700">Facebook</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-slate-700">Created</th>
                    <th className="text-right py-3 px-6 text-sm font-medium text-slate-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredListings.map((listing) => (
                    <tr key={listing.id} className="hover:bg-slate-50">
                      <td className="py-4 px-6">
                        <div className="flex items-center space-x-3">
                          <img 
                            src={listing.imageUrl} 
                            alt={listing.title} 
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200"
                          />
                          <div>
                            <div className="font-medium text-slate-900 max-w-48 truncate">
                              {listing.title}
                            </div>
                            <div className="text-sm text-slate-500">
                              {listing.category || 'Uncategorized'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-slate-900">
                            ₹{parseFloat(listing.price).toLocaleString()}
                          </span>
                          {listing.isVerified && (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                              <Sparkles className="w-3 h-3 mr-1" />
                              Verified
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(listing.olxStatus || 'pending')}
                          {listing.olxStatus === 'posted' && listing.olxUrl && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-xs"
                              onClick={() => listing.olxUrl && window.open(listing.olxUrl, '_blank')}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(listing.quikrStatus || 'pending')}
                          {listing.quikrStatus === 'posted' && listing.quikrUrl && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-xs"
                              onClick={() => listing.quikrUrl && window.open(listing.quikrUrl, '_blank')}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(listing.facebookStatus || 'pending')}
                          {listing.facebookStatus === 'posted' && listing.facebookUrl && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-xs"
                              onClick={() => listing.facebookUrl && window.open(listing.facebookUrl, '_blank')}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-slate-500">
                        {formatRelativeTime(typeof listing.createdAt === 'string' ? listing.createdAt : new Date(listing.createdAt || Date.now()).toISOString())}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          {listing.olxStatus === 'failed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => retryMutation.mutate({ listingId: listing.id, platform: 'olx' })}
                              disabled={retryMutation.isPending}
                              className="text-xs"
                            >
                              {retryMutation.isPending ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3 h-3 mr-1" />
                              )}
                              Retry OLX
                            </Button>
                          )}
                          {listing.quikrStatus === 'failed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => retryMutation.mutate({ listingId: listing.id, platform: 'quikr' })}
                              disabled={retryMutation.isPending}
                              className="text-xs"
                            >
                              {retryMutation.isPending ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3 h-3 mr-1" />
                              )}
                              Retry Quikr
                            </Button>
                          )}
                          {listing.facebookStatus === 'failed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => retryMutation.mutate({ listingId: listing.id, platform: 'facebook' })}
                              disabled={retryMutation.isPending}
                              className="text-xs"
                            >
                              {retryMutation.isPending ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3 h-3 mr-1" />
                              )}
                              Retry Facebook
                            </Button>
                          )}
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-slate-500 hover:text-slate-700"
                            onClick={() => navigate(`/edit-listing/${listing.id}`)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          {listing.olxUrl && (
                            <Button size="sm" variant="ghost" className="text-slate-500 hover:text-slate-700">
                              <ExternalLink className="w-4 h-4" />
                            </Button>
                          )}
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-red-500 hover:text-red-700"
                            onClick={() => deleteMutation.mutate(listing.id)}
                            disabled={deleteMutation.isPending}
                          >
                            {deleteMutation.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
