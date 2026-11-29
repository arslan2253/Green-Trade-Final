import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { clearSession } from '../services/api';

// Placeholder home screen - shows the logged-in user's role.
// Next session: split this into real Farmer / Buyer / Admin dashboards
// (My Plots, Marketplace, Verification Queue etc. per the build plan).
export default function HomeScreen({ user, onLoggedOut }) {
  const handleLogout = async () => {
    await clearSession();
    onLoggedOut();
  };

  const roleMessage = {
    farmer: 'Next up: build the "My Plots" screen and land registration form.',
    buyer: 'Next up: build the Marketplace browse/listing screen.',
    admin: 'Next up: build the Verification Queue screen.',
  };

  return (
    <View style={styles.container}>
      <Text style={styles.welcome}>Welcome, {user.name}</Text>
      <Text style={styles.role}>Role: {user.role}</Text>
      <Text style={styles.note}>{roleMessage[user.role] || ''}</Text>

      <TouchableOpacity style={styles.button} onPress={handleLogout}>
        <Text style={styles.buttonText}>Log Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#fff' },
  welcome: { fontSize: 22, fontWeight: 'bold', color: '#1b6e3c' },
  role: { fontSize: 16, color: '#555', marginTop: 8, textTransform: 'capitalize' },
  note: { fontSize: 13, color: '#888', marginTop: 24, textAlign: 'center' },
  button: { marginTop: 40, backgroundColor: '#c0392b', padding: 12, borderRadius: 8, paddingHorizontal: 24 },
  buttonText: { color: '#fff', fontWeight: '600' },
});
