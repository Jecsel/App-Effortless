#!/usr/bin/env node

/**
 * Interactive V2 Routing Validation Test
 * 
 * Comprehensive test script to validate all V2 routing paths work correctly,
 * including direct URL access, redirects, and edge cases.
 */

import fetch from 'node-fetch';
import { JSDOM } from 'jsdom';
import fs from 'fs';

const BASE_URL = 'http://localhost:5000';
const TEST_TOKEN = 'test-token-123';

// Test scenarios
const testScenarios = [
  // Core Route Validation
  {
    name: 'Valid Step 1',
    url: `/interactive-v2/${TEST_TOKEN}/step/1`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step1-content-v2', 'Personal Profile', 'Interactive Business Analysis V2'],
    category: 'core'
  },
  {
    name: 'Valid Step 2',
    url: `/interactive-v2/${TEST_TOKEN}/step/2`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step2-content-v2', 'Business Core', 'Interactive Business Analysis V2'],
    category: 'core'
  },
  {
    name: 'Valid Step 3',
    url: `/interactive-v2/${TEST_TOKEN}/step/3`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step3-content-v2', 'Operational Insights', 'Interactive Business Analysis V2'],
    category: 'core'
  },
  {
    name: 'Valid Review Step',
    url: `/interactive-v2/${TEST_TOKEN}/step/review`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['review-content-v2', 'Ready to Complete', 'Interactive Business Analysis V2'],
    category: 'core'
  },
  {
    name: 'Valid Complete Step',
    url: `/interactive-v2/${TEST_TOKEN}/step/complete`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['complete-content-v2', 'Congratulations', 'Interactive Business Analysis V2'],
    category: 'core'
  },

  // Redirect Validation
  {
    name: 'Base Route Redirect',
    url: `/interactive-v2/${TEST_TOKEN}`,
    expectedStatus: 200,
    expectedRedirect: `/interactive-v2/${TEST_TOKEN}/step/1`,
    shouldContain: ['step1-content-v2', 'Personal Profile'],
    category: 'redirect'
  },
  {
    name: 'Invalid Step 0 Redirect',
    url: `/interactive-v2/${TEST_TOKEN}/step/0`,
    expectedStatus: 200,
    expectedRedirect: `/interactive-v2/${TEST_TOKEN}/step/1`,
    shouldContain: ['step1-content-v2'],
    category: 'redirect'
  },
  {
    name: 'Invalid Step 4 Redirect',
    url: `/interactive-v2/${TEST_TOKEN}/step/4`,
    expectedStatus: 200,
    expectedRedirect: `/interactive-v2/${TEST_TOKEN}/step/1`,
    shouldContain: ['step1-content-v2'],
    category: 'redirect'
  },
  {
    name: 'Invalid Step 99 Redirect',
    url: `/interactive-v2/${TEST_TOKEN}/step/99`,
    expectedStatus: 200,
    expectedRedirect: `/interactive-v2/${TEST_TOKEN}/step/1`,
    shouldContain: ['step1-content-v2'],
    category: 'redirect'
  },
  {
    name: 'Non-numeric Step Redirect',
    url: `/interactive-v2/${TEST_TOKEN}/step/invalid`,
    expectedStatus: 200,
    expectedRedirect: `/interactive-v2/${TEST_TOKEN}/step/1`,
    shouldContain: ['step1-content-v2'],
    category: 'redirect'
  },

  // Edge Cases & Error Handling
  {
    name: 'No Token Error',
    url: `/interactive-v2//step/1`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['error-no-token-v2', 'No workflow token provided'],
    category: 'error'
  },
  {
    name: 'Malformed Token with Special Characters',
    url: `/interactive-v2/abc@123#$%/step/1`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step1-content-v2'],
    category: 'edge'
  },
  {
    name: 'Long Token',
    url: `/interactive-v2/very-long-token-that-might-cause-issues-with-url-parsing-123456789/step/1`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step1-content-v2'],
    category: 'edge'
  },
  {
    name: 'Token with Spaces (URL encoded)',
    url: `/interactive-v2/token%20with%20spaces/step/1`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step1-content-v2'],
    category: 'edge'
  },

  // Direct URL Access Tests
  {
    name: 'Direct Deep Link to Step 2',
    url: `/interactive-v2/deep-link-token/step/2`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step2-content-v2', 'Business Core'],
    category: 'deep-link'
  },
  {
    name: 'Direct Deep Link to Step 3',
    url: `/interactive-v2/deep-link-token/step/3`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['step3-content-v2', 'Operational Insights'],
    category: 'deep-link'
  },
  {
    name: 'Direct Deep Link to Review',
    url: `/interactive-v2/deep-link-token/step/review`,
    expectedStatus: 200,
    expectedRedirect: null,
    shouldContain: ['review-content-v2', 'Ready to Complete'],
    category: 'deep-link'
  }
];

