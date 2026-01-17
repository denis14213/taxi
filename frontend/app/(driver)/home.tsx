import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Switch,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../src/store/authStore';
import { useRideStore, Ride } from '../../src/store/rideStore';
import api from '../../src/services/api';
import SimulatedMap from '../../src/components/SimulatedMap';

const { width } = Dimensions.get('window');

export default function DriverHomeScreen() {
  const router = useRouter();
  const { user, updateUser } = useAuthStore();
  const { pendingRides, fetchPendingRides, acceptRide, currentRide, fetchRide, setCurrentRide,
    arrivedAtPickup, startRide, completeRide } = useRideStore();
  
  const [isAvailable, setIsAvailable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    checkDriverProfile();
  }, []);

  useEffect(() => {
    if (isAvailable && hasProfile) {
      const interval = setInterval(() => {
        fetchPendingRides();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [isAvailable, hasProfile]);

  useEffect(() => {
    if (currentRide && ['accepted', 'driver_arrived', 'in_progress'].includes(currentRide.status)) {
      const interval = setInterval(() => {
        fetchRide(currentRide.id);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [currentRide?.id, currentRide?.status]);

  const checkDriverProfile = async () => {
    try {
      const response = await api.get('/driver/profile');
      setHasProfile(true);
      setIsAvailable(response.data.is_available || false);
      
      // Check for active rides
      const ridesResponse = await api.get('/driver/rides', { params: { status: 'accepted' } });
      if (ridesResponse.data.length > 0) {
        setCurrentRide(ridesResponse.data[0]);
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        setHasProfile(false);
      }
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPendingRides();
    setRefreshing(false);
  }, []);

  const toggleAvailability = async (value: boolean) => {
    if (!hasProfile) {
      Alert.alert(
        'Profil incomplet',
        'Veuillez d\'abord compléter votre profil chauffeur.',
        [{ text: 'OK', onPress: () => router.push('/(driver)/profile') }]
      );
      return;
    }

    setIsUpdating(true);
    try {
      await api.put('/driver/availability', null, { params: { is_available: value } });
      setIsAvailable(value);
      if (value) {
        fetchPendingRides();
      }
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de mettre à jour votre disponibilité');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAcceptRide = async (ride: Ride) => {
    Alert.alert(
      'Accepter la course',
      `Voulez-vous accepter cette course ?\n\nDépart: ${ride.pickup_location.address || 'Non spécifié'}\nDestination: ${ride.destination_location.address || 'Non spécifié'}\nTarif: ${ride.estimated_fare.toLocaleString()} XAF`,
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Accepter',
          onPress: async () => {
            try {
              await acceptRide(ride.id);
              setIsAvailable(false);
            } catch (error: any) {
              Alert.alert('Erreur', error.response?.data?.detail || 'Impossible d\'accepter la course');
            }
          },
        },
      ]
    );
  };

  const handleDriverArrived = async () => {
    if (!currentRide) return;
    try {
      await arrivedAtPickup(currentRide.id);
      Alert.alert('Succès', 'Le client a été notifié de votre arrivée');
    } catch (error) {
      Alert.alert('Erreur', 'Une erreur est survenue');
    }
  };

  const handleStartRide = async () => {
    if (!currentRide) return;
    try {
      await startRide(currentRide.id);
    } catch (error) {
      Alert.alert('Erreur', 'Une erreur est survenue');
    }
  };

  const handleCompleteRide = async () => {
    if (!currentRide) return;
    Alert.alert(
      'Terminer la course',
      `Confirmer la fin de la course ?\nMontant: ${currentRide.estimated_fare.toLocaleString()} XAF`,
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: async () => {
            try {
              await completeRide(currentRide.id);
              setCurrentRide(null);
              setIsAvailable(true);
              Alert.alert('Succès', 'Course terminée avec succès!');
            } catch (error) {
              Alert.alert('Erreur', 'Une erreur est survenue');
            }
          },
        },
      ]
    );
  };

  // Active ride view
  if (currentRide && ['accepted', 'driver_arrived', 'in_progress'].includes(currentRide.status)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Course en cours</Text>
          <View style={[styles.statusBadge, { backgroundColor: '#10B981' }]}>
            <Text style={styles.statusBadgeText}>
              {currentRide.status === 'accepted' ? 'En route' :
               currentRide.status === 'driver_arrived' ? 'Arrivé' : 'En course'}
            </Text>
          </View>
        </View>

        <SimulatedMap
          pickup={currentRide.pickup_location}
          destination={currentRide.destination_location}
          style={styles.map}
        />

        <View style={styles.rideCard}>
          <View style={styles.clientInfo}>
            <View style={styles.clientAvatar}>
              <Ionicons name="person" size={28} color="#6B7280" />
            </View>
            <View style={styles.clientDetails}>
              <Text style={styles.clientName}>{currentRide.client_name || 'Client'}</Text>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={styles.ratingText}>{currentRide.client_rating || '5.0'}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.callButton}>
              <Ionicons name="call" size={22} color="#10B981" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.chatButton}>
              <Ionicons name="chatbubble" size={22} color="#3B82F6" />
            </TouchableOpacity>
          </View>

          <View style={styles.locationInfo}>
            <View style={styles.locationRow}>
              <Ionicons name="location" size={20} color="#10B981" />
              <Text style={styles.locationText} numberOfLines={2}>
                {currentRide.pickup_location.address || 'Point de départ'}
              </Text>
            </View>
            <View style={styles.locationRow}>
              <Ionicons name="flag" size={20} color="#EF4444" />
              <Text style={styles.locationText} numberOfLines={2}>
                {currentRide.destination_location.address || 'Destination'}
              </Text>
            </View>
          </View>

          <View style={styles.fareInfo}>
            <Text style={styles.fareLabel}>Montant de la course</Text>
            <Text style={styles.fareAmount}>{currentRide.estimated_fare.toLocaleString()} XAF</Text>
          </View>

          <View style={styles.actionButtons}>
            {currentRide.status === 'accepted' && (
              <TouchableOpacity style={styles.actionButton} onPress={handleDriverArrived}>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Je suis arrivé</Text>
              </TouchableOpacity>
            )}
            {currentRide.status === 'driver_arrived' && (
              <TouchableOpacity style={styles.actionButton} onPress={handleStartRide}>
                <Ionicons name="play-circle" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Démarrer la course</Text>
              </TouchableOpacity>
            )}
            {currentRide.status === 'in_progress' && (
              <TouchableOpacity 
                style={[styles.actionButton, { backgroundColor: '#10B981' }]} 
                onPress={handleCompleteRide}
              >
                <Ionicons name="flag" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Terminer la course</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F59E0B" />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Bonjour, {user?.full_name?.split(' ')[0]}!</Text>
            <Text style={styles.subGreeting}>
              {isAvailable ? 'Vous êtes en ligne' : 'Vous êtes hors ligne'}
            </Text>
          </View>
          <View style={styles.userAvatar}>
            <Ionicons name="person" size={24} color="#F59E0B" />
          </View>
        </View>

        {/* Availability Toggle */}
        <View style={styles.availabilityCard}>
          <View style={styles.availabilityInfo}>
            <View style={[
              styles.availabilityIndicator,
              { backgroundColor: isAvailable ? '#10B981' : '#EF4444' }
            ]} />
            <View>
              <Text style={styles.availabilityTitle}>
                {isAvailable ? 'En ligne' : 'Hors ligne'}
              </Text>
              <Text style={styles.availabilitySubtitle}>
                {isAvailable ? 'Vous recevez des courses' : 'Activez pour recevoir des courses'}
              </Text>
            </View>
          </View>
          <Switch
            value={isAvailable}
            onValueChange={toggleAvailability}
            trackColor={{ false: '#E5E7EB', true: '#FDE68A' }}
            thumbColor={isAvailable ? '#F59E0B' : '#9CA3AF'}
            disabled={isUpdating}
          />
        </View>

        {/* Driver Profile Warning */}
        {!hasProfile && (
          <TouchableOpacity 
            style={styles.warningCard}
            onPress={() => router.push('/(driver)/profile')}
          >
            <Ionicons name="warning" size={24} color="#F59E0B" />
            <View style={styles.warningText}>
              <Text style={styles.warningTitle}>Profil incomplet</Text>
              <Text style={styles.warningSubtitle}>
                Complétez votre profil pour recevoir des courses
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#6B7280" />
          </TouchableOpacity>
        )}

        {/* Map Preview */}
        <SimulatedMap style={styles.mapPreview} />

        {/* Pending Rides */}
        {isAvailable && pendingRides.length > 0 && (
          <View style={styles.pendingSection}>
            <Text style={styles.sectionTitle}>Courses disponibles</Text>
            {pendingRides.map((ride) => (
              <TouchableOpacity
                key={ride.id}
                style={styles.pendingRideCard}
                onPress={() => handleAcceptRide(ride)}
              >
                <View style={styles.pendingRideHeader}>
                  <View style={styles.vehicleTypeBadge}>
                    <Ionicons
                      name={ride.vehicle_type === 'taxi' ? 'car' : 'bicycle'}
                      size={16}
                      color="#F59E0B"
                    />
                    <Text style={styles.vehicleTypeText}>
                      {ride.vehicle_type === 'taxi' ? 'Taxi' : 'Moto'}
                    </Text>
                  </View>
                  <Text style={styles.pendingFare}>
                    {ride.estimated_fare.toLocaleString()} XAF
                  </Text>
                </View>

                <View style={styles.pendingLocations}>
                  <View style={styles.locationRow}>
                    <Ionicons name="location" size={16} color="#10B981" />
                    <Text style={styles.pendingLocationText} numberOfLines={1}>
                      {ride.pickup_location.address || 'Point de départ'}
                    </Text>
                  </View>
                  <View style={styles.locationRow}>
                    <Ionicons name="flag" size={16} color="#EF4444" />
                    <Text style={styles.pendingLocationText} numberOfLines={1}>
                      {ride.destination_location.address || 'Destination'}
                    </Text>
                  </View>
                </View>

                <View style={styles.pendingRideFooter}>
                  <Text style={styles.pendingDistance}>
                    {ride.distance_km} km • {ride.duration_minutes} min
                  </Text>
                  <TouchableOpacity
                    style={styles.acceptButton}
                    onPress={() => handleAcceptRide(ride)}
                  >
                    <Text style={styles.acceptButtonText}>Accepter</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Empty State */}
        {isAvailable && pendingRides.length === 0 && hasProfile && (
          <View style={styles.emptyState}>
            <Ionicons name="time-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyStateTitle}>En attente de courses</Text>
            <Text style={styles.emptyStateText}>
              Les nouvelles demandes de course apparaîtront ici
            </Text>
          </View>
        )}
      </ScrollView>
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
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  availabilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  availabilityInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  availabilityIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  availabilityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  availabilitySubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  warningText: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
  },
  warningSubtitle: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
  mapPreview: {
    marginHorizontal: 16,
    marginTop: 16,
    height: 200,
  },
  map: {
    marginHorizontal: 16,
    marginTop: 8,
    height: 200,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  pendingSection: {
    padding: 16,
  },
  pendingRideCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  pendingRideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  vehicleTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  vehicleTypeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#F59E0B',
  },
  pendingFare: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F59E0B',
  },
  pendingLocations: {
    gap: 8,
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pendingLocationText: {
    flex: 1,
    fontSize: 14,
    color: '#4B5563',
  },
  pendingRideFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  pendingDistance: {
    fontSize: 13,
    color: '#6B7280',
  },
  acceptButton: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  // Active Ride Styles
  rideCard: {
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
  clientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  clientAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  clientDetails: {
    flex: 1,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 13,
    color: '#6B7280',
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  chatButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationInfo: {
    paddingVertical: 16,
    gap: 12,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    color: '#4B5563',
  },
  fareInfo: {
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
  actionButtons: {
    marginTop: 16,
  },
  actionButton: {
    flexDirection: 'row',
    backgroundColor: '#F59E0B',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
