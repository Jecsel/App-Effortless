interface ZoomOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface ZoomTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

interface ZoomUserInfo {
  id: string;
  account_id: string;
  first_name: string;
  last_name: string;
  email: string;
  type: number;
}

export class ZoomOAuthService {
  private config: ZoomOAuthConfig;

  constructor() {
    this.config = {
      clientId: process.env.ZOOM_CLIENT_ID || '',
      clientSecret: process.env.ZOOM_CLIENT_SECRET || '',
      redirectUri: process.env.ZOOM_REDIRECT_URI || 'https://zoom-transcript-tracker-effortlessva.replit.app/api/auth/zoom/callback'
    };
  }

  /**
   * Generate the OAuth authorization URL
   */
  getAuthUrl(state?: string, isAccountLevel: boolean = false): string {
    console.log('Using redirect URI:', this.config.redirectUri);
    
    // Account-level scopes include admin permissions for all users
    const scopes = isAccountLevel 
      ? 'user:read meeting:read recording:read report:read account:read user:read:admin meeting:read:admin recording:read:admin'
      : 'user:read meeting:read recording:read report:read';
    
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: scopes,
      state: state || '',
    });

    const authUrl = `https://zoom.us/oauth/authorize?${params.toString()}`;
    console.log('Account-level auth:', isAccountLevel);
    console.log('Generated auth URL:', authUrl);
    return authUrl;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForTokens(code: string): Promise<ZoomTokenResponse> {
    const response = await fetch('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.config.redirectUri,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token exchange failed: ${error}`);
    }

    return response.json();
  }

  /**
   * Refresh an expired access token
   */
  async refreshAccessToken(refreshToken: string): Promise<ZoomTokenResponse> {
    const response = await fetch('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token refresh failed: ${error}`);
    }

    return response.json();
  }

  /**
   * Get user information using access token
   */
  async getUserInfo(accessToken: string): Promise<ZoomUserInfo> {
    const response = await fetch('https://api.zoom.us/v2/users/me', {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get user info: ${error}`);
    }

    return response.json();
  }

  /**
   * Check if user has account-level admin permissions
   */
  async checkAccountPermissions(accessToken: string): Promise<{ isAdmin: boolean; accountId?: string }> {
    try {
      // Try to access account-level endpoint
      const response = await fetch('https://api.zoom.us/v2/accounts', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        return {
          isAdmin: true,
          accountId: data.accounts?.[0]?.id || data.account_id
        };
      } else {
        return { isAdmin: false };
      }
    } catch (error) {
      return { isAdmin: false };
    }
  }

  /**
   * Revoke access token (for logout/disconnect)
   */
  async revokeToken(accessToken: string): Promise<void> {
    const response = await fetch('https://zoom.us/oauth/revoke', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        token: accessToken,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token revocation failed: ${error}`);
    }
  }

  /**
   * Check if tokens are configured
   */
  isConfigured(): boolean {
    return !!(this.config.clientId && this.config.clientSecret);
  }
}

export const zoomOAuth = new ZoomOAuthService();