// Utility functions
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testRoute(scenario) {
  console.log(`\n🧪 Testing: ${scenario.name}`);
  console.log(`   URL: ${scenario.url}`);
  
  try {
    const startTime = Date.now();
    const response = await fetch(`${BASE_URL}${scenario.url}`, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'V2-Routing-Test/1.0'
      }
    });
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    // Check status code
    if (response.status !== scenario.expectedStatus) {
      throw new Error(`Expected status ${scenario.expectedStatus}, got ${response.status}`);
    }
    
    // Get response text
    const html = await response.text();
    
    // Parse with JSDOM for more accurate content checking
    const dom = new JSDOM(html);
    const document = dom.window.document;
    
    // Check if expected content is present
    const bodyText = document.body.textContent || '';
    const bodyHTML = document.body.innerHTML || '';
    
    let contentChecks = [];
    for (const expectedContent of scenario.shouldContain) {
      const foundInText = bodyText.includes(expectedContent);
      const foundInHTML = bodyHTML.includes(expectedContent);
      const foundAsId = document.getElementById(expectedContent) !== null;
      const foundAsTestId = document.querySelector(`[data-testid="${expectedContent}"]`) !== null;
      
      const found = foundInText || foundInHTML || foundAsId || foundAsTestId;
      
      contentChecks.push({
        content: expectedContent,
        found: found,
        foundInText,
        foundInHTML,
        foundAsId,
        foundAsTestId
      });
      
      if (!found) {
        console.log(`   ❌ Missing expected content: "${expectedContent}"`);
      } else {
        console.log(`   ✅ Found expected content: "${expectedContent}"`);
      }
    }
    
    // Check for error indicators
    const hasError = bodyHTML.includes('error-') || bodyHTML.includes('Alert') || bodyText.includes('Error');
    const hasValidV2Content = bodyHTML.includes('interactive-v2') || bodyHTML.includes('InteractiveV2');
    
    // Final URL check (for SPAs, this might not reflect redirects properly)
    const finalUrl = response.url;
    
    const result = {
      name: scenario.name,
      category: scenario.category,
      passed: contentChecks.every(check => check.found),
      status: response.status,
      duration: duration,
      finalUrl: finalUrl,
      contentChecks: contentChecks,
      hasError: hasError,
      hasValidV2Content: hasValidV2Content,
      notes: []
    };
    
    // Add specific notes based on scenario type
    if (scenario.category === 'redirect') {
      result.notes.push('Note: Client-side redirects may not be detectable via HTTP response');
    }
    
    if (scenario.category === 'error' && !hasError) {
      result.notes.push('Expected error condition not detected');
    }
    
    console.log(`   ⏱️  Duration: ${duration}ms`);
    console.log(`   🎯 Final URL: ${finalUrl}`);
    console.log(`   ${result.passed ? '✅ PASSED' : '❌ FAILED'}`);
    
    return result;
    
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
    return {
      name: scenario.name,
      category: scenario.category,
      passed: false,
      error: error.message,
      status: null,
      duration: null
    };
  }
}

async function runAllTests() {
  console.log('🚀 Starting Interactive V2 Routing Validation Tests');
  console.log('=' * 80);
  
  const results = [];
  const categoryCounts = {};
  
  for (const scenario of testScenarios) {
    const result = await testRoute(scenario);
    results.push(result);
    
    if (!categoryCounts[result.category]) {
      categoryCounts[result.category] = { total: 0, passed: 0 };
    }
    categoryCounts[result.category].total++;
    if (result.passed) {
      categoryCounts[result.category].passed++;
    }
    
    // Small delay between tests
    await delay(500);
  }
  
  // Generate summary report
  console.log('\n' + '=' * 80);
  console.log('📊 TEST SUMMARY REPORT');
  console.log('=' * 80);
  
  const totalTests = results.length;
  const passedTests = results.filter(r => r.passed).length;
  const failedTestsCount = totalTests - passedTests;
  
  console.log(`\n📈 Overall Results:`);
  console.log(`   Total Tests: ${totalTests}`);
  console.log(`   Passed: ${passedTests} (${Math.round(passedTests/totalTests*100)}%)`);
  console.log(`   Failed: ${failedTestsCount} (${Math.round(failedTestsCount/totalTests*100)}%)`);
  
  console.log(`\n📋 By Category:`);
  for (const [category, counts] of Object.entries(categoryCounts)) {
    const percentage = Math.round(counts.passed/counts.total*100);
    console.log(`   ${category}: ${counts.passed}/${counts.total} (${percentage}%)`);
  }
  
  // Failed tests details
  const failedTestsList = results.filter(r => !r.passed);
  if (failedTestsList.length > 0) {
    console.log(`\n❌ Failed Tests Detail:`);
    failedTestsList.forEach(test => {
      console.log(`   • ${test.name} (${test.category})`);
      if (test.error) {
        console.log(`     Error: ${test.error}`);
      }
      if (test.contentChecks) {
        const failedChecks = test.contentChecks.filter(check => !check.found);
        failedChecks.forEach(check => {
          console.log(`     Missing: "${check.content}"`);
        });
      }
    });
  }
  
  // Performance analysis
  const validDurations = results.filter(r => r.duration).map(r => r.duration);
  if (validDurations.length > 0) {
    const avgDuration = Math.round(validDurations.reduce((a, b) => a + b, 0) / validDurations.length);
    const maxDuration = Math.max(...validDurations);
    const minDuration = Math.min(...validDurations);
    
    console.log(`\n⚡ Performance:`);
    console.log(`   Average Response Time: ${avgDuration}ms`);
    console.log(`   Fastest: ${minDuration}ms`);
    console.log(`   Slowest: ${maxDuration}ms`);
  }
  
  console.log('\n' + '=' * 80);
  console.log(`🏁 Testing Complete! Overall Success: ${passedTests === totalTests ? '✅' : '❌'}`);
  console.log('=' * 80);
  
  // Export results for further analysis
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportData = {
    timestamp: new Date().toISOString(),
    summary: {
      total: totalTests,
      passed: passedTests,
      failed: failedTests,
      categories: categoryCounts
    },
    results: results
  };
  
  fs.writeFileSync(`/tmp/v2-routing-test-results-${timestamp}.json`, JSON.stringify(reportData, null, 2));
  console.log(`\n📄 Detailed results saved to: /tmp/v2-routing-test-results-${timestamp}.json`);
  
  return results;
}

// Run tests if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllTests().catch(console.error);
}

export { runAllTests, testRoute, testScenarios };