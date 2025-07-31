// Test Enhanced Business Analysis Service
const { EnhancedBusinessAnalysisService } = require('./server/services/enhancedBusinessAnalysisService.ts');

async function testEnhancedAnalysis() {
  try {
    console.log('🧪 Testing Enhanced Business Analysis Service...');
    console.log('📊 Meeting ID: 1651 (Kings Vic - Infrastructure & Water Treatment)');
    
    // Test the enhanced analysis service directly
    const result = await EnhancedBusinessAnalysisService.analyzeBusinessArrayFields(1651, 'Infrastructure & Water Treatment Services');
    
    console.log('\n✅ Enhanced Analysis Results:');
    console.log('🎯 Primary Client Types:', result.primaryClientTypes);
    console.log('💎 Core Company Values:', result.coreCompanyValues);
    console.log('🛠️ Current Software Tools:', result.currentSoftwareTools);
    console.log('📅 Business Running Length:', result.businessRunningLength);
    
    console.log('\n📊 Analysis Metadata:');
    console.log('   Client Types Confidence:', result.metadata.clientTypesAnalysis.confidence);
    console.log('   Company Values Confidence:', result.metadata.companyValuesAnalysis.confidence);
    console.log('   Software Tools Confidence:', result.metadata.softwareToolsAnalysis.confidence);
    
    console.log('\n📝 Evidence Quotes:');
    result.metadata.clientTypesAnalysis.evidenceQuotes.forEach((quote, i) => {
      console.log(`   ${i + 1}. "${quote.quote}" - ${quote.speaker} (${quote.confidence})`);
    });
    
  } catch (error) {
    console.error('❌ Error testing enhanced analysis:', error);
  }
}

testEnhancedAnalysis();