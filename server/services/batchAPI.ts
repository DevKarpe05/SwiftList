import { optimizedStorage } from './optimizedStorage';

interface BatchRequest {
  type: 'listings' | 'users' | 'unreadCounts';
  ids: string[];
  userId?: string;
}

interface BatchResponse {
  listings?: any[];
  users?: any[];
  unreadCounts?: Record<string, number>;
  errors?: string[];
}

export class BatchAPIService {
  // Process multiple requests in a single batch
  async processBatch(requests: BatchRequest[]): Promise<BatchResponse> {
    const response: BatchResponse = { errors: [] };
    
    try {
      // Execute all requests in parallel
      const promises = requests.map(async (request) => {
        try {
          switch (request.type) {
            case 'listings':
              return {
                type: 'listings',
                data: await optimizedStorage.getListingsWithDetailsBatch(request.ids)
              };
            case 'users':
              return {
                type: 'users',
                data: await optimizedStorage.getUsersBatch(request.ids)
              };
            case 'unreadCounts':
              return {
                type: 'unreadCounts',
                data: await optimizedStorage.getUnreadCountsBatch(request.ids)
              };
            default:
              throw new Error(`Unknown request type: ${(request as any).type}`);
          }
        } catch (error) {
          return {
            type: 'error',
            data: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      });
      
      const results = await Promise.all(promises);
      
      // Combine results
      results.forEach(result => {
        if (result.type === 'error') {
          response.errors!.push(result.data);
        } else {
          (response as any)[result.type] = result.data;
        }
      });
      
      return response;
    } catch (error) {
      response.errors!.push(error instanceof Error ? error.message : 'Batch processing failed');
      return response;
    }
  }
  
  // Convenience method for dashboard data
  async getDashboardData(userId: string): Promise<{
    listings: any[];
    unreadCount: number;
    userProfile: any;
  }> {
    try {
      const [listings, unreadCounts, userProfile] = await Promise.all([
        optimizedStorage.getListingsByUserId(userId),
        optimizedStorage.getUnreadCountsBatch([userId]),
        optimizedStorage.getUser(userId)
      ]);
      
      return {
        listings,
        unreadCount: unreadCounts[userId] || 0,
        userProfile
      };
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      throw error;
    }
  }
}

export const batchAPIService = new BatchAPIService();