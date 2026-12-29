import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform, EmitterSubscription } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  initConnection,
  endConnection,
  getSubscriptions,
  requestSubscription,
  finishTransaction,
  purchaseUpdatedListener,
  purchaseErrorListener,
  ErrorCode,
  type Purchase,
  type Subscription,
} from 'react-native-iap';
import { StarfieldBackground, CosmicCard, PromoCodeInput } from '../components';
import { Colors } from '../constants/colors';
import { IAPProductIds } from '../constants/revenuecat';
import { useAuthStore } from '../stores/useAuthStore';

const TIERS = [
  {
    key: 'free' as const,
    name: 'Free',
    price: '$0',
    period: '/mo',
    features: ['3 daily readings', 'Basic horoscope', 'Moon phase tracker', 'Friend compatibility — always free', 'Ad-supported'],
    cta: 'Current Plan',
    highlight: false,
    color: Colors.textMuted,
  },
  {
    key: 'premium' as const,
    name: 'Premium',
    price: '$9.99',
    period: '/mo',
    features: ['Unlimited readings', 'Daily horoscope', 'Moon phase tracker', 'Tarot readings', 'AI-enhanced insights', 'Ad-free experience'],
    cta: 'Upgrade to Premium',
    highlight: true,
    color: Colors.info,
  },
  {
    key: 'pro' as const,
    name: 'Pro',
    price: '$29.99',
    period: '/mo',
    features: ['Everything in Premium', 'Full birth chart', 'Planetary transits', 'Dream interpretation', 'Priority support'],
    cta: 'Upgrade to Pro',
    highlight: false,
    color: Colors.starGold,
  },
  {
    key: 'elite' as const,
    name: 'Elite',
    price: '$99.99',
    period: '/mo',
    features: ['Everything in Pro', 'Numerology insights', 'Data export', 'Custom notifications', 'Exclusive cosmic events', '1-on-1 astrologer access', 'White-label sharing'],
    cta: 'Upgrade to Elite',
    highlight: false,
    color: '#FF6BFF',
  },
];

type PaidTier = 'premium' | 'pro';

// Only Premium and Pro have store product IDs defined (see IAPProductIds).
// Elite has no product ID yet, so it cannot be purchased.
const TIER_SKUS: Record<PaidTier, string> = Platform.OS === 'ios'
  ? { premium: IAPProductIds.ios.premium, pro: IAPProductIds.ios.pro }
  : { premium: IAPProductIds.android.premium, pro: IAPProductIds.android.pro };

const SKU_TIERS: Record<string, PaidTier> = {
  [TIER_SKUS.premium]: 'premium',
  [TIER_SKUS.pro]: 'pro',
};

