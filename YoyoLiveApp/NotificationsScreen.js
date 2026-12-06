import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, SafeAreaView, ScrollView, StatusBar, Text,
  TouchableOpacity, View,
} from 'react-native';
import { supabase } from './supabase';

const COLORS = {
  bg: '#0B0912', card: '#191424', card2: '#241B35',
  purple: '#8655F5', pink: '#F34E9B', white: '#FFFFFF',
  muted: '#AAA1B8', gold: '#F5C451',
};

const cleanText = value => String(value || '')
  .replace(/\\\\n/g, ' ').replace(/\\n/g, ' ').replace(/\\s+/g, ' ').trim();

const notificationPresentation = item => {
  const type = item.notification_type;
  if (type === 'gift_received') return { icon: '🎁', label: 'هدية جديدة', color: COLORS.gold };
  if (type === 'new_follower') return { icon: '💗', label: 'متابع جديد', color: COLORS.pink };
  if (type === 'live_started') return { icon: '🔴', label: 'بث مباشر', color: COLORS.pink };
  if (type === 'pk_started') return { icon: '🏆', label: 'منافسة PK', color: COLORS.gold };
  if (type === 'new_message' || type === 'message_received') return { icon: '💬', label: 'رسالة جديدة', color: '#73C8FF' };
  if (type === 'reward' || type === 'points_reward') return { icon: '🏆', label: 'مكافأة', color: COLORS.gold };
  if (type === 'admin' || type === 'announcement') return { icon: '📢', label: 'إشعار من الإدارة', color: COLORS.purple };
  return { icon: '🔔', label: 'إشعار', color: COLORS.purple };
};

