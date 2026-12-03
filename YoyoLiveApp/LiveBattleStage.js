import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  LiveKitRoom,
  VideoTrack,
  isTrackReference,
  useTracks,
} from '@livekit/react-native';
import { Room, Track } from 'livekit-client';
import { supabase } from './supabase';
import ProfileFrame from './ProfileFrame';
import TitleBadge from './TitleBadge';

function formatTime(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

function OpponentRoomContent({ hostName, connectionError, roomConnected }) {
  // Explicitly subscribe to the opponent's camera publication. The PK observer
  // joins as receive-only, so relying only on the default auto-subscribe path
  // can leave the opponent pane connected but without a rendered video track.
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  useEffect(() => {
    tracks.forEach((reference) => {
      const participant = reference?.participant;
      const publication = reference?.publication;
      if (!participant || participant.isLocal || !publication) return;
      if (publication.isSubscribed !== true && typeof publication.setSubscribed === 'function') {
        try {
          Promise.resolve(publication.setSubscribed(true)).catch((subscribeError) => {
            console.warn('YOYO PK opponent camera subscribe failed:', subscribeError?.message || subscribeError);
          });
        } catch (subscribeError) {
          console.warn('YOYO PK opponent camera subscribe failed:', subscribeError?.message || subscribeError);
        }
      }
    });
  }, [tracks]);
  // A TrackReference already guarantees a real subscribed track. Do not
  // reject it again based on an SDK subscription flag that can be transient
  // or undefined on native Android builds.
  const videoTracks = tracks.filter((reference) =>
    isTrackReference(reference) && !!reference.publication?.track
  );
  const [videoWaitExpired, setVideoWaitExpired] = useState(false);
  useEffect(() => {
    if (videoTracks.length > 0) {
      setVideoWaitExpired(false);
      return undefined;
    }
    if (!roomConnected) return undefined;
    const timer = setTimeout(() => setVideoWaitExpired(true), 12000);
    return () => clearTimeout(timer);
  }, [videoTracks.length, roomConnected]);
  const diagnostic = videoTracks.slice(0, 2).map((track) => {
    const publication = track.publication;
    const mediaTrack = publication?.track?.mediaStreamTrack;
    let dimensions = '';
    try {
      const settings = mediaTrack?.getSettings?.();
      if (settings?.width || settings?.height) dimensions = ` ${settings.width || 0}x${settings.height || 0}`;
    } catch (_) {}
    return `${track.participant?.identity || 'camera'} ${publication?.isSubscribed ? 'SUB' : 'NO-SUB'} ${publication?.isMuted ? 'MUTED' : 'LIVE'} ${mediaTrack?.readyState || 'NO-MEDIA'}${dimensions}`;
  }).join(' | ');

  return (
    <View style={styles.opponentVideoRoot}>
      {videoTracks.length > 0 ? videoTracks.map((track, index) => (
        <VideoTrack
          key={track.publication.trackSid || `pk-${track.participant.identity}-${index}`}
          trackRef={track}
          objectFit="cover"
          style={styles.video}
        />
      )) : (
        <View style={styles.waiting}>
          {connectionError ? null : <ActivityIndicator color="#F5C451" />}
          <Text style={styles.waitingText}>
            {connectionError || (videoWaitExpired
              ? 'الاتصال قائم لكن فيديو المنافس لم يصل. تأكد أن كاميرته تعمل.'
              : 'جارٍ انتظار صورة المنافس...')}
          </Text>
        </View>
      )}
      <View style={styles.nameTag}>
        <Text numberOfLines={1} style={styles.nameText}>{hostName || 'المنافس'}</Text>
        <Text style={styles.liveTag}>LIVE</Text>
      </View>
      <View pointerEvents="none" style={styles.diagnostic}>
        <Text style={styles.diagnosticText}>
          {roomConnected ? 'LK CONNECTED' : 'LK CONNECTING'} · {tracks.length} CAM · {videoTracks.length} SUB
          {diagnostic ? ` · ${diagnostic}` : ''}
        </Text>
      </View>
    </View>
  );
}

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
}) {
  const [battle, setBattle] = useState(null);
  const [opponentConnection, setOpponentConnection] = useState(null);
  const [connectionError, setConnectionError] = useState('');
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [showResult, setShowResult] = useState(false);

  // Keep the PK receive-only connection in its own explicit LiveKit Room instance.
  // This isolates its lifecycle from the host/viewer room already provided above it.
  const observerRoom = useMemo(() => opponentConnection
    ? new Room({ adaptiveStream: false, dynacast: false, singlePeerConnection: false })
    : null, [battle?.id, opponentConnection?.token]);

  const refresh = useCallback(async () => {
    if (!roomName || !userId || isCall) return;
    const { data, error } = await supabase.from('yoyo_battles')
      .select('id,host_a_id,host_b_id,room_a,room_b,host_a_name,host_b_name,status,result,score_a,score_b,starts_at,ends_at,duration_minutes,finished_at')
      .or('room_a.eq.' + roomName + ',room_b.eq.' + roomName)
      .in('status', ['pending', 'active', 'completed', 'interrupted'])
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
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'yoyo_battles',
      }, () => {
        if (active) refresh();
      })
      .subscribe();
    const refreshTimer = setInterval(() => {
      if (active) refresh();
    }, 3000);
    const clockTimer = setInterval(() => {
      if (active) setNow(Date.now());
    }, 1000);
    return () => {
      active = false;
      clearInterval(refreshTimer);
      clearInterval(clockTimer);
      supabase.removeChannel(channel);
    };
  }, [roomName, userId, isCall, refresh]);

  useEffect(() => {
    if (!battle || !['completed', 'interrupted'].includes(battle.status)) {
      setShowResult(false);
      return undefined;
    }
    setShowResult(true);
    const timer = setTimeout(() => setShowResult(false), 8000);
    return () => clearTimeout(timer);
  }, [battle?.id, battle?.status]);

  const isSideA = battle?.room_a === roomName;
  const opponentRoom = battle
    ? (isSideA ? battle.room_b : battle.room_a)
    : null;
  const opponentName = battle
    ? (isSideA ? battle.host_b_name : battle.host_a_name)
    : 'المنافس';
  const myName = battle
    ? (isSideA ? battle.host_a_name : battle.host_b_name)
    : hostName;
  const myScore = battle
    ? Number(isSideA ? battle.score_a : battle.score_b) || 0
    : 0;
  const opponentScore = battle
    ? Number(isSideA ? battle.score_b : battle.score_a) || 0
    : 0;

  useEffect(() => {
    let active = true;
    let retryTimer = null;
    let attempts = 0;
    setOpponentConnection(null);
    setOpponentConnected(false);
    setConnectionError('');
    if (!battle || battle.status !== 'active' || !opponentRoom) return undefined;

    const requestOpponentToken = async () => {
      attempts += 1;
      try {
        const { data, error } = await supabase.functions.invoke('livekit-token', {
          body: { roomName: opponentRoom, action: 'pk_subscribe' },
        });
        if (error) throw error;
        if (!data?.token || !data?.serverUrl) {
          throw new Error(data?.error || 'تعذر الاتصال ببث المنافس.');
        }
        if (active) {
          setConnectionError('');
          setOpponentConnection({
            token: data.token,
            serverUrl: data.serverUrl,
          });
        }
      } catch (error) {
        if (!active) return;
        setConnectionError(error?.message || 'تعذر توصيل فيديو المنافس.');
        // Viewer presence can take a moment to register after entering a live.
        // Retry briefly so PK does not remain stuck on an empty opponent pane.
        if (attempts < 4) retryTimer = setTimeout(requestOpponentToken, 2000);
      }
    };

    requestOpponentToken();
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [battle?.id, battle?.status, opponentRoom]);

  const timer = useMemo(() => {
    if (!battle?.starts_at || !battle?.ends_at) return null;
    const start = new Date(battle.starts_at).getTime();
    const end = new Date(battle.ends_at).getTime();
    if (now < start) return { label: 'يبدأ بعد', value: formatTime(start - now) };
    if (now < end) return { label: 'المتبقي', value: formatTime(end - now) };
    return { label: 'انتهى الوقت', value: '00:00' };
  }, [battle, now]);

  const phaseIndex = useMemo(() => {
    if (!battle?.starts_at || !battle?.ends_at) return 0;
    const start = new Date(battle.starts_at).getTime();
    const end = new Date(battle.ends_at).getTime();
    const progress = Math.max(0, Math.min(0.999, (now - start) / Math.max(1, end - start)));
    return Math.min(2, Math.floor(progress * 3));
  }, [battle, now]);
  const phaseLabels = ['الافتتاح', 'قلب الطاولة', 'الحسم'];

  const primaryVideo = isStandby ? (
    <View style={styles.primaryWaiting}>
      <ProfileFrame frameCode={hostFrameCode} size={92}>
        {hostAvatar
          ? <Image source={{ uri: hostAvatar }} style={{ width: '100%', height: '100%' }} />
          : <View style={styles.avatarFallback}><Text style={{ fontSize: 38 }}>👤</Text></View>}
      </ProfileFrame>
      <Text style={styles.primaryWaitingName}>{hostName || 'صاحب البث'}</Text>
      <TitleBadge code={hostTitle} />
      <Text style={styles.primaryWaitingHint}>في وضع الانتظار</Text>
    </View>
  ) : videoTracks.length > 0 ? videoTracks.map((track, index) => (
    <VideoTrack
      key={track.publication.trackSid || `primary-${track.participant.identity}-${index}`}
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

  if (!battle || !['active', 'completed', 'interrupted'].includes(battle.status) || ((battle.status === 'completed' || battle.status === 'interrupted') && !showResult)) {
    return <View pointerEvents="none" style={styles.stage}>{primaryVideo}</View>;
  }

  if ((battle.status === 'completed' || battle.status === 'interrupted') && showResult) {
    const winner = battle.result === 'host_a'
      ? battle.host_a_name
      : battle.result === 'host_b'
        ? battle.host_b_name
        : null;
    return (
      <View pointerEvents="none" style={styles.stage}>
        {primaryVideo}
        <View style={styles.resultOverlay}>
          <Text style={styles.resultTitle}>
            {battle.status === 'interrupted' ? 'تم إيقاف الـPK' : battle.result === 'draw' ? '🤝 تعادل!' : '🏆 انتهى الـPK'}
          </Text>
          <Text style={styles.resultScore}>
            {Number(battle.score_a || 0).toLocaleString('ar-EG')}  -  {Number(battle.score_b || 0).toLocaleString('ar-EG')}
          </Text>
          {winner ? <Text style={styles.winner}>الفائز: {winner} 👑</Text> : null}
        </View>
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[styles.stage, styles.splitStage]}>
      <View style={styles.splitRow}>
        <View style={[styles.pane, styles.primaryPane]}>
          {primaryVideo}
          <View style={styles.nameTag}>
            <Text numberOfLines={1} style={styles.nameText}>{myName || hostName || 'أنت'}</Text>
            <Text style={styles.liveTag}>LIVE</Text>
          </View>
        </View>
        {opponentConnection ? (
          <View style={[styles.pane, styles.opponentPane]}>
            <LiveKitRoom
              key={battle.id + '-' + opponentConnection.token.slice(-12)}
              serverUrl={opponentConnection.serverUrl}
              token={opponentConnection.token}
              room={observerRoom}
              connect={true}
              audio={false}
              video={false}
              options={{ adaptiveStream: false, dynacast: false, singlePeerConnection: false }}
              onConnected={() => { setOpponentConnected(true); setConnectionError(''); }}
              onDisconnected={() => setOpponentConnected(false)}
              onError={(error) => { setOpponentConnected(false); setConnectionError(error?.message || 'تعذر عرض فيديو المنافس.'); }}
            >
              <OpponentRoomContent hostName={opponentName} connectionError={connectionError} roomConnected={opponentConnected} />
            </LiveKitRoom>
          </View>
        ) : (
          <View style={[styles.pane, styles.opponentPane, styles.waiting]}>
            <ActivityIndicator color="#F5C451" />
            <Text style={styles.waitingText}>{connectionError || 'جارٍ توصيل المنافس...'}</Text>
            <Text style={styles.waitingName}>{opponentName}</Text>
          </View>
        )}
      </View>

      <View style={styles.scoreBar}>
        <View style={styles.scoreSide}>
          <Text numberOfLines={1} style={styles.scoreName}>{myName || 'أنت'}</Text>
          <Text style={styles.scoreValue}>{myScore.toLocaleString('ar-EG')}</Text>
          {myScore > opponentScore ? <Text style={styles.leaderBadge}>👑 متصدر</Text> : null}
        </View>
        <View style={styles.timerBox}>
          <Text style={styles.vs}>VS</Text>
          <Text style={styles.timerLabel}>{timer?.label || 'الوقت'}</Text>
          <Text style={styles.timerValue}>{timer?.value || '00:00'}</Text>
          <Text style={styles.duration}>{battle.duration_minutes || 30} دقيقة</Text>
          <Text style={styles.phaseLabel}>الجولة: {phaseLabels[phaseIndex]}</Text>
        </View>
        <View style={styles.scoreSide}>
          <Text numberOfLines={1} style={styles.scoreName}>{opponentName}</Text>
          <Text style={styles.scoreValue}>{opponentScore.toLocaleString('ar-EG')}</Text>
          {opponentScore > myScore ? <Text style={styles.leaderBadge}>👑 متصدر</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFillObject, backgroundColor: '#05040A', overflow: 'hidden', zIndex: 0 },
  splitStage: { justifyContent: 'flex-start' },
  splitRow: { flex: 1, flexDirection: 'row', width: '100%' },
  pane: { flex: 1, height: '100%', minWidth: 0, overflow: 'hidden', backgroundColor: '#100C18', borderColor: '#F5C451', borderWidth: 0.5 },
  opponentVideoRoot: { flex: 1, width: '100%', height: '100%', minWidth: 0, overflow: 'hidden', backgroundColor: '#05040A' },
  primaryPane: { borderRightWidth: 1, borderRightColor: '#F5C451' },
  opponentPane: { borderLeftWidth: 1, borderLeftColor: '#F34E9B' },
  video: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', backgroundColor: '#05040A' },
  nameTag: { position: 'absolute', bottom: 12, left: 5, right: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 5, paddingVertical: 6, borderRadius: 9, backgroundColor: 'rgba(10,7,16,0.78)' },
  diagnostic: { position: 'absolute', bottom: 42, left: 4, right: 4, paddingHorizontal: 4, paddingVertical: 3, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.72)' },
  diagnosticText: { color: '#F5C451', fontSize: 7, fontWeight: '700', textAlign: 'center' },
  nameText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', flexShrink: 1 },
  liveTag: { color: '#FFFFFF', backgroundColor: '#D9436B', borderRadius: 5, paddingHorizontal: 4, paddingVertical: 2, fontSize: 8, fontWeight: '900', overflow: 'hidden' },
  primaryWaiting: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 7, padding: 8, backgroundColor: '#191424' },
  primaryWaitingName: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', textAlign: 'center' },
  primaryWaitingHint: { color: '#F5C451', fontSize: 11, textAlign: 'center' },
  avatarFallback: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#34263F' },
  waiting: { alignItems: 'center', justifyContent: 'center', gap: 9, padding: 10, backgroundColor: '#191424' },
  waitingText: { color: '#F5C451', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  waitingName: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  scoreBar: { position: 'absolute', top: 122, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2, paddingHorizontal: 5, borderRadius: 10, backgroundColor: 'rgba(12,9,20,0.88)', borderWidth: 1, borderColor: 'rgba(245,196,81,0.85)', zIndex: 25, elevation: 20 },
  scoreSide: { flex: 1, minWidth: 0, alignItems: 'center' },
  scoreName: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', maxWidth: '100%' },
  scoreValue: { color: '#F5C451', fontSize: 14, fontWeight: '900', marginTop: 0 },
  timerBox: { minWidth: 54, alignItems: 'center', paddingHorizontal: 2 },
  vs: { color: '#F34E9B', fontSize: 11, fontWeight: '900' },
  timerLabel: { color: '#D9CFE3', fontSize: 7, marginTop: 0 },
  timerValue: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', fontVariant: ['tabular-nums'] },
  duration: { color: '#BDB0CA', fontSize: 7, marginTop: 0 },
  phaseLabel: { color: '#F5C451', fontSize: 7, fontWeight: '900', marginTop: 1 },
  leaderBadge: { color: '#F5C451', fontSize: 7, fontWeight: '900', marginTop: 1 },
  resultOverlay: { position: 'absolute', top: '42%', left: 18, right: 18, alignItems: 'center', padding: 18, borderRadius: 18, backgroundColor: 'rgba(12,9,20,0.94)', borderWidth: 1, borderColor: '#F5C451' },
  resultTitle: { color: '#F5C451', fontSize: 20, fontWeight: '900', textAlign: 'center' },
  resultScore: { color: '#FFFFFF', fontSize: 23, fontWeight: '900', marginTop: 9 },
  winner: { color: '#63D7A6', fontSize: 15, fontWeight: '900', marginTop: 8 },
});
