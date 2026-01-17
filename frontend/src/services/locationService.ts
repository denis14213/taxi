// Location Service - Abstraction layer for Google Maps integration
// Currently uses simulated data, ready for Google Maps API integration

import * as ExpoLocation from 'expo-location';

export interface LocationCoords {
  latitude: number;
  longitude: number;
}

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  coordinates: LocationCoords;
}

export interface RouteInfo {
  distance: number; // in km
  duration: number; // in minutes
  polyline?: string; // encoded polyline for map display
}

// Brazzaville coordinates for simulation
const BRAZZAVILLE_CENTER = { latitude: -4.2634, longitude: 15.2429 };

class LocationService {
  private googleMapsApiKey: string | null = null;

  // Set Google Maps API key when available
  setApiKey(key: string) {
    this.googleMapsApiKey = key;
  }

  // Check if real Google Maps is available
  isGoogleMapsEnabled(): boolean {
    return !!this.googleMapsApiKey;
  }

  // Get current device location
  async getCurrentLocation(): Promise<LocationCoords> {
    const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
    
    if (status !== 'granted') {
      // Return simulated location if permission denied
      return this.getSimulatedLocation();
    }

    try {
      const location = await ExpoLocation.getCurrentPositionAsync({
        accuracy: ExpoLocation.Accuracy.High,
      });
      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
    } catch (error) {
      return this.getSimulatedLocation();
    }
  }

  // Get simulated location (Brazzaville area)
  getSimulatedLocation(): LocationCoords {
    const offset = () => (Math.random() - 0.5) * 0.02;
    return {
      latitude: BRAZZAVILLE_CENTER.latitude + offset(),
      longitude: BRAZZAVILLE_CENTER.longitude + offset(),
    };
  }

  // Search for places (simulated)
  async searchPlaces(query: string): Promise<PlaceResult[]> {
    // TODO: Replace with Google Places API when key is available
    if (this.googleMapsApiKey) {
      // Real Google Places API call would go here
    }

    // Simulated popular places in Brazzaville
    const simulatedPlaces: PlaceResult[] = [
      {
        id: '1',
        name: 'Aéroport Maya-Maya',
        address: 'Boulevard Denis Sassou-Nguesso, Brazzaville',
        coordinates: { latitude: -4.2517, longitude: 15.2530 },
      },
      {
        id: '2',
        name: 'Marché Total',
        address: 'Avenue de la Paix, Brazzaville',
        coordinates: { latitude: -4.2689, longitude: 15.2847 },
      },
      {
        id: '3',
        name: 'Gare Centrale',
        address: 'Avenue Amilcar Cabral, Brazzaville',
        coordinates: { latitude: -4.2712, longitude: 15.2456 },
      },
      {
        id: '4',
        name: 'Université Marien Ngouabi',
        address: 'Avenue de l\'Université, Brazzaville',
        coordinates: { latitude: -4.2831, longitude: 15.2612 },
      },
      {
        id: '5',
        name: 'Hôpital Central',
        address: 'Boulevard Alfred Raoul, Brazzaville',
        coordinates: { latitude: -4.2598, longitude: 15.2789 },
      },
      {
        id: '6',
        name: 'Stade Alphonse Massamba-Débat',
        address: 'Avenue de la Base, Brazzaville',
        coordinates: { latitude: -4.2456, longitude: 15.2634 },
      },
    ];

    // Filter by query
    const lowerQuery = query.toLowerCase();
    return simulatedPlaces.filter(
      (place) =>
        place.name.toLowerCase().includes(lowerQuery) ||
        place.address.toLowerCase().includes(lowerQuery)
    );
  }

  // Get route information between two points
  async getRouteInfo(origin: LocationCoords, destination: LocationCoords): Promise<RouteInfo> {
    // TODO: Replace with Google Directions API when key is available
    if (this.googleMapsApiKey) {
      // Real Google Directions API call would go here
    }

    // Calculate approximate distance using Haversine formula
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(destination.latitude - origin.latitude);
    const dLon = this.toRad(destination.longitude - origin.longitude);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(origin.latitude)) *
        Math.cos(this.toRad(destination.latitude)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    // Estimate duration (assume 25 km/h average in city)
    const duration = Math.round((distance / 25) * 60) + 5;

    return {
      distance: Math.round(distance * 10) / 10,
      duration,
    };
  }

  // Reverse geocode (get address from coordinates)
  async reverseGeocode(coords: LocationCoords): Promise<string> {
    // TODO: Replace with Google Geocoding API when key is available
    if (this.googleMapsApiKey) {
      // Real Google Geocoding API call would go here
    }

    try {
      const results = await ExpoLocation.reverseGeocodeAsync(coords);
      if (results.length > 0) {
        const { street, city, district } = results[0];
        return [street, district, city].filter(Boolean).join(', ') || 'Brazzaville';
      }
    } catch (error) {
      // Fallback
    }
    
    return 'Brazzaville, Congo';
  }

  // Generate simulated driver locations near a point
  generateNearbyDrivers(center: LocationCoords, count: number = 5): LocationCoords[] {
    const drivers: LocationCoords[] = [];
    for (let i = 0; i < count; i++) {
      const offset = () => (Math.random() - 0.5) * 0.015;
      drivers.push({
        latitude: center.latitude + offset(),
        longitude: center.longitude + offset(),
      });
    }
    return drivers;
  }

  private toRad(deg: number): number {
    return (deg * Math.PI) / 180;
  }
}

export const locationService = new LocationService();
export default locationService;
