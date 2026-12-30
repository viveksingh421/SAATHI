import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { AssistantMessage } from '../../types/models';

const suggestions = [
  'Which schemes am I eligible for?',
  'What documents do I need for the Post-Matric Scholarship?',
  'Explain the PM-KISAN application steps',
  'Is my Income Certificate still valid?',
];

const openingMessage: AssistantMessage = {
  id: 'open',
  role: 'assistant',
  text: 'Hi! I’m your Scheme Saathi AI Assistant. Ask me about scheme eligibility, documents, application steps or deadlines — I’ll explain things in plain language. This build is a UI foundation, so my replies here are illustrative samples.',
  time: 'Now',
  illustrative: true,
};

const sampleReplies: Record<string, string> = {
  'Which schemes am I eligible for?':
    'Based on your profile, your strongest matches are the Post-Matric Scholarship (98%), PM-KISAN (94%) and the Rajarshi Shahu Maharaj Scholarship (91%). All three use your Aadhaar, income and category documents, so completing those in your document vault will speed up every application.',
  'What documents do I need for the Post-Matric Scholarship?':
    'You will need Aadhaar, a previous marksheet, income certificate, category certificate, bank passbook and a bonafide certificate from your institution. Your Income Certificate is expiring on 30 Jun 2027, so renewing it before the 31 Jan deadline is the highest-impact step.',
  'Explain the PM-KISAN application steps':
    'The PM-KISAN flow has four steps: submit with Aadhaar, complete e-KYC and land-record verification, wait for approval, then receive the instalment through DBT. Your current application is at the payment-initiation stage.',
  'Is my Income Certificate still valid?':
    'Your Income Certificate is valid until 30 Jun 2027. It is marked as “Expiring Soon”, so you have time to renew it, but renewing earlier avoids a gap if a scheme deadline falls before that date.',
};

/** AI assistant chat UI with suggestion chips and an illustrative reply engine. */
export default function AIAssistantScreen() {
  const navigation = useNavigation<any>();
  const [messages, setMessages] = useState<AssistantMessage[]>([openingMessage]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const userMessage: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      time: 'Now',
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setSending(true);

    setTimeout(() => {
      setSending(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text:
            sampleReplies[trimmed] ??
            `I can help you with eligibility, documents, application steps and deadlines for the schemes in your profile. Try one of the suggestion chips below to see a detailed example reply.`,
          time: 'Now',
          illustrative: true,
        },
      ]);
    }, 900);
  };

  return (
    <Screen scroll={false} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="overline" style={styles.headerLabel}>
            AI ASSISTANT
          </AppText>
          <AppText variant="title" style={styles.headerTitle}>
            Your scheme companion
          </AppText>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles-outline" size={22} color={colors.primary} />
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.chat}>
          {messages.map((message) => (
            <View
              key={message.id}
              style={[styles.bubbleWrap, message.role === 'user' ? styles.bubbleWrapUser : styles.bubbleWrapAssistant]}
            >
              <View
                style={[
                  styles.bubble,
                  message.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant,
                ]}
              >
                <AppText
                  variant="small"
                  style={message.role === 'user' ? styles.bubbleTextUser : styles.bubbleText}
                >
                  {message.text}
                </AppText>
                <View style={styles.bubbleMeta}>
                  <AppText variant="caption" style={styles.bubbleTime}>
                    {message.time}
                  </AppText>
                  {message.illustrative ? (
                    <Badge label="Illustrative" tone="neutral" icon="information-circle-outline" />
                  ) : null}
                </View>
              </View>
            </View>
          ))}
          {sending ? (
            <View style={styles.bubbleWrapAssistant}>
              <View style={[styles.bubble, styles.bubbleAssistant, styles.typing]}>
                <Ionicons name="ellipsis-horizontal" size={16} color={colors.primary} />
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <FilterPill key={suggestion} label={suggestion} onPress={() => send(suggestion)} />
          ))}
        </View>
      </View>

      <View style={styles.inputBar}>
        <View style={styles.inputWrap}>
          <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
          <AppText style={styles.placeholder}>Ask about eligibility, documents, deadlines…</AppText>
        </View>
        <Pressable
          onPress={() => send(input)}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          disabled={!input.trim() || sending}
          style={({ pressed }) => [
            styles.send,
            (input.trim().length === 0 || sending) && styles.sendDisabled,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Ionicons name="send-outline" size={20} color={colors.textOnDark} />
        </Pressable>
      </View>

      <Pressable
        onPress={() => navigation.navigate('DocumentVault')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.hintRow, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="shield-checkmark-outline" size={14} color={colors.textMuted} />
        <AppText variant="caption" style={styles.hintText}>
          Answers are illustrative in this build and do not replace official government guidance.
        </AppText>
      </Pressable>
    </Screen>
  );
}

function FilterPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
    >
      <AppText variant="smallMedium" style={styles.pillText}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  headerLabel: {
    color: colors.accent,
  },
  headerTitle: {
    color: colors.secondary,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  chat: {
    flex: 1,
    gap: spacing.md,
  },
  bubbleWrap: {
    alignItems: 'flex-start',
  },
  bubbleWrapUser: {
    alignItems: 'flex-end',
  },
  bubbleWrapAssistant: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: radii.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 6,
  },
  bubbleAssistant: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 6,
  },
  bubbleUser: {
    backgroundColor: colors.primary,
    borderTopRightRadius: 6,
  },
  bubbleText: {
    color: colors.text,
  },
  bubbleTextUser: {
    color: colors.textOnDark,
  },
  bubbleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bubbleTime: {
    color: colors.textMuted,
  },
  typing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    backgroundColor: colors.surface,
    borderColor: colors.primaryBorder,
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  pillText: {
    color: colors.primary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  inputIcon: {
    marginRight: 8,
  },
  placeholder: {
    color: colors.textMuted,
    fontSize: 14,
    fontFamily: 'DMSans_400Regular',
    flex: 1,
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    backgroundColor: colors.borderStrong,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  hintText: {
    color: colors.textMuted,
    flex: 1,
  },
});
