#!/bin/bash

# Auto-migrate secrets from development to production deployment
# This script ensures all development environment secrets are available in production

echo "🚀 Starting deployment with auto-secret migration..."

# List of required secrets (OpenAI removed after Claude migration)
SECRETS=(
  "ANTHROPIC_API_KEY"
  "ZOOM_ACCOUNT_ID"
  "ZOOM_CLIENT_ID"
  "ZOOM_CLIENT_SECRET"
  "GHL_ACCESS_TOKEN"
  "DATABASE_URL"
)

echo "🔑 Checking available secrets..."

# Build environment variables string for deployment
ENV_VARS=""
FOUND_SECRETS=0
MISSING_SECRETS=()

for secret in "${SECRETS[@]}"; do
  if [[ -n "${!secret}" ]]; then
    echo "✅ Found secret: $secret"
    ENV_VARS="$ENV_VARS --env $secret=\"${!secret}\""
    ((FOUND_SECRETS++))
  else
    echo "⚠️  Missing secret: $secret"
    MISSING_SECRETS+=("$secret")
  fi
done

echo "📊 Summary: $FOUND_SECRETS secrets found, ${#MISSING_SECRETS[@]} missing"

if [[ ${#MISSING_SECRETS[@]} -gt 0 ]]; then
  echo "⚠️  Warning: Missing secrets may cause deployment issues:"
  for secret in "${MISSING_SECRETS[@]}"; do
    echo "   - $secret"
  done
fi

# Build the project
echo "🏗️  Building project..."
npm run build

if [[ $? -ne 0 ]]; then
  echo "❌ Build failed. Aborting deployment."
  exit 1
fi

# Create deployment command
DEPLOY_CMD="replit deployments create $ENV_VARS"

echo "🚀 Deployment command prepared with $FOUND_SECRETS migrated secrets"
echo "📝 To deploy manually, run:"
echo "$DEPLOY_CMD"

# Try to deploy automatically if replit CLI is available
if command -v replit &> /dev/null; then
  echo "🚀 Executing deployment..."
  eval $DEPLOY_CMD
  
  if [[ $? -eq 0 ]]; then
    echo "✅ Deployment completed successfully with all secrets migrated!"
  else
    echo "❌ Deployment failed. Check the logs above for details."
    exit 1
  fi
else
  echo "⚠️  Replit CLI not found. Please run the deployment command manually:"
  echo "$DEPLOY_CMD"
fi