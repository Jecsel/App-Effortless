#!/usr/bin/env tsx

/**
 * Secure Admin User Creation Script
 * 
 * This script creates an admin user using credentials from environment variables.
 * Usage: 
 *   1. Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables in Replit Secrets
 *   2. Run: npm run create-admin
 * 
 * Security Features:
 * - Uses bcrypt for password hashing
 * - Reads credentials from environment variables only
 * - No hardcoded passwords or hashes
 * - Validates password strength requirements
 */

import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { users } from '../../shared/schema.js';
import { eq } from 'drizzle-orm';

async function createAdminUser() {
  try {
    // Get credentials from environment variables
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      console.error('❌ Error: ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required');
      console.error('Please set these in Replit Secrets before running this script.');
      process.exit(1);
    }

    // Validate password strength
    if (adminPassword.length < 8) {
      console.error('❌ Error: Password must be at least 8 characters long');
      process.exit(1);
    }

    // Check if user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.username, adminEmail))
      .limit(1);

    if (existingUser.length > 0) {
      console.log(`⚠️  User ${adminEmail} already exists. Updating password...`);
      
      // Hash the new password
      const saltRounds = 12; // Higher salt rounds for admin accounts
      const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);
      
      // Update existing user
      await db
        .update(users)
        .set({ 
          password: hashedPassword,
          role: 'admin' 
        })
        .where(eq(users.username, adminEmail));
      
      console.log(`✅ Admin user ${adminEmail} password updated successfully`);
    } else {
      // Hash the password
      const saltRounds = 12; // Higher salt rounds for admin accounts
      const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);
      
      // Create new admin user
      await db.insert(users).values({
        username: adminEmail,
        password: hashedPassword,
        role: 'admin'
      });
      
      console.log(`✅ Admin user ${adminEmail} created successfully`);
    }

    // Verify creation
    const userCount = await db
      .select()
      .from(users)
      .where(eq(users.role, 'admin'));
    
    console.log(`📊 Total admin users: ${userCount.length}`);
    
  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    process.exit(1);
  }
}

// Run the script
createAdminUser()
  .then(() => {
    console.log('🎉 Admin user creation script completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });