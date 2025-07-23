import { Express } from "express";

export function registerGHLOAuthRoutes(app: Express) {
  // OAuth callback endpoint for CRM integration
  app.get("/api/auth/crm/callback", async (req, res) => {
    try {
      const { code, location_id, state } = req.query;
      
      if (!code) {
        return res.status(400).json({ 
          error: "Authorization code not provided" 
        });
      }

      // Exchange authorization code for access token
      const tokenResponse = await fetch("https://services.leadconnectorhq.com/oauth/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          client_id: process.env.GHL_CLIENT_ID || "",
          client_secret: process.env.GHL_CLIENT_SECRET || "",
          grant_type: "authorization_code",
          code: code as string,
          redirect_uri: process.env.GHL_REDIRECT_URI || "",
        }),
      });

      if (!tokenResponse.ok) {
        const error = await tokenResponse.text();
        console.error("GHL OAuth token exchange failed:", error);
        return res.status(400).json({ 
          error: "Failed to exchange authorization code for token",
          details: error
        });
      }

      const tokenData = await tokenResponse.json();
      
      // Store tokens securely (you may want to encrypt these)
      // For now, we'll return them - in production, store in database
      console.log("GHL OAuth successful:", {
        location_id,
        access_token: tokenData.access_token ? "received" : "missing",
        refresh_token: tokenData.refresh_token ? "received" : "missing",
        expires_in: tokenData.expires_in
      });

      // Success page - you can customize this
      res.send(`
        <html>
          <body style="font-family: Arial; padding: 20px; text-align: center;">
            <h2>✓ GHL OAuth Authorization Successful!</h2>
            <p><strong>Location ID:</strong> ${location_id}</p>
            <p><strong>Access Token:</strong> Received and ready to use</p>
            <p><strong>Expires In:</strong> ${tokenData.expires_in} seconds</p>
            <p>You can now close this window.</p>
            <script>
              // Store tokens in parent window if needed
              if (window.opener) {
                window.opener.postMessage({
                  type: 'GHL_OAUTH_SUCCESS',
                  data: ${JSON.stringify(tokenData)}
                }, '*');
              }
            </script>
          </body>
        </html>
      `);

    } catch (error) {
      console.error("GHL OAuth callback error:", error);
      res.status(500).json({ 
        error: "OAuth callback failed",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Generate OAuth authorization URL
  app.get("/api/auth/crm/authorize", (req, res) => {
    const clientId = process.env.GHL_CLIENT_ID;
    const redirectUri = process.env.GHL_REDIRECT_URI;
    
    if (!clientId || !redirectUri) {
      return res.status(500).json({
        error: "GHL OAuth not configured",
        message: "Missing GHL_CLIENT_ID or GHL_REDIRECT_URI environment variables"
      });
    }

    const scopes = [
      "opportunities.readonly",
      "opportunities.write", 
      "contacts.readonly",
      "locations.readonly",
      "users.readonly",
      "calendars.readonly"
    ].join(" ");

    const authUrl = `https://marketplace.gohighlevel.com/oauth/chooselocation?${new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: scopes,
      state: Date.now().toString() // Optional: for security
    })}`;

    res.json({ 
      authUrl,
      message: "Visit this URL to authorize GHL access",
      scopes: scopes.split(" ")
    });
  });

  // Test current CRM token
  app.get("/api/auth/crm/test", async (req, res) => {
    try {
      const token = process.env.GHL_API_KEY;
      if (!token) {
        return res.status(400).json({ error: "No GHL token found" });
      }

      // Test with opportunities endpoint
      const testResponse = await fetch("https://services.leadconnectorhq.com/opportunities/?locationId=lYTmNQLXempcoysCpeaw&limit=5", {
        headers: {
          "Authorization": `Bearer ${token}`,
          "Version": "2021-07-28",
          "Content-Type": "application/json"
        }
      });

      const result = {
        status: testResponse.status,
        statusText: testResponse.statusText,
        headers: Object.fromEntries(testResponse.headers.entries())
      };

      if (testResponse.ok) {
        const data = await testResponse.json();
        res.json({ success: true, ...result, data });
      } else {
        const error = await testResponse.text();
        res.json({ success: false, ...result, error });
      }

    } catch (error) {
      res.status(500).json({ 
        error: "Test failed",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });
}