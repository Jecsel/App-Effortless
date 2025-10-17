#!/bin/bash

# Test script for CRO webhook functionality

echo "🤖 CRO Webhook Test Script"
echo "=========================="
echo ""
echo "This script demonstrates how to send meeting transcripts to the CRO Bot webhook."
echo ""

# Get auth token (you'll need to be logged in)
echo "Prerequisites:"
echo "1. Make sure you're logged in to the APP.EVA system"
echo "2. Replace <MEETING_ID> with an actual meeting ID from your database"
echo "3. Replace <SESSION_COOKIE> with your session cookie from the browser"
echo ""

# Example: Send a meeting transcript to CRO Bot
echo "Example command to send meeting transcript to CRO Bot:"
echo ""
echo "curl -X POST 'http://localhost:5000/api/cro-webhook/send/<MEETING_ID>' \\"
echo "  -H 'Cookie: connect.sid=<SESSION_COOKIE>' \\"
echo "  -H 'Content-Type: application/json'"
echo ""

# Example: Get webhook logs for a meeting
echo "To view webhook logs for a meeting:"
echo ""
echo "curl -X GET 'http://localhost:5000/api/cro-webhook/logs/<MEETING_ID>' \\"
echo "  -H 'Cookie: connect.sid=<SESSION_COOKIE>'"
echo ""

# Example: Retry a failed webhook
echo "To retry a failed webhook:"
echo ""
echo "curl -X POST 'http://localhost:5000/api/cro-webhook/retry/<LOG_ID>' \\"
echo "  -H 'Cookie: connect.sid=<SESSION_COOKIE>'"
echo ""

echo "📝 Notes:"
echo "- The webhook will send the transcript to: https://effortless-cro.replit.app/api/webhook"
echo "- You can override the URL using the CRO_BOT_WEBHOOK_URL environment variable"
echo "- Response will include a chatUrl if successful"
echo "- Check the UI: Go to Meetings page and look for the 'CRO Bot' button on any meeting"
echo ""
echo "✅ The CRO webhook integration is ready to use!"