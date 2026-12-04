import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { supabase } from './supabase';

export default function LiveSpeakerPanel({ roomName, userId, isHost, localParticipant, inMenu = false }) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const compactScreen = screenWidth < 360;
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [visible, setVisible] = useState(false);
  const [busyUser, setBusyUser] = useState('');
  const [myStatus, setMyStatus] = useState('none');
  const [micOn, setMicOn] = useState(false);
  const autoEnabledRef = useRef(false);

  const load = useCallback(async () => {
    if (!roomName || !userId) return;
    let query = supabase.from('live_room_speaker_requests')
      .select('user_id,status,created_at')
      .eq('room_name', roomName)
      .in('status', ['pending', 'approved'])
      .order('created_at', { ascending: true });
    if (!isHost) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) {
      console.warn('YOYO speaker requests load failed:', error.message);
      return;
    }
    const next = data || [];
    setRows(next);
    if (!isHost) {
      const mine = next.find((row) => row.user_id === userId);
      const status = mine?.status || 'none';
      setMyStatus(status);
      if (status !== 'approved') {
        autoEnabledRef.current = false;
        if (micOn) {
          try { await localParticipant?.setMicrophoneEnabled(false); } catch {}
          setMicOn(false);
        }
      }
      if (status === 'approved' && !autoEnabledRef.current) {
        autoEnabledRef.current = true;
        try {
          await localParticipant?.setMicrophoneEnabled(true);
          setMicOn(true);
        } catch (error) {
          autoEnabledRef.current = false;
          Alert.alert('تم قبول طلب المايك', 'اضغط تشغيل المايك مرة أخرى واسمح باستخدام الميكروفون إذا طلب الهاتف ذلك.');
        }
      }
    } else {
      const ids = [...new Set(next.map((row) => row.user_id))];
      if (ids.length) {
        const { data: profiles } = await supabase.from('member_public_profiles')
          .select('id,display_name,avatar_url').in('id', ids);
        const mapped = {};
        (profiles || []).forEach((profile) => { mapped[profile.id] = profile.display_name || 'عضو YOYO'; });
        setNames(mapped);
      } else setNames({});
    }
  }, [roomName, userId, isHost, localParticipant, micOn]);

  useEffect(() => {
    load();
    const channel = supabase.channel('live-speaker-requests-' + roomName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_room_speaker_requests', filter: 'room_name=eq.' + roomName }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [roomName, load]);

  const callAction = async (body) => {
    const { data, error } = await supabase.functions.invoke('livekit-token', { body: { roomName, ...body } });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const requestMic = async () => {
    setBusyUser(userId);
    try {
      await callAction({ action: 'speaker_request' });
      setMyStatus('pending');
      Alert.alert('تم إرسال الطلب', 'استنى موافقة صاحب البث عشان تقدر تتكلم.');
      await load();
    } catch (error) {
      Alert.alert('تعذر طلب المايك', error?.message || 'حاول مرة أخرى.');
    } finally { setBusyUser(''); }
  };

  const respond = async (targetUserId, approved) => {
    setBusyUser(targetUserId);
    try {
      await callAction({ action: 'speaker_respond', targetUserId, approved });
      await load();
    } catch (error) {
      Alert.alert('تعذر تنفيذ الطلب', error?.message || 'تأكد أن المشاهد ما زال داخل البث.');
    } finally { setBusyUser(''); }
  };

  const leaveSeat = async () => {
    setBusyUser(userId);
    try {
      await localParticipant?.setMicrophoneEnabled(false);
      setMicOn(false);
      await callAction({ action: 'speaker_leave' });
      setMyStatus('left');
      await load();
    } catch (error) {
      Alert.alert('تعذر إغلاق المايك', error?.message || 'حاول مرة أخرى.');
    } finally { setBusyUser(''); }
  };

  const toggleMic = async () => {
    setBusyUser(userId);
    try {
      const next = !micOn;
      await localParticipant?.setMicrophoneEnabled(next);
      setMicOn(next);
    } catch (error) {
      Alert.alert('تعذر تشغيل المايك', error?.message || 'تأكد من صلاحية الميكروفون.');
    } finally { setBusyUser(''); }
  };

  const active = rows.find((row) => row.status === 'approved');
  const pending = rows.filter((row) => row.status === 'pending');

  if (isHost) {
    return (
      <>
        <TouchableOpacity style={inMenu ? styles.menuButton : [styles.hostButton, { top: screenHeight * 0.35, right: screenWidth * 0.04, paddingHorizontal: screenWidth * 0.03, paddingVertical: screenHeight * 0.012 }]} onPress={() => { setVisible(true); load(); }} activeOpacity={0.85}>
          <Text style={[styles.buttonText, { fontSize: compactScreen ? 10 : 12 }]}>🎙️ طلبات المايك {pending.length ? '(' + pending.length + ')' : ''}</Text>
        </TouchableOpacity>
        <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
          <View style={styles.overlay}>
            <View style={styles.sheet}>
              <Text style={styles.title}>🎙️ إدارة مايك المشاهدين</Text>
              <Text style={styles.hint}>مسموح لمشاهد واحد فقط بالتحدث في نفس الوقت.</Text>
              {active ? (
                <View style={styles.activeCard}>
                  <Text style={styles.activeText}>المتحدث الحالي: {names[active.user_id] || 'عضو YOYO'}</Text>
                  <TouchableOpacity disabled={!!busyUser} style={styles.rejectButton} onPress={() => respond(active.user_id, false)}>
                    <Text style={styles.buttonText}>إغلاق المايك وإخراجه</Text>
                  </TouchableOpacity>
                </View>
              ) : <Text style={styles.empty}>لا يوجد متحدث حاليًا.</Text>}
              <ScrollView style={{ maxHeight: 280 }}>
                {pending.map((row) => (
                  <View key={row.user_id} style={styles.requestRow}>
                    <Text style={styles.memberName}>{names[row.user_id] || 'مشاهد يطلب المايك'}</Text>
                    <View style={styles.actions}>
                      <TouchableOpacity disabled={!!busyUser} style={styles.acceptButton} onPress={() => respond(row.user_id, true)}>
                        <Text style={styles.buttonText}>{busyUser === row.user_id ? '...' : 'موافقة'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity disabled={!!busyUser} style={styles.rejectButton} onPress={() => respond(row.user_id, false)}>
                        <Text style={styles.buttonText}>رفض</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.closeButton} onPress={() => setVisible(false)}>
                <Text style={styles.buttonText}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </>
    );
  }

  if (myStatus === 'approved') {
    return (
      <View style={inMenu ? styles.menuViewerWrap : [styles.viewerWrap, { top: screenHeight * 0.31, left: screenWidth * 0.04, padding: screenWidth * 0.02, gap: screenWidth * 0.018 }]}>
        <Text style={styles.viewerStatus}>🎙️ أنت على المايك</Text>
        <TouchableOpacity disabled={!!busyUser} style={styles.viewerButton} onPress={toggleMic}>
          <Text style={styles.buttonText}>{busyUser ? '...' : micOn ? '🔇 كتم صوتي' : '🎙️ تشغيل صوتي'}</Text>
        </TouchableOpacity>
        <TouchableOpacity disabled={!!busyUser} style={styles.leaveSeatButton} onPress={leaveSeat}>
          <Text style={styles.buttonText}>مغادرة المايك</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <TouchableOpacity disabled={myStatus === 'pending' || !!busyUser} style={[inMenu ? styles.menuButton : [styles.requestButton, { top: screenHeight * 0.31, left: screenWidth * 0.04, paddingHorizontal: screenWidth * 0.03, paddingVertical: screenHeight * 0.012 }], myStatus === 'pending' && styles.pendingButton]} onPress={requestMic} activeOpacity={0.85}>
      <Text style={styles.buttonText}>{busyUser ? 'جارٍ الإرسال...' : myStatus === 'pending' ? '⏳ طلب المايك قيد الانتظار' : '🎙️ اطلب فتح المايك'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  requestButton: { position: 'absolute', top: 0, bottom: undefined, left: 0, zIndex: 280, elevation: 80, backgroundColor: '#5936A0', borderWidth: 1, borderColor: '#B99AFF', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10 },
  menuButton: { width: '100%', minHeight: 44, alignSelf: 'stretch', backgroundColor: '#5936A0', borderWidth: 1, borderColor: '#B99AFF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  menuViewerWrap: { width: '100%', alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: 'rgba(20,14,30,0.96)', borderRadius: 12, borderWidth: 1, borderColor: '#B99AFF', padding: 8, marginBottom: 8 },
  pendingButton: { backgroundColor: '#554B32', borderColor: '#F5C451' },
  hostButton: { position: 'absolute', top: 0, right: 0, zIndex: 280, elevation: 80, backgroundColor: '#5936A0', borderWidth: 1, borderColor: '#B99AFF', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
  viewerWrap: { position: 'absolute', top: 0, bottom: undefined, left: 0, zIndex: 280, elevation: 80, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(20,14,30,0.96)', borderRadius: 18, borderWidth: 1, borderColor: '#B99AFF', padding: 7 },
  viewerStatus: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  viewerButton: { backgroundColor: '#245A48', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  leaveSeatButton: { backgroundColor: '#733347', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  overlay: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.72)', paddingHorizontal: 14, paddingVertical: 44 },
  sheet: { backgroundColor: '#191424', borderRadius: 22, borderWidth: 1, borderColor: '#8655F5', padding: 18, maxHeight: '75%', width: '100%', alignSelf: 'center' },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', textAlign: 'right' },
  hint: { color: '#C8BED2', fontSize: 12, textAlign: 'right', marginTop: 7, marginBottom: 14 },
  empty: { color: '#C8BED2', textAlign: 'center', padding: 18 },
  activeCard: { backgroundColor: '#253E35', borderRadius: 13, padding: 12, marginBottom: 10, gap: 8 },
  activeText: { color: '#FFFFFF', textAlign: 'right', fontWeight: '800' },
  requestRow: { backgroundColor: '#2A2038', borderRadius: 13, padding: 12, marginTop: 8, gap: 10 },
  memberName: { color: '#FFFFFF', textAlign: 'right', fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 8 },
  acceptButton: { flex: 1, backgroundColor: '#245A48', borderRadius: 10, padding: 10, alignItems: 'center' },
  rejectButton: { backgroundColor: '#733347', borderRadius: 10, padding: 10, alignItems: 'center' },
  closeButton: { backgroundColor: '#493078', borderRadius: 12, padding: 12, alignItems: 'center', marginTop: 14 },
  buttonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
});
