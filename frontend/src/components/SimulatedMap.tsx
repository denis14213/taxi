import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, Dimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Location } from '../store/rideStore';

interface SimulatedMapProps {
  pickup?: Location | null;
  destination?: Location | null;
  driverLocation?: Location | null;
  showDriverMarker?: boolean;
  onMapPress?: (location: Location) => void;
  style?: any;
}

const { width } = Dimensions.get('window');

const SimulatedMap: React.FC<SimulatedMapProps> = ({
  pickup,
  destination,
  driverLocation,
  showDriverMarker = false,
  onMapPress,
  style,
}) => {
  const [nearbyDrivers, setNearbyDrivers] = useState<Location[]>([]);

  useEffect(() => {
    // Simulate nearby drivers
    const generateDrivers = () => {
      const drivers: Location[] = [];
      const baseLatitude = pickup?.latitude || -4.2634;
      const baseLongitude = pickup?.longitude || 15.2429;
      
      for (let i = 0; i < 5; i++) {
        drivers.push({
          latitude: baseLatitude + (Math.random() - 0.5) * 0.015,
          longitude: baseLongitude + (Math.random() - 0.5) * 0.015,
        });
      }
      setNearbyDrivers(drivers);
    };

    generateDrivers();
    const interval = setInterval(generateDrivers, 5000);
    return () => clearInterval(interval);
  }, [pickup]);

  const getMarkerPosition = (location: Location, mapWidth: number, mapHeight: number) => {
    // Convert coordinates to relative position on the simulated map
    const baseLatitude = -4.2634;
    const baseLongitude = 15.2429;
    const scale = 3000; // Adjust for zoom level
    
    const x = (location.longitude - baseLongitude) * scale + mapWidth / 2;
    const y = (baseLatitude - location.latitude) * scale + mapHeight / 2;
    
    return {
      left: Math.max(20, Math.min(mapWidth - 40, x)),
      top: Math.max(20, Math.min(mapHeight - 40, y)),
    };
  };

  const mapWidth = width - 32;
  const mapHeight = 300;

  return (
    <View style={[styles.container, style]}>
      {/* Map Background */}
      <View style={[styles.mapBackground, { width: mapWidth, height: mapHeight }]}>
        {/* Grid lines to simulate streets */}
        {[...Array(8)].map((_, i) => (
          <View
            key={`h-${i}`}
            style={[
              styles.gridLine,
              styles.horizontalLine,
              { top: (mapHeight / 8) * i },
            ]}
          />
        ))}
        {[...Array(6)].map((_, i) => (
          <View
            key={`v-${i}`}
            style={[
              styles.gridLine,
              styles.verticalLine,
              { left: (mapWidth / 6) * i },
            ]}
          />
        ))}

        {/* City label */}
        <View style={styles.cityLabel}>
          <Text style={styles.cityLabelText}>Brazzaville</Text>
        </View>

        {/* Nearby driver markers */}
        {nearbyDrivers.map((driver, index) => {
          const pos = getMarkerPosition(driver, mapWidth, mapHeight);
          return (
            <View
              key={`driver-${index}`}
              style={[styles.driverMarker, { left: pos.left, top: pos.top }]}
            >
              <Ionicons name="car" size={16} color="#666" />
            </View>
          );
        })}

        {/* Pickup marker */}
        {pickup && (
          <View
            style={[
              styles.marker,
              styles.pickupMarker,
              getMarkerPosition(pickup, mapWidth, mapHeight),
            ]}
          >
            <Ionicons name="location" size={24} color="#10B981" />
            {pickup.address && (
              <View style={styles.markerLabel}>
                <Text style={styles.markerLabelText} numberOfLines={1}>
                  Départ
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Destination marker */}
        {destination && (
          <View
            style={[
              styles.marker,
              styles.destinationMarker,
              getMarkerPosition(destination, mapWidth, mapHeight),
            ]}
          >
            <Ionicons name="flag" size={24} color="#EF4444" />
            {destination.address && (
              <View style={styles.markerLabel}>
                <Text style={styles.markerLabelText} numberOfLines={1}>
                  Arrivée
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Driver location marker (for active ride) */}
        {showDriverMarker && driverLocation && (
          <View
            style={[
              styles.marker,
              styles.activeDriverMarker,
              getMarkerPosition(driverLocation, mapWidth, mapHeight),
            ]}
          >
            <View style={styles.activeDriverIcon}>
              <Ionicons name="car" size={20} color="#fff" />
            </View>
          </View>
        )}

        {/* Route line (if both pickup and destination exist) */}
        {pickup && destination && (
          <View style={styles.routeLineContainer}>
            <View style={styles.routeLine} />
          </View>
        )}

        {/* Map mode indicator */}
        <View style={styles.simulationBadge}>
          <Ionicons name="information-circle" size={14} color="#6B7280" />
          <Text style={styles.simulationText}>Mode simulation</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  mapBackground: {
    backgroundColor: '#E8F4E8',
    position: 'relative',
    borderRadius: 16,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: '#D1D5DB',
  },
  horizontalLine: {
    height: 1,
    width: '100%',
  },
  verticalLine: {
    width: 1,
    height: '100%',
  },
  cityLabel: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -40 }, { translateY: -10 }],
  },
  cityLabelText: {
    fontSize: 14,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  marker: {
    position: 'absolute',
    alignItems: 'center',
  },
  pickupMarker: {},
  destinationMarker: {},
  markerLabel: {
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  markerLabelText: {
    fontSize: 10,
    color: '#374151',
    fontWeight: '500',
  },
  driverMarker: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  activeDriverMarker: {},
  activeDriverIcon: {
    backgroundColor: '#F59E0B',
    borderRadius: 20,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  routeLineContainer: {
    position: 'absolute',
    top: '30%',
    left: '20%',
    right: '20%',
    height: '40%',
    justifyContent: 'center',
  },
  routeLine: {
    height: 3,
    backgroundColor: '#3B82F6',
    borderRadius: 2,
    opacity: 0.6,
  },
  simulationBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  simulationText: {
    fontSize: 10,
    color: '#6B7280',
  },
});

export default SimulatedMap;
