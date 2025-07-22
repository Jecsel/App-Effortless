// Test manual matching for Paul Higgins meeting

const meetingTitle = "TradieVA Strategy Session (Collaboration) - Paul Higgins";
const meetingId = 1355;

const potentialContacts = [
  { firstName: "Paul Henry", lastName: "De Paz", email: "paulhenry.depaz@gmail.com" },
  { firstName: "Christian Paul", lastName: "Tabujara", email: "tabujarachristian@gmail.com" }
];

console.log(`🔍 Finding best match for meeting: "${meetingTitle}"`);
console.log(`Meeting ID: ${meetingId}`);
console.log();

// Test the title extraction
function extractNamesFromTitle(title) {
  const names = [];
  
  // Special handling for "TradieVA Strategy Session" pattern
  const tradiePattern = /TradieVA\s+Strategy\s+Session[^-]*-\s*(.+?)(?:\s*\(|$)/i;
  const tradieMatch = tradiePattern.exec(title);
  if (tradieMatch) {
    const name = tradieMatch[1].trim();
    if (name.length > 2) {
      names.push(name);
    }
  }
  
  return names;
}

const extractedNames = extractNamesFromTitle(meetingTitle);
console.log(`Extracted names from title: ${JSON.stringify(extractedNames)}`);
console.log();

// Test similarity for each contact
function calculateSimilarity(extracted, contactName) {
  const normalize = str => str.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  
  const norm1 = normalize(extracted);
  const norm2 = normalize(contactName);
  
  // Check containment
  if (norm1.includes(norm2) || norm2.includes(norm1)) {
    return 0.8;
  }
  
  // Check if first name matches
  const firstNames1 = norm1.split(' ');
  const firstNames2 = norm2.split(' ');
  
  for (const name1 of firstNames1) {
    for (const name2 of firstNames2) {
      if (name1 === name2 && name1.length > 2) {
        return 0.7; // Good match for first name
      }
    }
  }
  
  return 0;
}

console.log("Testing contacts:");
let bestMatch = null;
let bestScore = 0;

for (const contact of potentialContacts) {
  const fullName = `${contact.firstName} ${contact.lastName}`;
  
  console.log(`\n📋 Contact: ${fullName} (${contact.email})`);
  
  let maxSimilarity = 0;
  for (const extractedName of extractedNames) {
    const similarity = calculateSimilarity(extractedName, fullName);
    maxSimilarity = Math.max(maxSimilarity, similarity);
    console.log(`  "${extractedName}" vs "${fullName}": ${Math.round(similarity * 100)}%`);
  }
  
  const confidence = Math.round(maxSimilarity * 85);
  console.log(`  Best similarity: ${Math.round(maxSimilarity * 100)}%`);
  console.log(`  Confidence: ${confidence}%`);
  console.log(`  Threshold (60%): ${maxSimilarity >= 0.6 ? "PASS ✅" : "FAIL ❌"}`);
  
  if (maxSimilarity > bestScore) {
    bestScore = maxSimilarity;
    bestMatch = contact;
  }
}

console.log("\n🎯 RESULTS:");
if (bestMatch && bestScore >= 0.6) {
  console.log(`✅ Best match found: ${bestMatch.firstName} ${bestMatch.lastName}`);
  console.log(`📧 Email: ${bestMatch.email}`);
  console.log(`🔥 Confidence: ${Math.round(bestScore * 85)}%`);
  console.log(`📝 Method: title_direct`);
} else {
  console.log("❌ No suitable match found above 60% threshold");
  if (bestMatch) {
    console.log(`Closest match: ${bestMatch.firstName} ${bestMatch.lastName} (${Math.round(bestScore * 100)}%)`);
  }
}