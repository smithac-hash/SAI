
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

type Metric = {
  test: string;
  target: number;
  unit: 'reps' | 'seconds' | 'cm' | 'agility';
  weight?: number;
};

type Sport = {
  name: string;
  tests: string[];
  reason: string;
  development: string;
};

const TESTS = [
  'Height',
  'Squats',
  'Push-ups',
  'Vertical Jump',
  'Plank',
  'Wall Sit',
  'High Knees',
  'Agility',
];

const METRICS: Metric[] = [
  { test: 'Squats', target: 40, unit: 'reps' },
  { test: 'Push-ups', target: 25, unit: 'reps' },
  { test: 'Vertical Jump', target: 50, unit: 'cm' },
  { test: 'Plank', target: 90, unit: 'seconds' },
  { test: 'Wall Sit', target: 90, unit: 'seconds' },
  { test: 'High Knees', target: 40, unit: 'reps' },
  { test: 'Agility', target: 10, unit: 'agility' },
];

const SPORTS: Sport[] = [
  {
    name: 'Football',
    tests: ['Agility', 'High Knees', 'Squats', 'Vertical Jump', 'Wall Sit'],
    reason: 'Football requires quick movement, repeated running, lower-body power and endurance.',
    development: 'Work on sprinting, change-of-direction drills, ball control and match fitness.',
  },
  {
    name: 'Badminton',
    tests: ['Agility', 'High Knees', 'Vertical Jump', 'Squats'],
    reason: 'Fast footwork, explosive movement and repeated short bursts are important.',
    development: 'Practise court footwork, reaction drills, lunges and repeated rallies.',
  },
  {
    name: 'Basketball',
    tests: ['Vertical Jump', 'Agility', 'High Knees', 'Squats', 'Plank'],
    reason: 'Jumping power, movement, core stability and repeated effort support basketball.',
    development: 'Practise jumping, lateral movement, dribbling and shooting skills.',
  },
  {
    name: 'Volleyball',
    tests: ['Vertical Jump', 'Squats', 'Plank', 'Wall Sit', 'Agility'],
    reason: 'Jumping, lower-body power, core stability and quick movement are useful.',
    development: 'Develop jumping technique, landing control, serving and court movement.',
  },
  {
    name: 'Athletics',
    tests: ['Vertical Jump', 'High Knees', 'Squats', 'Agility'],
    reason: 'Explosive power, leg movement and speed-related fitness are relevant to several events.',
    development: 'Identify a suitable event and practise event-specific running, jumping or throwing.',
  },
  {
    name: 'Swimming',
    tests: ['Push-ups', 'Plank', 'Squats', 'Wall Sit'],
    reason: 'Upper-body muscular endurance and core stability can support swimming preparation.',
    development: 'Get a swimming-specific assessment and develop technique, breathing and water confidence.',
  },
  {
    name: 'Cricket',
    tests: ['Agility', 'High Knees', 'Vertical Jump', 'Push-ups', 'Plank'],
    reason: 'Movement, repeated effort, upper-body endurance and explosive power support different roles.',
    development: 'Practise batting, bowling or fielding skills alongside speed and coordination drills.',
  },
  {
    name: 'Gymnastics',
    tests: ['Push-ups', 'Plank', 'Squats', 'Vertical Jump', 'Wall Sit'],
    reason: 'Strength, core control and lower-body control are useful physical foundations.',
    development: 'Work with a qualified coach on flexibility, balance, body control and safe basic skills.',
  },
  {
    name: 'Tennis',
    tests: ['Agility', 'High Knees', 'Squats', 'Vertical Jump', 'Plank'],
    reason: 'Quick changes of direction, repeated movement and core stability are relevant.',
    development: 'Practise court movement, reaction time, stroke technique and repeated rallies.',
  },
  {
    name: 'Hockey',
    tests: ['Agility', 'High Knees', 'Squats', 'Wall Sit', 'Plank'],
    reason: 'Agility, repeated movement, lower-body endurance and core stability can support hockey.',
    development: 'Practise stick control, low-position movement, acceleration and match fitness.',
  },
  {
    name: 'Cycling',
    tests: ['Squats', 'Wall Sit', 'Plank', 'High Knees'],
    reason: 'Lower-body muscular endurance and core stability are useful foundations.',
    development: 'Use a cycling-specific assessment and gradually develop riding endurance.',
  },
  {
    name: 'Wrestling',
    tests: ['Push-ups', 'Squats', 'Plank', 'Wall Sit', 'Agility'],
    reason: 'Upper-body and lower-body strength endurance, core stability and movement are relevant.',
    development: 'Practise coached technique, mobility, safe strength training and conditioning.',
  },
];

function getLatest(items: TestResult[], test: string) {
  return items.find((item) => item.test === test);
}

