# GoHighLevel Webhook Setup Guide

## Overview
This guide will help you configure GoHighLevel to automatically send shared analysis links when opportunities are moved to "won" status.

## Step-by-Step Setup

### 1. Access GoHighLevel Settings
- Log into your GoHighLevel account
- Navigate to **Settings** → **Integrations** → **Webhooks**

### 2. Create New Webhook
- Click **"Add Webhook"** or **"Create Webhook"**
- Give it a descriptive name like "TradieVA Analysis Links"

### 3. Configure Webhook URL
**Production URL:** `https://your-domain.replit.app/api/webhooks/ghl/opportunity-status`
**Development URL:** `http://localhost:5000/api/webhooks/ghl/opportunity-status`

### 4. Select Events
Enable the following event types:
- ✅ **Opportunity Status Update**
- ✅ **Opportunity Update** 
- ✅ **Pipeline Status Change** (if available)

### 5. Configure Trigger Conditions
If your GHL version supports conditional triggers:
- Set condition: **Opportunity Status = "Won"** or **Pipeline Stage = "Closed Won"**

### 6. Test the Webhook
Use the verification endpoint to test connectivity:
```bash
GET https://your-domain.replit.app/api/webhooks/ghl/opportunity-status?challenge=test
```

## Testing Endpoints

### Test Notification System
```bash
POST /api/webhooks/test-notification
Content-Type: application/json

{
  "email": "test@example.com",
  "name": "Test User"
}
```

### Simulate Opportunity Status Change
```bash
POST /api/webhooks/ghl/test-opportunity-status
Content-Type: application/json

{
  "contactEmail": "dylan@decoconstructions.com.au",
  "contactFirstName": "Dylan",
  "contactLastName": "Dempsey", 
  "opportunityId": "test-123"
}
```

## How It Works

1. **Client moves to "won" in GHL** → Webhook triggers
2. **System finds contact** → Matches email in database
3. **Locates meetings** → Finds all meetings with that contact
4. **Generates share links** → Creates secure 30-day expiry links
5. **Sends notifications** → Email and webhook notifications to client

## Expected Webhook Payload from GHL

GoHighLevel will send a payload similar to this:
```json
{
  "type": "OpportunityUpdate",
  "locationId": "your-location-id",
  "objectId": "opportunity-id",
  "objectType": "Opportunity", 
  "eventType": "OpportunityStatusUpdate",
  "object": {
    "id": "opportunity-id",
    "status": "won",
    "pipelineStage": "Closed Won",
    "contactId": "contact-id",
    "contact": {
      "id": "contact-id", 
      "email": "client@example.com",
      "firstName": "John",
      "lastName": "Doe"
    }
  }
}
```

## Troubleshooting

### Common Issues

**"Contact not found in database"**
- Ensure the contact has been synced from GHL to your system
- Check that the email address matches exactly
- Run a GHL contacts sync if needed

**"No meetings found for this contact"**
- Verify the contact participated in Zoom meetings
- Check that meeting participants include the contact's email
- Ensure Zoom sync has been completed

**Webhook not triggering**
- Verify the webhook URL is correct and accessible
- Check GHL webhook logs for delivery status
- Ensure the webhook is enabled for the correct events

### Testing Commands

Test with real contact from your database:
```bash
# Test with Dylan from Deco Constructions
curl -X POST "https://your-domain.replit.app/api/webhooks/ghl/opportunity-status" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "OpportunityUpdate",
    "objectId": "test-dylan-123",
    "object": {
      "status": "won",
      "contact": {
        "email": "dylan@decoconstructions.com.au",
        "firstName": "Dylan", 
        "lastName": "Dempsey"
      }
    }
  }'
```

## Production Deployment

When deploying to production:
1. Update the webhook URL in GHL to your production domain
2. Test the webhook with a real opportunity status change
3. Monitor logs to ensure proper functionality
4. Set up email service integration for actual email delivery

## Support

For technical support or issues with the webhook system, check:
- Server logs for error messages
- GHL webhook delivery logs
- Test endpoints for debugging

The system is designed to be robust and will log detailed information about each webhook processing attempt.