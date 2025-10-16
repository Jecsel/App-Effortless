// Test script for current challenges analysis with Andrew's transcript
import { CurrentChallengesAnalysisService } from './services/currentChallengesAnalysisService';
import * as dotenv from 'dotenv';

dotenv.config();

// Andrew Mitchell's transcript snippet showing startup challenges
const andrewTranscript = `
James Russell: Tell me a bit about your business, and what motivated the call.

Andrew: So, I'll use Anthony Jenkin as an example. I'm probably, say, a third of him. 
He's got, kind of, 3 things cooking at the moment. I'm focused… on…
And I'm a few years… I'm probably a couple years behind him.

Andrew: But, so I'm going through the last bits of registration now, so I can legally actually
work for myself. I can work for myself now, I just can't issue construction drawings, which is the most important thing.

Andrew: For a friend in the design space now. And then also do some projects where I've kind of partnered with someone who I can… legally do everything.

James Russell: So they're the ones just putting the name on the file?

Andrew: Exactly. Using their registration.

Andrew: A lot of businesses that will be similar to mine, so, they just don't market.
At all. They all kind of just organically go about it, and whatever comes through, whatever comes through, 
they rely on Instagram, and Facebook, whereas I would like to… market a little bit differently, kind of. 
And very niche as well, so… Like Anthony, it's all kind of high-performance homes.

Andrew: that's where we need to be, and where we should be as a nation, but we're not. 
So it's just trying to steal a small percentage, or convert, I should say, a small percentage of 
the volume builder market, who's building the majority.

Andrew: And in my area at the moment, like, I work for a dear friend I've known for a long time, 
but you Google, like, Bass Coast Architecture, Bass Coast Building Designers, and they're… 
unfortunately, they're on, like, the third page, just because it's… no one.

Andrew: talking to Anthony, is that we're both… In the same realm of where… how we want to try and attack this.
But it's good because we're in different, geographically different locations.
So, a focus on… Automation, sales automation with funnel, like, having a couple funnels set up.
And letting that do some of the heavy work.`;

async function testCurrentChallenges() {
  console.log('=== Testing Current Challenges Analysis ===\n');
  
  try {
    const service = new CurrentChallengesAnalysisService(andrewTranscript);
    const result = await service.analyzeCurrentChallenges();
    
    console.log('Analysis Result:');
    console.log('================');
    
    console.log('\nBusiness Stage (from summary):', result.summary?.includes('STARTUP') ? 'STARTUP' : 'Not detected');
    
    console.log('\nChallenges Found:', result.challenges.length);
    if (result.challenges.length > 0) {
      result.challenges.forEach((challenge, index) => {
        console.log(`\n${index + 1}. ${challenge}`);
      });
    } else {
      console.log('No challenges detected!');
    }
    
    console.log('\n\nConfidence:', result.confidence);
    console.log('\nSummary:', result.summary);
    
    if (result.sourceQuotes && result.sourceQuotes.length > 0) {
      console.log('\n\nEvidence Quotes:');
      result.sourceQuotes.forEach((quote: any, index: number) => {
        console.log(`\n${index + 1}. "${quote.quote}"`);
        console.log(`   Speaker: ${quote.speaker}`);
        console.log(`   Type: ${quote.challengeType || 'explicit'}`);
        console.log(`   Reason: ${quote.reason}`);
      });
    }
    
    // Verify specific startup challenges are detected
    console.log('\n\n=== Verification ===');
    const expectedChallenges = [
      'registration/licensing',
      'market differently',
      'convert volume builder',
      'can\'t issue construction drawings'
    ];
    
    expectedChallenges.forEach(expected => {
      const found = result.challenges.some(c => 
        c.toLowerCase().includes(expected.toLowerCase())
      );
      console.log(`✓ "${expected}": ${found ? 'FOUND' : 'MISSING'}`);
    });
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testCurrentChallenges().then(() => {
  console.log('\n=== Test Complete ===');
  process.exit(0);
}).catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});