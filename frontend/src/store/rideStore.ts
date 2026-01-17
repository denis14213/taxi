import { create } from 'zustand';
import api from '../services/api';

export interface Location {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface Ride {
  id: string;
  client_id: string;
  driver_id?: string;
  pickup_location: Location;
  destination_location: Location;
  vehicle_type: 'taxi' | 'moto';
  status: 'pending' | 'accepted' | 'driver_arrived' | 'in_progress' | 'completed' | 'cancelled';
  payment_method: 'cash' | 'mobile_money';
  estimated_fare: number;
  final_fare?: number;
  distance_km: number;
  duration_minutes: number;
  created_at: string;
  driver_name?: string;
  driver_phone?: string;
  driver_rating?: number;
  vehicle_brand?: string;
  vehicle_model?: string;
  vehicle_color?: string;
  license_plate?: string;
  driver_location?: Location;
}

interface RideState {
  currentRide: Ride | null;
  rideHistory: Ride[];
  pendingRides: Ride[];
  isLoading: boolean;
  
  // Client actions
  estimateRide: (pickup: Location, destination: Location, vehicleType: string) => Promise<any>;
  createRide: (pickup: Location, destination: Location, vehicleType: string, paymentMethod: string) => Promise<Ride>;
  cancelRide: (rideId: string, reason?: string) => Promise<void>;
  rateRide: (rideId: string, rating: number) => Promise<void>;
  
  // Driver actions
  acceptRide: (rideId: string) => Promise<void>;
  arrivedAtPickup: (rideId: string) => Promise<void>;
  startRide: (rideId: string) => Promise<void>;
  completeRide: (rideId: string) => Promise<void>;
  
  // Common
  fetchRide: (rideId: string) => Promise<void>;
  fetchRideHistory: () => Promise<void>;
  fetchPendingRides: () => Promise<void>;
  setCurrentRide: (ride: Ride | null) => void;
  updateRideStatus: (rideId: string, status: string) => void;
}

export const useRideStore = create<RideState>((set, get) => ({
  currentRide: null,
  rideHistory: [],
  pendingRides: [],
  isLoading: false,

  estimateRide: async (pickup, destination, vehicleType) => {
    const response = await api.post('/rides/estimate', {
      pickup_location: pickup,
      destination_location: destination,
      vehicle_type: vehicleType,
    });
    return response.data;
  },

  createRide: async (pickup, destination, vehicleType, paymentMethod) => {
    set({ isLoading: true });
    try {
      const response = await api.post('/rides', {
        pickup_location: pickup,
        destination_location: destination,
        vehicle_type: vehicleType,
        payment_method: paymentMethod,
      });
      const ride = response.data.ride;
      set({ currentRide: ride, isLoading: false });
      return ride;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  cancelRide: async (rideId, reason) => {
    await api.put(`/rides/${rideId}/cancel`, null, { params: { reason } });
    set({ currentRide: null });
  },

  rateRide: async (rideId, rating) => {
    await api.put(`/rides/${rideId}/rate`, null, { params: { rating } });
  },

  acceptRide: async (rideId) => {
    await api.put(`/rides/${rideId}/accept`);
    await get().fetchRide(rideId);
  },

  arrivedAtPickup: async (rideId) => {
    await api.put(`/rides/${rideId}/arrived`);
    get().updateRideStatus(rideId, 'driver_arrived');
  },

  startRide: async (rideId) => {
    await api.put(`/rides/${rideId}/start`);
    get().updateRideStatus(rideId, 'in_progress');
  },

  completeRide: async (rideId) => {
    await api.put(`/rides/${rideId}/complete`);
    get().updateRideStatus(rideId, 'completed');
  },

  fetchRide: async (rideId) => {
    const response = await api.get(`/rides/${rideId}`);
    set({ currentRide: response.data });
  },

  fetchRideHistory: async () => {
    const response = await api.get('/rides/history/client');
    set({ rideHistory: response.data });
  },

  fetchPendingRides: async () => {
    const response = await api.get('/driver/pending-rides');
    set({ pendingRides: response.data });
  },

  setCurrentRide: (ride) => set({ currentRide: ride }),

  updateRideStatus: (rideId, status) => {
    const { currentRide } = get();
    if (currentRide && currentRide.id === rideId) {
      set({ currentRide: { ...currentRide, status: status as Ride['status'] } });
    }
  },
}));
