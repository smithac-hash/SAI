
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import {
  getResults,
  getProfile,
  TestResult,
  Athlete,
} from '../lib/assessmentStore';

const INTERESTS_KEY = '@sai/sport_interests';

const SPORTS = [
  {
    name: 'Football',
    tests: ['Agility', 'High Knees', 'Squats', 'Vertical Jump', 'Wall Sit'],
    reason: 'Agility, repeated movement, lower-body endurance and explosive power can support football.',
  },
  {
    name: 'Badminton',
    tests: ['Agility', 'High Knees', 'Vertical Jump', 'Squats'],
    reason: 'Quick changes of direction, repeated movement and explosive leg power are useful foundations.',
  },
  {
    name: 'Basketball',
    tests: ['Vertical Jump', 'Agility', 'High Knees', 'Squats', 'Plank'],
    reason: 'Jumping ability, movement, core stability and lower-body endurance are relevant physical qualities.',
  },
  {
    name: 'Volleyball',
    tests: ['Vertical Jump', 'Squats', 'Plank', 'Wall Sit', 'Agility'],
    reason: 'Jumping power, core stability and lower-body endurance are useful physical foundations.',
  },
  {
    name: 'Athletics',
    tests: ['Vertical Jump', 'High Knees', 'Squats', 'Agility'],
    reason: 'Explosive power, repeated leg movement and lower-body performance can be relevant to some athletics events.',
  },
  {
    name: 'Swimming',
    tests: ['Push-ups', 'Plank', 'Squats', 'Wall Sit'],
    reason: 'Upper-body muscular endurance and core stability can support swimming preparation. Swimming ability needs a separate pool assessment.',
  },
  {
    name: 'Cricket',
    tests: ['Agility', 'High Knees', 'Vertical Jump', 'Push-ups', 'Plank'],
    reason: 'Movement, coordination-related fitness, upper-body endurance and explosive power can support different cricket roles.',
  },
  {
    name: 'Gymnastics',
    tests: ['Push-ups', 'Plank', 'Squats', 'Vertical Jump', 'Wall Sit'],
    reason: 'Upper-body endurance, core stability and lower-body control are useful foundations. Flexibility and skill testing are also important.',
  },
  {
    name: 'Tennis',
    tests: ['Agility', 'High Knees', 'Squats', 'Vertical Jump', 'Plank'],
    reason: 'Agility, repeated movement, lower-body power and core stability are relevant physical qualities.',
  },
  {
    name: 'Hockey',
    tests: ['Agility', 'High Knees', 'Squats', 'Wall Sit', 'Plank'],
    reason: 'Agility, repeated movement, lower-body endurance and core stability can support hockey.',
  },
  {
    name: 'Cycling',
    tests: ['Squats', 'Wall Sit', 'Plank', 'High Knees'],
    reason: 'Lower-body muscular endurance and core stability are useful foundations. Cycling endurance needs a cycling-specific test.',
  },
  {
    name: 'Wrestling',
    tests: ['Push-ups', 'Squats', 'Plank', 'Wall Sit', 'Agility'],
    reason: 'Upper-body and lower-body muscular endurance, core stability and movement are relevant physical qualities.',
  },
];

const TESTS = [
  'Squats',
  'Push-ups',
  'Vertical Jump',
  'Plank',
  'Wall Sit',
  'High Knees',
  'Agility',
];

type Sport = (typeof SPORTS)[number];

