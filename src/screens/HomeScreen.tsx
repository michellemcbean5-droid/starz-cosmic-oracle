import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Share, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import { StarfieldBackground, CosmicCard, ZodiacIcon } from '../components';
import { Colors } from '../constants/colors';
import { ZODIAC_SIGNS } from '../constants/astrology';
import { HoroscopeReading, ZodiacSign } from '../types';
import { fetchDailyHoroscope } from '../api/horoscope';
import { peekDailyReading, buildDailyReading, saveDailyReading } from '../utils/dailyReading';
import { calculateSunSign, parseBirthDateString } from '../utils/astroCalculations';
import { useAuthStore } from '../stores/useAuthStore';
import { useHistoryStore } from '../stores/useHistoryStore';

export const HomeScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const canRead = useAuthStore((s) => s.canRead);
  const incrementReading = useAuthStore((s) => s.incrementReadingCount);
  const addReading = useHistoryStore((s) => s.addReading);
  const [horoscope, setHoroscope] = useState<HoroscopeReading | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedSign, setSelectedSign] = useState<ZodiacSign>('Aries');

  // Personal daily reading (from the user's own birth date) + onboarding form
  const [personal, setPersonal] = useState<HoroscopeReading | null>(null);
  const [personalLocked, setPersonalLocked] = useState(false);
  const [birthDateInput, setBirthDateInput] = useState('');
  const [birthTimeInput, setBirthTimeInput] = useState('');
  const [birthPlaceInput, setBirthPlaceInput] = useState('');

  useEffect(() => {
    if (user?.sunSign) setSelectedSign(user.sunSign);
  }, [user]);

  // Load the personal daily reading: today's cached copy first (always
  // shown — it lives on the device and works offline); generate + cache
  // it on first view of the day, counting it once like any reading.
  useEffect(() => {
    let cancelled = false;
    const loadPersonal = async () => {
      const sign = user?.sunSign;
      if (!sign) return;
      const cached = await peekDailyReading(sign);
      if (cancelled) return;
      if (cached) {
        setPersonal(cached);
        setPersonalLocked(false);
        return;
      }
      if (!canRead()) {
        setPersonalLocked(true);
        return;
      }
      const reading = buildDailyReading(sign);
      await saveDailyReading(reading);
      if (cancelled) return;
      setPersonal(reading);
      setPersonalLocked(false);
      await incrementReading();
      addReading({
        type: 'horoscope',
        title: `${sign} Daily Horoscope`,
        date: reading.date,
        preview: reading.overview,
      });
    };
    void loadPersonal();
    return () => { cancelled = true; };
    // canRead/incrementReading/addReading are stable store functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.sunSign]);

  const handleSaveBirthDetails = async () => {
    if (!user) return;
    if (!parseBirthDateString(birthDateInput)) {
      Alert.alert('Check the date', 'Enter your birth date as YYYY-MM-DD (for example 1992-04-15).');
      return;
    }
    const sign = calculateSunSign(new Date(`${birthDateInput.trim()}T12:00:00`));
    await setUser({
      ...user,
      birthDate: birthDateInput.trim(),
      birthTime: birthTimeInput.trim(),
      birthLocation: birthPlaceInput.trim(),
      sunSign: sign,
    });
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Your sign is ' + sign + ' ☀️', 'Your personal daily reading is now on this screen — written for your Sun sign and saved on your device each day.');
  };

  const loadHoroscope = async (sign: ZodiacSign) => {
    if (!canRead()) return;
    setLoading(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const reading = await fetchDailyHoroscope(sign);
    setHoroscope(reading);
    await incrementReading();
    await addReading({
      type: 'horoscope',
      title: `${sign} Daily Horoscope`,
      date: reading.date,
      preview: reading.overview,
    });
    setLoading(false);
  };

  const handleSharePersonal = async () => {
    if (!personal) return;
    await Share.share({
      message: `✨ My ${personal.sign} Daily Reading ✨\n\n${personal.overview}\n\nMood: ${personal.mood}\nLucky Number: ${personal.luckyNumber}\nLucky Color: ${personal.luckyColor}\n\nvia Starz Cosmic Oracle`,
    });
  };

  const handleShare = async () => {
    if (!horoscope) return;
    await Share.share({
      message: `✨ ${horoscope.sign} Daily Horoscope ✨

${horoscope.overview}

Mood: ${horoscope.mood}
Lucky Number: ${horoscope.luckyNumber}
Lucky Color: ${horoscope.luckyColor}

via Starz Cosmic Oracle`,
    });
  };

  return (
    <View style={styles.container}>
      <StarfieldBackground />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.title} accessibilityRole="header">Starz Cosmic Oracle</Text>
          <Text style={styles.subtitle}>Your daily cosmic guidance</Text>

          {user && !user.sunSign && (
            <CosmicCard style={styles.onboardCard}>
              <Text style={styles.onboardTitle}>🎂 Make it yours — add your birth date</Text>
              <Text style={styles.onboardText}>
                Tell us your birth date and your daily reading is written for YOUR Sun sign —
                generated on your phone and saved for the day, so it works offline.
                Birth time and place are optional; they power your full Precision Birth Chart.
              </Text>
              <Text style={styles.inputLabel}>Birth date (required)</Text>
              <TextInput
                style={styles.input}
                value={birthDateInput}
                onChangeText={setBirthDateInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Your birth date, format year-month-day"
              />
              <Text style={styles.inputLabel}>Birth time (optional)</Text>
              <TextInput
                style={styles.input}
                value={birthTimeInput}
                onChangeText={setBirthTimeInput}
                placeholder="HH:MM"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Your birth time, optional, format hour colon minute"
              />
              <Text style={styles.inputLabel}>Birth place (optional)</Text>
              <TextInput
                style={styles.input}
                value={birthPlaceInput}
                onChangeText={setBirthPlaceInput}
                placeholder="City, Country"
                placeholderTextColor={Colors.textMuted}
                accessibilityLabel="Your birth place, optional, city and country"
              />
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveBirthDetails}
                accessibilityRole="button"
                accessibilityLabel="Save birth details and reveal my Sun sign"
              >
                <Text style={styles.saveBtnText}>Save & Reveal My Sign ☀️</Text>
              </TouchableOpacity>
            </CosmicCard>
          )}

          {personal && (
            <CosmicCard style={styles.horoscopeCard}>
              <View style={styles.horoscopeHeader}>
                <ZodiacIcon sign={personal.sign} size={56} />
                <View style={styles.horoscopeMeta}>
                  <Text style={styles.horoscopeSign}>☀️ Your Daily Reading — {personal.sign}</Text>
                  <Text style={styles.horoscopeDate}>{personal.date}</Text>
                </View>
              </View>
              <Text style={styles.overview}>{personal.overview}</Text>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💕 Love</Text>
                <Text style={styles.sectionText}>{personal.love}</Text>
              </View>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💼 Career</Text>
                <Text style={styles.sectionText}>{personal.career}</Text>
              </View>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>🌿 Health</Text>
                <Text style={styles.sectionText}>{personal.health}</Text>
              </View>
              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Mood</Text>
                  <Text style={styles.statValue}>{personal.mood}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Lucky Number</Text>
                  <Text style={styles.statValue}>{personal.luckyNumber}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Lucky Color</Text>
                  <Text style={styles.statValue}>{personal.luckyColor}</Text>
                </View>
              </View>
              <Text style={styles.personalNote}>
                Written for your Sun sign from your birth date · Saved on your device for today — works offline.
              </Text>
              <TouchableOpacity
                style={styles.shareBtn}
                onPress={handleSharePersonal}
                accessibilityRole="button"
                accessibilityLabel="Share my daily reading"
              >
                <Text style={styles.shareText}>📤 Share My Reading</Text>
              </TouchableOpacity>
            </CosmicCard>
          )}

          {!personal && personalLocked && user?.sunSign && (
            <CosmicCard style={styles.placeholder}>
              <Text style={styles.placeholderText}>
                You've used today's free readings — your personal {user.sunSign} reading returns tomorrow,
                or go unlimited on the Plans screen. Once a day's reading is saved on your device, it always opens, even offline. ✨
              </Text>
            </CosmicCard>
          )}

          {(personal || user?.sunSign) && (
            <Text style={styles.browseLabel}>Browse any sign</Text>
          )}

          <View style={styles.signRow}>
            {ZODIAC_SIGNS.map((sign) => (
              <TouchableOpacity
                key={sign}
                onPress={() => { setSelectedSign(sign); loadHoroscope(sign); }}
                style={[styles.signBtn, selectedSign === sign && styles.signBtnActive]}
                accessibilityRole="button"
                accessibilityLabel={`Show horoscope for ${sign}`}
                accessibilityState={{ selected: selectedSign === sign }}
              >
                <ZodiacIcon sign={sign} size={36} showElement={false} />
              </TouchableOpacity>
            ))}
          </View>

          {horoscope && (
            <CosmicCard style={styles.horoscopeCard}>
              <View style={styles.horoscopeHeader}>
                <ZodiacIcon sign={horoscope.sign} size={56} />
                <View style={styles.horoscopeMeta}>
                  <Text style={styles.horoscopeSign}>{horoscope.sign}</Text>
                  <Text style={styles.horoscopeDate}>{horoscope.date}</Text>
                </View>
              </View>

              <Text style={styles.overview}>{horoscope.overview}</Text>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💕 Love</Text>
                <Text style={styles.sectionText}>{horoscope.love}</Text>
              </View>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💼 Career</Text>
                <Text style={styles.sectionText}>{horoscope.career}</Text>
              </View>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>🌿 Health</Text>
                <Text style={styles.sectionText}>{horoscope.health}</Text>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Mood</Text>
                  <Text style={styles.statValue}>{horoscope.mood}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Lucky Number</Text>
                  <Text style={styles.statValue}>{horoscope.luckyNumber}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Lucky Color</Text>
                  <Text style={styles.statValue}>{horoscope.luckyColor}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.shareBtn}
                onPress={handleShare}
                accessibilityRole="button"
                accessibilityLabel="Share this horoscope reading"
              >
                <Text style={styles.shareText}>📤 Share Reading</Text>
              </TouchableOpacity>
            </CosmicCard>
          )}

          {!horoscope && !loading && (
            <CosmicCard style={styles.placeholder}>
              <Text style={styles.placeholderText}>Select your sign above to receive today's cosmic guidance.✨</Text>
            </CosmicCard>
          )}

          {loading && (
            <Text style={styles.loading} accessibilityLiveRegion="polite">
              The stars are aligning...
            </Text>
          )}

          {(!user || user.subscription === 'free') && (
            <View style={styles.adContainer}>
              <BannerAd unitId={TestIds.BANNER} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cosmicBlack },
  safeArea: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: Colors.starGold, textAlign: 'center', marginTop: 8 },
  subtitle: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginBottom: 16 },
  signRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 16 },
  signBtn: { padding: 4, borderRadius: 999, borderWidth: 1, borderColor: 'transparent' },
  signBtnActive: { borderColor: Colors.starGold, backgroundColor: 'rgba(255,215,0,0.1)' },
  horoscopeCard: { marginBottom: 24 },
  horoscopeHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  horoscopeMeta: { marginLeft: 12 },
  horoscopeSign: { fontSize: 20, fontWeight: 'bold', color: Colors.textPrimary },
  horoscopeDate: { fontSize: 13, color: Colors.textSecondary },
  overview: { fontSize: 15, color: Colors.textPrimary, lineHeight: 22, marginBottom: 16, fontStyle: 'italic' },
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: Colors.starGold, marginBottom: 4 },
  sectionText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  stat: { alignItems: 'center' },
  statLabel: { fontSize: 11, color: Colors.textMuted, marginBottom: 2 },
  statValue: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  shareBtn: { marginTop: 16, backgroundColor: 'rgba(255,215,0,0.15)', borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: Colors.starGoldDark },
  shareText: { color: Colors.starGold, fontWeight: '600' },
  onboardCard: { marginBottom: 20 },
  onboardTitle: { fontSize: 17, fontWeight: 'bold', color: Colors.starGold, marginBottom: 8 },
  onboardText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19, marginBottom: 8 },
  inputLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.cardBorder, fontSize: 15 },
  saveBtn: { marginTop: 16, backgroundColor: Colors.primary, borderRadius: 8, padding: 14, alignItems: 'center' },
  saveBtnText: { color: Colors.textPrimary, fontWeight: 'bold', fontSize: 15 },
  personalNote: { fontSize: 11, color: Colors.textMuted, textAlign: 'center', marginTop: 12, lineHeight: 16 },
  browseLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, textAlign: 'center', marginBottom: 8 },
  placeholder: { padding: 24, alignItems: 'center', marginTop: 40 },
  placeholderText: { color: Colors.textSecondary, textAlign: 'center', fontSize: 14 },
  loading: { color: Colors.starGold, textAlign: 'center', marginTop: 40, fontSize: 16 },
  adContainer: { alignItems: 'center', marginTop: 16, marginBottom: 24 },
});
