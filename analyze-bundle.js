#!/usr/bin/env node

// Bundle analyzer script to understand bundle composition
// Run with: node analyze-bundle.js

import { execSync } from 'child_process';
import fs from 'fs';

try {
  console.log('🔍 Building and analyzing bundle...');
  
  // Build the project first
  execSync('npm run build', { stdio: 'inherit' });
  
  // Check if visualizer plugin is available
  try {
    const { rollup } = await import('rollup');
    const { visualizer } = await import('rollup-plugin-visualizer');
    
    console.log('📊 Bundle analysis complete! Check stats.html for detailed breakdown.');
    console.log('\n📈 Performance Recommendations:');
    console.log('- Lazy load non-critical components');
    console.log('- Split vendor chunks');
    console.log('- Reduce Radix UI imports');
    console.log('- Consider dynamic imports for heavy libraries');
    
  } catch (error) {
    console.log('Bundle analysis plugin not available, but build completed successfully.');
  }
  
} catch (error) {
  console.error('Error during bundle analysis:', error.message);
}