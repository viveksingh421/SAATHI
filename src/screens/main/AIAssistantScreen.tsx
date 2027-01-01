/**
 * Phase 5 AI Assistant screen: grounded multilingual chat + smart eligibility checker.
 * All generation happens on the backend; this screen contains no API keys and no invented rules.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui/Screen';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { Dialog } from '../../components/ui/Dialog';
import { AssistantSourceList } from '../../components/domain/AssistantSourceList';
import { EligibilityChecker } from '../../components/domain/EligibilityChecker';
import {
  clearAssistantHistory,
  fetchAssistantHistory,
  fetchAssistantLanguages,
  fetchAssistantSuggestions,
  sendAssistantMessage,
} from '../../services/assistantApi';
import { useSpeechInput, useSpeechOutput } from '../../services/useSpeech';
import { ApiError } from '../../services/apiClient';
import {
  ASSISTANT_LANGUAGES,
  agentLabel,
  assistantLabel,
  speechLocale,
  timeLabel,
} from '../../utils/assistantView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { AssistantMessage, AssistantReply, EligibilityResult } from '../../types/models';

const FALLBACK_SUGGESTIONS = [
  'What documents do I need for the Post-Matric Scholarship?',
  'Explain the PM-KISAN application steps',
  'Which deadline should I watch for?',
  'What does DBT mean?',
];

function toAssistantMessage(reply: AssistantReply): AssistantMessage {
  return {
    id: reply.messageId,
    role: 'assistant',
    text: reply.reply,
    time: timeLabel(reply.createdAt),
    language: reply.language,
    speechLocale: reply.speechLocale ?? undefined,
    sources: reply.sources,
    agentTrace: reply.agentTrace,
    verificationStatus: reply.verificationStatus,
    unavailable: reply.unavailable,
    disclaimer: reply.disclaimer,
    suggestions: reply.suggestions,
    eligibility: reply.eligibility,
    terminology: reply.terminology,
    generationMode: reply.generationMode,
    relatedSchemeId: reply.relatedSchemeId ?? undefined,
  };
}

export default function AIAssistantScreen() {
  const [tab, setTab] = useState<'chat' | 'eligibility'>('chat');
  const [language, setLanguage] = useState('auto');
  const [languageMenu, setLanguageMenu] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<{ id: string; title: string; language: string }[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>(FALLBACK_SUGGESTIONS);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState<string | null>(null);
  const [spokenResponses, setSpokenResponses] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkerSchemeId, setCheckerSchemeId] = useState<string | null>(null);
  const [lastReplyLocale, setLastReplyLocale] = useState<string | null>(null);
  const listRef = useRef<FlatList<AssistantMessage>>(null);

  const locale = language === 'auto' ? (lastReplyLocale ?? 'en-IN') : speechLocale(language);
  const voice = useSpeechInput(locale);
  const speechOut = useSpeechOutput();
  const label = useCallback((key: string) => assistantLabel(key, language), [language]);

  const loadHistory = useCallback(async (id?: string | null) => {
    setLoadingHistory(true);
    try {
      const history = await fetchAssistantHistory(id);
      setConversations(history.conversations);
      setConversationId(history.messages[0]?.conversationId ?? history.conversations[0]?.id ?? null);
      setMessages(
        history.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          time: timeLabel(m.createdAt),
          language: m.language,
          sources: m.sources,
          agentTrace: m.agentTrace,
          verificationStatus: m.verificationStatus ?? undefined,
        })),
      );
      setError(null);
    } catch {
      // Offline-first: keep the chat usable even when history cannot be fetched.
      setError('Conversation history could not be loaded. You can still ask a question.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    // The server language registry is checked but "auto" remains the default so the assistant
    // can reply in the language of the question.
    fetchAssistantLanguages().catch(() => undefined);
  }, [loadHistory]);

  useEffect(() => {
    fetchAssistantSuggestions(language)
      .then((res) => setSuggestions(res.items?.length ? res.items : FALLBACK_SUGGESTIONS))
      .catch(() => setSuggestions(FALLBACK_SUGGESTIONS));
  }, [language]);

  // A final voice transcript goes into the text box (never auto-sends).
  useEffect(() => {
    if (voice.finalText) {
      setInput(voice.finalText);
      voice.clearFinalText();
    }
  }, [voice.finalText, voice.clearFinalText]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const userMessage: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      time: 'Now',
      language: language === 'auto' ? undefined : language,
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setSending(true);
    setError(null);
    try {
      const reply = await sendAssistantMessage({
        message: trimmed,
        language,
        conversationId,
      });
      setConversationId(reply.conversationId);
      setLastReplyLocale(reply.speechLocale || null);
      setMessages((prev) => [...prev, toAssistantMessage(reply)]);
      setSuggestions(reply.suggestions?.length ? reply.suggestions : FALLBACK_SUGGESTIONS);
      if (spokenResponses && reply.reply) {
        speechOut.speak(reply.messageId, reply.reply.slice(0, 900), reply.speechLocale);
      }
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Could not reach the assistant. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: message,
          time: 'Now',
          unavailable: true,
        },
      ]);
      setError(message);
    } finally {
      setSending(false);
    }
  }, [sending, language, conversationId, spokenResponses, speechOut]);

  const clear = useCallback(async () => {
    setClearOpen(false);
    try {
      await clearAssistantHistory(conversationId);
    } catch {
      // Clear locally regardless of the network outcome.
    }
    setMessages([]);
    setConversationId(null);
    setConversations([]);
    setLastReplyLocale(null);
    setError(null);
    speechOut.stop();
  }, [conversationId, speechOut]);

  const openChecker = useCallback((schemeId?: string | null) => {
    setCheckerSchemeId(schemeId ?? null);
    setTab('eligibility');
  }, []);

  const currentLanguageName = useMemo(
    () => ASSISTANT_LANGUAGES.find((l) => l.code === language)?.nativeName ?? 'Auto',
    [language],
  );

  return (
    <Screen scroll={false} style={styles.container} maxWidth={880}>
      <LinearGradient
        colors={[colors.primarySoft, colors.background]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerSheet}
      >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="overline" style={styles.headerLabel}>AI ASSISTANT</AppText>
          <AppText variant="title" style={styles.headerTitle}>Your scheme companion</AppText>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setLanguageMenu((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Select language"
            style={({ pressed }) => [styles.langButton, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="language-outline" size={16} color={colors.primary} />
            <AppText variant="smallMedium" style={styles.langText}>{currentLanguageName}</AppText>
          </Pressable>
          <Pressable
            onPress={() => setHistoryOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={label('history')}
            style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="time-outline" size={19} color={colors.primary} />
          </Pressable>
          <Pressable
            onPress={() => setClearOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={label('clear')}
            style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="trash-outline" size={19} color={colors.primary} />
          </Pressable>
        </View>
      </View>
      </LinearGradient>

      {languageMenu ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.languageBar} contentContainerStyle={styles.languageBarContent}>
          {ASSISTANT_LANGUAGES.map((lang) => (
            <Pressable
              key={lang.code}
              onPress={() => { setLanguage(lang.code); setLanguageMenu(false); }}
              style={[styles.languageChip, language === lang.code && styles.languageChipActive]}
            >
              <AppText variant="smallMedium" style={language === lang.code ? styles.languageChipTextActive : styles.languageChipText}>
                {lang.nativeName}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {historyOpen ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.languageBar} contentContainerStyle={styles.languageBarContent}>
          {conversations.length === 0 ? (
            <AppText variant="caption" style={styles.emptyHistory}>{label('newQuestion')}</AppText>
          ) : conversations.map((conv) => (
            <Pressable
              key={conv.id}
              onPress={() => { void loadHistory(conv.id); setHistoryOpen(false); }}
              style={[styles.languageChip, conv.id === conversationId && styles.languageChipActive]}
            >
              <AppText variant="caption" numberOfLines={1} style={styles.historyTitle}>{conv.title}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.tabs}>
        <Pressable onPress={() => setTab('chat')} accessibilityRole="button" style={[styles.tab, tab === 'chat' && styles.tabActive]}>
          <Ionicons name="chatbubbles-outline" size={15} color={tab === 'chat' ? colors.textOnDark : colors.primary} />
          <AppText variant="smallMedium" style={tab === 'chat' ? styles.tabTextActive : styles.tabText}>{label('chat')}</AppText>
        </Pressable>
        <Pressable onPress={() => setTab('eligibility')} accessibilityRole="button" style={[styles.tab, tab === 'eligibility' && styles.tabActive]}>
          <Ionicons name="shield-checkmark-outline" size={15} color={tab === 'eligibility' ? colors.textOnDark : colors.primary} />
          <AppText variant="smallMedium" style={tab === 'eligibility' ? styles.tabTextActive : styles.tabText}>{label('eligibility')}</AppText>
        </Pressable>
      </View>

      {tab === 'eligibility' ? (
        <EligibilityChecker language={language === 'auto' ? 'en' : language} initialSchemeId={checkerSchemeId} />
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            style={styles.messages}
            contentContainerStyle={styles.messagesContent}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              loadingHistory ? (
                <ActivityIndicator color={colors.primary} style={styles.loader} />
              ) : messages.length === 0 ? (
                <View style={styles.welcome}>
                  <Ionicons name="sparkles-outline" size={24} color={colors.primary} />
                  <AppText variant="small" style={styles.welcomeText}>
                    {label('newQuestion')}. {label('disclaimer')}.
                  </AppText>
                </View>
              ) : <View />
            }
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                label={label}
                traceOpen={traceOpen === item.id}
                onToggleTrace={() => setTraceOpen(traceOpen === item.id ? null : item.id)}
                speaking={speechOut.speakingId === item.id}
                onSpeak={() => speechOut.speakingId === item.id
                  ? speechOut.stop()
                  : speechOut.speak(item.id, item.text.slice(0, 900), item.speechLocale)}
                onOpenChecker={openChecker}
              />
            )}
            ListFooterComponent={
              sending ? (
                <View style={styles.typingWrap}>
                  <View style={[styles.bubble, styles.bubbleAssistant, styles.typing]}>
                    <TypingDots />
                    <AppText variant="caption" style={styles.typingText}>{label('typing')}…</AppText>
                  </View>
                </View>
              ) : <View />
            }
          />

          <View style={styles.suggestionsBlock}>
            <AppText variant="caption" style={styles.suggestionsLabel}>{label('suggested')}</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions}>
              {suggestions.slice(0, 6).map((suggestion) => (
                <Pressable
                  key={suggestion}
                  onPress={() => void send(suggestion)}
                  accessibilityRole="button"
                  disabled={sending}
                  style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
                >
                  <AppText variant="smallMedium" style={styles.pillText}>{suggestion}</AppText>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.controls}>
            {voice.error || voice.permissionDenied || !voice.supported ? (
              <AppText variant="caption" style={styles.voiceError}>
                {voice.error ?? (voice.permissionDenied ? label('voiceUnsupported') : label('voiceUnsupported'))}
              </AppText>
            ) : null}
            {voice.listening && voice.transcript ? (
              <AppText variant="caption" style={styles.transcript} numberOfLines={2}>
                {label('listening')} {voice.transcript}
              </AppText>
            ) : null}
            <View style={styles.inputBar}>
              <Pressable
                onPress={() => voice.listening ? voice.stop() : void voice.start()}
                accessibilityRole="button"
                accessibilityLabel={label('voice')}
                disabled={!voice.supported}
                style={({ pressed }) => [styles.mic, voice.listening && styles.micActive, pressed && { opacity: 0.75 }]}
              >
                <Ionicons name={voice.listening ? 'stop-circle-outline' : 'mic-outline'} size={20} color={voice.listening ? colors.danger : colors.primary} />
              </Pressable>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={label('placeholder')}
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={2000}
                style={styles.input}
                onSubmitEditing={() => void send(input)}
                returnKeyType="send"
                accessibilityLabel={label('placeholder')}
              />
              <Pressable
                onPress={() => void send(input)}
                accessibilityRole="button"
                accessibilityLabel="Send message"
                disabled={!input.trim() || sending}
                style={({ pressed }) => [styles.send, (!input.trim() || sending) && styles.sendDisabled, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="send-outline" size={20} color={colors.textOnDark} />
              </Pressable>
            </View>
            <View style={styles.bottomRow}>
              <Pressable onPress={() => setSpokenResponses((v) => !v)} accessibilityRole="button" style={styles.toggle}>
                <Ionicons name={spokenResponses ? 'volume-high-outline' : 'volume-mute-outline'} size={14} color={colors.textSecondary} />
                <AppText variant="caption" style={styles.toggleText}>
                  {spokenResponses ? label('spokenResponsesOn') : label('spokenResponsesOff')}
                </AppText>
              </Pressable>
              <Pressable onPress={() => openChecker()} style={styles.toggle}>
                <Ionicons name="shield-checkmark-outline" size={14} color={colors.primary} />
                <AppText variant="caption" style={styles.linkText}>{label('openChecker')}</AppText>
              </Pressable>
            </View>
          </View>
        </>
      )}

      <Dialog
        visible={clearOpen}
        onClose={() => setClearOpen(false)}
        title={label('clearTitle')}
        description={label('clearDescription')}
        confirmLabel={label('clearConfirm')}
        cancelLabel={label('cancel')}
        tone="danger"
        onConfirm={() => void clear()}
      />
    </Screen>
  );
}

/** Three-dot typing indicator (opacity animation only — no layout thrash). */
function TypingDots() {
  const values = [useRef(new Animated.Value(0.3)).current, useRef(new Animated.Value(0.3)).current, useRef(new Animated.Value(0.3)).current];

  useEffect(() => {
    const loops = values.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 140),
          Animated.timing(value, { toValue: 1, duration: 320, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0.3, duration: 320, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.dotsRow}>
      {values.map((value, index) => (
        <Animated.View key={index} style={[styles.dot, { opacity: value }]} />
      ))}
    </View>
  );
}

function MessageBubble({
  message,
  label,
  traceOpen,
  onToggleTrace,
  speaking,
  onSpeak,
  onOpenChecker,
}: {
  message: AssistantMessage;
  label: (key: string) => string;
  traceOpen: boolean;
  onToggleTrace: () => void;
  speaking: boolean;
  onSpeak: () => void;
  onOpenChecker: (schemeId?: string | null) => void;
}) {
  const isUser = message.role === 'user';
  const sources = message.sources ?? [];
  const trace = message.agentTrace ?? [];
  const eligibility: EligibilityResult | null | undefined = message.eligibility;

  return (
    <View style={[styles.bubbleWrap, isUser ? styles.bubbleWrapUser : styles.bubbleWrapAssistant]}>
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
        <AppText variant="small" style={isUser ? styles.bubbleTextUser : styles.bubbleText}>
          {message.text}
        </AppText>

        {!isUser ? (
          <>
            {message.verificationStatus ? (
              <View style={styles.badges}>
                <Badge
                  label={message.verificationStatus === 'unavailable' ? 'Not in verified records' : message.verificationStatus}
                  tone={message.verificationStatus === 'unavailable' || message.verificationStatus === 'unverified' ? 'warning' : 'success'}
                  icon="shield-checkmark-outline"
                />
                {message.generationMode === 'gemini' ? <Badge label="Gemini (grounded)" tone="navy" /> : <Badge label="Verified local" tone="neutral" />}
              </View>
            ) : null}

            {eligibility ? (
              <Pressable onPress={() => onOpenChecker(eligibility.schemeId)} style={styles.eligibilityCard}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
                <View style={styles.eligibilityBody}>
                  <AppText variant="smallBold" style={styles.eligibilityTitle}>{eligibility.verdictLabel}</AppText>
                  <AppText variant="caption" style={styles.eligibilityNote}>
                    {eligibility.disclaimer}
                  </AppText>
                  {eligibility.failedConditions.length ? (
                    <AppText variant="caption" style={styles.eligibilityFail}>
                      Failed: {eligibility.failedConditions.join(' · ')}
                    </AppText>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={15} color={colors.primary} />
              </Pressable>
            ) : null}

            {message.terminology?.length ? (
              <View style={styles.terminology}>
                {message.terminology.slice(0, 3).map((term, index) => (
                  <AppText key={`${index}`} variant="caption" style={styles.term}>• {term}</AppText>
                ))}
              </View>
            ) : null}

            <AssistantSourceList sources={sources} compact />

            {trace.length ? (
              <View style={styles.traceBlock}>
                <Pressable onPress={onToggleTrace} accessibilityRole="button" style={styles.traceToggle}>
                  <Ionicons name={traceOpen ? 'chevron-up-outline' : 'chevron-down-outline'} size={13} color={colors.primary} />
                  <AppText variant="caption" style={styles.traceToggleText}>
                    {traceOpen ? label('hideTrace') : label('showTrace')} ({trace.length})
                  </AppText>
                </Pressable>
                {traceOpen ? trace.map((item, index) => (
                  <View key={`${item.agent}-${index}`} style={styles.traceRow}>
                    <AppText variant="caption" style={styles.traceAgent}>{agentLabel(item.agent)}</AppText>
                    <AppText variant="caption" style={styles.traceTools}>{item.tools.join(', ')}</AppText>
                  </View>
                )) : null}
              </View>
            ) : null}

            <View style={styles.bubbleActions}>
              <Pressable onPress={onSpeak} accessibilityRole="button" accessibilityLabel={label('speak')} style={styles.speakButton}>
                <Ionicons name={speaking ? 'stop-circle-outline' : 'volume-medium-outline'} size={15} color={colors.primary} />
                <AppText variant="caption" style={styles.speakText}>{speaking ? label('stopSpeak') : label('speak')}</AppText>
              </Pressable>
              {message.disclaimer ? (
                <AppText variant="caption" style={styles.disclaimerSmall} numberOfLines={2}>{message.disclaimer}</AppText>
              ) : null}
            </View>
          </>
        ) : null}

        <AppText variant="caption" style={isUser ? styles.bubbleTimeUser : styles.bubbleTime}>{message.time}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerSheet: {
    borderBottomLeftRadius: radii.xxl,
    borderBottomRightRadius: radii.xxl,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm,
  },
  headerText: { flex: 1, minWidth: 0, gap: 2 },
  headerLabel: { color: colors.accentDark },
  headerTitle: { color: colors.primaryDeep },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  langButton: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surface,
    borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 7,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.primaryBorder,
  },
  langText: { color: colors.primary },
  iconButton: {
    width: 34, height: 34, borderRadius: radii.pill, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
  },
  languageBar: { maxHeight: 48, paddingHorizontal: spacing.lg },
  languageBarContent: { gap: 8, alignItems: 'center' },
  languageChip: {
    backgroundColor: colors.surface, borderColor: colors.primaryBorder, borderWidth: 1,
    borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7, maxWidth: 220,
  },
  languageChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  languageChipText: { color: colors.primary },
  languageChipTextActive: { color: colors.textOnDark },
  historyTitle: { color: colors.textSecondary },
  emptyHistory: { color: colors.textMuted },
  tabs: {
    flexDirection: 'row', gap: 8, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'center',
    paddingVertical: 11, borderRadius: radii.pill, backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.primaryBorder,
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.primary },
  tabTextActive: { color: colors.textOnDark },
  messages: { flex: 1, paddingHorizontal: spacing.lg },
  messagesContent: { gap: spacing.md, paddingBottom: spacing.md, flexGrow: 1 },
  loader: { paddingVertical: spacing.xl },
  welcome: {
    flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.primarySoft,
    borderRadius: radii.md, padding: spacing.md, marginVertical: spacing.md,
  },
  welcomeText: { color: colors.textSecondary, flex: 1 },
  bubbleWrap: { alignItems: 'flex-start' },
  bubbleWrapUser: { alignItems: 'flex-end' },
  bubbleWrapAssistant: { alignItems: 'flex-start' },
  bubble: { maxWidth: '92%', borderRadius: radii.lg, paddingVertical: 12, paddingHorizontal: 14, gap: 8 },
  bubbleAssistant: {
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 6,
    shadowColor: colors.secondary, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  bubbleUser: { backgroundColor: colors.primary, borderTopRightRadius: 6 },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  bubbleText: { color: colors.text },
  bubbleTextUser: { color: colors.textOnDark },
  bubbleTime: { color: colors.textMuted },
  bubbleTimeUser: { color: colors.textOnDarkMuted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typingWrap: { alignItems: 'flex-start', marginTop: spacing.sm },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 60 },
  typingText: { color: colors.textSecondary },
  eligibilityCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primarySoft,
    borderRadius: radii.md, padding: spacing.md,
  },
  eligibilityBody: { flex: 1, gap: 3 },
  eligibilityTitle: { color: colors.primary },
  eligibilityNote: { color: colors.textSecondary },
  eligibilityFail: { color: colors.danger },
  terminology: { gap: 3 },
  term: { color: colors.textSecondary },
  traceBlock: { gap: 5 },
  traceToggle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  traceToggleText: { color: colors.primary },
  traceRow: { backgroundColor: colors.surfaceAlt, borderRadius: radii.sm, padding: spacing.sm, gap: 2 },
  traceAgent: { color: colors.text },
  traceTools: { color: colors.textMuted },
  bubbleActions: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  speakButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  speakText: { color: colors.primary },
  disclaimerSmall: { color: colors.textMuted, flex: 1 },
  suggestionsBlock: { gap: 6, paddingTop: spacing.sm },
  suggestionsLabel: { color: colors.textMuted, paddingHorizontal: spacing.lg },
  suggestions: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  pill: {
    backgroundColor: colors.surface, borderColor: colors.accentBorder, borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.pill, paddingVertical: 9, paddingHorizontal: 14, maxWidth: 260,
  },
  pillText: { color: colors.primaryDark },
  controls: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: 6 },
  voiceError: { color: colors.danger },
  transcript: { color: colors.primary },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  mic: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
  },
  micActive: { backgroundColor: colors.dangerSoft },
  input: {
    flex: 1, minWidth: 0, minHeight: 46, maxHeight: 110, backgroundColor: colors.surface,
    borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.lg,
    paddingHorizontal: spacing.md, paddingVertical: 12, color: colors.text,
    fontSize: 15, fontFamily: 'DMSans_400Regular',
    shadowColor: colors.secondary, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  send: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  sendDisabled: { backgroundColor: colors.borderStrong },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  toggleText: { color: colors.textSecondary },
  linkText: { color: colors.primary },
});
