// Test the specific Kirby & Brad Walker matching case

// Test data from the user's screenshots
const meetingTitle = "TradieVA Strategy Session (Website) - Kirby & Brad Walker";
const contactName = "kirby & brad walker";
const contactEmail = "admin@newstyleprojects.com.au";

// Simulate the title matching logic
function calculateLevenshteinSimilarity(str1, str2) {
  const normalize = (str) => str.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const normalized1 = normalize(str1);
  const normalized2 = normalize(str2);
  
  const distance = levenshteinDistance(normalized1, normalized2);
  const maxLength = Math.max(normalized1.length, normalized2.length);
  const similarity = ((maxLength - distance) / maxLength) * 100;
  
  return {
    similarity: Math.round(similarity),
    normalized1,
    normalized2,
    distance
  };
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

// Test the matching
console.log("Testing Kirby & Brad Walker matching:");
console.log("Meeting Title:", meetingTitle);
console.log("Contact Name:", contactName);
console.log("Contact Email:", contactEmail);
console.log();

const result = calculateLevenshteinSimilarity(meetingTitle, contactName);
console.log("Similarity Analysis:");
console.log("- Normalized meeting title:", result.normalized1);
console.log("- Normalized contact name:", result.normalized2);
console.log("- Levenshtein distance:", result.distance);
console.log("- Similarity percentage:", result.similarity + "%");
console.log("- Threshold (60%):", result.similarity >= 60 ? "PASS ✅" : "FAIL ❌");

if (result.similarity >= 60) {
  console.log("\n🎯 This should be a successful title match!");
  console.log("Expected confidence: 85%");
  console.log("Expected method: title_calendar");
  console.log("Contact email to match:", contactEmail);
} else {
  console.log("\n❌ This would not match with current threshold");
}