export const SubscriptionScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const updateSubscription = useAuthStore((s) => s.updateSubscription);
  const addReferral = useAuthStore((s) => s.addReferral);
  const subscriptionsRef = useRef<Subscription[]>([]);
  const purchaseUpdateRef = useRef<EmitterSubscription | null>(null);
  const purchaseErrorRef = useRef<EmitterSubscription | null>(null);

  useEffect(() => {
    let mounted = true;

    const setupIap = async () => {
      try {
        await initConnection();
        const subs = await getSubscriptions({ skus: [TIER_SKUS.premium, TIER_SKUS.pro] });
        if (mounted) subscriptionsRef.current = subs;
      } catch (error) {
        console.warn('IAP setup failed', error);
      }

      purchaseUpdateRef.current = purchaseUpdatedListener(async (purchase: Purchase) => {
        const tier = SKU_TIERS[purchase.productId];
        if (!tier) return;
        try {
          // Only activate a tier on a real, store-confirmed purchase event.
          await updateSubscription(tier);
          await finishTransaction({ purchase, isConsumable: false });
          Alert.alert('Success', `${tier.charAt(0).toUpperCase() + tier.slice(1)} activated!`);
        } catch (error) {
          console.warn('Failed to finish purchase', error);
        }
      });

      purchaseErrorRef.current = purchaseErrorListener((error) => {
        if (error.code === ErrorCode.E_USER_CANCELLED) return;
        Alert.alert('Purchase Error', error.message || 'Something went wrong with your purchase. Please try again.');
      });
    };

    setupIap();

    return () => {
      mounted = false;
      purchaseUpdateRef.current?.remove();
      purchaseErrorRef.current?.remove();
      endConnection().catch(() => undefined);
    };
  }, [updateSubscription]);

  const handleSubscribe = async (tier: 'free' | 'premium' | 'pro' | 'elite') => {
    if (tier === 'free') {
      await updateSubscription('free');
      Alert.alert('Done', 'You are now on the Free plan.');
      return;
    }
    if (tier === 'elite') {
      Alert.alert('Coming Soon', 'Elite is not available for purchase yet. Please check back soon.');
      return;
    }
    const sku = TIER_SKUS[tier];
    try {
      if (Platform.OS === 'android') {
        const sub = subscriptionsRef.current.find((s) => s.productId === sku);
        const offerToken = sub && 'subscriptionOfferDetails' in sub
          ? sub.subscriptionOfferDetails[0]?.offerToken
          : undefined;
        if (!offerToken) {
          Alert.alert('Unavailable', 'This plan is not available right now. Please try again later.');
          return;
        }
        await requestSubscription({ sku, subscriptionOffers: [{ sku, offerToken }] });
      } else {
        await requestSubscription({ sku });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong starting your purchase. Please try again.';
      Alert.alert('Purchase Error', message);
    }
  };

  const handleReferral = async () => {
    await addReferral();
    Alert.alert('Referral Added', 'Thanks for sharing! Refer 3 friends to unlock Premium for free.');
  };

  return (
    <View style={styles.container}>
      <StarfieldBackground />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.title} accessibilityRole="header">💎 Cosmic Plans</Text>
          <Text style={styles.subtitle}>Unlock the full universe</Text>

          {TIERS.map((tier) => (
            <CosmicCard
              key={tier.key}
              style={[styles.tierCard, tier.highlight && styles.tierCardHighlight]}
              gradient={true}
            >
              {tier.highlight && <View style={styles.badge}><Text style={styles.badgeText}>Best Value</Text></View>}
              <View style={styles.tierHeader}>
                <Text style={[styles.tierName, { color: tier.color }]}>{tier.name}</Text>
                <View style={styles.priceRow}>
                  <Text style={[styles.price, { color: tier.color }]}>{tier.price}</Text>
                  <Text style={styles.period}>{tier.period}</Text>
                </View>
              </View>
              <View style={styles.features}>
                {tier.features.map((feat, i) => (
                  <Text key={i} style={styles.feature}>✓ {feat}</Text>
                ))}
              </View>
              <TouchableOpacity
                style={[
                  styles.ctaBtn,
                  user?.subscription === tier.key && styles.ctaBtnActive,
                  tier.highlight && styles.ctaBtnHighlight,
                ]}
                onPress={() => handleSubscribe(tier.key)}
                disabled={user?.subscription === tier.key}
                accessibilityRole="button"
                accessibilityLabel={
                  user?.subscription === tier.key
                    ? `${tier.name} plan is active`
                    : `Subscribe to ${tier.name}, ${tier.price} ${tier.period}`
                }
                accessibilityState={{ disabled: user?.subscription === tier.key }}
              >
                <Text style={styles.ctaText}>
                  {user?.subscription === tier.key ? '✓ Active' : tier.cta}
                </Text>
              </TouchableOpacity>
            </CosmicCard>
          ))}

          <CosmicCard style={styles.honestyCard}>
            <Text style={styles.honestyTitle}>🤝 Honest Pricing — No Tricks</Text>
            <Text style={styles.honestyText}>
              Premium is $9.99/month. Pro is $29.99/month. That is the full price,
              billed monthly through Google Play — in plain sight, before you pay.
            </Text>
            <Text style={styles.honestyText}>
              ✓ No weekly charges. We do not sell weekly plans, ever.
            </Text>
            <Text style={styles.honestyText}>
              ✓ No surprise trial conversion. There is no free trial quietly waiting
              to turn into a paid plan — if a trial is ever offered, its price and
              first charge date will be shown before you confirm anything.
            </Text>
            <Text style={styles.honestyText}>
              ✓ Cancel anytime in Google Play (Profile → Payments &amp; subscriptions
              → Subscriptions). Your plan stays active until the end of the month
              you already paid for. No cancellation fees, no phone call required.
            </Text>
            <Text style={styles.honestyText}>
              ✓ Friend compatibility is free on every plan — it is not locked
              behind these upgrades, and it never will be.
            </Text>
            <Text style={styles.honestyText}>
              Elite is not on sale yet. Its button says so, and it stays that way
              until Elite can actually be purchased.
            </Text>
          </CosmicCard>

          <PromoCodeInput />

          <CosmicCard style={styles.referralCard}>
            <Text style={styles.referralTitle}>🎁 Referral Program</Text>
            <Text style={styles.referralText}>
              Share Starz Cosmic Oracle with friends. Refer 3 friends and unlock Premium for free!
            </Text>
            <Text style={styles.referralCount}>
              Current referrals: {user?.referralsCount || 0}/3
            </Text>
            <TouchableOpacity
              style={styles.referralBtn}
              onPress={handleReferral}
              accessibilityRole="button"
              accessibilityLabel="Share Starz Cosmic Oracle with friends"
            >
              <Text style={styles.referralBtnText}>📤 Share with Friends</Text>
            </TouchableOpacity>
          </CosmicCard>

          <Text style={styles.terms}>
            Subscriptions are billed through Google Play (Android) or the App Store (iOS) at the prices shown above and auto-renew until cancelled. Cancel anytime in your store's subscription settings.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cosmicBlack },
  safeArea: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 24, fontWeight: 'bold', color: Colors.starGold, textAlign: 'center', marginTop: 8 },
  subtitle: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginBottom: 16 },
  tierCard: { marginBottom: 16, position: 'relative' },
  tierCardHighlight: { borderColor: Colors.starGold, borderWidth: 2 },
  badge: { position: 'absolute', top: -10, right: 16, backgroundColor: Colors.starGold, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: 'bold', color: Colors.cosmicBlack },
  tierHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tierName: { fontSize: 20, fontWeight: 'bold' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline' },
  price: { fontSize: 28, fontWeight: 'bold' },
  period: { fontSize: 14, color: Colors.textSecondary, marginLeft: 4 },
  features: { marginTop: 12, marginBottom: 16 },
  feature: { fontSize: 14, color: Colors.textSecondary, marginVertical: 3 },
  ctaBtn: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: Colors.cardBorder },
  ctaBtnActive: { backgroundColor: 'rgba(46, 204, 113, 0.2)', borderColor: Colors.success },
  ctaBtnHighlight: { backgroundColor: Colors.primary, borderColor: Colors.primaryLight },
  ctaText: { color: Colors.textPrimary, fontWeight: 'bold', fontSize: 15 },
  honestyCard: { marginBottom: 16, borderColor: Colors.success, borderWidth: 1 },
  honestyTitle: { fontSize: 17, fontWeight: 'bold', color: Colors.success, marginBottom: 10 },
  honestyText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20, marginBottom: 10 },
  referralCard: { marginTop: 16, marginBottom: 16 },
  referralTitle: { fontSize: 18, fontWeight: 'bold', color: Colors.starGold, marginBottom: 8 },
  referralText: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20, marginBottom: 8 },
  referralCount: { fontSize: 14, fontWeight: 'bold', color: Colors.textPrimary, marginBottom: 12 },
  referralBtn: { backgroundColor: Colors.primary, borderRadius: 8, padding: 12, alignItems: 'center' },
  referralBtnText: { color: Colors.textPrimary, fontWeight: 'bold', fontSize: 14 },
  terms: { fontSize: 11, color: Colors.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 24 },
});
