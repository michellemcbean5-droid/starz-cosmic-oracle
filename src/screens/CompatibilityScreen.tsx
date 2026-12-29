import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Share, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { StarfieldBackground, CosmicCard, ZodiacIcon } from '../components';
import { Colors } from '../constants/colors';
import { ZodiacSign, CompatibilityResult } from '../types';
import { analyzeCompatibility } from '../api/ai';
import { sunSignFromBirthDateString, parseBirthDateString } from '../utils/astroCalculations';
import { analyzeSignCompatibility } from '../utils/compatibility';
import { useAuthStore } from '../stores/useAuthStore';
import { useHistoryStore } from '../stores/useHistoryStore';

/**
 * Friend Compatibility — FREE for every tier, always.
 *
 * Enter two birth dates; the Sun signs and the full reading (score,
 * strengths, watch-outs) are computed on-device from local sign-pair
 * data. It never touches the daily reading allowance and never needs a
 * plan — the exact feature rival apps paywalled, given away here.
 */
export const CompatibilityScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const addReading = useHistoryStore((s) => s.addReading);
  const addCompatibility = useHistoryStore((s) => s.addCompatibility);

  const [myBirthDate, setMyBirthDate] = useState(user?.birthDate || '');
  const [friendBirthDate, setFriendBirthDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompatibilityResult | null>(null);
  const [loading, setLoading] = useState(false);

  const mySign: ZodiacSign | null = myBirthDate ? sunSignFromBirthDateString(myBirthDate) : null;
  const friendSign: ZodiacSign | null = friendBirthDate ? sunSignFromBirthDateString(friendBirthDate) : null;

  const handleAnalyze = async () => {
    if (!parseBirthDateString(myBirthDate)) {
      setError('Enter your birth date as YYYY-MM-DD (for example 1992-04-15).');
      return;
    }
    if (!parseBirthDateString(friendBirthDate)) {
      setError('Enter your friend\'s birth date as YYYY-MM-DD (for example 1990-11-02).');
      return;
    }
    const reading = analyzeSignCompatibility(mySign as ZodiacSign, friendSign as ZodiacSign);
    setError(null);
    setLoading(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Optional AI color on top of the local reading — enhancement only,
    // with its own fallback; the local reading stands on its own.
    let aiAnalysis: string | undefined;
    try {
      aiAnalysis = await analyzeCompatibility(reading.sign1, reading.sign2);
    } catch {
      aiAnalysis = undefined;
    }

    const compResult: CompatibilityResult = {
      sign1: reading.sign1,
      sign2: reading.sign2,
      score: reading.score,
      description: `${reading.headline}. ${reading.summary}`,
      strengths: reading.strengths,
      watchOuts: reading.watchOuts,
      aiAnalysis,
    };

    setResult(compResult);
    addCompatibility(compResult);
    addReading({
      type: 'compatibility',
      title: `${reading.sign1} + ${reading.sign2} Compatibility`,
      date: new Date().toISOString().split('T')[0],
      preview: compResult.description,
    });
    setLoading(false);
  };

  const handleShare = async () => {
    if (!result) return;
    const strengths = result.strengths?.length
      ? `\n\nStrengths together:\n${result.strengths.map((s) => `• ${s}`).join('\n')}`
      : '';
    const watchOuts = result.watchOuts?.length
      ? `\n\nWatch-outs:\n${result.watchOuts.map((s) => `• ${s}`).join('\n')}`
      : '';
    await Share.share({
      message: `💕 ${result.sign1} + ${result.sign2} Compatibility 💕\n\nScore: ${result.score}/100\n\n${result.description}${strengths}${watchOuts}\n\nFriend compatibility is always free in Starz Cosmic Oracle ✨`,
    });
  };

  return (
    <View style={styles.container}>
      <StarfieldBackground />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.title} accessibilityRole="header">💕 Friend Compatibility</Text>
          <Text style={styles.subtitle}>Two birth dates. One honest reading.</Text>

          <CosmicCard style={styles.freeCard}>
            <Text style={styles.freeTitle}>💚 Always free</Text>
            <Text style={styles.freeText}>
              Friend compatibility is free on every plan — no daily limit, no upgrade needed.
              Other astrology apps moved this behind a paywall. We didn't.
            </Text>
          </CosmicCard>

          <CosmicCard style={styles.formCard}>
            <Text style={styles.label}>Your birth date</Text>
            <TextInput
              style={styles.input}
              value={myBirthDate}
              onChangeText={setMyBirthDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Your birth date, format year-month-day"
            />
            {mySign && (
              <View style={styles.signReveal}>
                <ZodiacIcon sign={mySign} size={28} showElement={false} />
                <Text style={styles.signRevealText}>Your Sun sign: {mySign}</Text>
              </View>
            )}

            <Text style={styles.label}>Your friend's birth date</Text>
            <TextInput
              style={styles.input}
              value={friendBirthDate}
              onChangeText={setFriendBirthDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Your friend's birth date, format year-month-day"
            />
            {friendSign && (
              <View style={styles.signReveal}>
                <ZodiacIcon sign={friendSign} size={28} showElement={false} />
                <Text style={styles.signRevealText}>Their Sun sign: {friendSign}</Text>
              </View>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity
              style={styles.analyzeBtn}
              onPress={handleAnalyze}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="See our compatibility — always free"
              accessibilityState={{ disabled: loading, busy: loading }}
            >
              {loading ? (
                <ActivityIndicator color={Colors.textPrimary} />
              ) : (
                <Text style={styles.analyzeBtnText}>See Our Compatibility ✨</Text>
              )}
            </TouchableOpacity>
            <Text style={styles.privacyNote}>
              Computed on your device from your Sun signs — birth dates never leave your phone.
            </Text>
          </CosmicCard>

          {result && (
            <>
              <CosmicCard style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <ZodiacIcon sign={result.sign1} size={48} />
                  <Text style={styles.heart}>💕</Text>
                  <ZodiacIcon sign={result.sign2} size={48} />
                </View>
                <View style={styles.scoreBar}>
                  <View style={[styles.scoreFill, { width: `${result.score}%` }]} />
                </View>
                <Text style={styles.scoreText}>{result.score}/100 Compatibility</Text>
                <Text style={styles.description}>{result.description}</Text>

                {!!result.strengths?.length && (
                  <View style={styles.listSection}>
                    <Text style={styles.listTitle}>✨ Strengths together</Text>
                    {result.strengths.map((s, i) => (
                      <Text key={i} style={styles.listItem}>• {s}</Text>
                    ))}
                  </View>
                )}

                {!!result.watchOuts?.length && (
                  <View style={styles.listSection}>
                    <Text style={styles.listTitle}>⚠️ Watch-outs</Text>
                    {result.watchOuts.map((s, i) => (
                      <Text key={i} style={styles.listItem}>• {s}</Text>
                    ))}
                  </View>
                )}

                {result.aiAnalysis && (
                  <View style={styles.aiSection}>
                    <Text style={styles.aiLabel}>🤖 AI Cosmic Analysis</Text>
                    <Text style={styles.aiText}>{result.aiAnalysis}</Text>
                  </View>
                )}
              </CosmicCard>

              <TouchableOpacity style={styles.shareBtn} onPress={handleShare} accessibilityRole="button" accessibilityLabel="Share this reading">
                <Text style={styles.shareText}>📤 Share Result</Text>
              </TouchableOpacity>
            </>
          )}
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
  freeCard: { marginBottom: 16, borderColor: Colors.success, borderWidth: 1 },
  freeTitle: { fontSize: 16, fontWeight: 'bold', color: Colors.success, marginBottom: 6 },
  freeText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  formCard: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: Colors.starGold, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.cardBorder, fontSize: 15 },
  signReveal: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  signRevealText: { fontSize: 14, color: Colors.textPrimary, marginLeft: 8, fontWeight: '600' },
  errorText: { fontSize: 13, color: '#FF7B7B', marginTop: 12, lineHeight: 18 },
  analyzeBtn: { marginTop: 16, backgroundColor: Colors.primary, borderRadius: 8, padding: 14, alignItems: 'center' },
  analyzeBtnText: { color: Colors.textPrimary, fontWeight: 'bold', fontSize: 15 },
  privacyNote: { fontSize: 11, color: Colors.textMuted, textAlign: 'center', marginTop: 10 },
  resultCard: { marginBottom: 16 },
  resultHeader: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  heart: { fontSize: 24, marginHorizontal: 16 },
  scoreBar: { height: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4, marginBottom: 8 },
  scoreFill: { height: '100%', backgroundColor: Colors.starGold, borderRadius: 4 },
  scoreText: { fontSize: 18, fontWeight: 'bold', color: Colors.starGold, textAlign: 'center', marginBottom: 12 },
  description: { fontSize: 14, color: Colors.textPrimary, lineHeight: 22, textAlign: 'center' },
  listSection: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  listTitle: { fontSize: 14, fontWeight: '700', color: Colors.starGold, marginBottom: 8 },
  listItem: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20, marginBottom: 6 },
  aiSection: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  aiLabel: { fontSize: 13, fontWeight: '600', color: Colors.info, marginBottom: 8 },
  aiText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20, fontStyle: 'italic' },
  shareBtn: { backgroundColor: 'rgba(255,215,0,0.15)', borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: Colors.starGoldDark, marginBottom: 24 },
  shareText: { color: Colors.starGold, fontWeight: '600' },
});
