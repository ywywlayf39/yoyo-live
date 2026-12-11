import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Alert,
  Modal,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AudioSession,
  LiveKitRoom,
  VideoTrack,
  isTrackReference,
  useTracks,
  useLocalParticipant,
} from '@livekit/react-native';
import { Track } from 'livekit-client';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { supabase } from './supabase';
import LiveGiftPanel from './LiveGiftPanel';
import LiveBattlePanel from './LiveBattlePanel';
import LiveMusicLibrary from './LiveMusicLibrary';
import LiveMusicSync from './LiveMusicSync';
import LiveRoomChat from './LiveRoomChat';
import LiveBattleStage from './LiveBattleStage';
import ProfileFrame from './ProfileFrame';
import TitleBadge from './TitleBadge';
import LiveSpeakerPanel from './LiveSpeakerPanel';

function formatBroadcastDuration(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((value) => String(value).padStart(2, '0')).join(':');
}

function RoomContent({ isHost, isCall, callType, hostName, onLeave, error, userId, receiverId, roomName, broadcastDuration, isStandby, onStandbyChange, onOpenPackages, viewerPresenceReady, viewerCount = 0 }) {
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const [micBusy, setMicBusy] = useState(false);
  const [pkActive, setPkActive] = useState(false);
  const [roomStandby, setRoomStandby] = useState(false);
  const [hostAvatar, setHostAvatar] = useState(null);
  const [hostFrameCode, setHostFrameCode] = useState(null);
  const [hostTitle, setHostTitle] = useState(null);
  const [toolsVisible, setToolsVisible] = useState(false);
  const [infoPanelVisible, setInfoPanelVisible] = useState(false);
  const [pkPanelVisible, setPkPanelVisible] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [cleanView, setCleanView] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const likedUsersRef = useRef(new Set());
  const [giftPointsCount, setGiftPointsCount] = useState(0);
  const giftEventRealtimeRef = useRef(new Map());
  const giftEventFetchedRef = useRef(new Set());
  const [quickGiftSignal, setQuickGiftSignal] = useState(0);
  const [tapReactions, setTapReactions] = useState([]);
  const tapReactionIdRef = useRef(0);
  const tapReactionChannelRef = useRef(null);
  const tapStageSizeRef = useRef({ width: 1, height: 1 });
  const likeChannelRef = useRef(null);
  const lastLikeTapAtRef = useRef(0);
  const [selectedVideoFilter, setSelectedVideoFilter] = useState('none');
  const [reportDialogVisible, setReportDialogVisible] = useState(false);
  const [entryAnnouncement, setEntryAnnouncement] = useState(null);
  const entryTimeoutRef = useRef(null);
  const entryPulse = useRef(new Animated.Value(0)).current;
  const vipEntryScale = entryPulse.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] });
  const showStandby = isHost ? isStandby : roomStandby;

  useEffect(() => {
    if (!roomName || isCall) return undefined;
    likedUsersRef.current = new Set();
    setLikesCount(0);
    setIsLiked(false);
    const channel = supabase.channel('live-room-likes-' + roomName, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'like' }, ({ payload }) => {
        const senderId = payload?.userId ? String(payload.userId) : '';
        if (!senderId) return;
        likedUsersRef.current.add(senderId);
        setLikesCount(likedUsersRef.current.size);
      })
      .on('broadcast', { event: 'unlike' }, ({ payload }) => {
        const senderId = payload?.userId ? String(payload.userId) : '';
        if (!senderId) return;
        likedUsersRef.current.delete(senderId);
        setLikesCount(likedUsersRef.current.size);
      })
      .subscribe();
    likeChannelRef.current = channel;
    return () => { likeChannelRef.current = null; supabase.removeChannel(channel); };
  }, [roomName, isCall]);

  useEffect(() => {
    if (!roomName || isCall || !userId) return undefined;
    let active = true;
    giftEventRealtimeRef.current = new Map();
    giftEventFetchedRef.current = new Set();
    setGiftPointsCount(0);

    const channel = supabase.channel('live-gift-points-' + roomName)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'live_gift_events',
        filter: 'room_name=eq.' + roomName,
      }, ({ new: row }) => {
        if (!active || !row?.id) return;
        const eventId = String(row.id);
        if (giftEventFetchedRef.current.has(eventId) || giftEventRealtimeRef.current.has(eventId)) return;
        const points = Math.max(0, Number(row.host_points || 0));
        giftEventRealtimeRef.current.set(eventId, points);
        setGiftPointsCount((current) => current + points);
      })
      .subscribe();

    const loadRoomGiftPoints = async () => {
      const { data, error: pointsError } = await supabase
        .from('live_gift_events')
        .select('id,host_points')
        .eq('room_name', roomName);
      if (!active) return;
      if (pointsError) {
        console.warn('YOYO live gift points load failed:', pointsError.message);
        return;
      }
      const rows = data || [];
      const fetchedIds = new Set(rows.map((row) => String(row.id)));
      let total = rows.reduce((sum, row) => sum + Math.max(0, Number(row.host_points || 0)), 0);
      giftEventRealtimeRef.current.forEach((points, eventId) => {
        if (!fetchedIds.has(eventId)) total += points;
      });
      giftEventFetchedRef.current = fetchedIds;
      setGiftPointsCount(total);
    };

    loadRoomGiftPoints();
    return () => {
      active = false;
      supabase.removeChannel(channel);
      giftEventRealtimeRef.current = new Map();
      giftEventFetchedRef.current = new Set();
    };
  }, [roomName, isCall, userId]);

  const showTapReaction = (x, y, remoteId) => {
    const id = remoteId || ++tapReactionIdRef.current;
    const progress = new Animated.Value(0);
    const reaction = { id, x: Math.max(0.04, Math.min(0.96, x)), y: Math.max(0.06, Math.min(0.94, y)), progress };
    setTapReactions((items) => [...items.slice(-11), reaction]);
    Animated.timing(progress, { toValue: 1, duration: 1050, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setTapReactions((items) => items.filter((item) => item.id !== id));
    });
  };

  const broadcastTapReaction = async (event) => {
    if (isCall || !roomName) return;
    const { locationX = 0, locationY = 0 } = event.nativeEvent || {};
    const { width, height } = tapStageSizeRef.current;
    const x = Math.max(0, Math.min(1, locationX / Math.max(1, width)));
    const y = Math.max(0, Math.min(1, locationY / Math.max(1, height)));
    showTapReaction(x, y);
    try {
      await tapReactionChannelRef.current?.send({
        type: 'broadcast',
        event: 'tap_reaction',
        payload: { x, y, at: Date.now(), sender: userId || null },
      });
    } catch (tapError) {
      console.warn('YOYO LIVE tap reaction broadcast failed:', tapError?.message || tapError);
    }
  };

  useEffect(() => {
    if (!roomName || isCall) return undefined;
    const channel = supabase.channel('live-room-tap-reactions-' + roomName, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'tap_reaction' }, ({ payload }) => {
        if (!payload || payload.sender === userId) return;
        showTapReaction(Number(payload.x) || 0.5, Number(payload.y) || 0.5, ++tapReactionIdRef.current);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') tapReactionChannelRef.current = channel;
      });
    return () => {
      tapReactionChannelRef.current = null;
      supabase.removeChannel(channel);
      setTapReactions([]);
    };
  }, [roomName, isCall, userId]);

  const sendLike = async () => {
    const now = Date.now();
    // Ignore only duplicate native press events; a deliberate second tap toggles the like off.
    if (now - lastLikeTapAtRef.current < 120) return;
    lastLikeTapAtRef.current = now;
    const senderId = userId ? String(userId) : '';
    if (!senderId) return;
    const nextLiked = !likedUsersRef.current.has(senderId);
    if (nextLiked) likedUsersRef.current.add(senderId);
    else likedUsersRef.current.delete(senderId);
    setIsLiked(nextLiked);
    setLikesCount(likedUsersRef.current.size);
    try {
      await likeChannelRef.current?.send({
        type: 'broadcast',
        event: nextLiked ? 'like' : 'unlike',
        payload: { at: now, userId: senderId },
      });
    } catch (likeError) {
      console.warn('YOYO LIVE like broadcast failed:', likeError?.message || likeError);
    }
  };

  useEffect(() => {
    if (isCall || !roomName) return undefined;
    let active = true;
    const seenEntryIds = new Set();
    const showEntry = (entry) => {
      if (!active || !entry) return;
      const eventId = String(entry.id || entry.created_at || entry.viewer_id || '');
      if (eventId && seenEntryIds.has(eventId)) return;
      if (eventId) seenEntryIds.add(eventId);
      if (seenEntryIds.size > 40) seenEntryIds.clear();
      setEntryAnnouncement(entry);
      if (entryTimeoutRef.current) clearTimeout(entryTimeoutRef.current);
      entryTimeoutRef.current = setTimeout(() => {
        if (active) setEntryAnnouncement(null);
      }, 5200);
      if (entry.is_vip) {
        entryPulse.setValue(0);
        Animated.sequence([
          Animated.timing(entryPulse, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.timing(entryPulse, { toValue: 0, duration: 520, useNativeDriver: true }),
          Animated.timing(entryPulse, { toValue: 1, duration: 260, useNativeDriver: true }),
        ]).start();
      }
    };
    const channel = supabase
      .channel('live-entry-announcements-' + roomName)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'live_room_entry_events',
        filter: 'room_name=eq.' + roomName,
      }, (payload) => showEntry(payload.new))
      .subscribe();

    // The viewer heartbeat can complete before LiveKit finishes connecting and
    // this Realtime listener mounts. Recover this member's own fresh entry.
    if (userId) {
      const recentSince = new Date(Date.now() - 120000).toISOString();
      supabase.from('live_room_entry_events')
        .select('id,room_name,viewer_id,display_name,avatar_url,is_vip,entry_effect,created_at')
        .eq('room_name', roomName)
        .eq('viewer_id', userId)
        .gte('created_at', recentSince)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data, error: lookupError }) => {
          if (active && !lookupError && data) showEntry(data);
          if (lookupError) console.warn('YOYO LIVE own entry recovery failed:', lookupError.message);
        });
    }

    return () => {
      active = false;
      if (entryTimeoutRef.current) clearTimeout(entryTimeoutRef.current);
      entryPulse.stopAnimation();
      supabase.removeChannel(channel);
    };
  }, [roomName, isCall, userId, entryPulse]);

  useEffect(() => {
    if (isCall || !roomName) return undefined;
    let active = true;
    const loadRoomHost = async () => {
      const { data: room } = await supabase.from('live_rooms')
        .select('is_standby,host_id').eq('room_name', roomName).eq('status', 'live').maybeSingle();
      if (!active || !room) return;
      setRoomStandby(room.is_standby === true);
      if (isHost) onStandbyChange?.(room.is_standby === true);
      if (room.host_id) {
        const { data: profile } = await supabase.from('member_public_profiles')
          .select('avatar_url,selected_frame_code,selected_title').eq('id', room.host_id).maybeSingle();
        if (active && profile) {
          setHostAvatar(profile.avatar_url || null);
          setHostFrameCode(profile.selected_frame_code || null);
          setHostTitle(profile.selected_title || null);
        }
      }
    };
    loadRoomHost();
    const channel = supabase.channel('live-standby-' + roomName)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_rooms', filter: 'room_name=eq.' + roomName },
        (payload) => setRoomStandby(payload.new?.is_standby === true))
      .subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, [roomName, isCall, isHost, onStandbyChange]);
  const videoTracks = tracks.filter(isTrackReference);

  // PK only changes the stage layout. Never force the microphone on when PK
  // becomes active: the host must be able to mute/unmute without changing either
  // LiveKit room connection or interrupting the opponent's receive-only room.
  useEffect(() => {
    if (!pkActive || !isHost || isCall) return;
    setToolsVisible(false);
    setFiltersVisible(false);
  }, [pkActive, isHost, isCall]);

  useEffect(() => {
    if (!isHost || isCall) return;
    const publication = localParticipant?.getTrackPublication?.(Track.Source.Camera);
    const mediaTrack = publication?.track?.mediaStreamTrack;
    if (!mediaTrack || typeof mediaTrack._setVideoEffects !== 'function') return;
    try {
      if (selectedVideoFilter === 'none') mediaTrack._setVideoEffects([]);
      else mediaTrack._setVideoEffect('yoyo_' + selectedVideoFilter);
    } catch (filterError) {
      console.warn('YOYO LIVE camera filter failed:', filterError?.message || filterError);
      Alert.alert('تعذر تطبيق الفلتر', 'حاول مرة أخرى بعد إعادة تشغيل البث.');
    }
  }, [isHost, isCall, localParticipant, selectedVideoFilter, tracks.length]);


  const reportLiveRoom = () => {
    if (!userId || isHost || isCall) return;
    setReportDialogVisible(true);
  };

  const submitLiveReport = async (reason) => {
    try {
      if (!userId || !roomName) {
        Alert.alert('تعذر إرسال البلاغ', 'سجّل الدخول وحاول مرة أخرى من داخل البث.');
        return;
      }
      const { data, error: reportError } = await supabase.rpc('submit_live_room_report', {
        p_room_name: roomName,
        p_reason: reason,
      });
      if (reportError) throw reportError;
      if (!data?.report_id) {
        throw new Error('لم يؤكد الخادم حفظ البلاغ. حاول مرة أخرى.');
      }
      Alert.alert(
        data.already_reported ? 'البلاغ مُسجّل بالفعل' : 'تم استلام البلاغ',
        data.already_reported
          ? 'سبق إرسال بلاغ عن هذا البث، وهو موجود لدى الإدارة للمراجعة.'
          : 'تم إرسال البلاغ إلى إدارة YOYO LIVE للمراجعة.'
      );
    } catch (reportError) {
      console.error('YOYO live report submission failed:', reportError);
      Alert.alert('تعذر إرسال البلاغ', reportError?.message || 'تعذر الاتصال بالخادم. حاول مرة أخرى.');
    }
  };

  return (
    <View style={styles.room}>
      {!cleanView ? <View style={styles.roomHeader}>
        <View style={styles.headerLeft}>
          <View style={styles.livePill}><Text style={styles.livePillText}>LIVE</Text></View>
          {!isCall ? <View accessibilityRole="text" accessibilityLabel={`عدد المشاهدين ${Number(viewerCount || 0)}`} style={styles.headerViewerCount}><Text style={styles.headerViewerCountIcon}>👁</Text><Text style={styles.headerViewerCountText}>{Number(viewerCount || 0).toLocaleString('en-US')}</Text></View> : null}
        </View>
        <View style={styles.headerInfo}>
          <Text numberOfLines={1} style={styles.hostName}>{hostName || 'YOYO LIVE'}</Text>
          <TitleBadge compact code={hostTitle} />
          <Text style={styles.roomStatus}>{isCall ? (callType === 'audio' ? 'مكالمة صوتية' : 'مكالمة فيديو') : isHost ? 'أنت تبث الآن' : 'بث مباشر الآن'}</Text>
        </View>
      </View> : null}
      {!cleanView && !isCall ? (
        <>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={infoPanelVisible ? 'إغلاق معلومات البث' : 'معلومات البث'} style={styles.infoToggle} onPress={() => setInfoPanelVisible((visible) => !visible)} activeOpacity={0.86}>
            <Text style={styles.infoToggleIcon}>ⓘ</Text>
            <Text style={styles.infoToggleLabel}>معلومات</Text>
          </TouchableOpacity>
          {infoPanelVisible ? (
            <View style={styles.infoPanel}>
              <View style={styles.infoPanelHeader}>
                <Text style={styles.infoPanelTitle}>✦ معلومات البث</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="إغلاق معلومات البث" onPress={() => setInfoPanelVisible(false)} style={styles.infoPanelClose}><Text style={styles.infoPanelCloseText}>×</Text></TouchableOpacity>
              </View>
              <View style={styles.infoRow}><Text style={styles.infoValue}>{broadcastDuration || '--:--:--'}</Text><Text style={styles.infoLabel}>مدة البث</Text><Text style={styles.infoEmoji}>◷</Text></View>
              <View style={styles.infoRow}><Text style={styles.infoValue}>{Number(viewerCount || 0).toLocaleString('en-US')}</Text><Text style={styles.infoLabel}>المشاهدون</Text><Text style={styles.infoEmoji}>◉</Text></View>
              <View style={styles.infoRow}><Text style={styles.infoValue}>{Number(giftPointsCount || 0).toLocaleString('en-US')}</Text><Text style={styles.infoLabel}>نقاط الهدايا</Text><Text style={styles.infoEmoji}>🎁</Text></View>
              <View style={styles.infoRow}><Text style={styles.infoValue}>{Number(likesCount || 0).toLocaleString('en-US')}</Text><Text style={styles.infoLabel}>الإعجابات</Text><Text style={styles.infoEmoji}>♥</Text></View>
              <View style={styles.infoRow}><Text style={[styles.infoValue, !isMicrophoneEnabled && styles.infoMuted]}>{isMicrophoneEnabled ? 'مفتوح' : 'مكتوم'}</Text><Text style={styles.infoLabel}>الميكروفون</Text><Text style={styles.infoEmoji}>🎙</Text></View>
              <View style={styles.infoRow}><Text style={styles.infoValue}>{pkActive ? 'نشط' : 'غير نشط'}</Text><Text style={styles.infoLabel}>تحدي PK</Text><Text style={styles.infoEmoji}>⚔</Text></View>
              <TouchableOpacity accessibilityRole="button" onPress={() => { setInfoPanelVisible(false); setToolsVisible(true); }} style={styles.infoSettings}><Text style={styles.infoSettingsText}>⚙ إعدادات وأدوات البث</Text></TouchableOpacity>
            </View>
          ) : null}
        </>
      ) : null}
      {entryAnnouncement ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.entryBanner,
            entryAnnouncement.is_vip && styles.entryBannerVip,
            entryAnnouncement.is_vip ? { transform: [{ scale: vipEntryScale }] } : null,
          ]}
        >
          {entryAnnouncement.avatar_url ? (
            <Image source={{ uri: entryAnnouncement.avatar_url }} style={styles.entryAvatar} />
          ) : (
            <View style={styles.entryAvatarFallback}>
              <Text style={styles.entryAvatarEmoji}>{entryAnnouncement.is_vip ? '👑' : '👋'}</Text>
            </View>
          )}
          <View style={styles.entryTextWrap}>
            <Text numberOfLines={1} style={styles.entryTitle}>
              {entryAnnouncement.display_name || 'عضو YOYO'} دخل البث
            </Text>
            {entryAnnouncement.is_vip ? (
              <Text numberOfLines={1} style={styles.entryVipText}>
                👑 دخول VIP ملكي ✨ {entryAnnouncement.entry_effect ? '• تأثير مميز' : ''}
              </Text>
            ) : (
              <Text style={styles.entrySubtitle}>أهلاً بيك في YOYO LIVE</Text>
            )}
          </View>
          {entryAnnouncement.is_vip ? <Text style={styles.entryCrown}>👑</Text> : null}
        </Animated.View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!cleanView && isHost && !isCall && toolsVisible ? (
        <View style={styles.hostControls}>
          <TouchableOpacity
            style={[styles.standbyButton, showStandby && styles.standbyButtonActive]}
            onPress={async () => {
              const next = !showStandby;
              const { error: standbyError } = await supabase.rpc('yoyo_set_live_standby', {
                p_room_name: roomName, p_enabled: next,
              });
              if (standbyError) {
                Alert.alert('تعذر تغيير وضع البث', standbyError.message || 'حاول مرة أخرى.');
                return;
              }
              onStandbyChange?.(next);
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.standbyButtonText}>{showStandby ? '▶ الكاميرا' : '⏸ انتظار'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={micBusy}
            style={[styles.micButton, !isMicrophoneEnabled && styles.micButtonMuted, micBusy && { opacity: 0.6 }]}
            onPress={async () => {
              if (micBusy) return;
              setMicBusy(true);
              try {
                await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
              } catch (micError) {
                Alert.alert('تعذر تغيير الميكروفون', micError?.message || 'تأكد من صلاحية الميكروفون ثم حاول مرة أخرى.');
              } finally {
                setMicBusy(false);
              }
            }}
            activeOpacity={0.85}
          >
            <View style={styles.micButtonContent}><Text style={styles.micIcon}>{micBusy ? '…' : isMicrophoneEnabled ? '🎙️' : '🔇'}</Text><Text style={styles.micLabel}>{micBusy ? 'انتظر' : isMicrophoneEnabled ? 'الميكروفون مفتوح' : 'الميكروفون مكتوم'}</Text></View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.filterMenuButton}
            onPress={() => { setToolsVisible(false); setFiltersVisible(true); }}
            activeOpacity={0.85}
          >
            <Text style={styles.standbyButtonText}>✨ الفلاتر</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pkToolsButton}
            onPress={() => { setToolsVisible(false); setFiltersVisible(false); setPkPanelVisible(true); }}
            activeOpacity={0.85}
          >
            <Text style={styles.standbyButtonText}>👑 PK</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <LiveBattleStage
        roomName={roomName}
        userId={userId}
        isCall={isCall}
        isStandby={showStandby}
        hostName={hostName}
        hostAvatar={hostAvatar}
        hostFrameCode={hostFrameCode}
        hostTitle={hostTitle}
        videoTracks={videoTracks}
        onBattleActiveChange={setPkActive}
      />
      {!isCall ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="اضغط على شاشة البث لإرسال تفاعل مجاني"
          onPressIn={broadcastTapReaction}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            tapStageSizeRef.current = { width, height };
          }}
          style={styles.tapReactionTouchLayer}
        >
          {tapReactions.map((reaction) => (
            <Animated.View
              key={reaction.id}
              pointerEvents="none"
              style={[
                styles.tapReaction,
                { left: `${reaction.x * 100}%`, top: `${reaction.y * 100}%`,
                  opacity: reaction.progress.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    { translateY: reaction.progress.interpolate({ inputRange: [0, 1], outputRange: [0, -82] }) },
                    { scale: reaction.progress.interpolate({ inputRange: [0, 0.18, 0.55, 1], outputRange: [0.35, 1.18, 1, 0.78] }) },
                  ] },
              ]}
            >
              <Text style={styles.tapReactionEmoji}>💖</Text>
              <Text style={styles.tapReactionSparkle}>✨</Text>
            </Animated.View>
          ))}
        </Pressable>
      ) : null}

      {!cleanView && !isCall ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isLiked ? "إلغاء الإعجاب" : "إعجاب بالبث"}
          style={styles.liveLikeButton}
          onPress={sendLike}
          activeOpacity={0.78}
        >
          <Text style={[styles.liveLikeIcon, isLiked && styles.liveLikeIconActive]}>♥</Text>
          <Text style={styles.liveLikeCount}>{Number(likesCount || 0).toLocaleString('en-US')}</Text>
        </TouchableOpacity>
      ) : null}

      {!cleanView && toolsVisible ? (
      <ScrollView
        style={styles.overlayPanelsScroll}
        contentContainerStyle={styles.overlayPanelsContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="مغادرة البث"
          style={styles.leaveButton}
          onPress={() => onLeave?.()}
          activeOpacity={0.85}
        >
          <Text style={styles.leaveButtonText}>مغادرة البث</Text>
        </TouchableOpacity>
        {!isCall && isHost && userId ? <LiveMusicLibrary roomName={roomName} userId={userId} /> : null}
        {!isCall && userId ? <LiveSpeakerPanel roomName={roomName} userId={userId} isHost={isHost} localParticipant={localParticipant} /> : null}
        

        {!isCall && !isHost && userId ? (
          <TouchableOpacity style={styles.reportButton} onPress={reportLiveRoom} activeOpacity={0.85}>
            <Text style={styles.reportButtonText}>🚩 إبلاغ عن البث</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
      ) : null}


      <View pointerEvents="auto" style={styles.pkPanelOverlay}>
        {!isCall && userId ? <LiveBattlePanel userId={userId} roomName={roomName} isHost={isHost} visible={pkPanelVisible} broadcastDuration={broadcastDuration} onFinish={() => setPkPanelVisible(false)} /> : null}
      </View>

      {!cleanView && isHost && !isCall && filtersVisible ? (
        <View style={styles.filterPanel}>
          <View style={styles.filterPanelHeader}>
            <Text style={styles.filterPanelTitle}>اختار فلتر البث</Text>
            <TouchableOpacity onPress={() => setFiltersVisible(false)} style={styles.filterPanelClose}>
              <Text style={styles.filterPanelCloseText}>إغلاق ✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChoices}>
            {[
              { id: 'none', label: 'بدون', emoji: '🚫' },
              { id: 'warm', label: 'دافئ', emoji: '🌅' },
              { id: 'cool', label: 'بارد', emoji: '❄️' },
              { id: 'mono', label: 'أبيض وأسود', emoji: '⚫' },
              { id: 'vintage', label: 'كلاسيك', emoji: '📷' },
              { id: 'vivid', label: 'ألوان زاهية', emoji: '🌈' },
              { id: 'bright', label: 'إضاءة', emoji: '☀️' },
            ].map((item) => (
              <TouchableOpacity key={item.id} style={[styles.filterChoice, selectedVideoFilter === item.id && styles.filterChoiceActive]} onPress={() => setSelectedVideoFilter(item.id)} activeOpacity={0.8}>
                <Text style={styles.filterChoiceEmoji}>{item.emoji}</Text>
                <Text style={styles.filterChoiceLabel}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={styles.filterHint}>الفلاتر تُطبّق على فيديو البث الذي يشاهده الجمهور.</Text>
        </View>
      ) : null}

      {!cleanView ? <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={toolsVisible ? 'إخفاء أدوات البث' : 'إظهار أدوات البث'}
        style={styles.toolsToggle}
        onPress={() => { setInfoPanelVisible(false); setFiltersVisible(false); setToolsVisible((visible) => !visible); }}
        activeOpacity={0.85}
      >
        <Text style={styles.toolsToggleText}>{toolsVisible ? '‹' : '›'}</Text>
      </TouchableOpacity> : null}

      <TouchableOpacity accessibilityRole="button" accessibilityLabel={cleanView ? 'إظهار أزرار البث' : 'إخفاء أزرار البث'} style={styles.cleanViewToggle} onPress={() => { setCleanView((value) => !value); setInfoPanelVisible(false); setToolsVisible(false); setPkPanelVisible(false); setFiltersVisible(false); }} activeOpacity={0.85}>
        <Text style={styles.cleanViewToggleText}>{cleanView ? '▣' : '⛶'}</Text>
      </TouchableOpacity>

      {/* The leave action is inside the tools menu; keep the PK/tools toggle as the only side arrow. */}


      
      {!isCall && userId && (isHost || viewerPresenceReady) ? <LiveMusicSync roomName={roomName} userId={userId} isHost={isHost} /> : null}
      {!cleanView && !isCall && userId ? <LiveRoomChat roomName={roomName} userId={userId} isHost={isHost} onQuickGift={() => setQuickGiftSignal((value) => value + 1)} /> : null}
      {!cleanView && !isCall && userId ? <LiveGiftPanel userId={userId} receiverId={receiverId} isHost={isHost} roomName={roomName} onOpenPackages={onOpenPackages} openGiftSignal={quickGiftSignal} /> : null}

      <Modal visible={reportDialogVisible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setReportDialogVisible(false)}>
        <View style={styles.reportModalOverlay}>
          <View style={styles.reportModalCard}>
            <Text style={styles.reportModalTitle}>الإبلاغ عن البث</Text>
            <Text style={styles.reportModalHint}>اختار سبب الإبلاغ. لن يتم إرسال البلاغ إلا بعد اختيار السبب.</Text>
            {['محتوى غير لائق', 'إساءة أو تحرش أثناء البث', 'احتيال أو انتحال شخصية'].map((reason) => (
              <TouchableOpacity key={reason} style={styles.reportReasonButton} onPress={() => { setReportDialogVisible(false); submitLiveReport(reason); }} activeOpacity={0.85}>
                <Text style={styles.reportReasonText}>{reason}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.reportCancelButton} onPress={() => setReportDialogVisible(false)} activeOpacity={0.85}>
              <Text style={styles.reportCancelText}>إلغاء البلاغ والرجوع</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

export default function LiveRoomScreen({ roomName, isHost, isCall = false, callType = 'video', hostName, onClose, userId, receiverId, onOpenPackages }) {
  // Keep the display awake for the entire live room / call; release it on exit.
  useKeepAwake();
  const [connection, setConnection] = useState(null);
  const [error, setError] = useState('');
  const [broadcastStartedAt, setBroadcastStartedAt] = useState(null);
  const [clockNow, setClockNow] = useState(Date.now());
  const [isStandby, setIsStandby] = useState(false);
  const [viewerPresenceReady, setViewerPresenceReady] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const roomDisconnectedRef = useRef(false);
  const roomDisconnectWaitersRef = useRef([]);

  const markRoomDisconnected = () => {
    roomDisconnectedRef.current = true;
    const waiters = roomDisconnectWaitersRef.current.splice(0);
    waiters.forEach((finish) => finish());
  };

  const waitForRoomDisconnect = () => new Promise((resolve) => {
    if (roomDisconnectedRef.current) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      roomDisconnectWaitersRef.current = roomDisconnectWaitersRef.current.filter((item) => item !== finish);
      resolve();
    };
    const timeout = setTimeout(finish, 2500);
    roomDisconnectWaitersRef.current.push(finish);
  });

  useEffect(() => {
    roomDisconnectedRef.current = false;
    return () => {
      const waiters = roomDisconnectWaitersRef.current.splice(0);
      waiters.forEach((finish) => finish());
    };
  }, [roomName]);

  useEffect(() => {
    if (isCall || !isHost || !roomName || !userId) return undefined;
    let active = true;
    let hostEntryAnnounced = false;
    const sendHeartbeat = async () => {
      const { data, error: heartbeatError } = await supabase.rpc('yoyo_touch_live_room', {
        p_room_name: roomName,
      });
      if (heartbeatError && active) {
        console.warn('YOYO LIVE host heartbeat failed:', heartbeatError.message);
      } else if (data !== true && active) {
        console.warn('YOYO LIVE host heartbeat did not match an active room.');
      } else if (data === true && active && !hostEntryAnnounced) {
        const { error: entryError } = await supabase.rpc('yoyo_live_host_entry_announcement', {
          p_room_name: roomName,
        });
        if (!entryError) hostEntryAnnounced = true;
        else console.warn('YOYO LIVE host entry announcement failed:', entryError.message);
      }
    };
    sendHeartbeat();
    const timer = setInterval(sendHeartbeat, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [roomName, userId, isHost, isCall]);

  useEffect(() => {
    if (isCall || !roomName || !userId) {
      setViewerPresenceReady(true);
      return undefined;
    }
    // The same heartbeat returns the current audience count to hosts and viewers.
    setViewerPresenceReady(true);
    let active = true;
    const sendViewerHeartbeat = async () => {
      const { data: audience, error: heartbeatError } = await supabase.rpc('yoyo_live_viewer_heartbeat', {
        p_room_name: roomName,
      });
      if (!active) return;
      if (heartbeatError) {
        console.warn('YOYO LIVE viewer heartbeat failed:', heartbeatError.message);
        setViewerPresenceReady(false);
        return;
      }
      setViewerCount(Math.max(0, Number(audience || 0)));
      setViewerPresenceReady(true);
    };
    sendViewerHeartbeat();
    const timer = setInterval(sendViewerHeartbeat, 15000);
    return () => {
      active = false;
      clearInterval(timer);
      // Best-effort immediate leave; the 45-second heartbeat expiry is the
      // fallback when Android kills the app or the network disappears.
      supabase.rpc('yoyo_live_viewer_leave', { p_room_name: roomName }).then(() => {});
    };
  }, [roomName, userId, isHost, isCall]);


  useEffect(() => {
    if (isCall || !roomName) return undefined;
    let active = true;
    let lookupInFlight = false;
    let attempts = 0;
    const retryTimers = [];
    const applyServerStart = (row) => {
      if (!active || !row) return false;
      const rawStart = row.started_at || row.created_at;
      if (!rawStart) return false;
      const parsedStart = new Date(rawStart).getTime();
      if (!Number.isFinite(parsedStart)) return false;
      setBroadcastStartedAt(parsedStart);
      return true;
    };
    const loadBroadcastStart = async () => {
      if (!active || lookupInFlight || Number.isFinite(broadcastStartedAt) || attempts >= 3) return;
      lookupInFlight = true;
      attempts += 1;
      try {
        const { data, error: startError } = await supabase
          .from('live_rooms')
          .select('started_at,created_at')
          .eq('room_name', roomName)
          .eq('status', 'live')
          .maybeSingle();
        if (!active) return;
        if (startError) {
          console.warn('YOYO LIVE server broadcast start lookup failed:', startError.message);
        } else if (applyServerStart(data)) {
          return;
        }
      } catch (reason) {
        if (active) console.warn('YOYO LIVE server broadcast start lookup failed:', reason?.message || reason);
      } finally {
        lookupInFlight = false;
      }
      if (active && attempts < 3 && !Number.isFinite(broadcastStartedAt)) {
        const delay = attempts === 1 ? 1000 : 1500;
        retryTimers.push(setTimeout(loadBroadcastStart, delay));
      }
    };
    // Three bounded lookups (immediate, +1s, +2.5s), then rely on Realtime.
    loadBroadcastStart();
    const clock = setInterval(() => setClockNow(Date.now()), 1000);
    const channel = supabase.channel('live-duration-' + roomName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_rooms', filter: 'room_name=eq.' + roomName },
        (payload) => applyServerStart(payload.new))
      .subscribe();
    return () => {
      active = false;
      retryTimers.forEach(clearTimeout);
      clearInterval(clock);
      supabase.removeChannel(channel);
    };
  }, [roomName, isCall, broadcastStartedAt]);

  const broadcastDuration = Number.isFinite(broadcastStartedAt)
    ? formatBroadcastDuration((clockNow - broadcastStartedAt) / 1000)
    : '--:--:--';

  useEffect(() => {
    let active = true;
    AudioSession.startAudioSession().catch((reason) => {
      console.warn('YOYO LIVE audio session:', reason);
    });

    const getToken = async () => {
      setError('');
      const { data, error: invokeError } = await supabase.functions.invoke('livekit-token', {
        body: { roomName },
      });

      if (invokeError) throw invokeError;
      if (!data?.token || !data?.serverUrl) {
        throw new Error(data?.error || 'تعذر الحصول على تصريح دخول البث.');
      }

      if (active) setConnection({ token: data.token, serverUrl: data.serverUrl, isCall: !!data.isCall, callType: data.callType || callType });
    };

    getToken().catch((reason) => {
      if (active) setError(reason?.message || 'تعذر الاتصال بخدمة البث.');
    });

    return () => {
      active = false;
      AudioSession.stopAudioSession().catch(() => {});
    };
  }, [roomName]);


  useEffect(() => {
    if (!isCall) return;
    const channel = supabase
      .channel('call-status-' + roomName)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'live_calls',
        filter: 'room_name=eq.' + roomName,
      }, (payload) => {
        if (payload.new?.status === 'rejected') {
          Alert.alert('لم يتم قبول المكالمة', 'يمكنك المحاولة مرة أخرى لاحقًا.');
          onClose?.();
        } else if (payload.new?.status === 'ended') {
          onClose?.();
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomName, isCall]);

  const leaveRoom = async () => {
    if (isLeaving) return;
    setIsLeaving(true);

    // Stop room-scoped features while the live room is still valid.
    // Cleanup failures are isolated so they cannot prevent ending the broadcast.
    if (isHost && !isCall) {
      await Promise.allSettled([
        (async () => {
          const { data: sharedMusic, error: lookupError } = await supabase
            .from('live_room_music')
            .select('storage_path')
            .eq('room_name', roomName)
            .maybeSingle();
          if (lookupError) throw lookupError;
          const { error: stopError } = await supabase.rpc('yoyo_live_music_control', {
            p_room_name: roomName,
            p_action: 'stop',
          });
          if (stopError) throw stopError;
          if (sharedMusic?.storage_path) {
            const { error: removeError } = await supabase.storage
              .from('live-music')
              .remove([sharedMusic.storage_path]);
            if (removeError) throw removeError;
          }
        })(),
        (async () => {
          const { error: battleError } = await supabase.rpc(
            'yoyo_battle_interrupt_for_host',
            { p_room_name: roomName },
          );
          if (battleError) throw battleError;
        })(),
      ]);
    }

    let endFailure = null;
    if (isHost || isCall) {
      try {
        const { data, error: endError } = await supabase.functions.invoke(
          'livekit-token',
          { body: { roomName, action: 'end' } },
        );
        if (endError || data?.ended !== true) {
          endFailure = endError?.message || data?.error || 'لم نتأكد من إغلاق البث على الخادم.';
        }
      } catch (reason) {
        endFailure = reason?.message || 'حصل خطأ أثناء إغلاق البث على الخادم.';
      }
    }

    // Do not unmount LiveKit or return home when the server could not confirm
    // the shutdown. Keep the room visible and let the host retry safely.
    if (endFailure) {
      setIsLeaving(false);
      setError('تعذر تأكيد إنهاء البث: ' + endFailure);
      Alert.alert('تعذر تأكيد إنهاء البث', endFailure);
      return;
    }

    if (isHost || isCall) {
      // Wait for LiveKit's native disconnect callback before unmounting its
      // Android view, then allow the native renderer a short teardown grace.
      await waitForRoomDisconnect();
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    onClose?.();
  };

  const exitAfterConnectionError = async () => {
    if (isHost || isCall) {
      await leaveRoom();
      return;
    }
    onClose?.();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" hidden />
      {!connection ? (
        <View style={styles.loading}>
          {error ? (
            <>
              <Text style={styles.error}>{error}</Text>
              <TouchableOpacity style={styles.leaveButton} onPress={exitAfterConnectionError}>
                <Text style={styles.leaveButtonText}>رجوع</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <ActivityIndicator size="large" color="#F34E9B" />
              <Text style={styles.loadingText}>جارٍ تجهيز البث المباشر...</Text>
            </>
          )}
        </View>
      ) : (
        <LiveKitRoom
          serverUrl={connection.serverUrl}
          token={connection.token}
          connect={true}
          audio={connection.isCall || !!isHost}
          video={connection.isCall ? connection.callType === 'video' : !!isHost && !isStandby}
          options={{ adaptiveStream: false, dynacast: false, singlePeerConnection: false }}
          onDisconnected={() => { markRoomDisconnected(); if (!isLeaving) setError('انقطع اتصال غرفة البث. لم نغلق الشاشة تلقائيًا حتى تتمكن من رؤية الخطأ ومحاولة التشخيص.'); }}
          onError={(roomError) => setError(roomError?.message || 'فشل الاتصال بغرفة LiveKit. ابقَ في الشاشة لعرض التشخيص.')}
        >
          <RoomContent
            isHost={isHost}
            isCall={connection.isCall}
            callType={connection.callType}
            hostName={hostName}
            onLeave={leaveRoom}
            error={error}
            userId={userId}
            receiverId={receiverId}
            roomName={roomName}
            broadcastDuration={broadcastDuration}
            isStandby={isStandby}
            onStandbyChange={setIsStandby}
            onOpenPackages={onOpenPackages}
            viewerPresenceReady={viewerPresenceReady}
            viewerCount={viewerCount}
          />
        </LiveKitRoom>
      )}
      {isLeaving ? (
        <View style={styles.leavingOverlay}>
          <ActivityIndicator size="large" color="#F34E9B" />
          <Text style={styles.loadingText}>جارٍ إنهاء البث والعودة للرئيسية...</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0912' },
  room: { flex: 1, padding: 0, backgroundColor: '#05040A' },
  tapReactionTouchLayer: { ...StyleSheet.absoluteFillObject, zIndex: 8, elevation: 8, backgroundColor: 'transparent' },
  tapReaction: { position: 'absolute', width: 56, height: 66, marginLeft: -28, marginTop: -30, alignItems: 'center', justifyContent: 'center' },
  tapReactionEmoji: { fontSize: 42, textShadowColor: '#FF70C8', textShadowRadius: 14, includeFontPadding: false },
  tapReactionSparkle: { position: 'absolute', right: 0, top: 0, fontSize: 17 },

  roomHeader: { position: 'absolute', top: 10, left: 12, right: 12, zIndex: 160, elevation: 60, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingTop: 4 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, maxWidth: '42%', flexWrap: 'wrap' },
  headerViewerCount: { minWidth: 46, height: 38, borderRadius: 12, backgroundColor: 'rgba(20,14,30,0.96)', borderWidth: 1.5, borderColor: '#B99AFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7, flexDirection: 'row', gap: 4 },
  headerViewerCountIcon: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  headerViewerCountText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] },
  headerInfo: { flex: 1, flexShrink: 1, minWidth: 0, alignItems: 'flex-end', marginLeft: 7, paddingRight: 2, maxWidth: '56%' },
  hostName: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', textAlign: 'right', lineHeight: 21 },
  liveStatsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 3, maxWidth: '100%' },
  liveStatsText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', backgroundColor: 'rgba(15,11,25,0.78)', borderRadius: 9, paddingHorizontal: 7, paddingVertical: 3, overflow: 'hidden' },
  likeButton: { width: 28, height: 26, borderRadius: 9, backgroundColor: '#D9436B', alignItems: 'center', justifyContent: 'center' },
  likeButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  roomStatus: { color: '#F1E8F8', fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 17, textAlign: 'right' },
  entryBanner: { position: 'absolute', top: '24%', left: 12, right: 12, minHeight: 48, zIndex: 190, elevation: 85, flexDirection: 'row-reverse', alignItems: 'center', gap: 9, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 15, backgroundColor: 'rgba(23,18,34,0.96)', borderWidth: 1, borderColor: '#9B83B7' },
  entryBannerVip: { backgroundColor: 'rgba(48,34,12,0.97)', borderWidth: 2, borderColor: '#F5C451', shadowColor: '#F5C451', shadowOpacity: 0.65, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  entryAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#34263F' },
  entryAvatarFallback: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#34263F', alignItems: 'center', justifyContent: 'center' },
  entryAvatarEmoji: { fontSize: 18 },
  entryTextWrap: { flex: 1, alignItems: 'flex-end' },
  entryTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', textAlign: 'right' },
  entrySubtitle: { color: '#CFC3D8', fontSize: 10, marginTop: 2, textAlign: 'right' },
  entryVipText: { color: '#F5C451', fontSize: 11, fontWeight: '900', marginTop: 2, textAlign: 'right' },
  entryCrown: { fontSize: 20 },
  liveLikeButton: { position: 'absolute', left: '50%', right: undefined, bottom: 330, transform: [{ translateX: -23 }], zIndex: 140, elevation: 50, width: 46, height: 48, borderRadius: 15, borderWidth: 1, borderColor: '#FF9BCB', backgroundColor: 'rgba(39,17,39,0.94)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, shadowColor: '#F34E9B', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  liveLikeIcon: { color: '#FF5C9D', fontSize: 22, lineHeight: 25, fontWeight: '900' },
  liveLikeIconActive: { color: '#FFFFFF' },
  liveLikeCount: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', marginTop: 1 },
  infoToggle: { position: 'absolute', top: 66, right: 12, zIndex: 330, elevation: 80, minWidth: 76, height: 40, borderRadius: 14, borderWidth: 1, borderColor: '#B98AFF', backgroundColor: 'rgba(36,23,58,0.96)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, shadowColor: '#8655F5', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  infoToggleIcon: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  infoToggleLabel: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  infoPanel: { position: 'absolute', top: 112, right: 12, width: 238, maxWidth: '76%', zIndex: 325, elevation: 78, backgroundColor: 'rgba(17,12,31,0.97)', borderWidth: 1.2, borderColor: '#A66BFF', borderRadius: 18, padding: 12, shadowColor: '#8655F5', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  infoPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  infoPanelTitle: { color: '#F2D9FF', fontSize: 14, fontWeight: '900' },
  infoPanelClose: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#39264F', alignItems: 'center', justifyContent: 'center' },
  infoPanelCloseText: { color: '#FFFFFF', fontSize: 20, lineHeight: 22 },
  infoRow: { minHeight: 35, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: 'rgba(185,154,255,0.18)', gap: 6 },
  infoValue: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', minWidth: 48 },
  infoLabel: { color: '#C9B9E6', fontSize: 11, fontWeight: '700', flex: 1, textAlign: 'right' },
  infoEmoji: { color: '#E5C7FF', fontSize: 17, width: 24, textAlign: 'center' },
  infoMuted: { color: '#FF8CA7' },
  infoSettings: { marginTop: 10, minHeight: 38, borderRadius: 12, backgroundColor: '#39245A', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#8053B7' },
  infoSettingsText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  durationLabel: { color: '#F2DDFB', fontSize: 8, fontWeight: '800', marginBottom: 0 },
  durationText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'], letterSpacing: 0.2 },
  livePill: { backgroundColor: '#E53965', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  livePillText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 },
  videoStage: { ...StyleSheet.absoluteFillObject, top: 0, bottom: 0, backgroundColor: '#05040A', zIndex: 0, elevation: 0, overflow: 'hidden' },
  video: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', backgroundColor: '#05040A', borderRadius: 0 },
  overlayPanelsScroll: { position: 'absolute', top: '29%', left: 10, right: 10, bottom: '22%', zIndex: 35, elevation: 8 },
  filterPanel: { position: 'absolute', top: '22%', left: 14, right: 14, zIndex: 118, elevation: 36, backgroundColor: 'rgba(15,11,25,0.97)', borderWidth: 1, borderColor: '#8655F5', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 10 },
  filterPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
  filterPanelTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', textAlign: 'right' },
  filterPanelClose: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, backgroundColor: '#34263F' },
  filterPanelCloseText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  filterChoices: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  filterChoice: { minWidth: 76, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 12, backgroundColor: '#251D31', borderWidth: 1, borderColor: '#44364F', alignItems: 'center' },
  filterChoiceActive: { backgroundColor: '#493078', borderColor: '#8655F5' },
  filterChoiceEmoji: { fontSize: 21, marginBottom: 4 },
  filterChoiceLabel: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  filterHint: { color: '#BFB3C8', fontSize: 10, textAlign: 'center', marginTop: 8 },
  toolsToggle: { position: 'absolute', left: 12, right: undefined, top: '13%', bottom: undefined, zIndex: 110, elevation: 30, width: 34, height: 34, borderRadius: 13, borderWidth: 1.5, borderColor: '#B79AFF', backgroundColor: 'rgba(52,38,75,0.96)', alignItems: 'center', justifyContent: 'center' },
  pkToolsButton: { flex: 0.85, minWidth: 0, minHeight: 42, backgroundColor: '#59421D', borderWidth: 1, borderColor: '#F5C451', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  // Keep the PK card 20px higher and below the live controls/gift overlay.
  pkPanelOverlay: { position: 'absolute', top: 116, bottom: undefined, left: 12, right: 12, zIndex: 45, elevation: 18 },
  cleanViewToggle: { position: 'absolute', right: 12, left: undefined, top: '13%', zIndex: 320, elevation: 70, width: 34, height: 34, borderRadius: 13, borderWidth: 1.5, borderColor: '#FFFFFF', backgroundColor: 'rgba(35,30,48,0.96)', alignItems: 'center', justifyContent: 'center' },
  cleanViewToggleText: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  toolsToggleText: { color: '#FFFFFF', fontSize: 22, lineHeight: 25, fontWeight: '700' }, 
  overlayPanelsContent: { paddingBottom: 12, gap: 10 },
  hostControls: { position: 'absolute', top: '17%', left: 12, right: 12, zIndex: 55, elevation: 18, flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 0 },
  standbyButton: { flex: 1, minWidth: 0, minHeight: 42, backgroundColor: '#34263F', borderWidth: 1, borderColor: '#8A5578', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  micButton: { flex: 1, minWidth: 0, minHeight: 42, backgroundColor: '#245A48', borderWidth: 1, borderColor: '#3E9B78', borderRadius: 10, paddingVertical: 3, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  micButtonContent: { width: '100%', alignItems: 'center', justifyContent: 'center', gap: 0 },
  micIcon: { color: '#FFFFFF', fontSize: 15, lineHeight: 17, textAlign: 'center', includeFontPadding: false },
  micLabel: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', textAlign: 'center' },
  micButtonMuted: { backgroundColor: '#733347', borderColor: '#C45C78' },
  filterMenuButton: { flex: 0.85, minWidth: 0, minHeight: 42, backgroundColor: '#493078', borderWidth: 1, borderColor: '#8655F5', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  standbyButtonActive: { backgroundColor: '#245A48', borderColor: '#3E9B78' },
  standbyButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' },
  standbyView: { ...StyleSheet.absoluteFillObject, minHeight: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#191424', borderRadius: 16, padding: 20 },
  standbyAvatar: { width: 126, height: 126, borderRadius: 63, borderWidth: 3, borderColor: '#F5C451', marginBottom: 14 },
  standbyAvatarFallback: { width: 126, height: 126, borderRadius: 63, backgroundColor: '#34263F', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  standbyAvatarEmoji: { fontSize: 58 },
  standbyTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
  standbyText: { color: '#F5C451', fontSize: 15, fontWeight: 'bold', marginTop: 7 },
  standbySubtext: { color: '#AAA1B8', fontSize: 12, marginTop: 8 },
  waiting: { ...StyleSheet.absoluteFillObject, minHeight: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#191424', borderRadius: 16, padding: 20, gap: 8 },
  waitingAvatar: { width: 112, height: 112, borderRadius: 56, borderWidth: 2, borderColor: '#8655F5', backgroundColor: '#34263F', marginBottom: 5 },
  waitingAvatarFallback: { width: 112, height: 112, borderRadius: 56, borderWidth: 2, borderColor: '#8655F5', backgroundColor: '#34263F', alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  waitingTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', textAlign: 'center' },
  waitingEmoji: { fontSize: 44, marginBottom: 12 },
  waitingText: { color: '#FFFFFF', fontSize: 15, textAlign: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 18 },
  leavingOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 500, elevation: 500, backgroundColor: '#0B0912', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 18 },
  loadingText: { color: '#FFFFFF', fontSize: 15 },
  error: { color: '#FF9EAD', textAlign: 'center', marginVertical: 12, lineHeight: 22 },
  reportButton: { backgroundColor: '#34263F', borderWidth: 1, borderColor: '#8A5578', borderRadius: 12, padding: 12, alignItems: 'center', marginTop: 12 },
  reportButtonText: { color: '#F4C5D8', fontSize: 14, fontWeight: 'bold' },
  reportModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 28 },
  reportModalCard: { width: '100%', maxWidth: 420, backgroundColor: '#191424', borderWidth: 1, borderColor: '#8655F5', borderRadius: 20, padding: 18, elevation: 40 },
  reportModalTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', textAlign: 'right', marginBottom: 8 },
  reportModalHint: { color: '#C8BED2', fontSize: 13, lineHeight: 21, textAlign: 'right', marginBottom: 12 },
  reportReasonButton: { backgroundColor: '#2A2038', borderWidth: 1, borderColor: '#49345E', borderRadius: 12, paddingVertical: 13, paddingHorizontal: 12, marginTop: 8 },
  reportReasonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'right' },
  reportCancelButton: { backgroundColor: '#382536', borderWidth: 1, borderColor: '#B85A82', borderRadius: 12, paddingVertical: 13, paddingHorizontal: 12, marginTop: 14, alignItems: 'center' },
  reportCancelText: { color: '#FFD6E5', fontSize: 14, fontWeight: '900' },
  leaveButton: { minWidth: 92, minHeight: 36, backgroundColor: '#9D4158', borderWidth: 1, borderColor: '#D98A9E', borderRadius: 12, paddingVertical: 7, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  leaveButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
});
