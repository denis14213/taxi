import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../../src/services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const { width } = Dimensions.get('window');

interface EarningsData {
  total_earnings: number;
  total_rides: number;
  today_earnings: number;
  today_rides: number;
}

export default function DriverEarningsScreen() {
  const [earnings, setEarnings] = useState<EarningsData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadEarnings();
  }, []);

  const loadEarnings = async () => {
    try {
      const response = await api.get('/driver/earnings');
      setEarnings(response.data);
    } catch (error) {
      console.log('Error loading earnings:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEarnings();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F59E0B" />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Mes gains</Text>
          <Text style={styles.headerDate}>
            {format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
          </Text>
        </View>

        {/* Today's Summary */}
        <View style={styles.todayCard}>
          <View style={styles.todayHeader}>
            <Ionicons name="today" size={20} color="#F59E0B" />
            <Text style={styles.todayTitle}>Aujourd'hui</Text>
          </View>
          <Text style={styles.todayEarnings}>
            {(earnings?.today_earnings || 0).toLocaleString()} XAF
          </Text>
          <Text style={styles.todayRides}>
            {earnings?.today_rides || 0} course{(earnings?.today_rides || 0) > 1 ? 's' : ''}
          </Text>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="wallet" size={24} color="#10B981" />
            </View>
            <Text style={styles.statValue}>
              {(earnings?.total_earnings || 0).toLocaleString()}
            </Text>
            <Text style={styles.statLabel}>Total des gains (XAF)</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="car" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.statValue}>{earnings?.total_rides || 0}</Text>
            <Text style={styles.statLabel}>Courses effectuées</Text>
          </View>
        </View>

        {/* Average Earnings */}
        <View style={styles.averageCard}>
          <Text style={styles.averageTitle}>Moyenne par course</Text>
          <Text style={styles.averageValue}>
            {earnings && earnings.total_rides > 0
              ? Math.round(earnings.total_earnings / earnings.total_rides).toLocaleString()
              : 0} XAF
          </Text>
        </View>

        {/* Commission Info */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={20} color="#6B7280" />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Commission Taxi242</Text>
            <Text style={styles.infoText}>
              Une commission de 10% est prélevée sur chaque course. Les montants affichés sont vos gains nets.
            </Text>
          </View>
        </View>

        {/* Withdrawal Section */}
        <View style={styles.withdrawSection}>
          <Text style={styles.withdrawTitle}>Retrait des gains</Text>
          <Text style={styles.withdrawText}>
            Les retraits sont disponibles via Mobile Money. Montant minimum: 5,000 XAF.
          </Text>
          <View style={styles.withdrawMethods}>
            <View style={styles.withdrawMethod}>
              <View style={styles.methodIcon}>
                <Text style={styles.methodIconText}>MTN</Text>
              </View>
              <Text style={styles.methodName}>MTN Mobile Money</Text>
            </View>
            <View style={styles.withdrawMethod}>
              <View style={[styles.methodIcon, { backgroundColor: '#FEE2E2' }]}>
                <Text style={[styles.methodIconText, { color: '#EF4444' }]}>AIR</Text>
              </View>
              <Text style={styles.methodName}>Airtel Money</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerDate: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
    textTransform: 'capitalize',
  },
  todayCard: {
    backgroundColor: '#F59E0B',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  todayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  todayTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FEF3C7',
  },
  todayEarnings: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  todayRides: {
    fontSize: 14,
    color: '#FEF3C7',
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  averageCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  averageTitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  averageValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 18,
  },
  withdrawSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 32,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  withdrawTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  withdrawText: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 16,
  },
  withdrawMethods: {
    flexDirection: 'row',
    gap: 12,
  },
  withdrawMethod: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  methodIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  methodIconText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#F59E0B',
  },
  methodName: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '500',
  },
});
