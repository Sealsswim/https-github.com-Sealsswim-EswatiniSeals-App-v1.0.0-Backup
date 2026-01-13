#!/bin/bash
# Eswatini Seals v1.1 - State Verification Script
# Run this to verify the locked state is intact

echo "=========================================="
echo "  Eswatini Seals v1.1 State Verification"
echo "=========================================="
echo ""

# Check VERSION.json
echo "📋 VERSION CHECK:"
if [ -f /app/VERSION.json ]; then
    VERSION=$(cat /app/VERSION.json | python3 -c "import sys, json; print(json.load(sys.stdin).get('version', 'UNKNOWN'))")
    STATUS=$(cat /app/VERSION.json | python3 -c "import sys, json; print(json.load(sys.stdin).get('status', 'UNKNOWN'))")
    echo "   Version: $VERSION"
    echo "   Status: $STATUS"
else
    echo "   ❌ VERSION.json not found!"
fi
echo ""

# Check services
echo "🔧 SERVICES:"
sudo supervisorctl status | while read line; do
    echo "   $line"
done
echo ""

# Check backend health
echo "🏥 BACKEND HEALTH:"
HEALTH=$(curl -s http://localhost:8001/api/health 2>/dev/null)
if [ -n "$HEALTH" ]; then
    echo "   $HEALTH"
else
    echo "   ❌ Backend not responding!"
fi
echo ""

# Check landing config
echo "📄 LANDING CONFIG:"
CONFIG=$(curl -s http://localhost:8001/api/landing/config 2>/dev/null)
if [ -n "$CONFIG" ]; then
    PROGRAMS=$(echo $CONFIG | python3 -c "import sys, json; print(len(json.load(sys.stdin).get('programs', [])))")
    LOCATIONS=$(echo $CONFIG | python3 -c "import sys, json; print(len(json.load(sys.stdin).get('locations', [])))")
    TESTIMONIALS=$(echo $CONFIG | python3 -c "import sys, json; print(len(json.load(sys.stdin).get('testimonials', [])))")
    FEATURES=$(echo $CONFIG | python3 -c "import sys, json; print(len(json.load(sys.stdin).get('features', [])))")
    echo "   Programs: $PROGRAMS"
    echo "   Locations: $LOCATIONS"
    echo "   Testimonials: $TESTIMONIALS"
    echo "   Features: $FEATURES"
else
    echo "   ❌ Landing config not accessible!"
fi
echo ""

# Check key files
echo "📁 KEY FILES:"
FILES=(
    "/app/frontend/src/pages/LandingPage.jsx"
    "/app/frontend/src/pages/ProgramEnrollment.jsx"
    "/app/frontend/src/pages/Login.jsx"
    "/app/frontend/src/App.js"
    "/app/backend/server.py"
)
for FILE in "${FILES[@]}"; do
    if [ -f "$FILE" ]; then
        SIZE=$(ls -lh "$FILE" | awk '{print $5}')
        echo "   ✅ $FILE ($SIZE)"
    else
        echo "   ❌ $FILE NOT FOUND!"
    fi
done
echo ""

# Check environment
echo "🔐 ENVIRONMENT:"
if grep -q "REACT_APP_LIVE_APP_URL" /app/frontend/.env 2>/dev/null; then
    LIVE_URL=$(grep "REACT_APP_LIVE_APP_URL" /app/frontend/.env | cut -d'=' -f2)
    echo "   LIVE_APP_URL: $LIVE_URL"
else
    echo "   ⚠️ REACT_APP_LIVE_APP_URL not set (integrated mode)"
fi
echo ""

echo "=========================================="
echo "  Verification Complete"
echo "=========================================="
