#!/bin/bash

# Fix production database connection
# Ensure production uses the same database as development

echo "🔧 Fixing production database connection..."

# Use the correct database URL from development
CORRECT_DATABASE_URL="$DATABASE_URL"

if [[ -z "$CORRECT_DATABASE_URL" ]]; then
  echo "❌ DATABASE_URL not found in development environment"
  exit 1
fi

echo "✅ Using development database URL: ${CORRECT_DATABASE_URL:0:80}..."

# Build the project
echo "🏗️  Building project..."
npm run build

if [[ $? -ne 0 ]]; then
  echo "❌ Build failed. Aborting deployment."
  exit 1
fi

# Create deployment with correct database URL and all secrets
DEPLOY_CMD="replit deployments create \
  --env DATABASE_URL=\"$DATABASE_URL\" \
  --env ANTHROPIC_API_KEY=\"$ANTHROPIC_API_KEY\" \
  --env ZOOM_ACCOUNT_ID=\"$ZOOM_ACCOUNT_ID\" \
  --env ZOOM_CLIENT_ID=\"$ZOOM_CLIENT_ID\" \
  --env ZOOM_CLIENT_SECRET=\"$ZOOM_CLIENT_SECRET\" \
  --env GHL_ACCESS_TOKEN=\"$GHL_ACCESS_TOKEN\""

echo "🚀 Production database fix deployment command:"
echo "$DEPLOY_CMD"

# Try to deploy
if command -v replit &> /dev/null; then
  echo "🚀 Executing deployment with database fix..."
  eval $DEPLOY_CMD
  
  if [[ $? -eq 0 ]]; then
    echo "✅ Production database fixed! Testing login..."
    sleep 5
    curl -X POST https://app.effortlessva.ai/api/auth/login \
      -H "Content-Type: application/json" \
      -d '{"username":"tjecsel3@gmail.com","password":"123123123"}' \
      -s
  else
    echo "❌ Deployment failed. Check logs above."
    exit 1
  fi
else
  echo "⚠️  Replit CLI not available. Use Deploy button with these environment variables:"
  echo "DATABASE_URL=$DATABASE_URL"
  echo "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY"
  echo "ZOOM_ACCOUNT_ID=$ZOOM_ACCOUNT_ID"
  echo "ZOOM_CLIENT_ID=$ZOOM_CLIENT_ID" 
  echo "ZOOM_CLIENT_SECRET=$ZOOM_CLIENT_SECRET"
  echo "GHL_ACCESS_TOKEN=$GHL_ACCESS_TOKEN"
fi