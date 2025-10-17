#!/bin/bash

# Test script for Key Tasks generation

echo "🧪 Testing Key Tasks Generation"
echo "================================"
echo ""

# Test data with simplified Core Role Objectives
TEST_DATA='{
  "step4Data": {
    "coreObjectives": [
      "Streamline operational processes that support business growth",
      "Improve efficiency and create scalable systems for future expansion",
      "Develop automated communication workflows for client engagement",
      "Implement robust financial tracking and reporting systems"
    ]
  }
}'

# You need a valid share token from an existing shared analysis
echo "To test the Key Tasks generation:"
echo ""
echo "1. First, get a valid share token from an existing shared analysis"
echo "2. Then run this command (replace <TOKEN> with your actual token):"
echo ""
echo "curl -X POST 'http://localhost:5000/api/shared-workflow/<TOKEN>/generate-tasks' \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -H 'Cookie: connect.sid=<SESSION_COOKIE>' \\"
echo "  -d '$TEST_DATA'"
echo ""
echo "Expected result: Key Tasks should be generated based on the Core Role Objectives"
echo ""
echo "To view the generated tasks:"
echo "curl 'http://localhost:5000/api/shared-workflow/<TOKEN>/step/5/data' \\"
echo "  -H 'Cookie: connect.sid=<SESSION_COOKIE>'"
echo ""
echo "✅ The Key Tasks fix has been deployed!"
echo ""
echo "What it fixes:"
echo "- Handles both old complex and new simple Core Role Objectives format"
echo "- Properly parses objectives whether they're strings or objects"
echo "- Generates structured Key Tasks in 4 categories: Communication, Bookkeeping, Operations/Compliance, Systems/Processes"
echo "- Displays tasks properly instead of '[object Object]'"