import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';

export const YOYO_THEME = Object.freeze({
  primary: '#7B2FF7',
  secondary: '#FF7A00',
  pink: '#7B2FF7',
  gold: '#FF7A00',
  bg: '#0E0E1A',
  card: '#1C1C2E',
  card2: '#25253A',
  white: '#FFFFFF',
  muted: '#A0A0B0',
  green: '#63D7A6',
});

export const yoyoScale = (width, height) => ({
  cardWidth: width * 0.48,
  buttonSize: width * 0.12,
  spacing: height * 0.02,
  radiusCard: 12,
  radiusButton: 20,
});

export function HostHeader({ name, subtitle, avatar, onFollow, following = false }) {
  return (
    <View style={styles.hostHeader}>
      <View style={styles.hostIdentity}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{String(name || 'Y').slice(0, 1)}</Text></View>
        <View style={styles.hostCopy}>
          <Text numberOfLines={1} style={styles.hostName}>{name || 'YOYO LIVE'}</Text>
          {!!subtitle && <Text numberOfLines={1} style={styles.muted}>{subtitle}</Text>}
        </View>
      </View>
      {onFollow ? <TouchableOpacity onPress={onFollow} style={styles.followButton}><Text style={styles.buttonText}>{following ? 'متابَع' : 'متابعة'}</Text></TouchableOpacity> : null}
    </View>
  );
}

export function BattleCard({ hostA, hostB, scoreA = 0, scoreB = 0, timer = '05:00', roundLabel = 'الجولة الحالية' }) {
  const { width } = useWindowDimensions();
  const compact = width < 360;
  return (
    <View style={styles.battleCard}>
      <View style={styles.battlePlayer}>
        <Text numberOfLines={1} style={[styles.playerName, compact && styles.compactName]}>{hostA}</Text>
        <Text style={[styles.score, compact && styles.compactScore]}>{Number(scoreA).toLocaleString('ar-EG')}</Text>
      </View>
      <View style={styles.battleCenter}>
        <Text style={styles.vs}>VS</Text>
        <Text style={[styles.timer, compact && styles.compactTimer]}>{timer}</Text>
        <Text style={styles.round}>{roundLabel}</Text>
      </View>
      <View style={styles.battlePlayer}>
        <Text numberOfLines={1} style={[styles.playerName, compact && styles.compactName]}>{hostB}</Text>
        <Text style={[styles.score, compact && styles.compactScore]}>{Number(scoreB).toLocaleString('ar-EG')}</Text>
      </View>
    </View>
  );
}

export function GiftBar({ children, style }) {
  return <View style={[styles.giftBar, style]}>{children}</View>;
}

export function LuckyBar({ current = 0, total = 30, label = 'Lucky' }) {
  const safeTotal = Math.max(1, Number(total) || 30);
  const progress = Math.min(1, Math.max(0, Number(current) / safeTotal));
  return (
    <View style={styles.luckyBar}>
      <Text style={styles.luckyLabel}>{label} {Math.min(safeTotal, Number(current) || 0)}/{safeTotal}</Text>
      <View style={styles.track}><View style={[styles.progress, { width: (progress * 100) + '%' }]} /></View>
    </View>
  );
}

export function ChatInput({ value, onChangeText, onSend, placeholder = 'اكتب تعليقك...' }) {
  return (
    <View style={styles.chatRow}>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={YOYO_THEME.muted} style={styles.chatInput} />
      <TouchableOpacity onPress={onSend} style={styles.sendButton}><Text style={styles.buttonText}>إرسال</Text></TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  hostHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 8, backgroundColor: YOYO_THEME.card, borderRadius: 12 },
  hostIdentity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: YOYO_THEME.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: YOYO_THEME.white, fontWeight: '900', fontSize: 16 },
  hostCopy: { flex: 1, minWidth: 0 },
  hostName: { color: YOYO_THEME.white, fontWeight: '900', fontSize: 13 },
  muted: { color: YOYO_THEME.muted, fontSize: 10, marginTop: 2 },
  followButton: { minHeight: 38, borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: YOYO_THEME.primary },
  buttonText: { color: YOYO_THEME.white, fontSize: 11, fontWeight: '900' },
  battleCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, paddingVertical: 12, paddingHorizontal: 5, marginTop: 7, backgroundColor: '#141424', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(123,47,247,0.38)' },
  battlePlayer: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  playerName: { color: YOYO_THEME.white, fontSize: 12, fontWeight: '900', textAlign: 'center', maxWidth: '100%' },
  compactName: { fontSize: 10 },
  score: { color: YOYO_THEME.secondary, fontSize: 20, fontWeight: '900', marginTop: 4, fontVariant: ['tabular-nums'] },
  compactScore: { fontSize: 16 },
  battleCenter: { minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  vs: { color: YOYO_THEME.secondary, fontSize: 16, fontWeight: '900' },
  timer: { color: YOYO_THEME.white, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  compactTimer: { fontSize: 15 },
  round: { color: YOYO_THEME.muted, fontSize: 8, textAlign: 'center', marginTop: 2 },
  giftBar: { minHeight: 48, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: YOYO_THEME.card, borderRadius: 12 },
  luckyBar: { padding: 8, borderRadius: 12, backgroundColor: YOYO_THEME.card, gap: 6 },
  luckyLabel: { color: YOYO_THEME.white, fontSize: 11, fontWeight: '900' },
  track: { height: 6, borderRadius: 4, backgroundColor: YOYO_THEME.card2, overflow: 'hidden' },
  progress: { height: 6, borderRadius: 4, backgroundColor: YOYO_THEME.secondary },
  chatRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 5, backgroundColor: YOYO_THEME.card, borderRadius: 20 },
  chatInput: { flex: 1, color: YOYO_THEME.white, paddingHorizontal: 12, paddingVertical: 8, minWidth: 0 },
  sendButton: { minHeight: 36, borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: YOYO_THEME.primary },
});
