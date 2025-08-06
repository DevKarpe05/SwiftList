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

interface Sale {
  id: string;
  listingId: string;
  userId: string;
  saleAmount: string;
  marketplace: string | null;
  payoutStatus: 'pending' | 'paid';
  payoutMethod: string | null;
  payoutAmount: string | null;
  payoutDate: string | null;
  payoutNotes: string | null;
  saleDate: string;
  listing: {
    id: string;
    title: string;
    price: string;
    imageUrl: string;
  };
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    upiId: string | null;
    paypalEmail: string | null;
  };
  markedSoldByAdmin: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
  paidByAdmin?: {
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

const saleSchema = z.object({
  listingId: z.string().min(1, 'Listing ID is required'),
  saleAmount: z.string().min(1, 'Sale amount is required'),
  marketplace: z.string().optional(),
  payoutAmount: z.string().optional(),
});

const payoutSchema = z.object({
  payoutMethod: z.enum(['upi', 'paypal'], { required_error: 'Please select a payout method' }),
  payoutAmount: z.string().min(1, 'Payout amount is required'),
  payoutNotes: z.string().optional(),
});

type MessageFormData = z.infer<typeof messageSchema>;
type SaleFormData = z.infer<typeof saleSchema>;
type PayoutFormData = z.infer<typeof payoutSchema>;

export default function AdminDashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = (user as any)?.isAdmin;
  
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [markSaleDialogOpen, setMarkSaleDialogOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [payoutDialogOpen, setPayoutDialogOpen] = useState(false);

  const form = useForm<MessageFormData>({
    resolver: zodResolver(messageSchema),
    defaultValues: {
      subject: '',
      message: '',
      messageType: 'general',
    },
  });

  const saleForm = useForm<SaleFormData>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      saleAmount: '',
      marketplace: 'other',
      payoutAmount: '',
    },
  });

  const payoutForm = useForm<PayoutFormData>({
    resolver: zodResolver(payoutSchema),
    defaultValues: {
      payoutMethod: 'upi',
      payoutAmount: '',
      payoutNotes: '',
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

  // Fetch all sales for admin
  const { data: sales = [], isLoading: salesLoading } = useQuery<Sale[]>({
    queryKey: ['/api/admin/sales'],
    enabled: isAuthenticated && isAdmin,
  });

  // Fetch pending payouts for admin
  const { data: pendingPayouts = [], isLoading: payoutsLoading } = useQuery<Sale[]>({
    queryKey: ['/api/admin/pending-payouts'],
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

  // Mark sale mutation
  const markSaleMutation = useMutation({
    mutationFn: async (data: SaleFormData) => {
      return apiRequest('POST', '/api/admin/sales', data);
    },
    onSuccess: () => {
      saleForm.reset();
      setMarkSaleDialogOpen(false);
      setSelectedListing(null);
      queryClient.invalidateQueries({ queryKey: ['/api/admin/sales'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/pending-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/listings'] }); // Remove sold items from listings tab
      queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
      toast({
        title: "Success",
        description: "Sale recorded and user notified",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to record sale",
        variant: "destructive",
      });
    },
  });

  // Complete payout mutation
  const completePayoutMutation = useMutation({
    mutationFn: async (data: PayoutFormData & { saleId: string }) => {
      const { saleId, ...payoutData } = data;
      return apiRequest('PUT', `/api/admin/sales/${saleId}/payout`, payoutData);
    },
    onSuccess: () => {
      payoutForm.reset();
      setPayoutDialogOpen(false);
      setSelectedSale(null);
      queryClient.invalidateQueries({ queryKey: ['/api/admin/sales'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/pending-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
      toast({
        title: "Success",
        description: "Payout completed and user notified",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to complete payout",
        variant: "destructive",
      });
    },
  });

  // Undo Sale Mutation
  const undoSaleMutation = useMutation({
    mutationFn: async (saleId: string) => {
      return apiRequest('DELETE', `/api/admin/sales/${saleId}/undo`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/sales'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/pending-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
      toast({
        title: "Success",
        description: "Sale undone and listing restored successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to undo sale",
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

  // Handle mark as sold
  const handleMarkSold = (listing: Listing) => {
    setSelectedListing(listing);
    saleForm.setValue('listingId', listing.id);
    saleForm.setValue('saleAmount', listing.price);
    saleForm.setValue('payoutAmount', listing.price);
    setMarkSaleDialogOpen(true);
  };

  // Handle process payout
  const handleProcessPayout = (sale: Sale) => {
    setSelectedSale(sale);
    payoutForm.setValue('payoutAmount', sale.payoutAmount || sale.saleAmount);
    payoutForm.setValue('payoutMethod', sale.user.upiId ? 'upi' : 'paypal');
    setPayoutDialogOpen(true);
  };

  // Submit sale form
  const onSaleSubmit = (data: SaleFormData) => {
    markSaleMutation.mutate(data);
  };

  // Submit payout form
  const onPayoutSubmit = (data: PayoutFormData) => {
    if (!selectedSale) return;
    completePayoutMutation.mutate({ ...data, saleId: selectedSale.id });
  };

  // Handle undo sale with confirmation
  const handleUndoSale = (sale: Sale) => {
    const confirmed = window.confirm(
      `Are you sure you want to undo the sale for "${sale.listing.title}"?\n\n` +
      `This will:\n` +
      `- Delete the sale record\n` +
      `- Restore the listing to active status\n` +
      `- Send a notification to the user\n\n` +
      `This action cannot be reversed if payout has been processed.`
    );
    
    if (confirmed) {
      undoSaleMutation.mutate(sale.id);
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
  const totalSales = sales.length;
  const pendingPayoutsCount = pendingPayouts.length;
  const totalSalesValue = sales.reduce((sum, sale) => sum + parseFloat(sale.saleAmount || '0'), 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navigation />
      
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-slate-600">Manage marketplace postings and communicate with users</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-6 mb-8">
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
                  <p className="text-sm font-medium text-muted-foreground">Total Sales</p>
                  <p className="text-2xl font-bold">{totalSales}</p>
                </div>
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Sales Value</p>
                  <p className="text-2xl font-bold">₹{totalSalesValue.toLocaleString()}</p>
                </div>
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Pending Payouts</p>
                  <p className="text-2xl font-bold">{pendingPayoutsCount}</p>
                </div>
                <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-orange-600" />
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
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="listings">Marketplace Management</TabsTrigger>
            <TabsTrigger value="pending">Pending Review ({pendingCount})</TabsTrigger>
            <TabsTrigger value="sales">Sales Tracking ({totalSales})</TabsTrigger>
            <TabsTrigger value="payouts">Pending Payouts ({pendingPayoutsCount})</TabsTrigger>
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
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={() => handleMarkSold(listing)}
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                  >
                                    <DollarSign className="w-4 h-4 mr-2" />
                                    Mark as Sold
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

          <TabsContent value="sales" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Sales Tracking</CardTitle>
                <CardDescription>
                  All recorded sales with payout status and tracking
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px]">
                  <div className="space-y-4">
                    {salesLoading ? (
                      <div className="text-center py-8">Loading sales...</div>
                    ) : sales.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <DollarSign className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No sales recorded yet</p>
                        <p className="text-sm">Sales will appear here when you mark items as sold.</p>
                      </div>
                    ) : (
                      sales.map((sale) => (
                        <Card key={sale.id} className={`p-4 ${sale.payoutStatus === 'pending' ? 'border-l-4 border-l-orange-500' : 'border-l-4 border-l-green-500'}`}>
                          <div className="flex gap-4">
                            <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                              {sale.listing.imageUrl ? (
                                <img 
                                  src={sale.listing.imageUrl} 
                                  alt={sale.listing.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-8 h-8 text-gray-400" />
                              )}
                            </div>
                            
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="font-semibold text-lg mb-1">{sale.listing.title}</h3>
                                  <p className="text-muted-foreground text-sm mb-2">
                                    Sold to: {sale.user.firstName ? `${sale.user.firstName} (${sale.user.email})` : sale.user.email}
                                  </p>
                                  <p className="text-sm text-gray-600 mb-3">
                                    Sale Date: {format(new Date(sale.saleDate), 'PPP')}
                                  </p>
                                  
                                  <div className="flex flex-wrap gap-2 mb-4">
                                    <Badge variant="outline">Sale: ₹{sale.saleAmount}</Badge>
                                    <Badge variant="outline">Payout: ₹{sale.payoutAmount}</Badge>
                                    {sale.marketplace && <Badge variant="outline">{sale.marketplace}</Badge>}
                                    <Badge 
                                      variant={sale.payoutStatus === 'paid' ? 'default' : 'destructive'}
                                      className={sale.payoutStatus === 'paid' ? 'bg-green-600' : 'bg-orange-600'}
                                    >
                                      {sale.payoutStatus === 'paid' ? 'Paid' : 'Pending Payout'}
                                    </Badge>
                                  </div>

                                  {sale.payoutStatus === 'paid' && sale.payoutDate && (
                                    <div className="text-sm text-muted-foreground mb-2">
                                      <p>Paid on: {format(new Date(sale.payoutDate), 'PPP')}</p>
                                      <p>Method: {sale.payoutMethod === 'upi' ? 'UPI' : 'PayPal'}</p>
                                      {sale.payoutNotes && <p>Notes: {sale.payoutNotes}</p>}
                                    </div>
                                  )}

                                  <div className="text-xs text-muted-foreground">
                                    <p>Marked sold by: {sale.markedSoldByAdmin.firstName ? `${sale.markedSoldByAdmin.firstName} (${sale.markedSoldByAdmin.email})` : sale.markedSoldByAdmin.email}</p>
                                    {sale.paidByAdmin && (
                                      <p>Payout processed by: {sale.paidByAdmin.firstName ? `${sale.paidByAdmin.firstName} (${sale.paidByAdmin.email})` : sale.paidByAdmin.email}</p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-col gap-2">
                                  {sale.payoutStatus === 'pending' && (
                                    <Button
                                      size="sm"
                                      variant="default"
                                      onClick={() => handleProcessPayout(sale)}
                                      className="bg-green-600 hover:bg-green-700"
                                    >
                                      <DollarSign className="w-4 h-4 mr-2" />
                                      Process Payout
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedUserId(sale.userId);
                                      form.setValue('toUserId', sale.userId);
                                      form.setValue('listingId', sale.listingId);
                                      form.setValue('subject', `Update on your sold item: ${sale.listing.title}`);
                                      setMessageDialogOpen(true);
                                    }}
                                  >
                                    <MessageCircle className="w-4 h-4 mr-2" />
                                    Message User
                                  </Button>
                                  {sale.payoutStatus === 'pending' && (
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => handleUndoSale(sale)}
                                      disabled={undoSaleMutation.isPending}
                                    >
                                      <RotateCcw className="w-4 h-4 mr-2" />
                                      Undo Sale
                                    </Button>
                                  )}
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

          <TabsContent value="payouts" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Pending Payouts</CardTitle>
                <CardDescription>
                  Sales awaiting payout processing with user payment details
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px]">
                  <div className="space-y-4">
                    {payoutsLoading ? (
                      <div className="text-center py-8">Loading pending payouts...</div>
                    ) : pendingPayouts.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No pending payouts</p>
                        <p className="text-sm">All sales have been paid out successfully!</p>
                      </div>
                    ) : (
                      pendingPayouts.map((sale) => (
                        <Card key={sale.id} className="p-4 border-l-4 border-l-red-500">
                          <div className="flex gap-4">
                            <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                              {sale.listing.imageUrl ? (
                                <img 
                                  src={sale.listing.imageUrl} 
                                  alt={sale.listing.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-8 h-8 text-gray-400" />
                              )}
                            </div>
                            
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="font-semibold text-lg mb-1">{sale.listing.title}</h3>
                                  <p className="text-muted-foreground text-sm mb-2">
                                    User: {sale.user.firstName ? `${sale.user.firstName} (${sale.user.email})` : sale.user.email}
                                  </p>
                                  <p className="text-sm text-gray-600 mb-3">
                                    Sale Date: {format(new Date(sale.saleDate), 'PPP')}
                                  </p>
                                  
                                  <div className="flex flex-wrap gap-2 mb-4">
                                    <Badge variant="outline">Sale: ₹{sale.saleAmount}</Badge>
                                    <Badge variant="outline">Payout: ₹{sale.payoutAmount}</Badge>
                                    <Badge variant="destructive" className="bg-red-600">
                                      Awaiting Payout
                                    </Badge>
                                  </div>

                                  <div className="bg-gray-50 rounded-lg p-3 mb-4">
                                    <h4 className="font-medium text-sm mb-2">Payment Details:</h4>
                                    {sale.user.upiId && (
                                      <p className="text-sm">
                                        <span className="font-medium">UPI ID:</span> {sale.user.upiId}
                                      </p>
                                    )}
                                    {sale.user.paypalEmail && (
                                      <p className="text-sm">
                                        <span className="font-medium">PayPal Email:</span> {sale.user.paypalEmail}
                                      </p>
                                    )}
                                    {!sale.user.upiId && !sale.user.paypalEmail && (
                                      <p className="text-sm text-red-600">
                                        ⚠️ No payment details provided by user
                                      </p>
                                    )}
                                  </div>

                                  <div className="text-xs text-muted-foreground">
                                    <p>Marked sold by: {sale.markedSoldByAdmin.firstName ? `${sale.markedSoldByAdmin.firstName} (${sale.markedSoldByAdmin.email})` : sale.markedSoldByAdmin.email}</p>
                                  </div>
                                </div>

                                <div className="flex flex-col gap-2">
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={() => handleProcessPayout(sale)}
                                    className="bg-green-600 hover:bg-green-700"
                                    disabled={!sale.user.upiId && !sale.user.paypalEmail}
                                  >
                                    <DollarSign className="w-4 h-4 mr-2" />
                                    Process Payout
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedUserId(sale.userId);
                                      form.setValue('toUserId', sale.userId);
                                      form.setValue('listingId', sale.listingId);
                                      form.setValue('subject', `Payout information needed for: ${sale.listing.title}`);
                                      form.setValue('messageType', 'info_request');
                                      setMessageDialogOpen(true);
                                    }}
                                  >
                                    <MessageCircle className="w-4 h-4 mr-2" />
                                    Request Payment Details
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleUndoSale(sale)}
                                    disabled={undoSaleMutation.isPending}
                                  >
                                    <RotateCcw className="w-4 h-4 mr-2" />
                                    Undo Sale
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

      {/* Mark as Sold Dialog */}
      <Dialog open={markSaleDialogOpen} onOpenChange={setMarkSaleDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Mark Item as Sold</DialogTitle>
            <DialogDescription>
              Record the sale of {selectedListing?.title} and notify the user for payout processing
            </DialogDescription>
          </DialogHeader>

          <Form {...saleForm}>
            <form onSubmit={saleForm.handleSubmit(onSaleSubmit)} className="space-y-4">
              <FormField
                control={saleForm.control}
                name="saleAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sale Amount (₹)</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" placeholder="Enter sale amount..." />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={saleForm.control}
                name="marketplace"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Marketplace</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select marketplace..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="olx">OLX</SelectItem>
                        <SelectItem value="quikr">Quikr</SelectItem>
                        <SelectItem value="facebook">Facebook Marketplace</SelectItem>
                        <SelectItem value="other">Other/Direct</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              <FormField
                control={saleForm.control}
                name="payoutAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payout Amount (₹) - Optional</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" placeholder="Leave blank to use sale amount..." />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setMarkSaleDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={markSaleMutation.isPending}>
                  {markSaleMutation.isPending ? (
                    <>Recording Sale...</>
                  ) : (
                    <>
                      <DollarSign className="w-4 h-4 mr-2" />
                      Record Sale
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Process Payout Dialog */}
      <Dialog open={payoutDialogOpen} onOpenChange={setPayoutDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Process Payout</DialogTitle>
            <DialogDescription>
              Complete the payout for {selectedSale?.listing.title} to {selectedSale?.user.firstName || selectedSale?.user.email}
            </DialogDescription>
          </DialogHeader>

          {selectedSale && (
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <h4 className="font-medium text-sm mb-2">Sale Details:</h4>
              <p className="text-sm">Sale Amount: ₹{selectedSale.saleAmount}</p>
              <p className="text-sm">Expected Payout: ₹{selectedSale.payoutAmount}</p>
              <div className="mt-2">
                <h5 className="font-medium text-sm">Available Payment Methods:</h5>
                {selectedSale.user.upiId && (
                  <p className="text-sm">• UPI ID: {selectedSale.user.upiId}</p>
                )}
                {selectedSale.user.paypalEmail && (
                  <p className="text-sm">• PayPal: {selectedSale.user.paypalEmail}</p>
                )}
                {!selectedSale.user.upiId && !selectedSale.user.paypalEmail && (
                  <p className="text-sm text-red-600">• No payment details available</p>
                )}
              </div>
            </div>
          )}

          <Form {...payoutForm}>
            <form onSubmit={payoutForm.handleSubmit(onPayoutSubmit)} className="space-y-4">
              <FormField
                control={payoutForm.control}
                name="payoutMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payout Method</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select payout method..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="upi">UPI Payment</SelectItem>
                        <SelectItem value="paypal">PayPal Payment</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              <FormField
                control={payoutForm.control}
                name="payoutAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Actual Payout Amount (₹)</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" placeholder="Enter actual payout amount..." />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={payoutForm.control}
                name="payoutNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field} 
                        placeholder="Add any notes about the payout (transaction ID, etc.)..."
                        rows={3}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPayoutDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={completePayoutMutation.isPending}>
                  {completePayoutMutation.isPending ? (
                    <>Processing...</>
                  ) : (
                    <>
                      <DollarSign className="w-4 h-4 mr-2" />
                      Complete Payout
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