import { ZoomService } from './zoomService';

interface ZoomUserInfo {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  displayName: string;
}

class ZoomUserMappingService {
  private userCache: Map<string, ZoomUserInfo> = new Map();
  private lastUpdated: number = 0;
  private readonly CACHE_DURATION = 60 * 60 * 1000; // 1 hour

  async getUserInfo(zoomUserId: string): Promise<ZoomUserInfo | null> {
    // Check cache first
    if (this.userCache.has(zoomUserId)) {
      return this.userCache.get(zoomUserId) || null;
    }

    // If cache is outdated, refresh it
    if (Date.now() - this.lastUpdated > this.CACHE_DURATION) {
      await this.refreshUserCache();
    }

    return this.userCache.get(zoomUserId) || null;
  }

  async getAllUsers(): Promise<ZoomUserInfo[]> {
    // If cache is outdated, refresh it
    if (Date.now() - this.lastUpdated > this.CACHE_DURATION) {
      await this.refreshUserCache();
    }

    return Array.from(this.userCache.values());
  }

  private async refreshUserCache(): Promise<void> {
    try {
      const zoomService = new ZoomService();
      
      // Get Zoom credentials from environment
      const accountId = process.env.ZOOM_ACCOUNT_ID;
      const clientId = process.env.ZOOM_CLIENT_ID;
      const clientSecret = process.env.ZOOM_CLIENT_SECRET;
      
      if (!accountId || !clientId || !clientSecret) {
        console.warn('Zoom credentials not configured for user mapping');
        return;
      }
      
      // Get access token and fetch all users
      const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
      const zoomUsers = await zoomService.getUsers(accessToken);
      
      // Update cache
      this.userCache.clear();
      for (const user of zoomUsers) {
        const userInfo: ZoomUserInfo = {
          id: user.id,
          firstName: user.first_name,
          lastName: user.last_name,
          email: user.email,
          displayName: `${user.first_name} ${user.last_name}`
        };
        this.userCache.set(user.id, userInfo);
      }
      
      this.lastUpdated = Date.now();
      console.log(`📋 Updated Zoom user cache with ${zoomUsers.length} users`);
      
    } catch (error) {
      console.error('❌ Failed to refresh Zoom user cache:', error);
    }
  }

  // Get display name for UI
  getDisplayName(zoomUserId: string): string {
    const userInfo = this.userCache.get(zoomUserId);
    if (userInfo) {
      return userInfo.displayName;
    }
    
    // Fallback for external or unknown users
    if (zoomUserId.includes('@')) {
      return zoomUserId; // It's an email
    }
    
    return `User (${zoomUserId.substring(0, 8)}...)`; // Show first 8 chars of ID
  }
}

export const zoomUserMappingService = new ZoomUserMappingService();