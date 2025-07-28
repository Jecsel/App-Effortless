#!/bin/bash

# Test GHL Contacts endpoint in production
# You can import this curl command into Postman using "Import > Raw Text"

curl --location 'https://app.effortlessva.ai/api/ghl/contacts' \
--header 'Accept: application/json' \
--header 'Cookie: zoom-analytics-prod=YOUR_SESSION_COOKIE_HERE'

# Notes for Postman:
# 1. In Postman, go to the "Cookies" section
# 2. Add a cookie with:
#    - Name: zoom-analytics-prod
#    - Value: Your session cookie value from browser
#    - Domain: app.effortlessva.ai
#    - Path: /
#
# To get your session cookie:
# 1. Open Chrome DevTools (F12) on https://app.effortlessva.ai/customers
# 2. Go to Application > Cookies > https://app.effortlessva.ai
# 3. Copy the value of "zoom-analytics-prod" cookie
#
# Alternative: Use Postman Interceptor to capture browser cookies automatically