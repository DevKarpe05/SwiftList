import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  MessageCircle, 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  User, 
  ExternalLink,
  DollarSign,
  Tag,
  Image as ImageIcon,
  Send,
  Eye,
  Settings,
  ChevronDown,
  CircleCheck,
  CircleX,
  RotateCcw,
  UserCheck
} from 'lucide-react';
import { format } from 'date-fns';
import { apiRequest } from '@/lib/queryClient';
import Navigation from '@/components/Navigation';

interface Listing {
  id: string;
  userId: string;
  title: string;
  description: string;
  price: string;
  imageUrl: string;
  category: string | null;
  condition: string | null;
  brand: string | null;
  model: string | null;
  olxStatus: string;
  quikrStatus: string;
  facebookStatus: string;
  olxUrl: string | null;
  quikrUrl: string | null;
  facebookUrl: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
}

interface Message {
  id: string;
  fromUserId: string;
  toUserId: string;
  subject: string | null;
  message: string;
  listingId: string | null;
  messageType: string;
  isSystemMessage: boolean;
  isRead: boolean;
  createdAt: string;
  sender?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
  recipient?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
  listing?: {
    id: string;
    title: string;
  };
}

const messageSchema = z.object({
  toUserId: z.string().min(1, 'Please select a user'),
  subject: z.string().min(1, 'Subject is required'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
  listingId: z.string().optional(),
  messageType: z.enum(['general', 'sale_success', 'info_request']),
});

type MessageFormData = z.infer<typeof messageSchema>;

export default function AdminDashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = (user as any)?.isAdmin;
  
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');

  const form = useForm<MessageFormData>({
    resolver: zodResolver(messageSchema),
    defaultValues: {
      subject: '',
      message: '',
      messageType: 'general',
    },
  });

  // Fetch all listings for admin
  const { data: listings = [], isLoading: listingsLoading } = useQuery<Listing[]>({
    queryKey: ['/api/admin/listings'],
    enabled: isAuthenticated && isAdmin,
  });

  // Fetch all users for messaging dropdown
  const { data: users = [], isLoading: usersLoading } = useQuery<{id: string, email: string, firstName: string | null, lastName: string | null}[]>({
    queryKey: ['/api/admin/users'],
    enabled: isAuthenticated && isAdmin,
  });

  // Enhanced admin status update mutation (can overwrite existing statuses)
  const enhancedStatusUpdateMutation = useMutation({
    mutationFn: async ({ listingId, platform, status, postingUrl, failureReason }: {
      listingId: string;
      platform: string;
      status: 'posted' | 'failed' | 'pending' | 'pending_human';
      postingUrl?: string;
      failureReason?: string;
    }) => {
      return apiRequest('PUT', `/api/admin/listings/${listingId}/status`, {
        platform,
        status,
        postingUrl,
        failureReason
      });
    },
    onSuccess: () => {
      // Invalidate both admin and user listings to update all views
      queryClient.invalidateQueries({ queryKey: ['/api/admin/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
      toast({
        title: "Success",
        description: "Status updated and user has been notified",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error", 
        description: error.message || "Failed to update status",
        variant: "destructive",
      });
    },
  });

  // Legacy update marketplace posting status mutation (for backward compatibility)
  const updatePostingMutation = useMutation({
    mutationFn: async ({ listingId, marketplace, status, postingUrl, failureReason }: {
      listingId: string;
      marketplace: string;
      status: 'posted' | 'failed' | 'pending';
      postingUrl?: string;
      failureReason?: string;
    }) => {
      return apiRequest('POST', `/api/admin/marketplace-postings/${listingId}/${marketplace}/${status}`, {
        postingUrl,
        failureReason
      });
    },
    onSuccess: () => {
      // Invalidate both admin and user listings to update all views
      queryClient.invalidateQueries({ queryKey: ['/api/admin/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
      toast({
        title: "Success",
        description: "Marketplace posting status updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update posting status",
        variant: "destructive",
      });
    },
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (data: MessageFormData) => {
      return apiRequest('POST', '/api/admin/messages', {
        ...data,
        recipientId: selectedUserId,
      });
    },
    onSuccess: () => {
      form.reset();
      setMessageDialogOpen(false);
      toast({
        title: "Success",
        description: "Message sent successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send message",
        variant: "destructive",
      });
    },
  });

  // Enhanced status update handler that can handle any status change
  const handleEnhancedStatusUpdate = (listingId: string, platform: string, status: 'posted' | 'failed' | 'pending' | 'pending_human') => {
    let postingUrl: string | undefined;
    let failureReason: string | undefined;

    if (status === 'posted') {
      const urlInput = prompt(`Enter the ${platform.toUpperCase()} posting URL:`);
      if (!urlInput) {
        toast({
          title: "URL Required",
          description: "Please provide a posting URL to mark as posted",
          variant: "destructive",
        });
        return;
      }
      postingUrl = urlInput;
    } else if (status === 'failed') {
      failureReason = prompt('Enter failure reason (this will be sent to the user):') || 'Technical issue encountered during posting process.';
    }

    enhancedStatusUpdateMutation.mutate({
      listingId,
      platform,
      status,
      postingUrl,
      failureReason,
    });
  };

  // Legacy function for backward compatibility
  const handleUpdatePosting = (listingId: string, marketplace: string, status: 'posted' | 'failed' | 'pending') => {
    const postingUrl = status === 'posted' ? prompt(`Enter the ${marketplace.toUpperCase()} posting URL:`) || undefined : undefined;
    const failureReason = status === 'failed' ? prompt('Enter failure reason (optional):') || undefined : undefined;
    
    updatePostingMutation.mutate({
      listingId,
      marketplace,
      status,
      postingUrl,
      failureReason,
    });
  };

  const onSubmitMessage = (data: MessageFormData) => {
    sendMessageMutation.mutate(data);
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'posted': return 'default';
      case 'failed': return 'destructive';
      case 'pending': return 'secondary';
      case 'pending_human': return 'outline';
      default: return 'secondary';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'posted': return <CheckCircle className="w-4 h-4" />;
      case 'failed': return <AlertTriangle className="w-4 h-4" />;
      case 'pending': return <Clock className="w-4 h-4" />;
      case 'pending_human': return <User className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-pink-500 rounded-lg flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Settings className="w-4 h-4 text-white" />
          </div>
          <p className="text-slate-600">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navigation />
        <div className="flex items-center justify-center pt-20">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Admin Access Required</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {!isAuthenticated 
                  ? "Please log in with admin credentials to access this dashboard."
                  : "You do not have admin privileges to access this dashboard."
                }
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const pendingListings = listings.filter(l => 
    l.olxStatus === 'pending' || l.quikrStatus === 'pending' || l.facebookStatus === 'pending'
  );

  const totalListings = listings.length;
  const totalUsers = users.length;
  const pendingCount = pendingListings.length;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navigation />
      
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-slate-600">Manage marketplace postings and communicate with users</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Listings</p>
                  <p className="text-2xl font-bold">{totalListings}</p>
                </div>
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Pending Review</p>
                  <p className="text-2xl font-bold">{pendingCount}</p>
                </div>
                <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Clock className="w-4 h-4 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                  <p className="text-2xl font-bold">{totalUsers}</p>
                </div>
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <User className="w-4 h-4 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Messages</p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => setMessageDialogOpen(true)}
                      className="text-sm"
                    >
                      Send Message
                    </Button>
                  </div>
                </div>
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <MessageCircle className="w-4 h-4 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="listings" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="listings">Marketplace Management</TabsTrigger>
            <TabsTrigger value="pending">Pending Review ({pendingCount})</TabsTrigger>
          </TabsList>

          <TabsContent value="listings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>All Listings</CardTitle>
                <CardDescription>
                  Manage marketplace posting status for all user listings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px]">
                  <div className="space-y-4">
                    {listingsLoading ? (
                      <div className="text-center py-8">Loading listings...</div>
                    ) : listings.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        No listings found
                      </div>
                    ) : (
                      listings.map((listing) => (
                        <Card key={listing.id} className="p-4">
                          <div className="flex gap-4">
                            <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                              {listing.imageUrl ? (
                                <img 
                                  src={listing.imageUrl} 
                                  alt={listing.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-8 h-8 text-gray-400" />
                              )}
                            </div>
                            
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="font-semibold text-lg">{listing.title}</h3>
                                  <p className="text-muted-foreground text-sm mb-2">
                                    {listing.user.firstName || listing.user.email} • {format(new Date(listing.createdAt), 'MMM d, yyyy')}
                                  </p>
                                  <div className="flex items-center gap-2 mb-3">
                                    <Badge variant="outline" className="text-xs">
                                      <DollarSign className="w-3 h-3 mr-1" />
                                      ₹{listing.price}
                                    </Badge>
                                    {listing.category && (
                                      <Badge variant="outline" className="text-xs">
                                        <Tag className="w-3 h-3 mr-1" />
                                        {listing.category}
                                      </Badge>
                                    )}
                                    {listing.condition && (
                                      <Badge variant="outline" className="text-xs">
                                        {listing.condition}
                                      </Badge>
                                    )}
                                  </div>
                                  
                                  <div className="grid grid-cols-3 gap-4">
                                    {/* OLX Status */}
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2">
                                        <Badge variant={getStatusBadgeVariant(listing.olxStatus)} className="text-xs">
                                          {getStatusIcon(listing.olxStatus)}
                                          OLX: {listing.olxStatus}
                                        </Badge>
                                        {listing.olxUrl && (
                                          <Button size="sm" variant="ghost" asChild>
                                            <a href={listing.olxUrl} target="_blank" rel="noopener noreferrer">
                                              <ExternalLink className="w-3 h-3" />
                                            </a>
                                          </Button>
                                        )}
                                      </div>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button 
                                            size="sm" 
                                            variant="outline" 
                                            className="text-xs h-7 w-full"
                                            disabled={enhancedStatusUpdateMutation.isPending}
                                          >
                                            Update Status
                                            <ChevronDown className="w-3 h-3 ml-1" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="w-40">
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'olx', 'posted')}
                                            className="text-xs"
                                          >
                                            <CircleCheck className="w-3 h-3 mr-2 text-green-600" />
                                            Mark Posted
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'olx', 'failed')}
                                            className="text-xs"
                                          >
                                            <CircleX className="w-3 h-3 mr-2 text-red-600" />
                                            Mark Failed
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'olx', 'pending')}
                                            className="text-xs"
                                          >
                                            <RotateCcw className="w-3 h-3 mr-2 text-blue-600" />
                                            Reset Pending
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'olx', 'pending_human')}
                                            className="text-xs"
                                          >
                                            <UserCheck className="w-3 h-3 mr-2 text-orange-600" />
                                            Manual Review
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>

                                    {/* Quikr Status */}
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2">
                                        <Badge variant={getStatusBadgeVariant(listing.quikrStatus)} className="text-xs">
                                          {getStatusIcon(listing.quikrStatus)}
                                          Quikr: {listing.quikrStatus}
                                        </Badge>
                                        {listing.quikrUrl && (
                                          <Button size="sm" variant="ghost" asChild>
                                            <a href={listing.quikrUrl} target="_blank" rel="noopener noreferrer">
                                              <ExternalLink className="w-3 h-3" />
                                            </a>
                                          </Button>
                                        )}
                                      </div>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button 
                                            size="sm" 
                                            variant="outline" 
                                            className="text-xs h-7 w-full"
                                            disabled={enhancedStatusUpdateMutation.isPending}
                                          >
                                            Update Status
                                            <ChevronDown className="w-3 h-3 ml-1" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="w-40">
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'quikr', 'posted')}
                                            className="text-xs"
                                          >
                                            <CircleCheck className="w-3 h-3 mr-2 text-green-600" />
                                            Mark Posted
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'quikr', 'failed')}
                                            className="text-xs"
                                          >
                                            <CircleX className="w-3 h-3 mr-2 text-red-600" />
                                            Mark Failed
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'quikr', 'pending')}
                                            className="text-xs"
                                          >
                                            <RotateCcw className="w-3 h-3 mr-2 text-blue-600" />
                                            Reset Pending
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'quikr', 'pending_human')}
                                            className="text-xs"
                                          >
                                            <UserCheck className="w-3 h-3 mr-2 text-orange-600" />
                                            Manual Review
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>

                                    {/* Facebook Status */}
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2">
                                        <Badge variant={getStatusBadgeVariant(listing.facebookStatus)} className="text-xs">
                                          {getStatusIcon(listing.facebookStatus)}
                                          Facebook: {listing.facebookStatus}
                                        </Badge>
                                        {listing.facebookUrl && (
                                          <Button size="sm" variant="ghost" asChild>
                                            <a href={listing.facebookUrl} target="_blank" rel="noopener noreferrer">
                                              <ExternalLink className="w-3 h-3" />
                                            </a>
                                          </Button>
                                        )}
                                      </div>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button 
                                            size="sm" 
                                            variant="outline" 
                                            className="text-xs h-7 w-full"
                                            disabled={enhancedStatusUpdateMutation.isPending}
                                          >
                                            Update Status
                                            <ChevronDown className="w-3 h-3 ml-1" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="w-40">
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'facebook', 'posted')}
                                            className="text-xs"
                                          >
                                            <CircleCheck className="w-3 h-3 mr-2 text-green-600" />
                                            Mark Posted
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'facebook', 'failed')}
                                            className="text-xs"
                                          >
                                            <CircleX className="w-3 h-3 mr-2 text-red-600" />
                                            Mark Failed
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'facebook', 'pending')}
                                            className="text-xs"
                                          >
                                            <RotateCcw className="w-3 h-3 mr-2 text-blue-600" />
                                            Reset Pending
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => handleEnhancedStatusUpdate(listing.id, 'facebook', 'pending_human')}
                                            className="text-xs"
                                          >
                                            <UserCheck className="w-3 h-3 mr-2 text-orange-600" />
                                            Manual Review
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-col gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedUserId(listing.userId);
                                      form.setValue('toUserId', listing.userId);
                                      form.setValue('listingId', listing.id);
                                      form.setValue('subject', `Update on your listing: ${listing.title}`);
                                      setMessageDialogOpen(true);
                                    }}
                                  >
                                    <MessageCircle className="w-4 h-4 mr-2" />
                                    Message User
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Review</CardTitle>
                <CardDescription>
                  Listings that require admin attention for marketplace posting
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px]">
                  <div className="space-y-4">
                    {pendingListings.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>All listings have been processed</p>
                        <p className="text-sm">Great job! No pending marketplace posts require your attention.</p>
                      </div>
                    ) : (
                      pendingListings.map((listing) => (
                        <Card key={listing.id} className="p-4 border-l-4 border-l-yellow-500">
                          <div className="flex gap-4">
                            <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                              {listing.imageUrl ? (
                                <img 
                                  src={listing.imageUrl} 
                                  alt={listing.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-8 h-8 text-gray-400" />
                              )}
                            </div>
                            
                            <div className="flex-1">
                              <h3 className="font-semibold text-lg mb-1">{listing.title}</h3>
                              <p className="text-muted-foreground text-sm mb-2">
                                {listing.user.firstName || listing.user.email} • {format(new Date(listing.createdAt), 'PPP')}
                              </p>
                              <p className="text-sm text-gray-600 mb-3 line-clamp-2">{listing.description}</p>
                              
                              <div className="flex flex-wrap gap-2 mb-4">
                                <Badge variant="outline">₹{listing.price}</Badge>
                                {listing.category && <Badge variant="outline">{listing.category}</Badge>}
                                {listing.condition && <Badge variant="outline">{listing.condition}</Badge>}
                              </div>

                              <div className="flex items-center gap-3">
                                {/* Quick action for pending platforms */}
                                <div className="flex gap-2">
                                  {listing.olxStatus === 'pending' && (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button size="sm" variant="default" className="text-xs">
                                          OLX Actions
                                          <ChevronDown className="w-3 h-3 ml-1" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="start" className="w-40">
                                        <DropdownMenuItem
                                          onClick={() => handleEnhancedStatusUpdate(listing.id, 'olx', 'posted')}
                                          className="text-xs"
                                        >
                                          <CircleCheck className="w-3 h-3 mr-2 text-green-600" />
                                          Mark Posted
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => handleEnhancedStatusUpdate(listing.id, 'olx', 'failed')}
                                          className="text-xs"
                                        >
                                          <CircleX className="w-3 h-3 mr-2 text-red-600" />
                                          Mark Failed
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  )}
                                  
                                  {listing.quikrStatus === 'pending' && (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button size="sm" variant="default" className="text-xs">
                                          Quikr Actions
                                          <ChevronDown className="w-3 h-3 ml-1" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="start" className="w-40">
                                        <DropdownMenuItem
                                          onClick={() => handleEnhancedStatusUpdate(listing.id, 'quikr', 'posted')}
                                          className="text-xs"
                                        >
                                          <CircleCheck className="w-3 h-3 mr-2 text-green-600" />
                                          Mark Posted
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => handleEnhancedStatusUpdate(listing.id, 'quikr', 'failed')}
                                          className="text-xs"
                                        >
                                          <CircleX className="w-3 h-3 mr-2 text-red-600" />
                                          Mark Failed
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  )}
                                  
                                  {listing.facebookStatus === 'pending' && (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button size="sm" variant="default" className="text-xs">
                                          Facebook Actions
                                          <ChevronDown className="w-3 h-3 ml-1" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="start" className="w-40">
                                        <DropdownMenuItem
                                          onClick={() => handleEnhancedStatusUpdate(listing.id, 'facebook', 'posted')}
                                          className="text-xs"
                                        >
                                          <CircleCheck className="w-3 h-3 mr-2 text-green-600" />
                                          Mark Posted
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => handleEnhancedStatusUpdate(listing.id, 'facebook', 'failed')}
                                          className="text-xs"
                                        >
                                          <CircleX className="w-3 h-3 mr-2 text-red-600" />
                                          Mark Failed
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  )}
                                </div>
                                
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-xs"
                                  onClick={() => {
                                    setSelectedUserId(listing.userId);
                                    form.setValue('toUserId', listing.userId);
                                    form.setValue('listingId', listing.id);
                                    form.setValue('subject', `We need more details for your listing: ${listing.title}`);
                                    form.setValue('messageType', 'info_request');
                                    setMessageDialogOpen(true);
                                  }}
                                >
                                  <MessageCircle className="w-3 h-3 mr-1" />
                                  Request Info
                                </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Message Dialog */}
      <Dialog open={messageDialogOpen} onOpenChange={setMessageDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Send Message to User</DialogTitle>
            <DialogDescription>
              Send a message to communicate about listing status or request additional information
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitMessage)} className="space-y-4">
              <FormField
                control={form.control}
                name="toUserId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Recipient</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a user..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {users.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.firstName ? `${user.firstName} (${user.email})` : user.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="messageType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="general">General Message</SelectItem>
                        <SelectItem value="sale_success">Sale Success Notification</SelectItem>
                        <SelectItem value="info_request">Information Request</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subject</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter message subject..." />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field} 
                        placeholder="Enter your message..."
                        rows={4}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setMessageDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={sendMessageMutation.isPending}>
                  {sendMessageMutation.isPending ? (
                    <>Sending...</>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Send Message
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}