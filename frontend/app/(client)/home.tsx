import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/authStore';
import { useRideStore, Location, Ride } from '../../src/store/rideStore';
import locationService from '../../src/services/locationService';
import SimulatedMap from '../../src/components/SimulatedMap';

const { width } = Dimensions.get('window');

type VehicleType = 'taxi' | 'moto';
type PaymentMethod = 'cash' | 'mobile_money';

interface FareEstimate {
  distance_km: number;
  duration_minutes: number;
  estimated_fare: number;
}

export default function ClientHomeScreen() {
  const { user } = useAuthStore();
  const { createRide, currentRide, fetchRide, cancelRide, setCurrentRide } = useRideStore();
  
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [pickup, setPickup] = useState<Location | null>(null);
  const [destination, setDestination] = useState<Location | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('taxi');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [fareEstimate, setFareEstimate] = useState<FareEstimate | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [searchingDriver, setSearchingDriver] = useState(false);

  useEffect(() => {
    initLocation();
  }, []);

  useEffect(() => {
    // Poll for ride updates if there's a current ride
    if (currentRide && ['pending', 'accepted', 'driver_arrived', 'in_progress'].includes(currentRide.status)) {
      const interval = setInterval(() => {
        fetchRide(currentRide.id);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [currentRide?.id, currentRide?.status]);

  const initLocation = async () => {
    try {
      const location = await locationService.getCurrentLocation();
      setCurrentLocation(location);
      const address = await locationService.reverseGeocode(location);
      setPickup({ ...location, address });
      setPickupAddress(address);
    } catch (error) {
      console.log('Location error:', error);
    }
  };

  const handleEstimateFare = async () => {
    if (!pickup || !destinationAddress.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer une destination');
      return;
    }

    setIsLoading(true);
    try {
      // Simulate destination coordinates
      const destLocation: Location = {
        latitude: pickup.latitude + (Math.random() - 0.5) * 0.03,
        longitude: pickup.longitude + (Math.random() - 0.5) * 0.03,
        address: destinationAddress,
      };
      setDestination(destLocation);

      const routeInfo = await locationService.getRouteInfo(pickup, destLocation);
      
      // Calculate fare based on vehicle type
      const baseFare = vehicleType === 'taxi' ? 500 : 300;
      const perKmRate = vehicleType === 'taxi' ? 200 : 100;
      const perMinRate = vehicleType === 'taxi' ? 50 : 25;
      const totalFare = baseFare + (routeInfo.distance * perKmRate) + (routeInfo.duration * perMinRate);

      setFareEstimate({
        distance_km: routeInfo.distance,
        duration_minutes: routeInfo.duration,
        estimated_fare: Math.round(totalFare),
      });
      setShowBookingModal(true);
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de calculer le tarif');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBookRide = async () => {
    if (!pickup || !destination) return;

    setSearchingDriver(true);
    try {
      const ride = await createRide(pickup, destination, vehicleType, paymentMethod);
      setShowBookingModal(false);
      // The ride is now in pending status, waiting for driver
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Impossible de créer la course');
      setSearchingDriver(false);
    }
  };

  const handleCancelRide = async () => {
    if (!currentRide) return;
    
    Alert.alert(
      'Annuler la course',
      'Êtes-vous sûr de vouloir annuler cette course ?',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Oui',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelRide(currentRide.id, 'Annulé par le client');
              setSearchingDriver(false);
              setFareEstimate(null);
              setDestination(null);
              setDestinationAddress('');
            } catch (error) {
              Alert.alert('Erreur', "Impossible d'annuler la course");
            }
          },
        },
      ]
    );
  };

  const getStatusMessage = () => {
    if (!currentRide) return '';
    switch (currentRide.status) {
      case 'pending':
        return 'Recherche d\'un chauffeur...';
      case 'accepted':
        return `${currentRide.driver_name || 'Chauffeur'} est en route`;
      case 'driver_arrived':
        return 'Votre chauffeur est arrivé';
      case 'in_progress':
        return 'Course en cours';
      default:
        return '';
    }
  };

  // Show active ride view if there's a current ride
  if (currentRide && ['pending', 'accepted', 'driver_arrived', 'in_progress'].includes(currentRide.status)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Course en cours</Text>
        </View>

        <SimulatedMap
          pickup={currentRide.pickup_location}
          destination={currentRide.destination_location}
          driverLocation={currentRide.driver_location}
          showDriverMarker={currentRide.status !== 'pending'}
          style={styles.map}
        />

        <View style={styles.rideStatusCard}>
          <View style={styles.statusHeader}>
            <View style={[
              styles.statusIndicator,
              { backgroundColor: currentRide.status === 'pending' ? '#F59E0B' : '#10B981' }
            ]} />
            <Text style={styles.statusText}>{getStatusMessage()}</Text>
          </View>

          {currentRide.status !== 'pending' && currentRide.driver_name && (
            <View style={styles.driverInfo}>
              <View style={styles.driverAvatar}>
                <Ionicons name="person" size={32} color="#6B7280" />
              </View>
              <View style={styles.driverDetails}>
                <Text style={styles.driverName}>{currentRide.driver_name}</Text>
                <View style={styles.driverRating}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={styles.ratingText}>{currentRide.driver_rating?.toFixed(1) || '5.0'}</Text>
                </View>
                <Text style={styles.vehicleInfo}>
                  {currentRide.vehicle_color} {currentRide.vehicle_brand} - {currentRide.license_plate}
                </Text>
              </View>
              <TouchableOpacity style={styles.callButton}>
                <Ionicons name="call" size={24} color="#10B981" />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.rideDetails}>
            <View style={styles.locationRow}>
              <Ionicons name="location" size={20} color="#10B981" />
              <Text style={styles.locationText} numberOfLines={1}>
                {currentRide.pickup_location.address || 'Point de départ'}
              </Text>
            </View>
            <View style={styles.locationRow}>
              <Ionicons name="flag" size={20} color="#EF4444" />
              <Text style={styles.locationText} numberOfLines={1}>
                {currentRide.destination_location.address || 'Destination'}
              </Text>
            </View>
          </View>

          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Tarif estimé</Text>
            <Text style={styles.fareAmount}>{currentRide.estimated_fare.toLocaleString()} XAF</Text>
          </View>

          {currentRide.status === 'pending' && (
            <TouchableOpacity style={styles.cancelButton} onPress={handleCancelRide}>
              <Text style={styles.cancelButtonText}>Annuler la course</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Bonjour, {user?.full_name?.split(' ')[0]}!</Text>
            <Text style={styles.subGreeting}>Où allez-vous aujourd'hui ?</Text>
          </View>
          <View style={styles.userAvatar}>
            <Ionicons name="person" size={24} color="#F59E0B" />
          </View>
        </View>

        {/* Map Preview */}
        <SimulatedMap
          pickup={pickup}
          style={styles.mapPreview}
        />

        {/* Booking Form */}
        <View style={styles.bookingCard}>
          {/* Pickup Location */}
          <View style={styles.inputRow}>
            <View style={styles.inputIconContainer}>
              <Ionicons name="location" size={20} color="#10B981" />
            </View>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Point de départ</Text>
              <TextInput
                style={styles.input}
                placeholder="Votre position actuelle"
                placeholderTextColor="#9CA3AF"
                value={pickupAddress}
                onChangeText={setPickupAddress}
              />
            </View>
          </View>

          <View style={styles.inputDivider} />

          {/* Destination */}
          <View style={styles.inputRow}>
            <View style={styles.inputIconContainer}>
              <Ionicons name="flag" size={20} color="#EF4444" />
            </View>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Destination</Text>
              <TextInput
                style={styles.input}
                placeholder="Où allez-vous ?"
                placeholderTextColor="#9CA3AF"
                value={destinationAddress}
                onChangeText={setDestinationAddress}
              />
            </View>
          </View>
        </View>

        {/* Vehicle Type Selection */}
        <Text style={styles.sectionTitle}>Type de véhicule</Text>
        <View style={styles.vehicleTypeContainer}>
          <TouchableOpacity
            style={[
              styles.vehicleTypeCard,
              vehicleType === 'taxi' && styles.vehicleTypeCardActive,
            ]}
            onPress={() => setVehicleType('taxi')}
          >
            <Ionicons
              name="car"
              size={32}
              color={vehicleType === 'taxi' ? '#F59E0B' : '#6B7280'}
            />
            <Text style={[
              styles.vehicleTypeName,
              vehicleType === 'taxi' && styles.vehicleTypeNameActive,
            ]}>
              Taxi
            </Text>
            <Text style={styles.vehicleTypePrice}>À partir de 500 XAF</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.vehicleTypeCard,
              vehicleType === 'moto' && styles.vehicleTypeCardActive,
            ]}
            onPress={() => setVehicleType('moto')}
          >
            <Ionicons
              name="bicycle"
              size={32}
              color={vehicleType === 'moto' ? '#F59E0B' : '#6B7280'}
            />
            <Text style={[
              styles.vehicleTypeName,
              vehicleType === 'moto' && styles.vehicleTypeNameActive,
            ]}>
              Moto
            </Text>
            <Text style={styles.vehicleTypePrice}>À partir de 300 XAF</Text>
          </TouchableOpacity>
        </View>

        {/* Search Button */}
        <TouchableOpacity
          style={[styles.searchButton, isLoading && styles.searchButtonDisabled]}
          onPress={handleEstimateFare}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="search" size={20} color="#fff" />
              <Text style={styles.searchButtonText}>Rechercher un chauffeur</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Booking Confirmation Modal */}
      <Modal
        visible={showBookingModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowBookingModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Confirmer la course</Text>
              <TouchableOpacity onPress={() => setShowBookingModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {fareEstimate && (
              <>
                <View style={styles.fareEstimateCard}>
                  <View style={styles.fareEstimateRow}>
                    <Ionicons name="navigate" size={20} color="#6B7280" />
                    <Text style={styles.fareEstimateLabel}>Distance</Text>
                    <Text style={styles.fareEstimateValue}>{fareEstimate.distance_km} km</Text>
                  </View>
                  <View style={styles.fareEstimateRow}>
                    <Ionicons name="time" size={20} color="#6B7280" />
                    <Text style={styles.fareEstimateLabel}>Durée estimée</Text>
                    <Text style={styles.fareEstimateValue}>{fareEstimate.duration_minutes} min</Text>
                  </View>
                  <View style={[styles.fareEstimateRow, styles.fareEstimateTotal]}>
                    <Ionicons name="cash" size={20} color="#F59E0B" />
                    <Text style={styles.fareEstimateTotalLabel}>Tarif</Text>
                    <Text style={styles.fareEstimateTotalValue}>
                      {fareEstimate.estimated_fare.toLocaleString()} XAF
                    </Text>
                  </View>
                </View>

                {/* Payment Method */}
                <Text style={styles.paymentTitle}>Mode de paiement</Text>
                <View style={styles.paymentOptions}>
                  <TouchableOpacity
                    style={[
                      styles.paymentOption,
                      paymentMethod === 'cash' && styles.paymentOptionActive,
                    ]}
                    onPress={() => setPaymentMethod('cash')}
                  >
                    <Ionicons
                      name="cash"
                      size={24}
                      color={paymentMethod === 'cash' ? '#F59E0B' : '#6B7280'}
                    />
                    <Text style={[
                      styles.paymentOptionText,
                      paymentMethod === 'cash' && styles.paymentOptionTextActive,
                    ]}>
                      Espèces
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.paymentOption,
                      paymentMethod === 'mobile_money' && styles.paymentOptionActive,
                    ]}
                    onPress={() => setPaymentMethod('mobile_money')}
                  >
                    <Ionicons
                      name="phone-portrait"
                      size={24}
                      color={paymentMethod === 'mobile_money' ? '#F59E0B' : '#6B7280'}
                    />
                    <Text style={[
                      styles.paymentOptionText,
                      paymentMethod === 'mobile_money' && styles.paymentOptionTextActive,
                    ]}>
                      Mobile Money
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.confirmButton, searchingDriver && styles.confirmButtonDisabled]}
                  onPress={handleBookRide}
                  disabled={searchingDriver}
                >
                  {searchingDriver ? (
                    <>
                      <ActivityIndicator color="#fff" />
                      <Text style={styles.confirmButtonText}>Recherche en cours...</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={20} color="#fff" />
                      <Text style={styles.confirmButtonText}>Confirmer la réservation</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  subGreeting: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  map: {
    marginHorizontal: 16,
    marginTop: 16,
    height: 250,
  },
  mapPreview: {
    marginHorizontal: 16,
    marginTop: 16,
    height: 200,
  },
  bookingCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  inputWrapper: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  input: {
    fontSize: 16,
    color: '#1F2937',
    paddingVertical: 4,
  },
  inputDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 12,
    marginLeft: 52,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
  },
  vehicleTypeContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
  },
  vehicleTypeCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  vehicleTypeCardActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FEF3C7',
  },
  vehicleTypeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 8,
  },
  vehicleTypeNameActive: {
    color: '#F59E0B',
  },
  vehicleTypePrice: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  searchButton: {
    flexDirection: 'row',
    backgroundColor: '#F59E0B',
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 32,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  searchButtonDisabled: {
    opacity: 0.7,
  },
  searchButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // Ride Status Card
  rideStatusCard: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  driverAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  driverDetails: {
    flex: 1,
  },
  driverName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  driverRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 14,
    color: '#6B7280',
  },
  vehicleInfo: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  callButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rideDetails: {
    paddingVertical: 12,
    gap: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    color: '#4B5563',
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  fareLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  fareAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F59E0B',
  },
  cancelButton: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  fareEstimateCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  fareEstimateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  fareEstimateLabel: {
    flex: 1,
    fontSize: 14,
    color: '#6B7280',
  },
  fareEstimateValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
  },
  fareEstimateTotal: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    marginTop: 8,
    paddingTop: 16,
  },
  fareEstimateTotalLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  fareEstimateTotalValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F59E0B',
  },
  paymentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  paymentOptions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  paymentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  paymentOptionActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FEF3C7',
  },
  paymentOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  paymentOptionTextActive: {
    color: '#F59E0B',
  },
  confirmButton: {
    flexDirection: 'row',
    backgroundColor: '#F59E0B',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmButtonDisabled: {
    opacity: 0.7,
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
