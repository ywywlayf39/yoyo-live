import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { VideoTrack } from '@livekit/react-native';
import { Track } from 'livekit-client';
import PkOpponentRoom from './PkOpponentRoom';
import { supabase } from './supabase';
import ProfileFrame from './ProfileFrame';
import TitleBadge from './TitleBadge';

export default function LiveBattleStage({
  roomName,
  userId,
  isCall,
  isStandby,
  hostName,
  hostAvatar,
  hostFrameCode,
  hostTitle,
  videoTracks = [],
  onBattleActiveChange,
}) {
  const [battle, setBattle] = useState(null);
  const [opponentConnection, setOpponentConnection] = useState(null);
  const [opponentVideo, setOpponentVideo] = useState(null);
  const [opponentAvatar, setOpponentAvatar] = useState(null);
  const [connectionError, setConnectionError] = useState('');
  const retryTimer = useRef(null);
  const connectionAttemptsRef = useRef(0);
  const [retryKey, setRetryKey] = useState(0);
  const [retryExhausted, setRetryExhausted] = useState(false);

  const refresh = useCallback(async () => {
    if (!roomName || !userId || isCall) return;
    const { data, error } = await supabase.from('yoyo_battles')
      .select('id,host_a_id,host_b_id,room_a,room_b,host_a_name,host_b_name,status,score_a,score_b')
      .or('room_a.eq.' + roomName + ',room_b.eq.' + roomName)
      .in('status', ['pending', 'scheduled', 'active', 'completed', 'interrupted'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!error) setBattle(data || null);
  }, [roomName, userId, isCall]);

  useEffect(() => {
    if (!roomName || !userId || isCall) {
      setBattle(null);
      return undefined;
    }
    let active = true;
    refresh();
    const channel = supabase.channel('yoyo-pk-stage-' + roomName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'yoyo_battles' }, () => {
        if (active) refresh();
      })
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [roomName, userId, isCall, refresh]);

  const isSideA = battle?.room_a === roomName;
  const opponentRoomName = battle ? (isSideA ? battle.room_b : battle.room_a) : null;
  const opponentId = battle ? (isSideA ? battle.host_b_id : battle.host_a_id) : null;
  const opponentName = battle ? (isSideA ? battle.host_b_name : battle.host_a_name) : 'المنافس';
  const isBattleActive = battle?.status === 'active' && !!opponentRoomName;

  useEffect(() => {
    onBattleActiveChange?.(isBattleActive);
  }, [isBattleActive, onBattleActiveChange]);

  useEffect(() => {
    let active = true;
    setOpponentAvatar(null);
    if (!opponentId) return undefined;
    supabase.from('member_public_profiles')
      .select('avatar_url')
      .eq('id', opponentId)
      .maybeSingle()
      .then(({ data }) => { if (active) setOpponentAvatar(data?.avatar_url || null); });
    return () => { active = false; };
  }, [opponentId]);

  useEffect(() => {
    connectionAttemptsRef.current = 0;
    setRetryExhausted(false);
  }, [battle?.id, opponentRoomName]);

  useEffect(() => {
    let active = true;
    let timer = null;
    if (retryTimer.current) clearTimeout(retryTimer.current);
    setOpponentConnection(null);
    setOpponentVideo(null);
    setConnectionError('');
    // Never request an opponent token while the battle is pending/scheduled.
    if (!isBattleActive) return undefined;

    const scheduleRetry = () => {
      if (!active || timer || retryTimer.current) return;
      if (connectionAttemptsRef.current >= 5) {
        setRetryExhausted(true);
        setConnectionError('تعذر توصيل فيديو المنافس بعد 5 محاولات.');
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        retryTimer.current = null;
        if (active) setRetryKey((value) => value + 1);
      }, 2500);
      retryTimer.current = timer;
    };

    const requestViewerToken = async () => {
      if (connectionAttemptsRef.current >= 5) {
        setRetryExhausted(true);
        setConnectionError('تعذر توصيل فيديو المنافس بعد 5 محاولات.');
        return;
      }
      connectionAttemptsRef.current += 1;
      try {
        const { data, error } = await supabase.functions.invoke('livekit-token', {
          body: { roomName: opponentRoomName, action: 'pk_subscribe' },
        });
        if (error) throw error;
        if (!data?.token || !data?.serverUrl || data?.isPkObserver !== true) {
          throw new Error(data?.error || 'لم يصل تصريح مشاهدة المنافس.');
        }
        if (active) {
          setConnectionError('');
          setOpponentConnection({
            token: data.token,
            serverUrl: data.serverUrl,
            roomName: opponentRoomName,
          });
        }
      } catch (error) {
        if (!active) return;
        setConnectionError(error?.message || 'تعذر توصيل فيديو المنافس.');
        scheduleRetry();
      }
    };

    requestViewerToken();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryTimer.current = null;
    };
  }, [battle?.id, isBattleActive, opponentRoomName, retryKey]);

  useEffect(() => () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);

  const primaryVideo = isStandby ? (
    <View style={styles.primaryWaiting}>
      <ProfileFrame frameCode={hostFrameCode} size={92}>
        {hostAvatar
          ? <Image source={{ uri: hostAvatar }} style={styles.avatarImage} />
          : <View style={styles.avatarFallback}><Text style={{ fontSize: 38 }}>👤</Text></View>}
      </ProfileFrame>
      <Text style={styles.primaryWaitingName}>{hostName || 'صاحب البث'}</Text>
      <TitleBadge code={hostTitle} />
      <Text style={styles.primaryWaitingHint}>في وضع الانتظار</Text>
    </View>
  ) : videoTracks.length > 0 ? videoTracks.map((track, index) => (
    <VideoTrack
      key={track.publication.trackSid || 'primary-' + track.participant.identity + '-' + index}
      trackRef={track}
      objectFit="contain"
      style={styles.video}
    />
  )) : (
    <View style={styles.primaryWaiting}>
      <ActivityIndicator color="#F5C451" />
      <Text style={styles.primaryWaitingName}>{hostName || 'YOYO LIVE'}</Text>
      <Text style={styles.primaryWaitingHint}>في انتظار الصورة المباشرة</Text>
    </View>
  );

  const handleOpponentVideo = (trackRef) => {
    setOpponentVideo(trackRef);
    if (trackRef) {
      // A recovered video feed is a successful connection; allow future retries.
      connectionAttemptsRef.current = 0;
      setRetryExhausted(false);
      setConnectionError('');
    }
  };

  // Keep the original host VideoTrack mounted in the same React position.
  // PK only changes its frame; it never replaces or unmounts the publishing feed.
  return (
    <View pointerEvents="none" style={styles.stage}>
      <View style={[styles.primaryFeed, isBattleActive && styles.primaryFeedSplit]}>
        {primaryVideo}
        {isBattleActive ? (
          <View pointerEvents="none" style={[styles.scoreBadge, styles.primaryScoreBadge]}>
            <Text numberOfLines={1} style={styles.scoreName}>{hostName || (isSideA ? battle.host_a_name : battle.host_b_name) || 'أنت'}</Text>
            <Text style={styles.scoreValue}>⭐ {Number(isSideA ? battle.score_a || 0 : battle.score_b || 0).toLocaleString('en-US')}</Text>
          </View>
        ) : null}
      </View>
      {isBattleActive ? (
        <>
          {opponentConnection ? (
            <PkOpponentRoom
              key={battle.id + '-' + opponentConnection.token.slice(-12)}
              serverUrl={opponentConnection.serverUrl}
              token={opponentConnection.token}
              roomName={opponentConnection.roomName}
              hostId={opponentId}
              onVideoTrack={handleOpponentVideo}
              onConnected={() => setConnectionError('')}
              onOpponentLeft={async () => {
                setOpponentVideo(null);
                await supabase.rpc('yoyo_battle_refresh');
                refresh();
              }}
              onDisconnected={() => {
                setOpponentVideo(null);
                if (connectionAttemptsRef.current >= 5) {
                  setRetryExhausted(true);
                  setConnectionError('تعذر توصيل فيديو المنافس بعد 5 محاولات.');
                  return;
                }
                if (!retryTimer.current) {
                  retryTimer.current = setTimeout(() => {
                    retryTimer.current = null;
                    setRetryKey((value) => value + 1);
                  }, 2500);
                }
              }}
              onError={(error) => {
                setConnectionError(error?.message || 'تعذر عرض فيديو المنافس.');
                if (connectionAttemptsRef.current >= 5) {
                  setRetryExhausted(true);
                  setConnectionError('تعذر توصيل فيديو المنافس بعد 5 محاولات.');
                  return;
                }
                if (!retryTimer.current) {
                  retryTimer.current = setTimeout(() => {
                    retryTimer.current = null;
                    setRetryKey((value) => value + 1);
                  }, 2500);
                }
              }}
            />
          ) : null}
          <View style={styles.opponentPane}>
            {opponentVideo ? (
              <VideoTrack trackRef={opponentVideo} objectFit="contain" style={styles.video} />
            ) : (
              <View style={styles.waiting}>
                {opponentAvatar ? <Image source={{ uri: opponentAvatar }} style={styles.waitingAvatar} /> : <Text style={styles.waitingEmoji}>👤</Text>}
                {!retryExhausted ? <ActivityIndicator color="#F5C451" /> : null}
                <Text style={styles.waitingText}>{connectionError || (retryExhausted ? 'تعذر الاتصال - صورة المنافس' : 'جارٍ توصيل المنافس...')}</Text>
                <Text style={styles.waitingName}>{opponentName}</Text>
              </View>
            )}
            <View pointerEvents="none" style={[styles.scoreBadge, styles.opponentScoreBadge]}>
              <Text numberOfLines={1} style={styles.scoreName}>{opponentName || 'المنافس'}</Text>
              <Text style={styles.scoreValue}>⭐ {Number(isSideA ? battle.score_b || 0 : battle.score_a || 0).toLocaleString('en-US')}</Text>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Keep the stage transparent so its fallback panes never paint over the LiveKit video surface.
  stage: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent', overflow: 'hidden', zIndex: 0 },
  primaryFeed: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent', overflow: 'hidden', zIndex: 1 },
  primaryFeedSplit: { left: '50%', width: '50%' },
  opponentPane: { position: 'absolute', left: 0, top: 0, width: '50%', height: '100%', overflow: 'hidden', backgroundColor: '#191424', borderRightWidth: 1, borderRightColor: '#F34E9B', zIndex: 2, elevation: 2 },
  scoreBadge: { position: 'absolute', top: 10, zIndex: 8, elevation: 8, minWidth: 74, maxWidth: '88%', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10, backgroundColor: 'rgba(8,6,14,0.82)', borderWidth: 1, borderColor: '#F5C451', alignItems: 'center' },
  primaryScoreBadge: { right: 8 },
  opponentScoreBadge: { left: 8 },
  scoreName: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', textAlign: 'center' },
  scoreValue: { color: '#F5C451', fontSize: 15, fontWeight: '900', marginTop: 2, fontVariant: ['tabular-nums'] },
  // Explicitly stack the native video surface above each pane's fallback background.
  video: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', backgroundColor: 'transparent', zIndex: 1, elevation: 1 },
  primaryWaiting: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 7, padding: 8, backgroundColor: '#191424' },
  primaryWaitingName: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', textAlign: 'center' },
  primaryWaitingHint: { color: '#F5C451', fontSize: 11, textAlign: 'center' },
  avatarImage: { width: '100%', height: '100%' },
  avatarFallback: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#34263F' },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10, backgroundColor: '#191424' },
  waitingAvatar: { width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: '#F5C451' },
  waitingEmoji: { color: '#FFFFFF', fontSize: 38 },
  waitingText: { color: '#F5C451', fontSize: 10, fontWeight: '800', textAlign: 'center' },
  waitingName: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
});
