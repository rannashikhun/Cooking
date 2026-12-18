import React from 'react';
import { View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { MembershipScreen } from '../../components/Membership';

export default function MembershipTab() {
  return (
    <View style={{ flex: 1 }}>
      <AppHeader />
      <MembershipScreen withHeaderSpace />
    </View>
  );
}