function getMetricScore(result: TestResult, metric: Metric): number | null {
  const value = Number(result.value);
  if (!Number.isFinite(value) || value < 0) return null;

  const unit = String(result.unit || '').toLowerCase();

  if (metric.unit === 'reps') {
    if (!/rep|count|times|nos?/.test(unit)) return null;
    return Math.min(100, (value / metric.target) * 100);
  }

  if (metric.unit === 'seconds') {
    if (!/sec|second|s\b/.test(unit)) return null;
    return Math.min(100, (value / metric.target) * 100);
  }

  if (metric.unit === 'cm') {
    let cm = value;

    if (/inch|inches|\bin\b/.test(unit)) {
      cm = value * 2.54;
    } else if (!/cm|centimet/.test(unit)) {
      return null;
    }

    return Math.min(100, (cm / metric.target) * 100);
  }

  if (metric.unit === 'agility') {
    if (!/sec|second|s\b/.test(unit)) return null;

    // Lower completion time is better.
    // This is a provisional prototype scale, not an official standard.
    return Math.max(0, Math.min(100, ((30 - value) / 20) * 100));
  }

  return null;
}

function getPerformanceLabel(score: number) {
  if (score >= 80) return 'Promising result';
  if (score >= 55) return 'Developing result';
  return 'Improvement area';
}

