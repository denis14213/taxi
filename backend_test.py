#!/usr/bin/env python3
"""
Taxi242 Backend API Testing Suite
Tests all backend APIs including authentication, driver management, and ride flow
"""

import requests
import json
import time
from typing import Dict, Any, Optional

# Backend URL from frontend .env
BACKEND_URL = "https://rideshare-app-277.preview.emergentagent.com/api"

# Test credentials
CLIENT_CREDENTIALS = {
    "phone": "+242066001122",
    "password": "test1234"
}

DRIVER_CREDENTIALS = {
    "phone": "+242066003344", 
    "password": "driver1234"
}

class Taxi242APITester:
    def __init__(self):
        self.client_token = None
        self.driver_token = None
        self.test_results = []
        self.created_ride_id = None
        
    def log_result(self, test_name: str, success: bool, message: str, details: Any = None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        if details and not success:
            print(f"   Details: {details}")
    
    def make_request(self, method: str, endpoint: str, data: Dict = None, token: str = None, params: Dict = None) -> tuple:
        """Make HTTP request with error handling"""
        url = f"{BACKEND_URL}{endpoint}"
        headers = {"Content-Type": "application/json"}
        
        if token:
            headers["Authorization"] = f"Bearer {token}"
            
        try:
            if method.upper() == "GET":
                response = requests.get(url, headers=headers, params=params, timeout=30)
            elif method.upper() == "POST":
                response = requests.post(url, headers=headers, json=data, timeout=30)
            elif method.upper() == "PUT":
                response = requests.put(url, headers=headers, json=data, params=params, timeout=30)
            else:
                return False, f"Unsupported method: {method}", None
                
            return True, response.status_code, response.json() if response.content else {}
            
        except requests.exceptions.RequestException as e:
            return False, f"Request failed: {str(e)}", None
        except json.JSONDecodeError:
            return False, f"Invalid JSON response", response.text if 'response' in locals() else None
    
    # ==================== AUTHENTICATION TESTS ====================
    
    def test_client_registration(self):
        """Test client user registration"""
        data = {
            "phone": CLIENT_CREDENTIALS["phone"],
            "password": CLIENT_CREDENTIALS["password"],
            "full_name": "Test Client User",
            "user_type": "client"
        }
        
        success, status_code, response = self.make_request("POST", "/auth/register", data)
        
        if success and status_code == 200:
            if "access_token" in response and "user" in response:
                self.client_token = response["access_token"]
                self.log_result("Client Registration", True, "Client registered successfully")
                return True
            else:
                self.log_result("Client Registration", False, "Missing token or user in response", response)
        else:
            # Registration might fail if user already exists, try login instead
            if status_code == 400 and "déjà utilisé" in str(response):
                return self.test_client_login()
            self.log_result("Client Registration", False, f"Status: {status_code}", response)
        return False
    
    def test_driver_registration(self):
        """Test driver user registration"""
        data = {
            "phone": DRIVER_CREDENTIALS["phone"],
            "password": DRIVER_CREDENTIALS["password"],
            "full_name": "Test Driver User",
            "user_type": "driver"
        }
        
        success, status_code, response = self.make_request("POST", "/auth/register", data)
        
        if success and status_code == 200:
            if "access_token" in response and "user" in response:
                self.driver_token = response["access_token"]
                self.log_result("Driver Registration", True, "Driver registered successfully")
                return True
            else:
                self.log_result("Driver Registration", False, "Missing token or user in response", response)
        else:
            # Registration might fail if user already exists, try login instead
            if status_code == 400 and "déjà utilisé" in str(response):
                return self.test_driver_login()
            self.log_result("Driver Registration", False, f"Status: {status_code}", response)
        return False
    
    def test_client_login(self):
        """Test client login"""
        success, status_code, response = self.make_request("POST", "/auth/login", CLIENT_CREDENTIALS)
        
        if success and status_code == 200:
            if "access_token" in response and "user" in response:
                self.client_token = response["access_token"]
                self.log_result("Client Login", True, "Client login successful")
                return True
            else:
                self.log_result("Client Login", False, "Missing token or user in response", response)
        else:
            self.log_result("Client Login", False, f"Status: {status_code}", response)
        return False
    
    def test_driver_login(self):
        """Test driver login"""
        success, status_code, response = self.make_request("POST", "/auth/login", DRIVER_CREDENTIALS)
        
        if success and status_code == 200:
            if "access_token" in response and "user" in response:
                self.driver_token = response["access_token"]
                self.log_result("Driver Login", True, "Driver login successful")
                return True
            else:
                self.log_result("Driver Login", False, "Missing token or user in response", response)
        else:
            self.log_result("Driver Login", False, f"Status: {status_code}", response)
        return False
    
    def test_get_current_user_client(self):
        """Test get current user for client"""
        if not self.client_token:
            self.log_result("Get Current User (Client)", False, "No client token available")
            return False
            
        success, status_code, response = self.make_request("GET", "/auth/me", token=self.client_token)
        
        if success and status_code == 200:
            if "id" in response and "user_type" in response:
                self.log_result("Get Current User (Client)", True, "Client user data retrieved")
                return True
            else:
                self.log_result("Get Current User (Client)", False, "Missing user data", response)
        else:
            self.log_result("Get Current User (Client)", False, f"Status: {status_code}", response)
        return False
    
    def test_get_current_user_driver(self):
        """Test get current user for driver"""
        if not self.driver_token:
            self.log_result("Get Current User (Driver)", False, "No driver token available")
            return False
            
        success, status_code, response = self.make_request("GET", "/auth/me", token=self.driver_token)
        
        if success and status_code == 200:
            if "id" in response and "user_type" in response:
                self.log_result("Get Current User (Driver)", True, "Driver user data retrieved")
                return True
            else:
                self.log_result("Get Current User (Driver)", False, "Missing user data", response)
        else:
            self.log_result("Get Current User (Driver)", False, f"Status: {status_code}", response)
        return False
    
    # ==================== DRIVER PROFILE TESTS ====================
    
    def test_create_driver_profile(self):
        """Test creating driver profile"""
        if not self.driver_token:
            self.log_result("Create Driver Profile", False, "No driver token available")
            return False
            
        data = {
            "vehicle_type": "taxi",
            "vehicle_brand": "Toyota",
            "vehicle_model": "Corolla",
            "vehicle_color": "Blanc",
            "license_plate": "ABC-123-CD"
        }
        
        success, status_code, response = self.make_request("POST", "/driver/profile", data, self.driver_token)
        
        if success and status_code == 200:
            if "profile" in response:
                self.log_result("Create Driver Profile", True, "Driver profile created successfully")
                return True
            else:
                self.log_result("Create Driver Profile", False, "Missing profile in response", response)
        else:
            # Profile might already exist
            if status_code == 400 and "déjà existant" in str(response):
                self.log_result("Create Driver Profile", True, "Profile already exists (expected)")
                return True
            self.log_result("Create Driver Profile", False, f"Status: {status_code}", response)
        return False
    
    def test_get_driver_profile(self):
        """Test getting driver profile"""
        if not self.driver_token:
            self.log_result("Get Driver Profile", False, "No driver token available")
            return False
            
        success, status_code, response = self.make_request("GET", "/driver/profile", token=self.driver_token)
        
        if success and status_code == 200:
            if "user_id" in response and "vehicle_type" in response:
                self.log_result("Get Driver Profile", True, "Driver profile retrieved successfully")
                return True
            else:
                self.log_result("Get Driver Profile", False, "Missing profile data", response)
        else:
            self.log_result("Get Driver Profile", False, f"Status: {status_code}", response)
        return False
    
    def test_toggle_driver_availability(self):
        """Test toggling driver availability"""
        if not self.driver_token:
            self.log_result("Toggle Driver Availability", False, "No driver token available")
            return False
            
        # Set to available
        success, status_code, response = self.make_request("PUT", "/driver/availability", 
                                                         params={"is_available": True}, 
                                                         token=self.driver_token)
        
        if success and status_code == 200:
            if "is_available" in response:
                self.log_result("Toggle Driver Availability", True, "Driver availability updated")
                return True
            else:
                self.log_result("Toggle Driver Availability", False, "Missing availability status", response)
        else:
            self.log_result("Toggle Driver Availability", False, f"Status: {status_code}", response)
        return False
    
    def test_get_driver_earnings(self):
        """Test getting driver earnings"""
        if not self.driver_token:
            self.log_result("Get Driver Earnings", False, "No driver token available")
            return False
            
        success, status_code, response = self.make_request("GET", "/driver/earnings", token=self.driver_token)
        
        if success and status_code == 200:
            if "total_earnings" in response and "total_rides" in response:
                self.log_result("Get Driver Earnings", True, f"Earnings: {response.get('total_earnings', 0)} XAF")
                return True
            else:
                self.log_result("Get Driver Earnings", False, "Missing earnings data", response)
        else:
            self.log_result("Get Driver Earnings", False, f"Status: {status_code}", response)
        return False
    
    # ==================== RIDE TESTS ====================
    
    def test_estimate_ride(self):
        """Test ride fare estimation"""
        if not self.client_token:
            self.log_result("Estimate Ride", False, "No client token available")
            return False
            
        data = {
            "pickup_location": {
                "latitude": -4.2634,
                "longitude": 15.2429,
                "address": "Centre-ville Brazzaville"
            },
            "destination_location": {
                "latitude": -4.2500,
                "longitude": 15.2600,
                "address": "Aéroport Maya-Maya"
            },
            "vehicle_type": "taxi",
            "payment_method": "cash"
        }
        
        success, status_code, response = self.make_request("POST", "/rides/estimate", data, self.client_token)
        
        if success and status_code == 200:
            if "estimated_fare" in response and "distance_km" in response:
                self.log_result("Estimate Ride", True, f"Fare: {response['estimated_fare']} XAF, Distance: {response['distance_km']} km")
                return True
            else:
                self.log_result("Estimate Ride", False, "Missing estimation data", response)
        else:
            self.log_result("Estimate Ride", False, f"Status: {status_code}", response)
        return False
    
    def test_create_ride(self):
        """Test creating a new ride"""
        if not self.client_token:
            self.log_result("Create Ride", False, "No client token available")
            return False
            
        data = {
            "pickup_location": {
                "latitude": -4.2634,
                "longitude": 15.2429,
                "address": "Centre-ville Brazzaville"
            },
            "destination_location": {
                "latitude": -4.2500,
                "longitude": 15.2600,
                "address": "Aéroport Maya-Maya"
            },
            "vehicle_type": "taxi",
            "payment_method": "cash"
        }
        
        success, status_code, response = self.make_request("POST", "/rides", data, self.client_token)
        
        if success and status_code == 200:
            if "ride" in response and "id" in response["ride"]:
                self.created_ride_id = response["ride"]["id"]
                self.log_result("Create Ride", True, f"Ride created with ID: {self.created_ride_id}")
                return True
            else:
                self.log_result("Create Ride", False, "Missing ride data", response)
        else:
            self.log_result("Create Ride", False, f"Status: {status_code}", response)
        return False
    
    def test_accept_ride(self):
        """Test driver accepting a ride"""
        if not self.driver_token:
            self.log_result("Accept Ride", False, "No driver token available")
            return False
            
        if not self.created_ride_id:
            self.log_result("Accept Ride", False, "No ride ID available")
            return False
            
        success, status_code, response = self.make_request("PUT", f"/rides/{self.created_ride_id}/accept", 
                                                         token=self.driver_token)
        
        if success and status_code == 200:
            self.log_result("Accept Ride", True, "Ride accepted successfully")
            return True
        else:
            self.log_result("Accept Ride", False, f"Status: {status_code}", response)
        return False
    
    def test_complete_ride(self):
        """Test completing a ride"""
        if not self.driver_token:
            self.log_result("Complete Ride", False, "No driver token available")
            return False
            
        if not self.created_ride_id:
            self.log_result("Complete Ride", False, "No ride ID available")
            return False
            
        success, status_code, response = self.make_request("PUT", f"/rides/{self.created_ride_id}/complete", 
                                                         token=self.driver_token)
        
        if success and status_code == 200:
            if "final_fare" in response:
                self.log_result("Complete Ride", True, f"Ride completed, fare: {response['final_fare']} XAF")
                return True
            else:
                self.log_result("Complete Ride", False, "Missing final fare", response)
        else:
            self.log_result("Complete Ride", False, f"Status: {status_code}", response)
        return False
    
    def test_get_client_ride_history(self):
        """Test getting client ride history"""
        if not self.client_token:
            self.log_result("Get Client Ride History", False, "No client token available")
            return False
            
        success, status_code, response = self.make_request("GET", "/rides/history/client", token=self.client_token)
        
        if success and status_code == 200:
            if isinstance(response, list):
                self.log_result("Get Client Ride History", True, f"Retrieved {len(response)} rides")
                return True
            else:
                self.log_result("Get Client Ride History", False, "Response is not a list", response)
        else:
            self.log_result("Get Client Ride History", False, f"Status: {status_code}", response)
        return False
    
    # ==================== MAIN TEST RUNNER ====================
    
    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Taxi242 Backend API Tests")
        print("=" * 50)
        
        # Authentication Tests
        print("\n📱 AUTHENTICATION TESTS")
        print("-" * 30)
        self.test_client_registration()
        self.test_driver_registration()
        self.test_get_current_user_client()
        self.test_get_current_user_driver()
        
        # Driver Profile Tests
        print("\n🚗 DRIVER PROFILE TESTS")
        print("-" * 30)
        self.test_create_driver_profile()
        self.test_get_driver_profile()
        self.test_toggle_driver_availability()
        self.test_get_driver_earnings()
        
        # Ride Flow Tests
        print("\n🛣️ RIDE FLOW TESTS")
        print("-" * 30)
        self.test_estimate_ride()
        self.test_create_ride()
        
        # Small delay to ensure ride is created
        time.sleep(1)
        
        self.test_accept_ride()
        self.test_complete_ride()
        self.test_get_client_ride_history()
        
        # Summary
        print("\n📊 TEST SUMMARY")
        print("=" * 50)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        # Show failed tests
        failed_tests = [result for result in self.test_results if not result["success"]]
        if failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in failed_tests:
                print(f"  - {test['test']}: {test['message']}")
        
        return passed == total

if __name__ == "__main__":
    tester = Taxi242APITester()
    success = tester.run_all_tests()
    exit(0 if success else 1)