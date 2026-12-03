import React, { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { LiveKitRoom, VideoTrack, isTrackReference, useTracks, useRoomContext } from '@livekit/react-native';
import { RoomEvent, Track } from 'livekit-client';

function OpponentTracks({ hostName, hostAvatar, hostId, onOpponentLeft }) {
  const room = useRoomContext();

  useEffect(() => {
    if (!room) return undefined;
    const subscribeRemotePublication = (publication) => {
      if ((publication?.kind === Track.Kind.Video || publication?.kind === Track.Kind.Audio)
        && typeof publication.setSubscribed === 'function') {
        publication.setSubscribed(true);
      }
    };
    const subscribeParticipant = (participant) => {
      participant?.trackPublications?.forEach(subscribeRemotePublication);
    };
    const onTrackPublished = (publication) => subscribeRemotePublication(publication);
    const onParticipantConnected = (participant) => subscribeParticipant(participant);
    const onTrackSubscribed = () => {};
    const onParticipantDisconnected = (participant) => {
      if (!hostId || participant?.identity === hostId) onOpponentLeft?.();
    };
    const onConnected = () => room.remoteParticipants?.forEach(subscribeParticipant);

    room.remoteParticipants?.forEach(subscribeParticipant);
    room.on(RoomEvent.TrackPublished, onTrackPublished);
    room.on(RoomEvent.TrackSubscribed, onTrackSubscribed);
    room.on(RoomEvent.ParticipantConnected, onParticipantConnected);
    room.on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected);
    room.on(RoomEvent.Connected, onConnected);
    room.on(RoomEvent.Reconnected, onConnected);

    return () => {
      room.off(RoomEvent.TrackPublished, onTrackPublished);
      room.off(RoomEvent.TrackSubscribed, onTrackSubscribed);
      room.off(RoomEvent.ParticipantConnected, onParticipantConnected);
      room.off(RoomEvent.ParticipantDisconnected, onParticipantDisconnected);
      room.off(RoomEvent.Connected, onConnected);
      room.off(RoomEvent.Reconnected, onConnected);
    };
  }, [room, hostId, onOpponentLeft]);

  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: true });
  const videoTracks = tracks.filter((track) => isTrackReference(track) && track.publication?.kind === Track.Kind.Video && !track.publication?.isMuted);

  return (
    <View style={styles.root}>
      {videoTracks.length ? videoTracks.map((track, index) => (
        <VideoTrack
          key={track.publication.trackSid || 'pk-opponent-' + track.participant.identity + '-' + index}
          trackRef={track}
          objectFit="contain"
          style={styles.video}
        />
      )) : (
        <View style={styles.waiting}>
          {hostAvatar ? <Image source={{ uri: hostAvatar }} style={styles.avatar} /> : <Text style={styles.avatarFallback}>👤</Text>}
          <Text style={styles.waitingText}>الكاميرا مغلقة أو في انتظار الصورة</Text>
          <Text style={styles.name}>{hostName || 'المنافس'}</Text>
        </View>
      )}
      <View style={styles.nameTag}>
        <Text numberOfLines={1} style={styles.nameText}>{hostName || 'المنافس'}</Text>
        <Text style={styles.liveTag}>LIVE</Text>
      </View>
    </View>
  );
}

export default function PkOpponentRoom({
  serverUrl,
  token,
  hostName,
  hostAvatar,
  hostId,
  onConnected,
  onDisconnected,
  onError,
  onOpponentLeft,
}) {
  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect={true}
      audio={false}
      video={false}
      connectOptions={{ autoSubscribe: true }}
      options={{ adaptiveStream: false, dynacast: false, singlePeerConnection: false }}
      onConnected={onConnected}
      onDisconnected={onDisconnected}
      onError={onError}
    >
      <OpponentTracks hostName={hostName} hostAvatar={hostAvatar} hostId={hostId} onOpponentLeft={onOpponentLeft} />
    </LiveKitRoom>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', height: '100%', minWidth: 0, overflow: 'hidden', backgroundColor: '#05040A' },
  video: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', backgroundColor: '#05040A' },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 9, padding: 10, backgroundColor: '#191424' },
  avatar: { width: 86, height: 86, borderRadius: 43, borderWidth: 2, borderColor: '#F5C451' },
  avatarFallback: { color: '#FFFFFF', fontSize: 38 },
  waitingText: { color: '#F5C451', fontSize: 10, fontWeight: '800', textAlign: 'center' },
  name: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  nameTag: { position: 'absolute', bottom: 12, left: 5, right: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 5, paddingVertical: 6, borderRadius: 9, backgroundColor: 'rgba(10,7,16,0.78)' },
  nameText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', flexShrink: 1 },
  liveTag: { color: '#FFFFFF', backgroundColor: '#D9436B', borderRadius: 5, paddingHorizontal: 4, paddingVertical: 2, fontSize: 8, fontWeight: '900', overflow: 'hidden' },
});
