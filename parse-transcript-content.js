// Parse Joe LaBelle transcript into structured entries
const rawText = `Joe LaBelle TradieVA Strategy Session - May 20, 2025

James Russell: Take your message for (847) 452-6830. Yeah. Hey, Joe, it's James from builders. Va, just checking. If the links working. Okay? Yeah, give me a buzz back if you need to reschedule. Hey, Joe.

Joe: Hello! How are you? Sorry I'm getting on a little bit late here. I apologize.

James Russell: I am good. It's 1 of those things, is there's few. A couple of hours ago. Thanks for yeah. Have been a bit flexible. Oh, yeah. Next week I've changed my schedule. So I'm bit earlier available. But I used. It's about my training. It's like I go to the gym, and I used to go to the gym in the mornings, and now I'm changing over to the afternoons, and it's been doing it for. And years, and I think it's a habit, you know, changing habits is too tough, right? So.

Joe: Oh no! Do you? Do you prefer the mornings, or you prefer.

James Russell: Yeah, I know it's usually the thing right. Prefer the mornings, but it's also the best. like 6 Am. 7 Am. Is the best time to talk to the Us. Or East Coast us, anyway.

Joe: Sure, sure. Time. What time is it right now? There.

James Russell: Oh, it's it's 8 30 now. So it's a very. It's a very reasonable, you know. Time now. It is for you. Not so much. It's is it? 6, 30? Now.

Joe: It's it's 5, 30. Yeah. Yeah. And I found myself. I'm actually set up at a panera bread that I was out and about at a a client meeting that went a little long. So like, well, I'm gonna hop in a panera, and I've I found these tend to be my home like offices away from our office.

James Russell: Yeah. So it's like better than less crazy than a Starbucks to go in. Panera. Yeah, that's nice. I like Panera out there. So it's.

Joe: I've liked it. The other thing is, when you go to Starbucks you you leave strong like coffee, which isn't always a bad thing, but hard to find a table. I find often times so.

James Russell: That's true. No, Panera, no, no. You've chosen the right office away from the office.

Joe: Apparently. Well, we'll find out. We'll see. So yeah, it was good meeting you. Well, a week ago, week and a half.

James Russell: Yeah, we're a week and a half ago now. I got back from the Us on Saturday, and I. Almost almost 2 weeks. I think, now, yeah.

Joe: Wow! Nice! How long, how long were you in the Us for.

James Russell: 2 weeks. Yes, I was there for 2 weeks. 1st week was with Apb. And then second week was in San Francisco. That the AI Sas.

Joe: Oh, nice! Nice!

James Russell: Yeah. So you know, cause perfect. It's all good to have people. But it's nice to supercharge those people with AI and everything. So that's that's. It's the way that's where we're moving. So yeah, it's. We've been on it.

Joe: It seems to be the case. So you're kind of you're kind of hopping on or not hopping on. But you're you're.

James Russell: We're digging in very. I mean, we've got a head of AI automation and technology. That's part of our team whose job is purely to make sure that we can supercharge that extraction from your brain and putting it into and getting it done. Because that's obviously that's our unique selling proposition is to do that quickly and easily. So. We're digging in. That's that's the if anything we can do to make it effortless for you and effortless for your talent. You know we see that within about a year even our specialists will not need to come in estimators. Takeoff's engineers won't need to come in with nearly as much experience, because we'll be able to extract and get them up to speed so quickly we can already do it pretty well with administration and all the backup tasks, but to be able to do it with specialists, you know, and estimators and draft people, and sketch up, and that'll be. That's the next step.

Joe: You're finding that like, that's your focus. Is AI related to the construction.

James Russell: Well, it's just it's look, our focus is always going to be on people. It's our focus is always going to be. How do we claim back your time by systemizing the stuff that you have in your head and delegating that to someone else. It's it's just a matter of what level goes from you to them, them to AR. It's just that's going to be the key. There's always going to be people involved. It's just a matter of the more we can get out people to be doing better stuff, too, like we can automate and AI drive the bottom stuff, and we'll just they'll be doing better stuff, you know, like. that's the idea. And so we've already.

Joe: That's kind of the if you can take advantage of that. I mean, that's I've you know, in this industry, in this, in construction, design development. It's architecture. All of it's like AI will have such a key piece, and to your point it'll it'll the the more you understand how to use it, utilize it. Then the actual people involved can get that much better at what they're focusing their efforts on right, at least.`;

function parseTranscriptText(rawText) {
  const lines = rawText.split('\n').filter(line => line.trim());
  const entries = [];
  
  let currentSpeaker = null;
  let currentText = '';
  
  for (const line of lines) {
    // Skip title line
    if (line.includes('TradieVA Strategy Session') || line.includes('May 20, 2025')) {
      continue;
    }
    
    // Check if line starts with a speaker name followed by colon
    const speakerMatch = line.match(/^([^:]+):\s*(.*)$/);
    
    if (speakerMatch) {
      // Save previous entry if it exists
      if (currentSpeaker && currentText.trim()) {
        entries.push({
          speaker: currentSpeaker.trim(),
          text: currentText.trim(),
          timestamp: `${Math.floor(entries.length * 30)}s`
        });
      }
      
      // Start new entry
      currentSpeaker = speakerMatch[1];
      currentText = speakerMatch[2];
    } else if (currentSpeaker) {
      // Continue current speaker's text
      currentText += ' ' + line;
    }
  }
  
  // Add final entry
  if (currentSpeaker && currentText.trim()) {
    entries.push({
      speaker: currentSpeaker.trim(),
      text: currentText.trim(),
      timestamp: `${Math.floor(entries.length * 30)}s`
    });
  }
  
  return entries;
}

const parsedEntries = parseTranscriptText(rawText);
console.log('Parsed entries JSON:');
console.log(JSON.stringify(parsedEntries, null, 2));
console.log(`\nTotal entries: ${parsedEntries.length}`);
console.log(`Speakers: ${[...new Set(parsedEntries.map(e => e.speaker))].join(', ')}`);