export default function RecommendationsScreen() {
  const [items, setItems] = useState<TestResult[]>([]);
  const [profile, setProfile] = useState<Athlete | null>(null);
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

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

          const parsed = savedInterests ? JSON.parse(savedInterests) : [];
          setSelectedSports(Array.isArray(parsed) ? parsed : []);
        } catch (error) {
          console.error('Could not load recommendation data:', error);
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
    result: getLatest(items, test),
  }));

  const completedTests = latestResults.filter(({ result }) => !!result).length;

  const toggleInterest = async (sportName: string) => {
    const updated = selectedSports.includes(sportName)
      ? selectedSports.filter((name) => name !== sportName)
      : [...selectedSports, sportName];

    setSelectedSports(updated);

    try {
      await AsyncStorage.setItem(INTERESTS_KEY, JSON.stringify(updated));
    } catch (error) {
      console.error('Could not save sports interests:', error);
    }
  };

  const getSportAnalysis = (sport: Sport) => {
    const available = sport.tests
      .map((test) => {
        const metric = METRICS.find((item) => item.test === test);
        const result = getLatest(items, test);

        if (!metric || !result) return null;

        const score = getMetricScore(result, metric);
        if (score === null) return null;

        return { test, result, score };
      })
      .filter(
        (item): item is { test: string; result: TestResult; score: number } =>
          item !== null,
      );

    const missing = sport.tests.filter(
      (test) => !available.some((item) => item.test === test),
    );

    const score =
      available.length > 0
        ? Math.round(
            available.reduce((total, item) => total + item.score, 0) /
              available.length,
          )
        : null;

    return { available, missing, score };
  };

  const rankedSports = SPORTS.map((sport) => ({
    sport,
    analysis: getSportAnalysis(sport),
    interested: selectedSports.includes(sport.name),
  }))
    .filter((item) => item.analysis.available.length > 0)
    .sort((a, b) => {
      const scoreDifference =
        (b.analysis.score ?? 0) - (a.analysis.score ?? 0);

      if (scoreDifference !== 0) return scoreDifference;

      if (a.interested !== b.interested) {
        return a.interested ? -1 : 1;
      }

      return b.analysis.available.length - a.analysis.available.length;
    });

  const strengths = METRICS.map((metric) => {
    const result = getLatest(items, metric.test);
    if (!result) return null;

    const score = getMetricScore(result, metric);
    if (score === null) return null;

    return { ...metric, result, score };
  }).filter(
    (
      item,
    ): item is Metric & { result: TestResult; score: number } => item !== null,
  );

  const improvementAreas = strengths
    .filter((item) => item.score < 55)
    .sort((a, b) => a.score - b.score);

  const promisingAreas = strengths
    .filter((item) => item.score >= 80)
    .sort((a, b) => b.score - a.score);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator
          size="large"
          color="#2563EB"
          style={{ marginTop: 50 }}
        />
        <Text style={styles.loadingText}>Analysing your results...</Text>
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
          Explore sports using your fitness results, athlete profile and personal
          interests.
        </Text>

        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>Your assessment coverage</Text>
          <Text style={styles.bigNumber}>
            {completedTests}/{TESTS.length}
          </Text>
          <Text style={styles.muted}>Assessments completed</Text>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${(completedTests / TESTS.length) * 100}%` },
              ]}
            />
          </View>

          <Text style={styles.muted}>
            Athlete age: {profile?.age || 'Not provided'}
          </Text>
          <Text style={styles.muted}>
            Gender: {profile?.gender || 'Not provided'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Your assessment results</Text>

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
          <Text style={styles.sectionTitle}>Your fitness profile</Text>
          <Text style={styles.muted}>
            These estimates compare each result with a provisional prototype
            target. They are not age- or gender-adjusted standards.
          </Text>

          {strengths.length === 0 ? (
            <Text style={styles.body}>
              Complete more assessments to build your fitness profile.
            </Text>
          ) : (
            strengths.map((item) => (
              <View key={item.test} style={styles.metricBlock}>
                <View style={styles.metricHeader}>
                  <Text style={styles.resultName}>{item.test}</Text>
                  <Text style={styles.metricScore}>{Math.round(item.score)}%</Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${item.score}%` },
                    ]}
                  />
                </View>

                <Text style={styles.muted}>
                  {item.result.value} {item.result.unit} ·{' '}
                  {getPerformanceLabel(item.score)}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Your promising areas</Text>
          {promisingAreas.length === 0 ? (
            <Text style={styles.body}>
              No results have reached the prototype's promising range yet.
              Keep training and completing assessments.
            </Text>
          ) : (
            promisingAreas.map((item) => (
              <Text key={item.test} style={styles.body}>
                ✓ {item.test}: {Math.round(item.score)}% of the prototype target
              </Text>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Areas to develop</Text>
          {improvementAreas.length === 0 ? (
            <Text style={styles.body}>
              No measured areas are currently below the prototype's development
              threshold, or more tests are needed.
            </Text>
          ) : (
            improvementAreas.map((item) => (
              <Text key={item.test} style={styles.body}>
                • {item.test}: practise this fitness quality progressively and
                retest under the same conditions.
              </Text>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Which sports do you enjoy?</Text>
          <Text style={styles.muted}>
            Select the sports you are interested in. Your preferences help
            personalise the ranking when scores are similar.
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

        <Text style={styles.sectionTitle}>Your sport matches</Text>
        <Text style={styles.muted}>
          Ranked using the available relevant fitness results. Each score is a
          provisional matching estimate, not a talent prediction.
        </Text>

        {rankedSports.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.heading}>Complete your first fitness test</Text>
            <Text style={styles.body}>
              Your sport matches will appear after you complete an assessment
              relevant to at least one sport.
            </Text>
          </View>
        ) : (
          rankedSports
            .slice(0, showAll ? rankedSports.length : 5)
            .map(({ sport, analysis, interested }, index) => (
              <View key={sport.name} style={styles.card}>
                <View style={styles.sportHeader}>
                  <Text style={styles.heading}>
                    {index + 1}. {sport.name}
                  </Text>
                  {interested && (
                    <Text style={styles.interestTag}>Your interest</Text>
                  )}
                </View>

                <Text style={styles.matchScore}>
                  {analysis.score}/100 provisional match
                </Text>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${analysis.score ?? 0}%` },
                    ]}
                  />
                </View>

                <Text style={styles.body}>{sport.reason}</Text>

                <Text style={styles.evidenceTitle}>Supporting results</Text>
                {analysis.available.map((item) => (
                  <Text key={item.test} style={styles.body}>
                    ✓ {item.test}: {item.result.value} {item.result.unit}
                  </Text>
                ))}

                {analysis.missing.length > 0 && (
                  <>
                    <Text style={styles.evidenceTitle}>
                      More assessments needed
                    </Text>
                    <Text style={styles.muted}>
                      {analysis.missing.join(', ')}
                    </Text>
                  </>
                )}

                <Text style={styles.evidenceTitle}>Development suggestion</Text>
                <Text style={styles.body}>{sport.development}</Text>
              </View>
            ))
        )}

        {rankedSports.length > 5 && (
          <Pressable
            style={styles.moreButton}
            onPress={() => setShowAll(!showAll)}
          >
            <Text style={styles.moreButtonText}>
              {showAll ? 'Show fewer sports' : 'View all sport matches'}
            </Text>
          </Pressable>
        )}

        <View style={styles.noteCard}>
          <Text style={styles.sectionTitle}>Important scoring note</Text>
          <Text style={styles.body}>
            Prototype targets are used to make the first version's scoring
            transparent. They are not validated athletic standards and are not
            adjusted for age, gender or body size. Height is displayed as
            profile context but does not increase or decrease a sport score.
            These tests do not measure sport-specific skill, technique,
            flexibility, swimming ability or actual match performance. A
            qualified coach and sport-specific assessments should be used
            before making talent or selection decisions.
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
    marginVertical: 9,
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
    flexShrink: 1,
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
    marginBottom: 5,
    fontSize: 13,
  },
  metricBlock: {
    marginTop: 15,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricScore: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2563EB',
  },
  matchScore: {
    color: '#2563EB',
    fontWeight: '800',
    marginTop: 12,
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