export default function NotificationsScreen({ userId, onBack, onUnreadCountChange, onOpenLive }) {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async (showLoader = true) => {
    if (!userId) return;
    if (showLoader) setLoading(true);
    setError('');
    const [notificationsResult, messagesResult, dismissalsResult] = await Promise.all([
      supabase.from('user_notifications')
        .select('id,actor_id,title,body,notification_type,data,created_at,read_at')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('direct_messages')
        .select('id,sender_id,body,created_at,read_at')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('notification_dismissals').select('message_id').eq('user_id', userId),
    ]);
    if (notificationsResult.error || messagesResult.error || dismissalsResult.error) {
      setError('تعذر تحميل الإشعارات والرسائل. حاول مرة أخرى.');
      if (showLoader) setLoading(false);
      return;
    }
    const notificationRows = (notificationsResult.data || []).map(item => ({ ...item, source: 'user_notifications' }));
    const dismissedMessageIds = new Set((dismissalsResult.data || []).map(item => item.message_id));
    const messageRows = (messagesResult.data || []).filter(item => !dismissedMessageIds.has(item.id)).map(item => ({
      id: 'message:' + item.id, sourceId: item.id, source: 'direct_messages',
      actor_id: item.sender_id, title: 'رسالة جديدة', body: item.body,
      notification_type: 'new_message', created_at: item.created_at, read_at: item.read_at,
    }));
    const orderedRows = [...notificationRows, ...messageRows]
      .sort((left, right) => new Date(right.created_at) - new Date(left.created_at));
    const deduplicatedRows = [];
    const followerIndexes = new Map();
    for (const item of orderedRows) {
      if (item.notification_type !== 'new_follower' || !item.actor_id) {
        deduplicatedRows.push(item);
        continue;
      }
      const existingIndex = followerIndexes.get(item.actor_id);
      if (existingIndex === undefined) {
        followerIndexes.set(item.actor_id, deduplicatedRows.length);
        deduplicatedRows.push(item);
      } else if (!item.read_at) {
        deduplicatedRows[existingIndex] = { ...deduplicatedRows[existingIndex], read_at: null };
      }
    }
    const mergedRows = deduplicatedRows.slice(0, 100);
    setRows(mergedRows);
    onUnreadCountChange?.(mergedRows.filter(item => !item.read_at).length);
    setLoading(false);
  }, [userId, onUnreadCountChange]);

  useEffect(() => {
    loadNotifications();
    const channel = supabase.channel('notification-center-' + userId)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'user_notifications',
        filter: 'recipient_id=eq.' + userId,
      }, () => loadNotifications(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages', filter: 'recipient_id=eq.' + userId }, () => loadNotifications(false))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, loadNotifications]);

  const visibleRows = useMemo(() => rows.filter(item =>
    filter === 'all' || (filter === 'unread' && !item.read_at)
  ), [rows, filter]);

  const markRead = async item => {
    if (item.read_at || busyId) return;
    setBusyId(item.id);
    const readAt = new Date().toISOString();
    const table = item.source === 'direct_messages' ? 'direct_messages' : 'user_notifications';
    let updateQuery = supabase.from(table).update({ read_at: readAt }).eq('recipient_id', userId).is('read_at', null);
    if (item.source === 'direct_messages') {
      updateQuery = updateQuery.eq('id', item.sourceId || item.id);
    } else if (item.notification_type === 'new_follower' && item.actor_id) {
      updateQuery = updateQuery.eq('notification_type', 'new_follower').eq('actor_id', item.actor_id);
    } else {
      updateQuery = updateQuery.eq('id', item.id);
    }
    const { error: updateError } = await updateQuery;
    setBusyId(null);
    if (updateError) {
      setError('تعذر تحديث حالة الإشعار.');
      return;
    }
    setRows(current => current.map(row =>
      item.notification_type === 'new_follower' && item.actor_id
        ? (row.notification_type === 'new_follower' && row.actor_id === item.actor_id ? { ...row, read_at: readAt } : row)
        : (row.id === item.id ? { ...row, read_at: readAt } : row)
    ));
    onUnreadCountChange?.(Math.max(0, rows.filter(row => !row.read_at && !(item.notification_type === 'new_follower' && row.notification_type === 'new_follower' && row.actor_id === item.actor_id) && row.id !== item.id).length));
  };

  const markAllRead = async () => {
    const unreadIds = rows.filter(item => !item.read_at).map(item => item.id);
    if (!unreadIds.length || busyId) return;
    setBusyId('all');
    const readAt = new Date().toISOString();
    const [notificationsResult, messagesResult] = await Promise.all([
      supabase.from('user_notifications').update({ read_at: readAt }).eq('recipient_id', userId).is('read_at', null),
      supabase.from('direct_messages').update({ read_at: readAt }).eq('recipient_id', userId).is('read_at', null),
    ]);
    setBusyId(null);
    if (notificationsResult.error || messagesResult.error) {
      setError('تعذر تحديد كل الإشعارات والرسائل كمقروءة.');
      return;
    }
    setRows(current => current.map(row => ({ ...row, read_at: row.read_at || readAt })));
    onUnreadCountChange?.(0);
  };

  const deleteNotification = item => {
    if (!['user_notifications', 'direct_messages'].includes(item.source) || busyId) return;
    Alert.alert(
      'حذف الإشعار',
      'هل تريد حذف هذا الإشعار من قائمتك؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            setBusyId(item.id);
            const deleteResult = item.source === 'direct_messages'
              ? await supabase.from('notification_dismissals').upsert(
                  { user_id: userId, message_id: item.sourceId || item.id },
                  { onConflict: 'user_id,message_id', ignoreDuplicates: true }
                )
              : await supabase.from('user_notifications')
                  .delete()
                  .eq('id', item.id)
                  .eq('recipient_id', userId);
            const deleteError = deleteResult.error;
            setBusyId(null);
            if (deleteError) {
              setError('تعذر حذف الإشعار. حاول مرة أخرى.');
              return;
            }
            setRows(current => {
              const nextRows = current.filter(row => row.id !== item.id);
              onUnreadCountChange?.(nextRows.filter(row => !row.read_at).length);
              return nextRows;
            });
          },
        },
      ]
    );
  };

  const unreadCount = rows.filter(item => !item.read_at).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#30243F' }}>
        <TouchableOpacity onPress={onBack} style={{ padding: 8 }}>
          <Text style={{ color: COLORS.pink, fontWeight: '900', fontSize: 15 }}>رجوع ←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Text style={{ color: COLORS.white, fontSize: 21, fontWeight: '900' }}>الإشعارات 🔔</Text>
          <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 3 }}>{unreadCount ? unreadCount + ' إشعارات غير مقروءة' : 'كل إشعاراتك محدثة'}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
        {[
          { key: 'all', label: 'الكل' },
          { key: 'unread', label: 'غير المقروءة' },
        ].map(option => (
          <TouchableOpacity key={option.key} onPress={() => setFilter(option.key)}
            style={{ paddingVertical: 9, paddingHorizontal: 17, borderRadius: 20, backgroundColor: filter === option.key ? COLORS.purple : COLORS.card2, borderWidth: 1, borderColor: filter === option.key ? COLORS.purple : '#49365F' }}>
            <Text style={{ color: COLORS.white, fontSize: 13, fontWeight: '800' }}>{option.label}</Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1 }} />
        <TouchableOpacity disabled={!unreadCount || !!busyId} onPress={markAllRead} style={{ padding: 7, opacity: unreadCount && !busyId ? 1 : 0.45 }}>
          <Text style={{ color: COLORS.gold, fontSize: 12, fontWeight: '800' }}>قراءة الكل</Text>
        </TouchableOpacity>
      </View>

      {error ? <TouchableOpacity onPress={() => loadNotifications()} style={{ marginHorizontal: 16, padding: 12, borderRadius: 12, backgroundColor: '#3A1D2B' }}>
        <Text style={{ color: '#FFD5E2', textAlign: 'right' }}>{error} • اضغط لإعادة المحاولة</Text>
      </TouchableOpacity> : null}

      {loading ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={COLORS.purple} size="large" /></View> : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, flexGrow: 1 }}>
          {visibleRows.length ? visibleRows.map(item => {
            const presentation = notificationPresentation(item);
            const title = cleanText(item.title) || presentation.label;
            const body = cleanText(item.body);
            const date = item.created_at ? new Date(item.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) : '';
            return (
              <TouchableOpacity key={item.id} activeOpacity={0.85} onPress={() => {
                markRead(item);
                if (['live_started', 'pk_started'].includes(item.notification_type)) {
                  onOpenLive?.(item.data || {});
                }
              }}
                style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', padding: 14, marginBottom: 10, borderRadius: 16, backgroundColor: item.read_at ? COLORS.card : '#251B35', borderWidth: 1, borderColor: item.read_at ? '#30243F' : '#7650A8' }}>
                <View style={{ width: 43, height: 43, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#35264A', marginLeft: 11 }}>
                  <Text style={{ fontSize: 22 }}>{presentation.icon}</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 7 }}>
                    <Text style={{ color: presentation.color, fontSize: 13, fontWeight: '900' }}>{presentation.label}</Text>
                    {!item.read_at ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.pink }} /> : null}
                  </View>
                  <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '800', textAlign: 'right', marginTop: 5 }}>{title}</Text>
                  {!!body && <Text style={{ color: '#DED5E8', fontSize: 13, lineHeight: 21, textAlign: 'right', marginTop: 4 }}>{body}</Text>}
                  <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 8 }}>{date}</Text>
                  {['user_notifications', 'direct_messages'].includes(item.source) ? (
                    <TouchableOpacity
                      disabled={!!busyId}
                      onPress={() => deleteNotification(item)}
                      style={{ marginTop: 10, paddingVertical: 7, paddingHorizontal: 13, borderRadius: 10, backgroundColor: '#3A1D2B', opacity: busyId === item.id ? 0.5 : 1 }}
                    >
                      <Text style={{ color: '#FF9DBB', fontSize: 12, fontWeight: '900' }}>{busyId === item.id ? 'جارٍ الحذف…' : 'حذف الإشعار 🗑️'}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }) : (
            <View style={{ flex: 1, minHeight: 230, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 42 }}>🔔</Text>
              <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '900', marginTop: 12 }}>لا توجد إشعارات هنا</Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 6 }}>ستظهر هنا الهدايا والمتابعون وأي تنبيهات جديدة.</Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
