// Notification Service - Abstraction layer for Firebase Cloud Messaging
// Currently simulated, ready for FCM integration

import { Platform } from 'react-native';

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
}

class NotificationService {
  private fcmToken: string | null = null;
  private isInitialized: boolean = false;
  private listeners: Map<string, (payload: NotificationPayload) => void> = new Map();

  // Initialize notification service
  async initialize(): Promise<void> {
    // TODO: Initialize Firebase when config is available
    // 1. Import firebase/messaging
    // 2. Request notification permissions
    // 3. Get FCM token
    // 4. Set up message handlers
    
    this.isInitialized = true;
    console.log('[NotificationService] Initialized in simulation mode');
  }

  // Request notification permissions
  async requestPermission(): Promise<boolean> {
    // TODO: Implement real permission request with Firebase
    if (Platform.OS === 'web') {
      return true;
    }
    
    // Simulated permission grant
    console.log('[NotificationService] Permission requested (simulated)');
    return true;
  }

  // Get FCM token for push notifications
  async getToken(): Promise<string | null> {
    // TODO: Return real FCM token when Firebase is configured
    this.fcmToken = 'simulated-fcm-token-' + Math.random().toString(36).substring(7);
    return this.fcmToken;
  }

  // Register token with backend
  async registerToken(userId: string): Promise<void> {
    const token = await this.getToken();
    if (token) {
      // TODO: Send token to backend for storage
      console.log(`[NotificationService] Token registered for user ${userId}`);
    }
  }

  // Add notification listener
  addListener(eventType: string, callback: (payload: NotificationPayload) => void): void {
    this.listeners.set(eventType, callback);
  }

  // Remove notification listener
  removeListener(eventType: string): void {
    this.listeners.delete(eventType);
  }

  // Simulate receiving a notification (for testing)
  simulateNotification(payload: NotificationPayload): void {
    console.log('[NotificationService] Simulated notification:', payload);
    
    // Trigger all listeners
    this.listeners.forEach((callback) => {
      callback(payload);
    });
  }

  // Show local notification
  async showLocalNotification(payload: NotificationPayload): Promise<void> {
    // TODO: Use expo-notifications for local notifications
    console.log('[NotificationService] Local notification:', payload);
    
    // For now, just log - would use expo-notifications in production
  }

  // Notification templates for the app
  templates = {
    rideAccepted: (driverName: string) => ({
      title: 'Course acceptée',
      body: `${driverName} est en route vers vous`,
    }),
    driverArrived: () => ({
      title: 'Chauffeur arrivé',
      body: 'Votre chauffeur vous attend',
    }),
    rideCompleted: (fare: number) => ({
      title: 'Course terminée',
      body: `Montant: ${fare} XAF`,
    }),
    newRideRequest: (pickup: string) => ({
      title: 'Nouvelle course',
      body: `Prise en charge: ${pickup}`,
    }),
    rideCancelled: () => ({
      title: 'Course annulée',
      body: 'La course a été annulée',
    }),
    chatMessage: (senderName: string) => ({
      title: 'Nouveau message',
      body: `${senderName} vous a envoyé un message`,
    }),
  };
}

export const notificationService = new NotificationService();
export default notificationService;
