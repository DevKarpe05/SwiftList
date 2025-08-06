import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  DollarSign,
  AlertTriangle,
  CheckCircle,
  Settings,
  Image as ImageIcon,
  Calendar,
  CreditCard
} from 'lucide-react';
import { format } from 'date-fns';
import { apiRequest } from '@/lib/queryClient';
import Navigation from '@/components/Navigation';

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
}

const payoutInfoSchema = z.object({
  upiId: z.string().optional(),
  paypalEmail: z.string().email().optional(),
}).refine(data => data.upiId || data.paypalEmail, {
  message: "Please provide either UPI ID or PayPal email",
});

type PayoutInfoFormData = z.infer<typeof payoutInfoSchema>;

export default function MySales() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [payoutInfoDialogOpen, setPayoutInfoDialogOpen] = useState(false);

  const form = useForm<PayoutInfoFormData>({
    resolver: zodResolver(payoutInfoSchema),
    defaultValues: {
      upiId: '',
      paypalEmail: '',
    },
  });

  // Fetch user's sales
  const { data: sales = [], isLoading: salesLoading } = useQuery<Sale[]>({
    queryKey: ['/api/user/sales'],
    enabled: isAuthenticated,
  });

  // Fetch user's payout info
  const { data: payoutInfo, isLoading: payoutInfoLoading } = useQuery<{
    upiId: string | null;
    paypalEmail: string | null;
  }>({
    queryKey: ['/api/user/payout-info'],
    enabled: isAuthenticated,
  });

  // Update payout info mutation
  const updatePayoutInfoMutation = useMutation({
    mutationFn: async (data: PayoutInfoFormData) => {
      return apiRequest('PUT', '/api/user/payout-info', data);
    },
    onSuccess: () => {
      form.reset();
      setPayoutInfoDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['/api/user/payout-info'] });
      toast({
        title: "Success",
        description: "Your payout information has been updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update payout information",
        variant: "destructive",
      });
    },
  });

  const onSubmitPayoutInfo = (data: PayoutInfoFormData) => {
    updatePayoutInfoMutation.mutate(data);
  };

  const handleEditPayoutInfo = () => {
    if (payoutInfo) {
      form.setValue('upiId', payoutInfo.upiId || '');
      form.setValue('paypalEmail', payoutInfo.paypalEmail || '');
    }
    setPayoutInfoDialogOpen(true);
  };

  const getPayoutStatusText = (sale: Sale) => {
    if (sale.payoutStatus === 'paid') {
      const date = format(new Date(sale.payoutDate!), 'dd/MM/yyyy');
      const method = sale.payoutMethod === 'upi' ? 'UPI' : 'PayPal';
      return `Paid on ${date} via ${method}`;
    }
    return 'Pending';
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-pink-500 rounded-lg flex items-center justify-center mx-auto mb-4 animate-pulse">
            <DollarSign className="w-4 h-4 text-white" />
          </div>
          <p className="text-slate-600">Loading your sales...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navigation />
        <div className="flex items-center justify-center pt-20">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Login Required</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Please log in to view your sales history and manage payout information.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const totalSales = sales.length;
  const pendingSales = sales.filter(sale => sale.payoutStatus === 'pending').length;
  const totalEarnings = sales.reduce((sum, sale) => sum + parseFloat(sale.saleAmount || '0'), 0);
  const pendingPayouts = sales
    .filter(sale => sale.payoutStatus === 'pending')
    .reduce((sum, sale) => sum + parseFloat(sale.payoutAmount || sale.saleAmount || '0'), 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navigation />
      
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">My Sales</h1>
          <p className="text-slate-600">Track your sold items and payout status</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Sales</p>
                  <p className="text-2xl font-bold">{totalSales}</p>
                </div>
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Earnings</p>
                  <p className="text-2xl font-bold">₹{totalEarnings.toLocaleString()}</p>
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
                  <p className="text-sm font-medium text-muted-foreground">Pending Payouts</p>
                  <p className="text-2xl font-bold">₹{pendingPayouts.toLocaleString()}</p>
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
                  <p className="text-sm font-medium text-muted-foreground">Payout Info</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleEditPayoutInfo}
                    className="mt-1"
                  >
                    <Settings className="w-4 h-4 mr-1" />
                    {payoutInfo?.upiId || payoutInfo?.paypalEmail ? 'Update' : 'Setup'}
                  </Button>
                </div>
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Current Payout Information */}
        {(payoutInfo?.upiId || payoutInfo?.paypalEmail) && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Current Payout Information</CardTitle>
              <CardDescription>
                Your configured payment methods for receiving payouts
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {payoutInfo.upiId && (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-green-50">UPI</Badge>
                    <span className="text-sm font-mono">{payoutInfo.upiId}</span>
                  </div>
                )}
                {payoutInfo.paypalEmail && (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-blue-50">PayPal</Badge>
                    <span className="text-sm font-mono">{payoutInfo.paypalEmail}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Sales History */}
        <Card>
          <CardHeader>
            <CardTitle>Sales History</CardTitle>
            <CardDescription>
              All your sold items with payout status and details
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
                    <p>No sales yet</p>
                    <p className="text-sm">Your sold items will appear here when an admin marks them as sold.</p>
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
                              <p className="text-sm text-gray-600 mb-3 flex items-center gap-2">
                                <Calendar className="w-4 h-4" />
                                Sale Date: {format(new Date(sale.saleDate), 'PPP')}
                              </p>
                              
                              <div className="flex flex-wrap gap-2 mb-4">
                                <Badge variant="outline">Listed: ₹{sale.listing.price}</Badge>
                                <Badge variant="outline">Sold: ₹{sale.saleAmount}</Badge>
                                <Badge variant="outline">Payout: ₹{sale.payoutAmount}</Badge>
                                {sale.marketplace && <Badge variant="outline">{sale.marketplace}</Badge>}
                                <Badge 
                                  variant={sale.payoutStatus === 'paid' ? 'default' : 'destructive'}
                                  className={sale.payoutStatus === 'paid' ? 'bg-green-600' : 'bg-orange-600'}
                                >
                                  {getPayoutStatusText(sale)}
                                </Badge>
                              </div>

                              {sale.payoutStatus === 'paid' && sale.payoutNotes && (
                                <div className="bg-green-50 rounded-lg p-3 mb-2">
                                  <p className="text-sm text-green-800">
                                    <strong>Payout Notes:</strong> {sale.payoutNotes}
                                  </p>
                                </div>
                              )}

                              {sale.payoutStatus === 'pending' && (
                                <div className="bg-orange-50 rounded-lg p-3">
                                  <p className="text-sm text-orange-800">
                                    <AlertTriangle className="w-4 h-4 inline mr-2" />
                                    Payout pending - Please ensure your payment details are updated
                                  </p>
                                </div>
                              )}
                            </div>

                            <div className="text-right">
                              {sale.payoutStatus === 'paid' ? (
                                <CheckCircle className="w-8 h-8 text-green-600" />
                              ) : (
                                <AlertTriangle className="w-8 h-8 text-orange-600" />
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
      </div>

      {/* Payout Information Dialog */}
      <Dialog open={payoutInfoDialogOpen} onOpenChange={setPayoutInfoDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Update Payout Information</DialogTitle>
            <DialogDescription>
              Provide your payment details to receive payouts for sold items. You can add both UPI and PayPal information.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitPayoutInfo)} className="space-y-4">
              <FormField
                control={form.control}
                name="upiId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>UPI ID (Optional)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="yourname@upi or phone@paytm" />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paypalEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PayPal Email (Optional)</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="your-paypal@email.com" />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> Provide at least one payment method. UPI is preferred for faster payouts within India. PayPal is available for international transactions.
                </p>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPayoutInfoDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updatePayoutInfoMutation.isPending}>
                  {updatePayoutInfoMutation.isPending ? (
                    <>Updating...</>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4 mr-2" />
                      Update Payout Info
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