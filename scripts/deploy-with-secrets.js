#!/usr/bin/env node

/**
 * Auto-migrate secrets from development to production deployment
 * This script ensures all development environment secrets are available in production
 */

import { execSync } from 'child_process';
import fs from 'fs';

// List of secrets to migrate from development to production
const REQUIRED_SECRETS = [
  'ANTHROPIC_API_KEY', 
  'ZOOM_ACCOUNT_ID',
  'ZOOM_CLIENT_ID', 
  'ZOOM_CLIENT_SECRET',
  'GHL_ACCESS_TOKEN',
  'DATABASE_URL_PROD', // Production database URL
  'DATABASE_URL_DEV'   // Development database URL (fallback if DATABASE_URL not set)
];

console.log('🚀 Starting deployment with auto-secret migration...');

// Function to check if a secret exists in current environment
function checkSecretExists(secretName) {
  return process.env[secretName] !== undefined && process.env[secretName] !== '';
}

// Function to migrate secrets to production deployment
function migrateSecretsToProduction() {
  console.log('🔑 Migrating secrets from development to production...');
  
  const availableSecrets = [];
  const missingSecrets = [];
  
  // Check which secrets are available in development
  for (const secret of REQUIRED_SECRETS) {
    if (checkSecretExists(secret)) {
      availableSecrets.push(secret);
      console.log(`✅ Found secret: ${secret}`);
    } else {
      missingSecrets.push(secret);
      console.log(`⚠️  Missing secret: ${secret}`);
    }
  }
  
  // Build deployment command with environment variables
  let deployCommand = 'replit deployments create';
  
  // Add each available secret as environment variable
  for (const secret of availableSecrets) {
    const value = process.env[secret];
    deployCommand += ` --env ${secret}="${value}"`;
  }
  
  console.log(`📦 Deploying with ${availableSecrets.length} secrets migrated...`);
  
  if (missingSecrets.length > 0) {
    console.log('⚠️  Warning: The following secrets are missing and may cause deployment issues:');
    missingSecrets.forEach(secret => console.log(`   - ${secret}`));
  }
  
  return deployCommand;
}

// Function to create deployment configuration with auto-secret migration
function createDeploymentConfig() {
  const config = {
    name: "production-with-secrets",
    source: ".",
    build: ["npm", "run", "build"],
    run: ["npm", "run", "start"],
    environment: {}
  };
  
  // Add all available secrets to environment
  for (const secret of REQUIRED_SECRETS) {
    if (checkSecretExists(secret)) {
      config.environment[secret] = process.env[secret];
    }
  }
  
  // Write deployment config
  fs.writeFileSync('deployment-config.json', JSON.stringify(config, null, 2));
  console.log('📝 Created deployment configuration with migrated secrets');
  
  return config;
}

// Main deployment function
async function deployWithSecrets() {
  try {
    console.log('🔍 Checking development environment secrets...');
    
    // Check if we're in a Replit environment
    if (!process.env.REPLIT_ENVIRONMENT && !process.env.REPL_ID) {
      console.log('⚠️  Not running in Replit environment. Secrets migration may not work as expected.');
    }
    
    // Build the project first
    console.log('🏗️  Building project...');
    execSync('npm run build', { stdio: 'inherit' });
    
    // Create deployment configuration
    const config = createDeploymentConfig();
    
    // Try to deploy with Replit CLI if available
    try {
      const deployCommand = migrateSecretsToProduction();
      console.log('🚀 Executing deployment with migrated secrets...');
      execSync(deployCommand, { stdio: 'inherit' });
      console.log('✅ Deployment completed successfully with all secrets migrated!');
    } catch (error) {
      console.log('⚠️  Direct CLI deployment failed, falling back to configuration file approach...');
      console.log('📋 Deployment configuration saved to deployment-config.json');
      console.log('🔧 Please use this configuration in your Replit deployment interface:');
      console.log(JSON.stringify(config.environment, null, 2));
    }
    
  } catch (error) {
    console.error('❌ Deployment failed:', error.message);
    process.exit(1);
  }
}

// Run the deployment
deployWithSecrets();