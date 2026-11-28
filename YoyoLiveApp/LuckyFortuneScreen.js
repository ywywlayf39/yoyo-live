import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';

const C = { bg: '#0B0912', card: '#191424', card2: '#241B35', purple: '#8655F5', pink: '#F34E9B', gold: '#F5C451', white: '#FFFFFF', muted: '#AAA1B8', border: '#3B304B' };
const PAID_COST = 20;
const REWARD_ODDS = [
  { id: 'sparkle_badge', label: 'شارة بريق', color: '#A9A1B5', odds: '40%' },
  { id: 'pink_heart', label: 'ملصق قلب وردي', color: '#55B9F2', odds: '30%' },
  { id: 'blue_frame', label: 'إطار VIP الجليدي', color: '#B58AFF', odds: '18%' },
  { id: 'star_title', label: 'لقب نجم الحظ', color: '#F5C451', odds: '9%' },
  { id: 'royal_crown', label: 'إطار VIP الوردي', color: '#F34E9B', odds: '3%' },
];

export default function LuckyFortuneScreen({ userId, onBack, onOpenPackages }) {
  const [status, setStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [lastReward, setLastReward] = useState(null);
  const wheelRotation = useRef(new Animated.Value(0)).current;
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!userId) return;
    setError('');
    try {
      const { data, error: rpcError } = await supabase.rpc('yoyo_lucky_status');
      if (rpcError) throw rpcError;
      setStatus(data || null);
      setHistory(Array.isArray(data?.recent_rewards) ? data.recent_rewards : []);
    } catch (e) {
      setError('قسم المحظوظة يحتاج تفعيل إعداداته على الخادم أولًا.');
      console.warn('YOYO lucky status:', e?.message || e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const spin = async (paid) => {
    if (spinning) return;
    if (paid && Number(status?.coins_balance || 0) < PAID_COST) {
      Alert.alert('رصيد الكوينز غير كافٍ', 'اشحن كوينز أولًا لإضافة محاولة جديدة.', [
        { text: 'لاحقًا', style: 'cancel' },
        { text: 'شحن الكوينز', onPress: onOpenPackages },
      ]);
      return;
    }
    if (!paid && Number(status?.free_attempts_remaining || 0) < 1) {
      Alert.alert('المحاولة المجانية انتهت', 'تقدر تستخدم محاولة إضافية بالكوينز أو ترجع بكرة.');
      return;
    }
    setSpinning(true);
    setLastReward(null);
    wheelRotation.setValue(0);
    Animated.timing(wheelRotation, { toValue: 1, duration: 2200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    try {
      const { data, error: spinError } = await supabase.rpc('yoyo_lucky_spin', { p_paid: paid });
      if (spinError) throw spinError;
      if (!data?.success || !data?.reward) throw new Error(data?.message || 'لم تكتمل المحاولة.');
      setLastReward(data.reward);
      wheelRotation.stopAnimation();
      setStatus(current => ({ ...(current || {}), coins_balance: data.coins_balance, free_attempts_remaining: data.free_attempts_remaining }));
      await load();
      Alert.alert('مبروك! 🎉', 'كسبت ' + (data.reward.emoji || '🎁') + ' ' + (data.reward.name || 'هدية جديدة') + '\nالجائزة محفوظة في سجل المحظوظة داخل التطبيق.');
    } catch (e) {
      wheelRotation.stopAnimation();
      Alert.alert('تعذر تشغيل المحظوظة', e?.message || 'حاول مرة أخرى بعد قليل.');
      await load();
    } finally {
      setSpinning(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.back}><Text style={styles.backText}>رجوع ←</Text></TouchableOpacity>
        <Text style={styles.title}>المحظوظة ✨</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.heroEyebrow}>YOYO LIVE • LUCKY CLUB</Text>
          <Text style={styles.heroTitle}>الحظ ممكن يبتسم لك النهارده! 🍀</Text>
          <Text style={styles.heroText}>لف واكسب إطارات وألقاب وشارات وعناصر مميزة لحسابك.</Text>
          <Animated.View style={[styles.wheel, { transform: [{ rotate: wheelRotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1440deg'] }) }] }]}><Text style={styles.wheelEmoji}>🎁</Text><Text style={styles.wheelCaption}>LUCKY SPIN</Text></Animated.View>
          <Text style={styles.balance}>رصيدك: 🪙 {Number(status?.coins_balance || 0).toLocaleString('ar-EG')} كوينز</Text>
          <View style={styles.actions}>
            <TouchableOpacity disabled={loading || spinning || Number(status?.free_attempts_remaining || 0) < 1} onPress={() => spin(false)} style={[styles.freeButton, (loading || spinning || Number(status?.free_attempts_remaining || 0) < 1) && styles.disabled]}>
              <Text style={styles.buttonText}>{spinning ? 'جارٍ تدوير الحظ...' : '🎯 المحاولة المجانية'}</Text>
              <Text style={styles.buttonSub}>المتبقي اليوم: {Number(status?.free_attempts_remaining || 0)}</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={loading || spinning} onPress={() => spin(true)} style={[styles.paidButton, (loading || spinning) && styles.disabled]}>
              <Text style={styles.buttonText}>✨ محاولة إضافية</Text>
              <Text style={styles.buttonSub}>🪙 {PAID_COST} كوينز</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={onOpenPackages} style={styles.recharge}><Text style={styles.rechargeText}>شحن الكوينز ←</Text></TouchableOpacity>
        </View>

        {loading ? <ActivityIndicator color={C.pink} size="large" style={{ marginTop: 20 }} /> : null}
        {!!error && <View style={styles.notice}><Text style={styles.noticeText}>{error}</Text><TouchableOpacity onPress={load}><Text style={styles.retry}>إعادة المحاولة</Text></TouchableOpacity></View>}

        {lastReward && <View style={styles.winCard}><Text style={styles.winTitle}>آخر جائزة فزت بها</Text><Text style={styles.winEmoji}>{lastReward.emoji || '🎁'}</Text><Text style={styles.winName}>{lastReward.name}</Text><Text style={styles.winRarity}>{lastReward.rarity_label || lastReward.rarity || 'جائزة'}</Text></View>}

        <Text style={styles.sectionTitle}>احتمال الحصول على كل جائزة</Text>
        <View style={styles.oddsCard}>
          {REWARD_ODDS.map(item => <View key={item.id} style={styles.oddsRow}><Text style={[styles.oddsValue, { color: item.color }]}>{item.odds}</Text><Text style={styles.oddsLabel}>{item.label}</Text></View>)}
          <Text style={styles.disclaimer}>المحاولة الإضافية تكلف 20 كوينز. الاحتمالات تخص كل محاولة وتُعرض قبل اللعب. الجوائز عناصر تجميلية داخل YOYO LIVE ولا تتحول إلى نقاط أو رصيد سحب نقدي.</Text>
        </View>

        <Text style={styles.sectionTitle}>سجل جوائزك</Text>
        {history.length ? history.map((item, index) => <View key={String(item.id || index)} style={styles.historyRow}><Text style={styles.historyDate}>{item.created_at ? new Date(item.created_at).toLocaleDateString('ar-EG') : ''}</Text><View style={{ flex: 1 }}><Text style={styles.historyName}>{item.emoji || '🎁'} {item.name || 'جائزة'}</Text><Text style={styles.historyMeta}>{item.rarity_label || item.rarity || 'مكافأة داخل التطبيق'}</Text></View></View>) : <Text style={styles.empty}>لسه مفيش جوائز. جرّب حظك!</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 18, paddingVertical: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.border },
  title: { color: C.white, fontSize: 21, fontWeight: '900' }, back: { padding: 8 }, backText: { color: C.pink, fontWeight: 'bold' },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  hero: { backgroundColor: '#21152F', borderRadius: 22, borderWidth: 1, borderColor: '#8050A8', padding: 18, alignItems: 'center', overflow: 'hidden' },
  heroEyebrow: { color: C.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  heroTitle: { color: C.white, fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 12 },
  heroText: { color: '#D5C9E4', fontSize: 13, lineHeight: 22, textAlign: 'center', marginTop: 7 },
  wheel: { width: 154, height: 154, borderRadius: 77, marginTop: 20, marginBottom: 12, borderWidth: 8, borderColor: C.gold, backgroundColor: '#39234F', alignItems: 'center', justifyContent: 'center', shadowColor: C.pink, shadowOpacity: 0.5, shadowRadius: 18, elevation: 9 },
  wheelEmoji: { fontSize: 62 }, wheelCaption: { color: C.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  balance: { color: C.gold, fontWeight: '900', marginTop: 8, fontSize: 15 },
  actions: { width: '100%', gap: 10, marginTop: 16 },
  freeButton: { backgroundColor: C.purple, borderRadius: 14, padding: 14, alignItems: 'center' },
  paidButton: { backgroundColor: C.pink, borderRadius: 14, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.45 }, buttonText: { color: C.white, fontWeight: '900', fontSize: 15 }, buttonSub: { color: '#F6EFFF', fontSize: 11, marginTop: 4, fontWeight: '700' },
  recharge: { padding: 10 }, rechargeText: { color: C.gold, fontWeight: '900' },
  sectionTitle: { color: C.white, fontSize: 17, fontWeight: '900', textAlign: 'right', marginTop: 12 },
  oddsCard: { backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.border, gap: 10 },
  oddsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }, oddsValue: { fontWeight: '900' }, oddsLabel: { color: C.white, fontWeight: '800' },
  disclaimer: { color: C.muted, fontSize: 11, lineHeight: 19, textAlign: 'right', marginTop: 5 },
  winCard: { backgroundColor: '#30203E', borderRadius: 18, borderWidth: 1, borderColor: C.gold, padding: 18, alignItems: 'center' },
  winTitle: { color: C.gold, fontWeight: '900' }, winEmoji: { fontSize: 48, marginTop: 8 }, winName: { color: C.white, fontSize: 20, fontWeight: '900', marginTop: 5 }, winRarity: { color: C.gold, marginTop: 4, fontWeight: '800' },
  historyRow: { backgroundColor: C.card, borderRadius: 13, padding: 13, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  historyName: { color: C.white, textAlign: 'right', fontWeight: '900' }, historyMeta: { color: C.muted, textAlign: 'right', fontSize: 11, marginTop: 4 }, historyDate: { color: C.muted, fontSize: 10 },
  empty: { color: C.muted, textAlign: 'center', backgroundColor: C.card, padding: 16, borderRadius: 13 },
  notice: { backgroundColor: C.card, borderWidth: 1, borderColor: '#8E455D', padding: 14, borderRadius: 14, gap: 8 }, noticeText: { color: '#F5C4CF', textAlign: 'right', lineHeight: 21 }, retry: { color: C.gold, fontWeight: '900', textAlign: 'right' },
});
