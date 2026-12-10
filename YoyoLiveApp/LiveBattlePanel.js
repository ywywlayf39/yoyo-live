import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from './supabase';

const C = {
  bg: '#0B0912',
  card: '#191424',
  card2: '#241B35',
  pink: '#F34E9B',
  gold: '#F5C451',
  white: '#FFFFFF',
  muted: '#AAA1B8',
  green: '#63D7A6',
};

function timeLabel(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export default function LiveBattlePanel({
  userId,
  roomName,
  isHost = false,
  visible: panelVisible = true,
  broadcastDuration = '00:00:00',
  onFinish,
}) {
  const notifiedInviteIds = useRef(new Set());
  const [modalVisible, setModalVisible] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [battle, setBattle] = useState(null);
  const [incoming, setIncoming] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [now, setNow] = useState(Date.now());
  const [dismissed, setDismissed] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId || !roomName) return;
    if (isHost) await supabase.rpc('yoyo_battle_refresh');

    const [battleResult, inviteResult] = await Promise.all([
      supabase.from('yoyo_battles')
        .select('id,host_a_id,host_b_id,room_a,room_b,host_a_name,host_b_name,status,result,score_a,score_b,starts_at,started_at,ends_at,duration_minutes,created_at,expires_at,finished_at')
        .or('room_a.eq.' + roomName + ',room_b.eq.' + roomName)
        .in('status', ['pending', 'scheduled', 'active', 'completed', 'interrupted'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      isHost
        ? supabase.from('yoyo_battles')
            .select('id,host_a_id,host_b_id,room_a,room_b,host_a_name,host_b_name,status,created_at,expires_at')
            .eq('host_b_id', userId)
            .eq('status', 'pending')
            .order('created_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (!battleResult.error) setBattle(battleResult.data || null);
    if (!inviteResult.error) {
      const pendingInvites = inviteResult.data || [];
      // Keep invitations visible inside the room UI on both Android devices;
      // native alert dialogs can be missed when the app is backgrounded.
      setIncoming(pendingInvites);
    }
  }, [userId, roomName, isHost]);

  useEffect(() => {
    if (!userId || !roomName) return undefined;
    let active = true;
    setLoading(true);
    refresh().finally(() => { if (active) setLoading(false); });

    const channel = supabase.channel('yoyo-battle-' + roomName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'yoyo_battles' }, () => {
        if (active) refresh();
      })
      .subscribe();
    const refreshTimer = setInterval(() => { if (active) refresh(); }, 3000);
    const clockTimer = setInterval(() => setNow(Date.now()), 1000);

    return () => {
      active = false;
      clearInterval(refreshTimer);
      clearInterval(clockTimer);
      supabase.removeChannel(channel);
    };
  }, [userId, roomName, refresh]);

  const loadRooms = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('live_rooms')
      .select('room_name,host_id,host_name,title')
      .eq('status', 'live')
      // The database invite RPC validates the server-side heartbeat. Avoid device-clock skew here.
      .neq('host_id', userId)
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) {
      Alert.alert('التحديات', 'تعذر تحميل المضيفين المتاحين الآن.');
      return;
    }
    setRooms(data || []);
    setModalVisible(true);
  };

  const sendInvite = async (room) => {
    if (busyId) return;
    setBusyId(room.room_name);
    const { error } = await supabase.rpc('yoyo_battle_invite', {
      p_my_room_name: roomName,
      p_opponent_room_name: room.room_name,
    });
    setBusyId('');
    if (error) {
      Alert.alert('تعذر إرسال الدعوة', error.message || 'حاول مرة أخرى.');
      return;
    }
    setModalVisible(false);
    Alert.alert('تم إرسال التحدي 👑', 'أرسلنا دعوة للمضيف ' + room.host_name + '. انتظر رده.');
    refresh();
  };

  const respond = async (item, accept) => {
    if (busyId) return;
    setBusyId(item.id);
    const { data, error } = await supabase.rpc('yoyo_battle_respond', {
      p_battle_id: item.id,
      p_accept: accept,
    });
    setBusyId('');
    if (error) {
      Alert.alert('تعذر تنفيذ الطلب', error.message || 'حاول مرة أخرى.');
      refresh();
      return;
    }
    if (data?.status === 'expired') {
      Alert.alert('انتهت الدعوة', 'انتهت صلاحية دعوة التحدي.');
    } else if (data?.status === 'interrupted') {
      Alert.alert('تعذر بدء التحدي', 'أحد البثين لم يعد نشطًا.');
    } else if (accept) {
      Alert.alert('قبلت التحدي 🔥', 'الجولة مدتها 5 دقائق وتبدأ بعد ثوانٍ قليلة.');
    }
    refresh();
  };

  const cancelBattle = async () => {
    if (!battle?.id || busyId) return;
    setBusyId('cancel');
    const { error } = await supabase.rpc('yoyo_battle_cancel', { p_battle_id: battle.id });
    setBusyId('');
    if (error) Alert.alert('تعذر إلغاء PK', error.message || 'حاول مرة أخرى.');
    refresh();
  };

  const endBattle = async () => {
    if (!battle?.id || busyId) return;
    setBusyId('end');
    const { error } = await supabase.rpc('yoyo_battle_end', { p_battle_id: battle.id });
    setBusyId('');
    if (error) {
      Alert.alert('تعذر إنهاء PK', error.message || 'حاول مرة أخرى.');
      return;
    }
    refresh();
  };

  const confirmEndBattle = () => Alert.alert(
    'إنهاء جولة PK؟',
    'سيتم إيقاف الجولة وحفظ النتيجة الحالية. لن يتم حذف أي هدايا أو أرصدة.',
    [
      { text: 'استمرار', style: 'cancel' },
      { text: 'إنهاء PK', style: 'destructive', onPress: endBattle },
    ],
  );

  const rematch = async () => {
    if (!battle || busyId) return;
    const opponentRoom = battle.room_a === roomName ? battle.room_b : battle.room_a;
    setBusyId('rematch');
    const { error } = await supabase.rpc('yoyo_battle_invite', {
      p_my_room_name: roomName,
      p_opponent_room_name: opponentRoom,
    });
    setBusyId('');
    if (error) {
      Alert.alert('تعذر بدء جولة جديدة', error.message || 'تأكد أن البثين ما زالا مفتوحين.');
      return;
    }
    refresh();
  };

  const broadcastSeconds = useMemo(() => {
    const parts = String(broadcastDuration || '00:00:00').split(':').map((part) => Number(part) || 0);
    return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts.length === 2 ? parts[0] * 60 + parts[1] : 0;
  }, [broadcastDuration]);

  const timeRemaining = useMemo(() => {
    if (battle?.status === 'active') {
      if (!battle?.started_at && !battle?.starts_at) return '--:--';
      const battleStart = battle.started_at || battle.starts_at;
      const elapsedSeconds = Math.floor((now - new Date(battleStart).getTime()) / 1000);
      return timeLabel(Math.max(0, 300 - elapsedSeconds) * 1000);
    }
    if (!battle?.starts_at) return '05:00';
    const start = new Date(battle.starts_at).getTime();
    if (now < start) return timeLabel(start - now);
    return '05:00';
  }, [battle, now]);

  useEffect(() => { setDismissed(false); }, [battle?.id, battle?.status]);

  const isPending = battle?.status === 'pending' || battle?.status === 'scheduled';
  const isLive = battle?.status === 'active';
  const isEnded = battle?.status === 'completed' || battle?.status === 'interrupted';
  const scoreA = Number(battle?.score_a || 0);
  const scoreB = Number(battle?.score_b || 0);
  const isDraw = battle?.result === 'draw' || (battle?.status === 'completed' && scoreA === scoreB);
  const winnerSide = battle?.result === 'host_a' ? 'a' : battle?.result === 'host_b' ? 'b' : null;
  const winnerName = winnerSide === 'a' ? battle?.host_a_name : winnerSide === 'b' ? battle?.host_b_name : null;
  const loserName = winnerSide === 'a' ? battle?.host_b_name : winnerSide === 'b' ? battle?.host_a_name : null;

  if (dismissed || (!panelVisible && !battle)) return null;

  return (
    <>
    {isHost && (isPending || isLive) ? (
      <View style={styles.actionFooter}>
        <TouchableOpacity
          disabled={!!busyId}
          style={[styles.headerAction, isLive && styles.endRoundButton]}
          onPress={isPending ? cancelBattle : confirmEndBattle}
          activeOpacity={0.85}
        >
          <Text style={styles.headerActionText}>
            {busyId ? '...' : isPending ? 'إلغاء التحدي' : 'إنهاء الجولة'}
          </Text>
        </TouchableOpacity>
      </View>
    ) : null}
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.crown}>👑</Text>
          <View>
            <Text style={styles.title}>تحدي الملوك PK</Text>
            <Text style={styles.subtitle}>YOYO LIVE · جولة بين مضيفين</Text>
          </View>
        </View>
        {!battle && isHost && broadcastSeconds >= 10 ? (
          <TouchableOpacity style={styles.inviteButton} onPress={loadRooms} activeOpacity={0.85}>
            <Text style={styles.inviteText}>＋ PK</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {loading && !battle ? <ActivityIndicator color={C.gold} style={{ marginVertical: 8 }} /> : null}

      {isPending ? (
        <View style={styles.stateBody}>
          <Text style={styles.stateTitle}>🔥 تحدي الملوك PK</Text>
          <Text style={styles.stateText}>
            {battle.status === 'scheduled'
              ? 'يبدأ بعد ' + timeRemaining
              : battle.host_b_id === userId
                ? (battle.host_a_name || 'مضيف') + ' دعاك إلى تحدي PK'
                : 'بانتظار قبول التحدي من ' + (battle.host_b_name || 'المنافس')}
          </Text>
          {battle.status === 'pending' && battle.host_b_id === userId ? (
            <View style={styles.inviteResponseRow}>
              <TouchableOpacity disabled={!!busyId} style={styles.acceptInviteButton} onPress={() => respond(battle, true)}>
                <Text style={styles.inviteResponseText}>{busyId === battle.id ? '...' : 'قبول التحدي'}</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={!!busyId} style={styles.rejectInviteButton} onPress={() => respond(battle, false)}>
                <Text style={styles.inviteResponseText}>رفض</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <Text style={styles.stateHint}>جولة واحدة · 05:00 دقائق</Text>
        </View>
      ) : null}

      {isLive ? (
        <View style={styles.liveBody}>
          <View style={styles.playerScore}>
            <Text numberOfLines={1} style={styles.playerName}>{battle.host_a_name || 'آسية'}</Text>
            <Text style={styles.score}>{scoreA.toLocaleString('ar-EG')}</Text>
          </View>
          <View style={styles.timer}>
            <Text style={styles.vs}>VS</Text>
            <Text style={styles.timerValue}>{timeRemaining}</Text>
            <Text style={styles.roundLabel}>05:00 · الجولة الحالية</Text>
          </View>
          <View style={styles.playerScore}>
            <Text numberOfLines={1} style={styles.playerName}>{battle.host_b_name || 'أدهم'}</Text>
            <Text style={styles.score}>{scoreB.toLocaleString('ar-EG')}</Text>
          </View>
        </View>
      ) : null}

      {isEnded ? (
        <View style={styles.resultBody}>
          <Text style={styles.resultTitle}>{isDraw || !winnerName ? '🤝 تعادل' : '🏆 WINNER'}</Text>
          <Text style={styles.winnerName}>{winnerName || 'لا يوجد فائز'}</Text>
          <Text style={styles.loserName}>{loserName ? 'LOSER · ' + loserName : battle.status === 'interrupted' ? 'انتهت الجولة بسبب انقطاع أحد البثين' : ''}</Text>
          <Text style={styles.finalScore}>
            {battle.host_a_name}  {scoreA.toLocaleString('ar-EG')}  -  {scoreB.toLocaleString('ar-EG')}  {battle.host_b_name}
          </Text>
          <View style={styles.resultActions}>
            {isHost ? <TouchableOpacity disabled={!!busyId} style={styles.rematchButton} onPress={rematch}><Text style={styles.actionText}>جولة تانية</Text></TouchableOpacity> : null}
            <TouchableOpacity style={styles.finishButton} onPress={() => { setDismissed(true); onFinish?.(); }}><Text style={styles.actionText}>إنهاء</Text></TouchableOpacity>
          </View>
        </View>
      ) : null}

      {incoming.filter((item) => item.id !== battle?.id).length > 0 && !battle ? (
        <Text style={styles.stateHint}>لديك دعوة PK جديدة في انتظار الرد.</Text>
      ) : null}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>اختار منافسك 👑</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}><Text style={styles.close}>✕</Text></TouchableOpacity>
            </View>
            <Text style={styles.modalHint}>تقدر تتحدى مضيفًا يبث الآن. لازم الطرفين يكونوا في بث مباشر.</Text>
            <ScrollView style={{ maxHeight: 330 }}>
              {rooms.length === 0 ? (
                <Text style={styles.empty}>لا يوجد مضيفون متاحون للتحدي الآن.</Text>
              ) : rooms.map((room) => (
                <View key={room.room_name} style={styles.roomRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.roomName}>{room.host_name}</Text>
                    <Text style={styles.roomTitle} numberOfLines={1}>{room.title}</Text>
                  </View>
                  <TouchableOpacity disabled={!!busyId} style={styles.challengeButton} onPress={() => sendInvite(room)}>
                    <Text style={styles.challengeText}>{busyId === room.room_name ? '...' : 'PK'}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 0, minHeight: 96, maxHeight: 124, backgroundColor: 'rgba(25,20,36,0.97)', borderColor: '#765A36', borderWidth: 1, borderRadius: 14, padding: 9 },
  header: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  crown: { fontSize: 21 },
  title: { color: C.gold, fontSize: 14, fontWeight: 'bold' },
  subtitle: { color: C.muted, fontSize: 9, marginTop: 1 },
  inviteButton: { backgroundColor: C.pink, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7 },
  actionFooter: { alignItems: 'flex-end', marginBottom: 7, marginRight: 4 },
  headerAction: { backgroundColor: '#713348', borderWidth: 1, borderColor: '#D96B91', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7, alignSelf: 'flex-end' },
  endRoundButton: { backgroundColor: '#713348' },
  headerActionText: { color: C.white, fontWeight: '900', fontSize: 10 },
  inviteText: { color: C.white, fontWeight: 'bold' },
  stateBody: { alignItems: 'center', justifyContent: 'center', paddingTop: 5, gap: 3 },
  inviteResponseRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2 },
  acceptInviteButton: { backgroundColor: '#8655F5', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 7 },
  rejectInviteButton: { backgroundColor: '#713348', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 7 },
  inviteResponseText: { color: C.white, fontSize: 11, fontWeight: '900' },
  stateTitle: { color: C.gold, fontSize: 16, fontWeight: '900' },
  stateText: { color: C.white, fontSize: 12, fontWeight: '800' },
  stateHint: { color: C.muted, fontSize: 10, textAlign: 'center', marginTop: 5 },
  liveBody: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 3, gap: 5 },
  playerScore: { flex: 1, minWidth: 0, alignItems: 'center' },
  playerName: { color: C.white, fontSize: 11, fontWeight: '900', textAlign: 'center' },
  score: { color: C.gold, fontSize: 18, fontWeight: '900', marginTop: 3, minWidth: 62, textAlign: 'center', paddingHorizontal: 9, paddingVertical: 2, overflow: 'hidden', borderRadius: 9, borderWidth: 1, borderColor: '#8A6B35', backgroundColor: 'rgba(8,6,14,0.72)', fontVariant: ['tabular-nums'] },
  timer: { minWidth: 66, alignItems: 'center', paddingHorizontal: 3 },
  vs: { color: C.pink, fontSize: 13, fontWeight: '900' },
  timerValue: { color: C.white, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  roundLabel: { color: C.muted, fontSize: 8, marginTop: 1 },
  resultBody: { alignItems: 'center', paddingTop: 5, gap: 3 },
  resultTitle: { color: C.gold, fontSize: 16, fontWeight: '900' },
  winnerName: { color: C.green, fontSize: 14, fontWeight: '900' },
  loserName: { color: '#FF9EAD', fontSize: 10, fontWeight: '900' },
  finalScore: { color: C.white, fontSize: 11, fontWeight: '800', marginTop: 2, textAlign: 'center' },
  resultActions: { flexDirection: 'row', gap: 8, marginTop: 5 },
  rematchButton: { backgroundColor: '#67334F', borderRadius: 8, paddingHorizontal: 15, paddingVertical: 7 },
  finishButton: { backgroundColor: '#287B5B', borderRadius: 8, paddingHorizontal: 15, paddingVertical: 7 },
  actionText: { color: C.white, fontWeight: '900', fontSize: 11 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modal: { backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 28 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: C.gold, fontSize: 18, fontWeight: 'bold' },
  close: { color: C.white, fontSize: 22, padding: 4 },
  modalHint: { color: C.muted, fontSize: 12, lineHeight: 19, marginTop: 8, marginBottom: 12 },
  empty: { color: C.muted, textAlign: 'center', padding: 22 },
  roomRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#30273E', gap: 12 },
  roomName: { color: C.white, fontWeight: 'bold' },
  roomTitle: { color: C.muted, fontSize: 11, marginTop: 3 },
  challengeButton: { backgroundColor: C.pink, paddingHorizontal: 17, paddingVertical: 9, borderRadius: 10 },
  challengeText: { color: C.white, fontWeight: 'bold' },
});
