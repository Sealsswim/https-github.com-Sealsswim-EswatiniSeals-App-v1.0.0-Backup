import requests
import sys
import json
from datetime import datetime

class SwimAcademyAPITester:
    def __init__(self, base_url="https://seals-backup-app.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.user_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json() if response.content else {}
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")
                self.failed_tests.append({
                    'name': name,
                    'expected': expected_status,
                    'actual': response.status_code,
                    'response': response.text[:200]
                })
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                'name': name,
                'error': str(e)
            })
            return False, {}

    def test_health_check(self):
        """Test basic health check"""
        return self.run_test("Health Check", "GET", "health", 200)

    def test_seed_data(self):
        """Test seeding database with sample data"""
        success, response = self.run_test("Seed Database", "POST", "seed-data", 200)
        return success

    def test_login(self, email="admin@eswatiniseals.com", password="admin123"):
        """Test login and get token"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": email, "password": password}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            print(f"   Token obtained: {self.token[:20]}...")
            return True
        return False

    def test_get_me(self):
        """Test getting current user info"""
        return self.run_test("Get Current User", "GET", "auth/me", 200)

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        return self.run_test("Dashboard Stats", "GET", "dashboard/stats", 200)

    def test_students_crud(self):
        """Test students CRUD operations"""
        print("\n📚 Testing Students CRUD...")
        
        # Get all students
        success, students = self.run_test("Get All Students", "GET", "students", 200)
        if not success:
            return False
        
        print(f"   Found {len(students)} students")
        
        # Get first student details if exists
        if students:
            student_id = students[0]['id']
            success, student = self.run_test(f"Get Student {student_id}", "GET", f"students/{student_id}", 200)
            if not success:
                return False
        
        return True

    def test_coaches_crud(self):
        """Test coaches CRUD operations"""
        print("\n👨‍🏫 Testing Coaches CRUD...")
        
        # Get all coaches
        success, coaches = self.run_test("Get All Coaches", "GET", "coaches", 200)
        if not success:
            return False
        
        print(f"   Found {len(coaches)} coaches")
        
        # Get first coach details if exists
        if coaches:
            coach_id = coaches[0]['id']
            success, coach = self.run_test(f"Get Coach {coach_id}", "GET", f"coaches/{coach_id}", 200)
            if not success:
                return False
        
        return True

    def test_programs_crud(self):
        """Test programs CRUD operations"""
        print("\n📖 Testing Programs CRUD...")
        
        # Get all programs
        success, programs = self.run_test("Get All Programs", "GET", "programs", 200)
        if not success:
            return False
        
        print(f"   Found {len(programs)} programs")
        
        # Get first program details if exists
        if programs:
            program_id = programs[0]['id']
            success, program = self.run_test(f"Get Program {program_id}", "GET", f"programs/{program_id}", 200)
            if not success:
                return False
        
        return True

    def test_locations_crud(self):
        """Test locations CRUD operations"""
        print("\n📍 Testing Locations CRUD...")
        
        # Get all locations
        success, locations = self.run_test("Get All Locations", "GET", "locations", 200)
        if not success:
            return False
        
        print(f"   Found {len(locations)} locations")
        
        # Get first location details if exists
        if locations:
            location_id = locations[0]['id']
            success, location = self.run_test(f"Get Location {location_id}", "GET", f"locations/{location_id}", 200)
            if not success:
                return False
        
        return True

    def test_lessons_crud(self):
        """Test lessons CRUD operations"""
        print("\n📅 Testing Lessons CRUD...")
        
        # Get all lessons
        success, lessons = self.run_test("Get All Lessons", "GET", "lessons", 200)
        if not success:
            return False
        
        print(f"   Found {len(lessons)} lessons")
        
        # Get today's lessons
        today = datetime.now().strftime("%Y-%m-%d")
        success, today_lessons = self.run_test("Get Today's Lessons", "GET", f"lessons?date={today}", 200)
        if not success:
            return False
        
        print(f"   Found {len(today_lessons)} lessons for today")
        
        return True

    def test_activity_logs(self):
        """Test activity logs"""
        return self.run_test("Get Activity Logs", "GET", "activity-logs", 200)

    def test_notifications(self):
        """Test notifications"""
        return self.run_test("Get Notifications", "GET", "notifications", 200)

    def test_settings(self):
        """Test settings"""
        return self.run_test("Get Settings", "GET", "settings", 200)

    def test_reports(self):
        """Test report endpoints"""
        print("\n📊 Testing Reports...")
        
        # Test students CSV export
        success, _ = self.run_test("Students CSV Export", "GET", "reports/students/csv", 200)
        if not success:
            return False
        
        # Test lessons CSV export
        success, _ = self.run_test("Lessons CSV Export", "GET", "reports/lessons/csv", 200)
        if not success:
            return False
        
        # Test students PDF export
        success, _ = self.run_test("Students PDF Export", "GET", "reports/students/pdf", 200)
        if not success:
            return False
        
        return True

    def test_lesson_completion(self):
        """Test lesson completion functionality"""
        print("\n✅ Testing Lesson Completion...")
        
        # Get lessons to find one to complete
        success, lessons = self.run_test("Get Lessons for Completion", "GET", "lessons", 200)
        if not success:
            return False
        
        # Find a scheduled lesson
        scheduled_lesson = None
        for lesson in lessons:
            if lesson['status'] == 'scheduled':
                scheduled_lesson = lesson
                break
        
        if scheduled_lesson:
            lesson_id = scheduled_lesson['id']
            success, _ = self.run_test(
                f"Complete Lesson {lesson_id}", 
                "POST", 
                f"lessons/{lesson_id}/complete", 
                200,
                data={"notes": "Test completion"}
            )
            return success
        else:
            print("   No scheduled lessons found to complete")
            return True

    def test_calendar_endpoints(self):
        """Test calendar view endpoints"""
        print("\n📅 Testing Calendar Endpoints...")
        
        # Test calendar lessons endpoint
        success, events = self.run_test("Get Calendar Lessons", "GET", "calendar/lessons", 200)
        if not success:
            return False
        
        print(f"   Found {len(events)} calendar events")
        
        # Test with date filters
        from datetime import datetime, timedelta
        today = datetime.now().strftime("%Y-%m-%d")
        next_week = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
        
        success, filtered_events = self.run_test(
            "Get Calendar Lessons with Date Filter", 
            "GET", 
            f"calendar/lessons?start_date={today}&end_date={next_week}", 
            200
        )
        if not success:
            return False
        
        print(f"   Found {len(filtered_events)} events in date range")
        return True

    def test_bulk_lesson_scheduling(self):
        """Test bulk lesson scheduling"""
        print("\n📚 Testing Bulk Lesson Scheduling...")
        
        # Get students and other required data
        success, students = self.run_test("Get Students for Bulk", "GET", "students", 200)
        if not success or not students:
            print("   No students found for bulk scheduling")
            return False
        
        success, programs = self.run_test("Get Programs for Bulk", "GET", "programs", 200)
        if not success or not programs:
            print("   No programs found for bulk scheduling")
            return False
        
        success, coaches = self.run_test("Get Coaches for Bulk", "GET", "coaches", 200)
        if not success or not coaches:
            print("   No coaches found for bulk scheduling")
            return False
        
        success, locations = self.run_test("Get Locations for Bulk", "GET", "locations", 200)
        if not success or not locations:
            print("   No locations found for bulk scheduling")
            return False
        
        # Test bulk lesson creation
        student = students[0]
        program = programs[0]
        coach = coaches[0]
        location = locations[0]
        
        from datetime import datetime, timedelta
        start_date = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        
        bulk_data = {
            "student_id": student['id'],
            "program_id": program['id'],
            "coach_id": coach['id'],
            "location_id": location['id'],
            "start_date": start_date,
            "lesson_count": 3,
            "interval_days": 7
        }
        
        success, response = self.run_test(
            "Create Bulk Lessons", 
            "POST", 
            "lessons/bulk", 
            200,
            data=bulk_data
        )
        
        if success:
            print(f"   Successfully created {response.get('lessons_created', 0)} lessons")
        
        return success

    def test_email_notifications(self):
        """Test email notification endpoints (mocked)"""
        print("\n📧 Testing Email Notifications...")
        
        # Get a lesson to send reminder for
        success, lessons = self.run_test("Get Lessons for Email", "GET", "lessons", 200)
        if not success or not lessons:
            print("   No lessons found for email testing")
            return True
        
        # Find a scheduled lesson
        scheduled_lesson = None
        for lesson in lessons:
            if lesson['status'] == 'scheduled':
                scheduled_lesson = lesson
                break
        
        if scheduled_lesson:
            lesson_id = scheduled_lesson['id']
            success, _ = self.run_test(
                f"Send Lesson Reminder {lesson_id}", 
                "POST", 
                f"notifications/email/lesson-reminder/{lesson_id}", 
                200
            )
            return success
        else:
            print("   No scheduled lessons found for email reminder")
            return True

    def test_photo_upload_endpoint(self):
        """Test photo upload endpoint structure (without actual file)"""
        print("\n📸 Testing Photo Upload Endpoint...")
        
        # Test endpoint exists (will fail without file, but should not return 404)
        # This tests that the endpoint is properly configured
        success, _ = self.run_test(
            "Photo Upload Endpoint Check", 
            "POST", 
            "upload/photo", 
            422  # Expecting validation error without file
        )
        
        if success:
            print("   Photo upload endpoint is properly configured")
        
        return success

def main():
    print("🏊‍♂️ Eswatini Seals Swim Academy API Testing")
    print("=" * 50)
    
    tester = SwimAcademyAPITester()
    
    # Test sequence
    tests = [
        ("Health Check", tester.test_health_check),
        ("Seed Data", tester.test_seed_data),
        ("Login", tester.test_login),
        ("Get Current User", tester.test_get_me),
        ("Dashboard Stats", tester.test_dashboard_stats),
        ("Students CRUD", tester.test_students_crud),
        ("Coaches CRUD", tester.test_coaches_crud),
        ("Programs CRUD", tester.test_programs_crud),
        ("Locations CRUD", tester.test_locations_crud),
        ("Lessons CRUD", tester.test_lessons_crud),
        ("Activity Logs", tester.test_activity_logs),
        ("Notifications", tester.test_notifications),
        ("Settings", tester.test_settings),
        ("Reports", tester.test_reports),
        ("Lesson Completion", tester.test_lesson_completion),
        ("Calendar Endpoints", tester.test_calendar_endpoints),
        ("Bulk Lesson Scheduling", tester.test_bulk_lesson_scheduling),
        ("Email Notifications", tester.test_email_notifications),
        ("Photo Upload Endpoint", tester.test_photo_upload_endpoint),
    ]
    
    print(f"\nRunning {len(tests)} test suites...\n")
    
    for test_name, test_func in tests:
        print(f"\n🧪 Running {test_name} tests...")
        try:
            success = test_func()
            if not success:
                print(f"❌ {test_name} tests failed")
        except Exception as e:
            print(f"❌ {test_name} tests crashed: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 50)
    print("📊 FINAL TEST RESULTS")
    print("=" * 50)
    print(f"Total tests run: {tester.tests_run}")
    print(f"Tests passed: {tester.tests_passed}")
    print(f"Tests failed: {tester.tests_run - tester.tests_passed}")
    print(f"Success rate: {(tester.tests_passed / tester.tests_run * 100):.1f}%" if tester.tests_run > 0 else "0%")
    
    if tester.failed_tests:
        print(f"\n❌ Failed Tests ({len(tester.failed_tests)}):")
        for i, test in enumerate(tester.failed_tests, 1):
            print(f"{i}. {test['name']}")
            if 'error' in test:
                print(f"   Error: {test['error']}")
            else:
                print(f"   Expected: {test['expected']}, Got: {test['actual']}")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())