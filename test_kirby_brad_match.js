// Test matching for Kirby & Brad Walker meeting

const meetingTitle = "TradieVA Strategy Session (Website) - Kirby & Brad Walker";
const contactData = {
  firstName: "kirby", 
  lastName: "& brad walker", 
  email: "admin@newstyleprojects.com.au"
};

console.log(`🔍 Testing match for: "${meetingTitle}"`);
console.log(`👥 Contact: ${contactData.firstName} ${contactData.lastName}`);
console.log();

// Test the enhanced title extraction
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

// Test similarity calculation with enhanced logic for compound names
function calculateSimilarity(extracted, contactName) {
  const normalize = str => str.toLowerCase().replace(/[^\w\s&]/g, ' ').replace(/\s+/g, ' ').trim();
  
  const norm1 = normalize(extracted);
  const norm2 = normalize(contactName);
  
  console.log(`  Normalized: "${norm1}" vs "${norm2}"`);
  
  // Direct match
  if (norm1 === norm2) {
    console.log(`  ✅ Exact match: 100%`);
    return 1.0;
  }
  
  // Check containment (including compound names)
  if (norm1.includes(norm2) || norm2.includes(norm1)) {
    console.log(`  ✅ Containment match: 90%`);
    return 0.9;
  }
  
  // Check if all words in extracted appear in contact name
  const words1 = norm1.split(' ').filter(w => w.length > 1);
  const words2 = norm2.split(' ').filter(w => w.length > 1);
  
  let matchingWords = 0;
  for (const word1 of words1) {
    for (const word2 of words2) {
      if (word1 === word2) {
        matchingWords++;
        break;
      }
    }
  }
  
  const wordMatchRatio = matchingWords / Math.max(words1.length, words2.length);
  console.log(`  📝 Word matches: ${matchingWords}/${Math.max(words1.length, words2.length)} (${Math.round(wordMatchRatio * 100)}%)`);
  
  if (wordMatchRatio >= 0.7) {
    return wordMatchRatio * 0.8; // Good match
  }
  
  return 0;
}

const extractedNames = extractNamesFromTitle(meetingTitle);
console.log(`🎯 Extracted names: ${JSON.stringify(extractedNames)}`);

if (extractedNames.length > 0) {
  const extractedName = extractedNames[0];
  const fullContactName = `${contactData.firstName} ${contactData.lastName}`;
  
  console.log(`\n🧮 Similarity Analysis:`);
  const similarity = calculateSimilarity(extractedName, fullContactName);
  const confidence = Math.round(similarity * 95); // Use 95% for exact matches
  
  console.log(`\n🎯 FINAL RESULT:`);
  console.log(`📊 Similarity: ${Math.round(similarity * 100)}%`);
  console.log(`🔥 Confidence: ${confidence}%`);
  console.log(`📝 Method: title_direct`);
  console.log(`✅ Match Quality: ${confidence >= 60 ? 'EXCELLENT' : 'POOR'}`);
  
  if (confidence >= 60) {
    console.log(`\n🎉 Perfect match found for compound name!`);
    console.log(`📧 Email: ${contactData.email}`);
    console.log(`👥 Names: "${extractedName}" matches "${fullContactName}"`);
  }
}