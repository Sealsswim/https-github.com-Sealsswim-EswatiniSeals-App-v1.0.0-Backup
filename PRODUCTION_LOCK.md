# 🔒 PRODUCTION LOCK - Eswatini Seals Swim Academy v1.1

## Lock Status: **LOCKED**
**Locked At:** 2026-01-13T20:55:00Z  
**Version:** 1.1.0  
**Release:** Landing Page + Guided Enrollment Flow

---

## 🚫 DO NOT MODIFY WITHOUT APPROVAL

The following components are production-locked and should not be modified without explicit approval:

### Core Files (LOCKED)
| File | Purpose | Size |
|------|---------|------|
| `/app/frontend/src/pages/LandingPage.jsx` | Main landing page with admin edit mode | 65KB |
| `/app/frontend/src/pages/ProgramEnrollment.jsx` | Program enrollment form | 20KB |
| `/app/frontend/src/pages/Login.jsx` | Login with redirect support | - |
| `/app/frontend/src/App.js` | Routes with enrollment flow | - |
| `/app/frontend/src/lib/api.js` | API functions including landing/enrollment | - |
| `/app/backend/server.py` | Full backend with landing config endpoints | 144KB |

### Environment Configuration (LOCKED)
```env
# frontend/.env
REACT_APP_BACKEND_URL=https://seals-backup-app.preview.emergentagent.com
REACT_APP_LIVE_APP_URL=https://seals-backup-app.preview.emergentagent.com
WDS_SOCKET_PORT=443
ENABLE_HEALTH_CHECK=false

# backend/.env
MONGO_URL="mongodb://localhost:27017"
DB_NAME="test_database"
CORS_ORIGINS="*"
JWT_SECRET_KEY="eswatini-seals-super-secret-key-2025"
```

---

## ✅ Features Preserved

### Landing Page Sections
- [x] Hero Section with animated image carousel
- [x] Programs Section (Holiday E845, Saturday E580, Adult E650)
- [x] Features & Benefits (6 cards)
- [x] App Integration with role explanations
- [x] Certificate Preview
- [x] Testimonials Carousel (auto-rotating)
- [x] Locations (4 pools with real addresses)
- [x] Contact Section with WhatsApp (7681 7515)
- [x] Footer with social links

### Admin Editability
- [x] Programs: name, description, fee, schedule, locations, images, flyers, videos
- [x] Locations: name, address, phone, schedule, programs, map URL
- [x] Testimonials: add/edit/delete with images
- [x] Features: title, description, icon, images, videos
- [x] Contact: WhatsApp, phone, email, social media

### Guided Enrollment Flow
- [x] "Enroll" buttons deep-link to live app
- [x] Opens new tab (landing page stays open)
- [x] URL format: `/login?redirect=/enroll/{program}`
- [x] Program context preserved after login
- [x] WhatsApp fallback support

---

## 🔗 URLs

| Component | URL |
|-----------|-----|
| Landing Page | https://seals-backup-app.preview.emergentagent.com/ |
| Dashboard | https://seals-backup-app.preview.emergentagent.com/dashboard |
| Login | https://seals-backup-app.preview.emergentagent.com/login |
| Enrollment | https://seals-backup-app.preview.emergentagent.com/enroll/{program} |

---

## 🔑 Test Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@eswatiniseals.com | admin123 |
| Manager | manager@eswatiniseals.com | manager123 |
| Coach | coach@eswatiniseals.com | coach123 |
| Viewer | viewer@eswatiniseals.com | viewer123 |
| Parent | parent@eswatiniseals.com | parent123 |
| Student | student@eswatiniseals.com | student123 |

---

## 📋 API Endpoints (v1.1)

### Landing Page Config (Public + Admin)
```
GET  /api/landing/config           # Get all landing page content
PUT  /api/landing/config           # Update config (admin only)
PUT  /api/landing/programs/{id}    # Update program (admin only)
PUT  /api/landing/locations/{id}   # Update location (admin only)
POST /api/landing/testimonials     # Add testimonial (admin only)
PUT  /api/landing/testimonials/{id}# Update testimonial (admin only)
DELETE /api/landing/testimonials/{id} # Delete testimonial (admin only)
PUT  /api/landing/features/{id}    # Update feature (admin only)
```

### Enrollment Requests
```
POST /api/enrollments              # Create enrollment request (authenticated)
GET  /api/enrollments              # List enrollments (filtered by role)
GET  /api/enrollments/{id}         # Get specific enrollment
POST /api/enrollments/{id}/approve # Approve enrollment (admin only)
POST /api/enrollments/{id}/reject  # Reject enrollment (admin only)
```

---

## 📍 Location Details (LOCKED)

| Pool | Address | Phone | Schedule |
|------|---------|-------|----------|
| Mbabane | Sidwashini Private Pool | 7681 7515 | By appointment |
| Manzini | Manzini Club | 7681 7515 | Mon–Sat, 9am–5pm |
| Ezulwini | Cuddle Puddle Hotsprings | 7681 7515 | Mon–Sun, 7am–5pm |
| Nhlangano | Shingili Plass | 7681 7515 | Saturdays, 8am–2pm |

---

## 💰 Program Pricing (LOCKED)

| Program | Duration | Schedule | Fee |
|---------|----------|----------|-----|
| Holiday | 4 weeks | 9:00am – 11:00am | E845 |
| Saturday | 4 weeks | 9:00am – 10:00am | E580 |
| Adult Learn-to-Swim | 10 sessions | 7:30am – 8:30am (Flexible) | E650 |

---

## ⚠️ Notes for Future Development

1. **Do not remove** `REACT_APP_LIVE_APP_URL` from frontend/.env - this controls deep-linking
2. **Do not modify** the enrollment redirect flow in Login.jsx and App.js
3. **Do not change** API routes for landing config - they're used by the CMS
4. **Database:** Landing config is stored in `landing_config` collection
5. **Database:** Enrollment requests are stored in `enrollment_requests` collection

---

## 🔄 To Resume Work

1. Check VERSION.json for current state
2. Run `sudo supervisorctl status` to verify services
3. Access landing page at `/` to verify
4. Login as admin to access edit mode
5. All editable content persists in MongoDB

**Last Verified:** 2026-01-13T20:55:00Z
