// Test Paul Higgins matching specifically

function extractNamesFromTitle(title) {
  const names = [];
  
  // Special handling for "TradieVA Strategy Session" pattern - most specific first
  const tradiePattern = /TradieVA\s+Strategy\s+Session[^-]*-\s*(.+?)(?:\s*\(|$)/i;
  const tradieMatch = tradiePattern.exec(title);
  if (tradieMatch) {
    const name = tradieMatch[1].trim();
    if (name.length > 2) {
      names.push(name);
    }
  }
  
  // Common patterns for extracting names from meeting titles
  const patterns = [
    // "Title - Name" or "Title: Name"
    /[-:]\s*(.+?)(?:\s*\(|$)/g,
    // "Name's meeting" or "Meeting with Name"
    /(?:with\s+|'s\s+)([A-Za-z\s&]+?)(?:\s|$)/gi,
    // Names in parentheses
    /\(([A-Za-z\s&]+?)\)/g,
    // Last part after common separators
    /(?:[-–—]|with)\s*([A-Za-z\s&]+?)$/gi
  ];
  
  for (const pattern of patterns) {
    let match;
    pattern.lastIndex = 0; // Reset regex state
    while ((match = pattern.exec(title)) !== null) {
      const name = match[1].trim();
      if (name.length > 2) {
        names.push(name);
      }
    }
  }
  
  return [...new Set(names)];
}

function calculateTitleSimilarity(meetingTitle, contactName) {
  if (!meetingTitle || !contactName) return 0;
  
  // Extract name from meeting title
  const extractedNames = extractNamesFromTitle(meetingTitle);
  
  // Normalize contact name
  const normalizeContact = (str) => {
    return str.toLowerCase()
      .replace(/[^\w\s&]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };
  
  const normalizedContact = normalizeContact(contactName);
  
  // Test each extracted name against the contact name
  let bestSimilarity = 0;
  
  for (const extractedName of extractedNames) {
    const normalizedExtracted = normalizeContact(extractedName);
    
    console.log(`  Testing: "${normalizedExtracted}" vs "${normalizedContact}"`);
    
    // Calculate Levenshtein similarity
    const distance = levenshteinDistance(normalizedExtracted, normalizedContact);
    const maxLength = Math.max(normalizedExtracted.length, normalizedContact.length);
    
    if (maxLength > 0) {
      const similarity = 1 - (distance / maxLength);
      bestSimilarity = Math.max(bestSimilarity, similarity);
      console.log(`    Levenshtein similarity: ${Math.round(similarity * 100)}%`);
    }
    
    // Also check if contact name is contained within the extracted name or vice versa
    if (normalizedExtracted.includes(normalizedContact) || normalizedContact.includes(normalizedExtracted)) {
      bestSimilarity = Math.max(bestSimilarity, 0.8); // High confidence for containment
      console.log(`    Containment match: 80%`);
    }
  }
  
  return bestSimilarity;
}

function levenshteinDistance(str1, str2) {
  const matrix = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
}

// Test Paul Higgins matching
const meetingTitle = "TradieVA Strategy Session (Collaboration) - Paul Higgins";
const potentialMatches = [
  "Paul Higgins",
  "Paul J Higgins", 
  "P Higgins",
  "Paul",
  "Higgins",
  "Paul H"
];

console.log("Testing Paul Higgins matching:");
console.log("Meeting Title:", meetingTitle);
console.log();

console.log("Step 1: Extract names from meeting title");
const extractedNames = extractNamesFromTitle(meetingTitle);
console.log("Extracted names:", extractedNames);
console.log();

console.log("Step 2: Test against potential contact names");
for (const contactName of potentialMatches) {
  console.log(`\nTesting against: "${contactName}"`);
  const similarity = calculateTitleSimilarity(meetingTitle, contactName);
  const confidence = Math.round(similarity * 85);
  const pass = similarity >= 0.6 ? "PASS ✅" : "FAIL ❌";
  
  console.log(`  Final similarity: ${Math.round(similarity * 100)}%`);
  console.log(`  Confidence: ${confidence}%`);
  console.log(`  Threshold (60%): ${pass}`);
}