export default function RecommendationsScreen() {
  const [items, setItems] = useState<TestResult[]>([]);
  const [profile, setProfile] = useState<Athlete | null>(null);
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllSports, setShowAllSports] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadData() {
        setLoading(true);

        try {
          const [results, athlete, savedInterests] = await Promise.all([
            getResults(),
            getProfile(),
            AsyncStorage.getItem(INTERESTS_KEY),
          ]);

          if (!active) return;

          setItems(results);
          setProfile(athlete);
          setSelectedSports(
            savedInterests ? JSON.parse(savedInterests) : [],
          );
        } catch (error) {
          console.error('Could not load recommendations:', error);
        } finally {
          if (active) setLoading(false);
        }
      }

      loadData();

      return () => {
        active = false;
      };
    }, []),
  );

  const latestResults = TESTS.map((test) => ({
    test,
    result: items.find((item) => item.test === test),
  }));

  const completedTests = latestResults.filter(
    (item) => item.result,
  ).length;

  const toggleInterest = async (sportName: string) => {
    const updated = selectedSports.includes(sportName)
      ? selectedSports.filter((name) => name !== sportName)
      : [...selectedSports, sportName];

    setSelectedSports(updated);

    try {
      await AsyncStorage.setItem(
        INTERESTS_KEY,
        JSON.stringify(updated),
      );
    } catch (error) {
      console.error('Could not save sports interests:', error);
    }
  };

  const getSportEvidence = (sport: Sport) => {
    return sport.tests.filter((test) =>
      items.some((item) => item.test === test),
    );
  };

  const rankedSports = [...SPORTS].sort((a, b) => {
    const aEvidence = getSportEvidence(a).length;
    const bEvidence = getSportEvidence(b).length;

    if (aEvidence !== bEvidence) return bEvidence - aEvidence;

    const aInterest = selectedSports.includes(a.name) ? 1 : 0;
    const bInterest = selectedSports.includes(b.name) ? 1 : 0;

    return bInterest - aInterest;
  });

  const recommendations = rankedSports.filter(
    (sport) => getSportEvidence(sport).length > 0,
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator
          size="large"
          color="#2563EB"
          style={{ marginTop: 50 }}
        />
        <Text style={styles.loadingText}>
          Analysing your assessment results...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>

        <Text style={styles.title}>Sports Recommendations</Text>
        <Text style={styles.subtitle}>
          Explore sports using your fitness assessments and personal interests.
        </Text>

        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>
            Your assessment coverage
          </Text>

          <Text style={styles.bigNumber}>
            {completedTests}/{TESTS.length}
          </Text>

          <Text style={styles.muted}>
            Fitness assessments completed
          </Text>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${(completedTests / TESTS.length) * 100}%` },
              ]}
            />
          </View>

          {profile?.age ? (
            <Text style={styles.muted}>
              Athlete age: {profile.age}
            </Text>
          ) : (
            <Text style={styles.muted}>
              Add your age to your athlete profile for future age-based comparisons.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Your fitness assessment results
          </Text>

          {latestResults.map(({ test, result }) => (
            <View key={test} style={styles.resultRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.resultName}>{test}</Text>
                <Text style={styles.muted}>
                  {result
                    ? `${result.value} ${result.unit}`
                    : 'Not completed'}
                </Text>
              </View>

              <Text
                style={[
                  styles.status,
                  result ? styles.completed : styles.missing,
                ]}
              >
                {result ? 'Completed' : 'Pending'}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Which sports do you enjoy?
          </Text>

          <Text style={styles.muted}>
            Select all the sports you are interested in. Your interests help
            personalise the recommendations.
          </Text>

          <View style={styles.sportsGrid}>
            {SPORTS.map((sport) => {
              const selected = selectedSports.includes(sport.name);

              return (
                <Pressable
                  key={sport.name}
                  onPress={() => toggleInterest(sport.name)}
                  style={[
                    styles.sportOption,
                    selected && styles.sportOptionSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.sportOptionText,
                      selected && styles.sportOptionTextSelected,
                    ]}
                  >
                    {selected ? '✓ ' : '+ '}
                    {sport.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.muted}>
            {selectedSports.length} sports selected
          </Text>
        </View>

        <Text style={styles.sectionTitle}>
          Sports worth exploring
        </Text>

        <Text style={styles.muted}>
          These suggestions show how your completed tests relate to the
          physical demands of different sports. They are not talent scores.
        </Text>

        {recommendations.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.heading}>
              Complete your first assessment
            </Text>
            <Text style={styles.body}>
              Your sports recommendations will appear here after you complete
              at least one fitness assessment.
            </Text>
          </View>
        ) : (
          recommendations
            .slice(0, showAllSports ? recommendations.length : 5)
            .map((sport, index) => {
              const evidence = getSportEvidence(sport);
              const interested = selectedSports.includes(sport.name);

              return (
                <View key={sport.name} style={styles.card}>
                  <View style={styles.sportHeader}>
                    <Text style={styles.heading}>
                      {index + 1}. {sport.name}
                    </Text>

                    {interested && (
                      <Text style={styles.interestTag}>
                        Your interest
                      </Text>
                    )}
                  </View>

                  <Text style={styles.body}>{sport.reason}</Text>

                  <Text style={styles.evidenceTitle}>
                    Supporting completed assessments
                  </Text>

                  <View style={styles.evidenceList}>
                    {evidence.map((test) => (
                      <Text key={test} style={styles.evidenceItem}>
                        ✓ {test}
                      </Text>
                    ))}
                  </View>

                  <Text style={styles.muted}>
                    {evidence.length} of {sport.tests.length} relevant
                    assessment types completed
                  </Text>
                </View>
              );
            })
        )}

        {recommendations.length > 5 && (
          <Pressable
            style={styles.moreButton}
            onPress={() => setShowAllSports(!showAllSports)}
          >
            <Text style={styles.moreButtonText}>
              {showAllSports ? 'Show fewer sports' : 'View all recommendations'}
            </Text>
          </Pressable>
        )}

        <View style={styles.noteCard}>
          <Text style={styles.sectionTitle}>
            Important assessment note
          </Text>
          <Text style={styles.body}>
            These are preliminary fitness-based suggestions. Completed test
            results show available evidence, not necessarily high performance.
            Reliable performance ratings require suitable age-specific
            benchmarks. Sport-specific skills, health, coaching and personal
            preference should also be considered.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  container: {
    padding: 20,
    paddingBottom: 45,
    maxWidth: 650,
    width: '100%',
    alignSelf: 'center',
  },
  back: {
    fontSize: 17,
    color: '#14213D',
    marginBottom: 18,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#14213D',
  },
  subtitle: {
    color: '#64748B',
    lineHeight: 21,
    marginTop: 7,
    marginBottom: 18,
  },
  summaryCard: {
    backgroundColor: '#EAF2FF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  bigNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: '#1D4ED8',
    marginTop: 10,
  },
  progressTrack: {
    height: 9,
    backgroundColor: '#CBD5E1',
    borderRadius: 10,
    overflow: 'hidden',
    marginVertical: 12,
  },
  progressFill: {
    height: 9,
    backgroundColor: '#2563EB',
    borderRadius: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#14213D',
    marginBottom: 10,
  },
  heading: {
    fontSize: 17,
    fontWeight: '800',
    color: '#14213D',
  },
  body: {
    color: '#475569',
    lineHeight: 21,
    marginTop: 8,
  },
  muted: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  resultName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#14213D',
  },
  status: {
    fontSize: 11,
    fontWeight: '800',
  },
  completed: {
    color: '#15803D',
  },
  missing: {
    color: '#D97706',
  },
  sportsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginVertical: 15,
  },
  sportOption: {
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sportOptionSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  sportOptionText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  sportOptionTextSelected: {
    color: '#166534',
  },
  sportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestTag: {
    color: '#166534',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    fontSize: 11,
    fontWeight: '800',
  },
  evidenceTitle: {
    color: '#14213D',
    fontWeight: '700',
    marginTop: 15,
    marginBottom: 7,
    fontSize: 13,
  },
  evidenceList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 7,
  },
  evidenceItem: {
    color: '#166534',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    padding: 7,
    fontSize: 12,
    fontWeight: '600',
  },
  moreButton: {
    padding: 15,
    alignItems: 'center',
    backgroundColor: '#14213D',
    borderRadius: 12,
    marginBottom: 14,
  },
  moreButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  noteCard: {
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  loadingText: {
    textAlign: 'center',
    color: '#64748B',
    marginTop: 15,
  },
});
