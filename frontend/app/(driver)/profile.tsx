import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../src/store/authStore';
import api from '../../src/services/api';

interface DriverProfile {
  vehicle_type: 'taxi' | 'moto';
  vehicle_brand: string;
  vehicle_model: string;
  vehicle_color: string;
  license_plate: string;
  is_verified: boolean;
  is_available: boolean;
}

export default function DriverProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [vehicleType, setVehicleType] = useState<'taxi' | 'moto'>('taxi');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [licensePlate, setLicensePlate] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await api.get('/driver/profile');
      setProfile(response.data);
    } catch (error: any) {
      if (error.response?.status === 404) {
        setProfile(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateProfile = async () => {
    if (!vehicleBrand.trim() || !vehicleModel.trim() || !vehicleColor.trim() || !licensePlate.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs');
      return;
    }

    setIsSaving(true);
    try {
      const response = await api.post('/driver/profile', {
        vehicle_type: vehicleType,
        vehicle_brand: vehicleBrand.trim(),
        vehicle_model: vehicleModel.trim(),
        vehicle_color: vehicleColor.trim(),
        license_plate: licensePlate.trim().toUpperCase(),
      });
      setProfile(response.data.profile);
      setShowCreateModal(false);
      Alert.alert('Succès', 'Profil chauffeur créé avec succès!');
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Impossible de créer le profil');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnexion',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/welcome');
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#F59E0B" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={48} color="#F59E0B" />
            </View>
            {profile?.is_verified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark" size={14} color="#fff" />
              </View>
            )}
          </View>
          <Text style={styles.userName}>{user?.full_name}</Text>
          <Text style={styles.userPhone}>{user?.phone}</Text>
          
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{user?.total_rides || 0}</Text>
              <Text style={styles.statLabel}>Courses</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={16} color="#F59E0B" />
                <Text style={styles.statValue}>{user?.rating?.toFixed(1) || '5.0'}</Text>
              </View>
              <Text style={styles.statLabel}>Note</Text>
            </View>
          </View>
        </View>

        {/* Vehicle Info */}
        {profile ? (
          <View style={styles.vehicleCard}>
            <View style={styles.vehicleHeader}>
              <Text style={styles.vehicleTitle}>Mon véhicule</Text>
              {profile.is_verified ? (
                <View style={styles.verifiedTag}>
                  <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                  <Text style={styles.verifiedText}>Vérifié</Text>
                </View>
              ) : (
                <View style={[styles.verifiedTag, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="time" size={14} color="#F59E0B" />
                  <Text style={[styles.verifiedText, { color: '#F59E0B' }]}>En attente</Text>
                </View>
              )}
            </View>

            <View style={styles.vehicleInfo}>
              <View style={styles.vehicleIconContainer}>
                <Ionicons
                  name={profile.vehicle_type === 'taxi' ? 'car' : 'bicycle'}
                  size={32}
                  color="#F59E0B"
                />
              </View>
              <View style={styles.vehicleDetails}>
                <Text style={styles.vehicleName}>
                  {profile.vehicle_brand} {profile.vehicle_model}
                </Text>
                <Text style={styles.vehicleSpec}>
                  {profile.vehicle_color} • {profile.license_plate}
                </Text>
                <Text style={styles.vehicleType}>
                  {profile.vehicle_type === 'taxi' ? 'Taxi' : 'Moto-taxi'}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.createProfileCard}
            onPress={() => setShowCreateModal(true)}
          >
            <Ionicons name="add-circle" size={48} color="#F59E0B" />
            <Text style={styles.createProfileTitle}>Créer mon profil chauffeur</Text>
            <Text style={styles.createProfileText}>
              Ajoutez les informations de votre véhicule pour commencer à recevoir des courses
            </Text>
          </TouchableOpacity>
        )}

        {/* Menu Items */}
        <View style={styles.menuContainer}>
          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuIconContainer}>
              <Ionicons name="document-text-outline" size={22} color="#6B7280" />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Documents</Text>
              <Text style={styles.menuSubtitle}>Permis, assurance, carte grise</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuIconContainer}>
              <Ionicons name="card-outline" size={22} color="#6B7280" />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Paiements</Text>
              <Text style={styles.menuSubtitle}>Paramètres de retrait</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuIconContainer}>
              <Ionicons name="help-circle-outline" size={22} color="#6B7280" />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Aide & Support</Text>
              <Text style={styles.menuSubtitle}>FAQ, contact</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuIconContainer}>
              <Ionicons name="settings-outline" size={22} color="#6B7280" />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Paramètres</Text>
              <Text style={styles.menuSubtitle}>Notifications, langue</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Taxi242 Chauffeur v1.0.0</Text>
      </ScrollView>

      {/* Create Profile Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Profil chauffeur</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Vehicle Type */}
              <Text style={styles.inputLabel}>Type de véhicule</Text>
              <View style={styles.vehicleTypeContainer}>
                <TouchableOpacity
                  style={[
                    styles.vehicleTypeOption,
                    vehicleType === 'taxi' && styles.vehicleTypeOptionActive,
                  ]}
                  onPress={() => setVehicleType('taxi')}
                >
                  <Ionicons
                    name="car"
                    size={24}
                    color={vehicleType === 'taxi' ? '#F59E0B' : '#6B7280'}
                  />
                  <Text style={[
                    styles.vehicleTypeText,
                    vehicleType === 'taxi' && styles.vehicleTypeTextActive,
                  ]}>
                    Taxi
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.vehicleTypeOption,
                    vehicleType === 'moto' && styles.vehicleTypeOptionActive,
                  ]}
                  onPress={() => setVehicleType('moto')}
                >
                  <Ionicons
                    name="bicycle"
                    size={24}
                    color={vehicleType === 'moto' ? '#F59E0B' : '#6B7280'}
                  />
                  <Text style={[
                    styles.vehicleTypeText,
                    vehicleType === 'moto' && styles.vehicleTypeTextActive,
                  ]}>
                    Moto
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Marque</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Toyota, Honda..."
                placeholderTextColor="#9CA3AF"
                value={vehicleBrand}
                onChangeText={setVehicleBrand}
              />

              <Text style={styles.inputLabel}>Modèle</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Corolla, CBR..."
                placeholderTextColor="#9CA3AF"
                value={vehicleModel}
                onChangeText={setVehicleModel}
              />

              <Text style={styles.inputLabel}>Couleur</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Jaune, Rouge..."
                placeholderTextColor="#9CA3AF"
                value={vehicleColor}
                onChangeText={setVehicleColor}
              />

              <Text style={styles.inputLabel}>Plaque d'immatriculation</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: BZ-1234-A"
                placeholderTextColor="#9CA3AF"
                value={licensePlate}
                onChangeText={setLicensePlate}
                autoCapitalize="characters"
              />

              <TouchableOpacity
                style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
                onPress={handleCreateProfile}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Enregistrer</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileHeader: {
    backgroundColor: '#fff',
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  userPhone: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 24,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E5E7EB',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vehicleCard: {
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
  vehicleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  vehicleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#10B981',
  },
  vehicleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vehicleIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  vehicleDetails: {
    flex: 1,
  },
  vehicleName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  vehicleSpec: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 2,
  },
  vehicleType: {
    fontSize: 13,
    color: '#F59E0B',
    fontWeight: '500',
  },
  createProfileCard: {
    backgroundColor: '#FEF3C7',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#F59E0B',
    borderStyle: 'dashed',
  },
  createProfileTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 12,
    marginBottom: 8,
  },
  createProfileText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
  menuContainer: {
    backgroundColor: '#fff',
    marginTop: 16,
    paddingHorizontal: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 13,
    color: '#6B7280',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    marginTop: 16,
    marginHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#EF4444',
  },
  versionText: {
    textAlign: 'center',
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 24,
    marginBottom: 32,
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
    maxHeight: '90%',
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
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1F2937',
  },
  vehicleTypeContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  vehicleTypeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  vehicleTypeOptionActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FEF3C7',
  },
  vehicleTypeText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  vehicleTypeTextActive: {
    color: '#F59E0B',
  },
  saveButton: {
    backgroundColor: '#F59E0B',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 16,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
