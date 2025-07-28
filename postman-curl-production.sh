#!/bin/bash

# Option 1: Try with the OIDC session cookie
curl --location 'https://app.effortlessva.ai/api/ghl/contacts' \
--header 'Accept: application/json' \
--header 'Cookie: _oidc_session=YOUR_OIDC_SESSION_VALUE; _oidc_session.legacy=YOUR_LEGACY_VALUE; _oidc_session.sig=YOUR_SIG_VALUE'

# Option 2: Try with all cookies from your browser
# Copy all cookies from DevTools > Application > Cookies
curl --location 'https://app.effortlessva.ai/api/ghl/contacts' \
--header 'Accept: application/json' \
--header 'Cookie: _cf_bm=3PTke_...; _stripe_mid=facb74f...; cfuvid=XnE54...; _dd_s=logs=1...; _ga=GA1.2...; _ga_MPJY3F1YEL=GS2.2.s...; _gcl_au=1.1.186...; _gid=GA1.2...; _oidc_session=gANeg...; _oidc_session.legacy=W1tGSw...; _oidc_session.sig=SwuGF...; _oidc_session.sig=b6TXx...; _tt_enable_cookie=1; _ttp=01JWJ...; ajs_anonymous_id=34c950...; ajs_user_id=311128...; amplitudeSessionId=175371...; connect.sid=eyJhbG...; ld_uid=311128...; ph_phc_TXdpocIsqk1m01LwKGqbP41r7WCeJfqMx1eJ5YR84R3_posthog=%7B%22distinct_id%22%3A%22311128%22%2C%22%24sesid%22%3A%5B175369...; replit_authed=1; ttcsid=175369...; ttcsid_D004GE3...=175370...'

# Instructions for Postman:
# 1. Import this curl command into Postman
# 2. Go to the Headers tab
# 3. Find the Cookie header
# 4. Replace the placeholder values with your actual cookie values from the browser
#
# To get all cookies at once:
# 1. In Chrome DevTools > Console, run:
#    document.cookie
# 2. Copy the entire output
# 3. Paste it as the Cookie header value in Postman