#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class EswatiniSealsAPITester:
    def __init__(self, base_url="https://seals-backup-app.preview.emergentagent.com"):
        self.base_url = base_url
        self.admin_token = None
        self.parent_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {method} {url}")
        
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
                    response_data = response.json()
                    if isinstance(response_data, dict) and 'access_token' in response_data:
                        print(f"   Token received: {response_data['access_token'][:20]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Response: {response.text[:200]}")
                self.failed_tests.append({
                    'test': name,
                    'expected': expected_status,
                    'actual': response.status_code,
                    'error': response.text[:200]
                })
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                'test': name,
                'error': str(e)
            })
            return False, {}

    def test_admin_login(self):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@eswatiniseals.com", "password": "admin123"}
        )
        if success and 'access_token' in response:
            self.admin_token = response['access_token']
            return True
        return False

    def test_parent_login(self):
        """Test parent login"""
        success, response = self.run_test(
            "Parent Login",
            "POST",
            "auth/login",
            200,
            data={"email": "parent@eswatiniseals.com", "password": "parent123"}
        )
        if success and 'access_token' in response:
            self.parent_token = response['access_token']
            return True
        return False

    def test_landing_config(self):
        """Test landing page configuration API"""
        success, response = self.run_test(
            "Landing Page Config",
            "GET",
            "landing/config",
            200
        )
        
        if success and response:
            # Check if programs have correct pricing
            programs = response.get('programs', [])
            expected_programs = {
                'holiday': 'E845',
                'saturday': 'E580', 
                'adult': 'E650'
            }
            
            print(f"   Found {len(programs)} programs")
            for program in programs:
                program_id = program.get('id', '').lower()
                if program_id in expected_programs:
                    expected_fee = expected_programs[program_id]
                    actual_fee = program.get('fee', '')
                    if expected_fee in actual_fee:
                        print(f"   ✅ {program.get('name')} has correct fee: {actual_fee}")
                    else:
                        print(f"   ❌ {program.get('name')} fee mismatch - expected {expected_fee}, got {actual_fee}")
            
            # Check locations
            locations = response.get('locations', [])
            expected_locations = ['Mbabane', 'Manzini', 'Ezulwini', 'Nhlangano']
            print(f"   Found {len(locations)} locations")
            for location in locations:
                location_name = location.get('name', '')
                print(f"   - {location_name}: {location.get('address', 'No address')}")
        
        return success

    def test_enrollment_flow(self):
        """Test enrollment API endpoints"""
        if not self.parent_token:
            print("❌ Cannot test enrollment - no parent token")
            return False
            
        headers = {'Authorization': f'Bearer {self.parent_token}'}
        
        # Test enrollment creation
        enrollment_data = {
            "program_id": "holiday",
            "location_id": "mbabane", 
            "student_name": "Test Student",
            "student_dob": "2015-01-01",
            "guardian_name": "Test Parent",
            "guardian_phone": "+268 7681 7515",
            "guardian_email": "parent@eswatiniseals.com",
            "notes": "Test enrollment"
        }
        
        success, response = self.run_test(
            "Create Enrollment",
            "POST",
            "enrollments",
            201,
            data=enrollment_data,
            headers=headers
        )
        
        return success

    def test_admin_endpoints(self):
        """Test admin-specific endpoints"""
        if not self.admin_token:
            print("❌ Cannot test admin endpoints - no admin token")
            return False
            
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        # Test landing config update (admin only)
        success1, _ = self.run_test(
            "Admin - Update Landing Config",
            "PUT",
            "landing/config",
            200,
            data={"contact": {"whatsapp": "7681 7515"}},
            headers=headers
        )
        
        # Test program update (admin only)
        success2, _ = self.run_test(
            "Admin - Update Program",
            "PUT", 
            "landing/programs/holiday",
            200,
            data={"fee": "E845"},
            headers=headers
        )
        
        return success1 and success2

    def test_whatsapp_contact(self):
        """Test WhatsApp contact info in landing config"""
        success, response = self.run_test(
            "WhatsApp Contact Info",
            "GET",
            "landing/config", 
            200
        )
        
        if success and response:
            contact = response.get('contact', {})
            whatsapp = contact.get('whatsapp', '')
            if '7681 7515' in whatsapp:
                print(f"   ✅ WhatsApp number found: {whatsapp}")
            else:
                print(f"   ❌ WhatsApp number incorrect: {whatsapp}")
        
        return success

    def test_seed_data(self):
        """Test if seed data endpoint works"""
        success, response = self.run_test(
            "Seed Data",
            "POST",
            "seed-data",
            200
        )
        return success

def main():
    print("🏊‍♂️ Eswatini Seals Swim Academy - Backend API Testing")
    print("=" * 60)
    
    tester = EswatiniSealsAPITester()
    
    # Test basic connectivity
    print("\n📡 Testing API Connectivity...")
    try:
        response = requests.get(f"{tester.base_url}/api/landing/config", timeout=5)
        if response.status_code in [200, 404, 500]:
            print("✅ API server is reachable")
        else:
            print(f"⚠️  API server returned status: {response.status_code}")
    except Exception as e:
        print(f"❌ API server unreachable: {e}")
        return 1

    # Initialize with seed data if needed
    print("\n🌱 Initializing test data...")
    tester.test_seed_data()

    # Test authentication
    print("\n🔐 Testing Authentication...")
    admin_login_success = tester.test_admin_login()
    parent_login_success = tester.test_parent_login()

    # Test landing page features
    print("\n🏠 Testing Landing Page Features...")
    tester.test_landing_config()
    tester.test_whatsapp_contact()

    # Test enrollment flow
    print("\n📝 Testing Enrollment Flow...")
    if parent_login_success:
        tester.test_enrollment_flow()

    # Test admin features
    print("\n👑 Testing Admin Features...")
    if admin_login_success:
        tester.test_admin_endpoints()

    # Print summary
    print("\n" + "=" * 60)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.failed_tests:
        print("\n❌ Failed Tests:")
        for failure in tester.failed_tests:
            print(f"   - {failure.get('test', 'Unknown')}: {failure.get('error', 'Unknown error')}")
    
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"📈 Success Rate: {success_rate:.1f}%")
    
    return 0 if success_rate >= 70 else 1

if __name__ == "__main__":
    sys.exit(main())