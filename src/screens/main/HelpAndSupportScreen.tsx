import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { env } from '../../config/env';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const faqs = [
  {
    question: 'How does scheme matching work?',
    answer: 'Your single verified profile is matched against scheme eligibility rules. Higher profile completion gives more accurate matches.',
  },
  {
    question: 'Are the AI Assistant replies official?',
    answer: 'No. The assistant answers only from verified scheme records and shows source links with verification dates. Eligibility checks are indicative predictions, never official decisions — always confirm on the official scheme portal.',
  },
  {
    question: 'Are application statuses live?',
    answer: 'Not yet. Application and payment tracking show simulated statuses until authorised government APIs are integrated.',
  },
  {
    question: 'What is stored in the document vault?',
    answer: 'Documents you upload are encrypted on the server, readable only by you, and checked with OCR against your profile. Verified details can be reused in a sample application draft with your consent. OCR checks consistency — it does not prove a document is officially genuine, and nothing is submitted to a government portal.',
  },
  {
    question: 'Are the delay timelines and grievance drafts official?',
    answer: 'No. Sample timelines are SIMULATED indicators, not official service levels; you can enter the processing period printed on your own acknowledgement instead. A "may be delayed" result is not an official finding, and drafts are never submitted automatically — you review, approve and submit them yourself through the official channel.',
  },
  {
    question: 'How do reminders, the application tracker and payment history work?',
    answer: 'Reminders are derived from your saved schemes, tracked applications and vault document metadata — they are personal planning alerts, not official government notices. The application tracker and self-reported payment entries are entered by you and labelled simulated. The payment history demo uses a local SHA-256 hash chain, not a public blockchain, and stores no documents or bank details.',
  },
];

const helpTopics = [
  { key: 'profile', title: 'Profile & eligibility', icon: 'people-outline', screen: 'Profile' },
  { key: 'vault', title: 'Documents & verification', icon: 'folder-outline', screen: 'DocumentVault' },
  { key: 'applications', title: 'Applications & payments', icon: 'document-text-outline', screen: 'Applications' },
  { key: 'assistant', title: 'AI assistance', icon: 'sparkles-outline', screen: 'AIAssistant' },
  { key: 'rejection', title: 'Rejection analysis', icon: 'alert-circle-outline', screen: 'RejectionAnalysis' },
  { key: 'grievance', title: 'Delay & grievance', icon: 'time-outline', screen: 'GrievanceAssistance' },
  { key: 'ledger', title: 'Payment history demo', icon: 'link-outline', screen: 'PaymentLedger' },
] as const;

/** Help & support: FAQ, topic navigation and contact path. */
export default function HelpAndSupportScreen() {
  const navigation = useNavigation<any>();

  return (
    <Screen scroll contentContainerStyle={styles.content} maxWidth={900}>
      <ScreenHeader title="Help & Support" />

      <Card style={styles.contactCard}>
        <View style={styles.contactIcon}>
          <Ionicons name="mail-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.contactText}>
          <AppText variant="heading" style={styles.contactTitle}>
            Contact support
          </AppText>
          <AppText variant="caption" style={styles.contactBody}>
            Reach us at {env.supportEmail}. We never ask for passwords, OTPs or banking PINs.
          </AppText>
        </View>
        <Badge label={env.environment} tone="neutral" />
      </Card>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          BROWSE TOPICS
        </AppText>
        <View style={styles.topics}>
          {helpTopics.map((topic) => (
            <Pressable
              key={topic.key}
              onPress={() => navigation.navigate(topic.screen)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.topic, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.topicIcon}>
                <Ionicons name={topic.icon} size={18} color={colors.primary} />
              </View>
              <AppText variant="smallMedium" style={styles.topicLabel}>
                {topic.title}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          FREQUENTLY ASKED
        </AppText>
        <Card style={styles.card}>
          {faqs.map((faq, index) => (
            <View key={faq.question} style={[styles.faq, index < faqs.length - 1 && styles.divider]}>
              <AppText variant="smallBold" style={styles.faqQuestion}>
                {faq.question}
              </AppText>
              <AppText variant="caption" style={styles.faqAnswer}>
                {faq.answer}
              </AppText>
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.safetyCard}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
        <AppText variant="caption" style={styles.safetyText}>
          Scheme Saathi never collects passwords, OTPs or banking PINs. Eligibility is always confirmed by the relevant government authority.
        </AppText>
      </View>

      <Button title="Ask the AI Assistant" onPress={() => navigation.navigate('AIAssistant')} variant="gold" fullWidth icon="sparkles-outline" />
      <TextButton title="Back to profile" icon="person-outline" onPress={() => navigation.navigate('Profile')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  contactIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactText: {
    flex: 1,
  },
  contactTitle: {
    color: colors.text,
  },
  contactBody: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  section: {
    gap: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    letterSpacing: 1.2,
    marginLeft: 2,
  },
  topics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  topic: {
    flex: 1,
    minWidth: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  topicIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicLabel: {
    color: colors.text,
    flex: 1,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  faq: {
    gap: 4,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: spacing.lg,
  },
  faqQuestion: {
    color: colors.text,
  },
  faqAnswer: {
    color: colors.textSecondary,
  },
  safetyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
  },
  safetyText: {
    color: colors.textSecondary,
    flex: 1,
  },
});
