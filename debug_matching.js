// Quick debugging script to understand participant data structure
const fs = require('fs');

// Test participant and contact data structures
const testParticipant = {
  email: "test@example.com",
  name: "John Doe",
  phone: "+1234567890"
};

const testContact = {
  email: "test@example.com",
  firstName: "John",
  lastName: "Doe",
  phone: "1234567890"
};

console.log("Participant data:", JSON.stringify(testParticipant, null, 2));
console.log("Contact data:", JSON.stringify(testContact, null, 2));

// Test email variations
function generateEmailVariations(email) {
  const variations = [];
  const [localPart, domain] = email.split('@');
  
  if (!localPart || !domain) return variations;
  
  // Gmail variations
  if (domain.includes('gmail.com') || domain.includes('googlemail.com')) {
    variations.push(`${localPart.replace(/\./g, '')}@gmail.com`);
    variations.push(`${localPart.replace(/\./g, '')}@googlemail.com`);
  }
  
  // Common domain swaps
  const domainMap = {
    'gmail.com': ['googlemail.com'],
    'googlemail.com': ['gmail.com'],
    'yahoo.com': ['yahoo.co.uk', 'ymail.com'],
    'hotmail.com': ['outlook.com', 'live.com'],
    'outlook.com': ['hotmail.com', 'live.com']
  };
  
  const baseDomain = domain.toLowerCase();
  if (domainMap[baseDomain]) {
    domainMap[baseDomain].forEach(altDomain => {
      variations.push(`${localPart}@${altDomain}`);
    });
  }
  
  return variations;
}

console.log("Email variations for 'john.doe@gmail.com':", generateEmailVariations('john.doe@gmail.com'));