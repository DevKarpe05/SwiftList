import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { MessageCircle, Clock, CheckCircle, AlertTriangle, Info, Reply } from 'lucide-react';
import { format } from 'date-fns';

const replySchema = z.object({
  message: z.string().min(1, 'Reply message is required'),
});

type ReplyFormData = z.infer<typeof replySchema>;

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
  listing?: {
    id: string;
    title: string;
  };
}

export default function Messages() {
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ['/api/messages'],
  });

  const { data: unreadCount = { count: 0 } } = useQuery<{ count: number }>({
    queryKey: ['/api/messages/unread-count'],
  });

  const form = useForm<ReplyFormData>({
    resolver: zodResolver(replySchema),
    defaultValues: {
      message: '',
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (messageId: string) => {
      return apiRequest('PATCH', `/api/messages/${messageId}/read`);
    },
    onSuccess: () => {
      // Invalidate both messages and unread count queries to update the UI
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
    },
    onError: (error) => {
      console.error('Failed to mark message as read:', error);
    }
  });

  const replyMutation = useMutation({
    mutationFn: async ({ messageId, replyText }: { messageId: string; replyText: string }) => {
      // Find the original message to get sender info
      const originalMessage = messages.find(m => m.id === messageId);
      if (!originalMessage) throw new Error('Original message not found');
      
      return apiRequest('POST', '/api/messages', {
        toUserId: originalMessage.fromUserId,
        subject: `Re: ${originalMessage.subject || 'Your message'}`,
        message: replyText,
        messageType: 'general',
        listingId: originalMessage.listingId,
      });
    },
    onSuccess: () => {
      toast({
        title: "Reply sent",
        description: "Your reply has been sent successfully.",
      });
      form.reset();
      setReplyingToId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    },
    onError: (error) => {
      toast({
        title: "Failed to send reply",
        description: error instanceof Error ? error.message : "Failed to send reply",
        variant: "destructive",
      });
    },
  });

  const handleMarkAsRead = (messageId: string) => {
    markAsReadMutation.mutate(messageId);
  };

  const handleReply = (data: ReplyFormData) => {
    if (!replyingToId) return;
    replyMutation.mutate({
      messageId: replyingToId,
      replyText: data.message,
    });
  };

  const getMessageTypeIcon = (messageType: string) => {
    switch (messageType) {
      case 'sale_success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'info_request':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'general':
        return <Info className="w-4 h-4 text-blue-500" />;
      default:
        return <MessageCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getMessageTypeLabel = (messageType: string) => {
    switch (messageType) {
      case 'sale_success':
        return 'Sale Update';
      case 'info_request':
        return 'Info Request';
      case 'general':
        return 'General';
      default:
        return 'Message';
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Loading Messages...</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="animate-pulse space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-100 rounded"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Deduplicate messages by ID first, then filter
  const uniqueMessages = messages.reduce((acc: Message[], message) => {
    if (!acc.find(m => m.id === message.id)) {
      acc.push(message);
    }
    return acc;
  }, []);
  
  const unreadMessages = uniqueMessages.filter(msg => !msg.isRead);
  const readMessages = uniqueMessages.filter(msg => msg.isRead);

  return (
    <div className="container mx-auto py-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Messages</h1>
        <p className="text-muted-foreground">
          Stay updated on your listings and communicate with our team
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Message List */}
        <div className="md:col-span-1 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5" />
                Inbox
                {unreadCount.count > 0 && (
                  <Badge variant="destructive" className="ml-auto">
                    {unreadCount.count}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                {messages.length === 0 ? (
                  <div className="p-6 text-center text-muted-foreground">
                    <MessageCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No messages yet</p>
                    <p className="text-sm">We'll send you updates about your listings here</p>
                  </div>
                ) : (
                  <div className="space-y-0">
                    {unreadMessages.length > 0 && (
                      <>
                        <div className="px-4 py-2 bg-blue-50 text-sm font-medium text-blue-900">
                          Unread Messages ({unreadMessages.length})
                        </div>
                        {unreadMessages.map((message) => (
                          <div
                            key={`unread-${message.id}`}
                            className={`p-4 border-b cursor-pointer hover:bg-gray-50 transition-colors ${
                              selectedMessageId === message.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                            }`}
                            onClick={() => {
                              setSelectedMessageId(message.id);
                              if (!message.isRead) {
                                handleMarkAsRead(message.id);
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              {getMessageTypeIcon(message.messageType)}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-1">
                                  <Badge variant="outline" className="text-xs">
                                    {getMessageTypeLabel(message.messageType)}
                                  </Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {format(new Date(message.createdAt), 'MMM d')}
                                  </span>
                                </div>
                                <p className="font-medium text-sm truncate">
                                  {message.subject || 'Update from FlipBot'}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {message.message}
                                </p>
                                {message.listing && (
                                  <p className="text-xs text-blue-600 mt-1">
                                    Re: {message.listing.title}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                        {readMessages.length > 0 && <Separator />}
                      </>
                    )}
                    
                    {readMessages.length > 0 && (
                      <>
                        <div className="px-4 py-2 bg-gray-50 text-sm font-medium text-gray-700">
                          Read Messages ({readMessages.length})
                        </div>
                        {readMessages.map((message) => (
                          <div
                            key={`read-${message.id}`}
                            className={`p-4 border-b cursor-pointer hover:bg-gray-50 transition-colors opacity-75 ${
                              selectedMessageId === message.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                            }`}
                            onClick={() => setSelectedMessageId(message.id)}
                          >
                            <div className="flex items-start gap-3">
                              {getMessageTypeIcon(message.messageType)}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-1">
                                  <Badge variant="outline" className="text-xs">
                                    {getMessageTypeLabel(message.messageType)}
                                  </Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {format(new Date(message.createdAt), 'MMM d')}
                                  </span>
                                </div>
                                <p className="font-medium text-sm truncate">
                                  {message.subject || 'Update from FlipBot'}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {message.message}
                                </p>
                                {message.listing && (
                                  <p className="text-xs text-blue-600 mt-1">
                                    Re: {message.listing.title}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Message Detail */}
        <div className="md:col-span-2">
          {selectedMessageId ? (
            <Card className="h-fit">
              <CardContent className="p-6">
                {(() => {
                  const selectedMessage = messages.find(m => m.id === selectedMessageId);
                  if (!selectedMessage) return null;

                  return (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          {getMessageTypeIcon(selectedMessage.messageType)}
                          <div>
                            <h3 className="font-semibold">
                              {selectedMessage.subject || 'Update from FlipBot'}
                            </h3>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              {format(new Date(selectedMessage.createdAt), 'PPP p')}
                            </div>
                          </div>
                        </div>
                        <Badge variant="outline">
                          {getMessageTypeLabel(selectedMessage.messageType)}
                        </Badge>
                      </div>

                      <Separator />

                      {selectedMessage.listing && (
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <p className="text-sm font-medium text-blue-900 mb-1">
                            Related to listing:
                          </p>
                          <p className="text-sm text-blue-700">
                            {selectedMessage.listing.title}
                          </p>
                        </div>
                      )}

                      <div className="prose prose-sm max-w-none">
                        <p className="whitespace-pre-wrap">{selectedMessage.message}</p>
                      </div>

                      {selectedMessage.isSystemMessage && (
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <p className="text-xs text-gray-600 flex items-center gap-2">
                            <Info className="w-3 h-3" />
                            This is an automated message from FlipBot
                          </p>
                        </div>
                      )}

                      <Separator />

                      {/* Reply Section */}
                      <div className="space-y-4">
                        {replyingToId === selectedMessage.id ? (
                          <div className="space-y-4">
                            <div className="flex items-center gap-2">
                              <Reply className="w-4 h-4" />
                              <h4 className="font-medium">Reply to this message</h4>
                            </div>
                            
                            <Form {...form}>
                              <form onSubmit={form.handleSubmit(handleReply)} className="space-y-4">
                                <FormField
                                  control={form.control}
                                  name="message"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Your Reply</FormLabel>
                                      <FormControl>
                                        <Textarea
                                          placeholder="Type your reply here..."
                                          className="min-h-[100px]"
                                          {...field}
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                                <div className="flex gap-2">
                                  <Button 
                                    type="submit" 
                                    size="sm"
                                    disabled={replyMutation.isPending}
                                  >
                                    {replyMutation.isPending ? 'Sending...' : 'Send Reply'}
                                  </Button>
                                  <Button 
                                    type="button" 
                                    variant="outline" 
                                    size="sm"
                                    onClick={() => {
                                      setReplyingToId(null);
                                      form.reset();
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </form>
                            </Form>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setReplyingToId(selectedMessage.id)}
                            className="flex items-center gap-2"
                          >
                            <Reply className="w-4 h-4" />
                            Reply
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          ) : (
            <Card className="h-[500px] flex items-center justify-center">
              <CardContent className="text-center">
                <MessageCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">Select a message to read</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}