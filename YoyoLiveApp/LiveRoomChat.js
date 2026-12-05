import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';
import ProfileFrame from './ProfileFrame';

const COLORS = { panel: '#191424', panel2: '#241B35', pink: '#F34E9B', gold: '#F5C451', white: '#FFFFFF', muted: '#AAA1B8' };

export default function LiveRoomChat({ roomName, userId, onQuickGift, layoutMode = false, onToggleMenu }) {
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [canManageComments, setCanManageComments] = useState(false);
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const chatRoomNamesRef = useRef([roomName]);

  const decorateMessages = useCallback(async (rows) => {
    const ids = [...new Set((rows || []).map((row) => row.user_id).filter(Boolean))];
    if (!ids.length) return rows || [];
    const { data: profiles } = await supabase.from('member_public_profiles')
      .select('id,avatar_url,selected_frame_code').in('id', ids);
    const map = new Map((profiles || []).map((profile) => [profile.id, profile]));
    return (rows || []).map((row) => ({ ...row, ...(map.get(row.user_id) || {}) }));
  }, []);

  const load = useCallback(async () => {
    if (!roomName || !userId) return;
    const [roomResult, battleResult] = await Promise.all([
      supabase.from('live_rooms').select('comments_enabled,host_id').eq('room_name', roomName).eq('status', 'live').maybeSingle(),
      supabase.from('yoyo_battles').select('room_a,room_b,status').or('room_a.eq.' + roomName + ',room_b.eq.' + roomName).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    const activeBattle = battleResult.data?.status === 'active';
    const chatRoomNames = activeBattle
      ? [...new Set([battleResult.data.room_a, battleResult.data.room_b].filter(Boolean))]
      : [roomName];
    chatRoomNamesRef.current = chatRoomNames;
    const { data: commentRows, error: commentError } = await supabase.from('live_room_comments')
      .select('id,user_id,display_name,body,created_at,room_name')
      .in('room_name', chatRoomNames)
      .order('created_at', { ascending: false })
      .limit(30);
    if (!roomResult.error && roomResult.data) {
      setEnabled(roomResult.data.comments_enabled !== false);
      // The database room owner is the source of truth; never trust a stale UI isHost prop.
      setCanManageComments(roomResult.data.host_id === userId);
    } else {
      setCanManageComments(false);
    }
    if (!commentError) setMessages(await decorateMessages((commentRows || []).reverse()));
  }, [roomName, userId, decorateMessages]);

  useEffect(() => {
    let active = true;
    let channel = null;
    const connect = async () => {
      // In PK, both rooms share one visible chat stream so each competitor sees both sides.
      await load();
      if (!active) return;
      channel = supabase.channel('live-comments-' + roomName + '-' + (layoutMode ? 'pk' : 'live'));
      chatRoomNamesRef.current.forEach((commentRoomName) => {
        channel = channel.on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'live_room_comments',
          filter: 'room_name=eq.' + commentRoomName,
        }, async (payload) => {
          if (!active) return;
          const [decorated] = await decorateMessages([payload.new]);
          setMessages((current) => [...current.filter((item) => item.id !== decorated.id), decorated].slice(-30));
        });
      });
      channel = channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_rooms', filter: 'room_name=eq.' + roomName }, (payload) => {
        setEnabled(payload.new?.comments_enabled !== false);
        setCanManageComments(payload.new?.host_id === userId);
      });
      channel = channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'yoyo_battles' }, (payload) => {
        const next = payload.new || {};
        if (next.room_a === roomName || next.room_b === roomName) load();
      });
      channel.subscribe();
    };
    connect();
    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [roomName, load, decorateMessages, layoutMode, userId]);

  useEffect(() => {
    if (messages.length) listRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const send = async () => {
    const value = body.trim();
    if (!value || sending || !enabled) return;
    setSending(true);
    const { error } = await supabase.rpc('yoyo_send_live_comment', { p_room_name: roomName, p_body: value });
    setSending(false);
    if (error) {
      Alert.alert('لم يتم إرسال التعليق', error.message || 'حاول مرة أخرى.');
      return;
    }
    setBody('');
  };

  const toggle = async () => {
    if (!canManageComments) return;
    const next = !enabled;
    const { error } = await supabase.rpc('yoyo_set_live_comments', { p_room_name: roomName, p_enabled: next });
    if (error) {
      Alert.alert('تعذر تغيير التعليقات', error.message || 'حاول مرة أخرى.');
      return;
    }
    setEnabled(next);
  };

  if (!roomName || !userId) return null;
  return (
    <View style={[styles.wrap, layoutMode && styles.pkWrap]}>
      <View style={[styles.header, layoutMode && styles.pkHeader]}>
        <Text style={styles.title}>💬 تعليقات البث</Text>
        {canManageComments ? (
          <TouchableOpacity onPress={toggle} style={[styles.toggle, enabled ? styles.open : styles.closed]}>
            <Text style={styles.toggleText}>{enabled ? 'إغلاق التعليقات' : 'فتح التعليقات'}</Text>
          </TouchableOpacity>
        ) : <Text style={styles.state}>{enabled ? 'التعليقات مفتوحة' : 'التعليقات مغلقة'}</Text>}
      </View>
      <ScrollView ref={listRef} style={[styles.list, layoutMode && styles.pkList]} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {messages.length ? messages.slice(-12).map((item) => (
          <View key={item.id} style={styles.message}>
            <ProfileFrame frameCode={item.selected_frame_code} size={36}>
              {item.avatar_url ? <Image source={{ uri: item.avatar_url }} style={{ width: '100%', height: '100%' }} /> : <View style={styles.miniAvatarFallback}><Text style={{ fontSize: 17 }}>👤</Text></View>}
            </ProfileFrame>
            <View style={styles.messageContent}>
              <Text style={styles.name}>{item.display_name}{item.selected_frame_code ? '  VIP' : ''}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          </View>
        ) ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>أهلاً بيك في البث 💜</Text>
            <Text style={styles.emptyHint}>ابدأ الترحيب بالمذيع وباقي الأعضاء</Text>
          </View>
        )}
      </ScrollView>
      {enabled ? (
        <View style={[styles.composer, layoutMode && styles.pkComposer]}>
          <TextInput value={body} onChangeText={setBody} placeholder="اكتب تعليقك..." placeholderTextColor={COLORS.muted} maxLength={240} style={styles.input} editable={!sending} returnKeyType="send" onSubmitEditing={send} />
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="إرسال هدية سريعة" onPress={onQuickGift} style={styles.quickGift}><Text style={styles.quickGiftText}>🎁</Text></TouchableOpacity>
          <TouchableOpacity onPress={send} disabled={!body.trim() || sending} style={styles.send}><Text style={styles.sendText}>{sending ? '...' : 'إرسال'}</Text></TouchableOpacity>
          {layoutMode ? <TouchableOpacity accessibilityRole="button" accessibilityLabel="قائمة أدوات البث" onPress={onToggleMenu} style={styles.menuButton}><Text style={styles.menuButtonText}>☰</Text></TouchableOpacity> : null}
        </View>
      ) : <Text style={styles.closedHint}>صاحب البث أغلق التعليقات مؤقتًا.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 10, right: 10, bottom: 26, zIndex: 70, elevation: 22, backgroundColor: 'transparent', borderRadius: 0, borderWidth: 0, padding: 0, maxWidth: '100%' },
  pkWrap: { position: 'relative', left: undefined, right: undefined, bottom: undefined, width: '100%', flexGrow: 34, flexShrink: 1, flexBasis: 0, minHeight: 0, zIndex: 70, elevation: 22, backgroundColor: '#2A1A4A', borderRadius: 0, borderTopWidth: 1, borderTopColor: '#60428A', paddingHorizontal: 8, paddingTop: 5, paddingBottom: 14, maxWidth: '100%' },
  pkHeader: { marginBottom: 2, backgroundColor: 'transparent', paddingHorizontal: 4, paddingVertical: 2, alignSelf: 'stretch' },
  pkList: { flex: 1, minHeight: 80, maxHeight: undefined, width: '100%', maxWidth: '100%', paddingHorizontal: 2 },
  pkComposer: { height: 58, minHeight: 58, maxHeight: 58, flexShrink: 0, marginTop: 4, marginBottom: 0, padding: 5, gap: 6, borderRadius: 12, backgroundColor: '#352258', borderColor: '#7855A6' },
  emptyState: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, gap: 5 },
  emptyTitle: { color: '#F4E9FF', fontSize: 14, fontWeight: '900', textAlign: 'center' },
  emptyHint: { color: '#CBB9E6', fontSize: 11, textAlign: 'center' },
  menuButton: { width: 38, height: 42, borderRadius: 11, backgroundColor: '#493078', borderWidth: 1, borderColor: '#B99AFF', alignItems: 'center', justifyContent: 'center' },
  menuButtonText: { color: '#FFFFFF', fontSize: 19, fontWeight: '900' },
  header: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'flex-start', marginBottom: 10, backgroundColor: 'rgba(12,9,20,0.58)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6 },
  title: { color: COLORS.white, fontSize: 12, fontWeight: 'bold' },
  state: { color: COLORS.muted, fontSize: 11 },
  toggle: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 9, minWidth: 66, alignItems: 'center' },
  open: { backgroundColor: '#8655F5' },
  closed: { backgroundColor: '#493078' },
  toggleText: { color: COLORS.white, fontSize: 11, fontWeight: 'bold' },
  list: { maxHeight: 60, minHeight: 20, maxWidth: '76%' },
  message: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5, marginBottom: 4, gap: 7, backgroundColor: 'rgba(12,9,20,0.48)', borderRadius: 12 },
  messageContent: { flex: 1, minWidth: 0 },
  miniAvatarFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#30243E' },
  name: { color: '#D9C9FF', fontSize: 11, fontWeight: 'bold' },
  body: { color: COLORS.white, fontSize: 12, flex: 1, lineHeight: 17, textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 3 },
  
  composer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, marginBottom: 14, padding: 7, backgroundColor: 'rgba(12,9,20,0.78)', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(183,154,255,0.55)' },
  input: { flex: 1, color: COLORS.white, backgroundColor: 'rgba(50,40,69,0.96)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, textAlign: 'center', writingDirection: 'rtl', fontSize: 13, minWidth: 0 },
  quickGift: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#7045A8', borderWidth: 1, borderColor: '#C5A7FF', alignItems: 'center', justifyContent: 'center' },
  quickGiftText: { fontSize: 20 },
  send: { backgroundColor: '#8655F5', borderRadius: 13, paddingHorizontal: 16, paddingVertical: 11, marginLeft: 0, minWidth: 70, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: COLORS.white, fontWeight: 'bold', fontSize: 12 },
  closedHint: { color: COLORS.muted, fontSize: 11, textAlign: 'center', paddingVertical: 8 },
});
