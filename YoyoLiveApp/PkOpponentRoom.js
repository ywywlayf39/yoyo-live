import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LiveKitRoom, VideoTrack, isTrackReference, useTracks, useRoomContext } from '@livekit/react-native';
import { RoomEvent, Track } from 'livekit-client';

function OpponentTracks({ hostName }) {
  const room = useRoomContext();

  useEffect(() => {
    if (!room) return undefined;
    const subscribePublishedVideo = (publication) => {
      if (publication?.kind === Track.Kind.Video && typeof publication.setSubscribed === 'function') {
        publication.setSubscribed(true);
      }
    };
    const subscribeParticipant = (participant) => {
      participant?.trackPublications?.forEach(subscribePublishedVideo);
    };
    room.remoteParticipants?.forEach(subscribeParticipant);
    const onTrackPublished = (publication) => subscribePublishedVideo(publication);
    const onParticipantConnected = (participant) => subscribeParticipant(participant);
    const onConnected = () => room.remoteParticipants?.forEach(subscribeParticipant);
    room.on(RoomEvent.TrackPublished, onTrackPublished);
    room.on(RoomEvent.ParticipantConnected, onParticipantConnected);
    room.on(RoomEvent.Connected, onConnected);
    // Subscribe again after reconnects; LiveKit may publish tracks after the
    // receive-only room has already joined.
    room.on(RoomEvent.Reconnected, onConnected);
    return () => {
      room.off(RoomEvent.TrackPublished, onTrackPublished);
      room.off(RoomEvent.ParticipantConnected, onParticipantConnected);
      room.off(RoomEvent.Connected, onConnected);
      room.off(RoomEvent.Reconnected, onConnected);
    };
  }, [room]);
  // The observer connection uses LiveKit's default automatic subscription.
  // Render only tracks that are actually subscribed and have a native media track.
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: true });
  const videoTracks = tracks.filter(isTrackReference);

  return (
    <View style={styles.root}>
      {videoTracks.length ? videoTracks.map((track, index) => (
        <VideoTrack
          key={track.publication.trackSid || `pk-opponent-${track.participant.identity}-${index}`}
          trackRef={track}
          objectFit="contain"
          style={styles.video}
        />
      )) : (
        <View style={styles.waiting}>
          <ActivityIndicator color="#F5C451" />
          <Text style={styles.waitingText}>جارٍ استقبال فيديو المنافس...</Text>
        </View>
      )}
      <View style={styles.nameTag}>
        <Text numberOfLines={1} style={styles.nameText}>{hostName || 'المنافس'}</Text>
        <Text style={styles.liveTag}>LIVE</Text>
      </View>
    </View>
  );
}

export default function PkOpponentRoom({ serverUrl, token, hostName, onConnected, onDisconnected, onError }) {
  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect={true}
      // This is a receive-only connection. audio/video=false disables local
      // capture; it does not disable subscribing to the opponent's tracks.
      audio={false}
      video={false}
      connectOptions={{ autoSubscribe: true }}
      options={{ adaptiveStream: false, dynacast: false, singlePeerConnection: false }}
      onConnected={onConnected}
      onDisconnected={onDisconnected}
      onError={onError}
    >
      <OpponentTracks hostName={hostName} />
    </LiveKitRoom>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', height: '100%', minWidth: 0, overflow: 'hidden', backgroundColor: '#05040A' },
  video: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', backgroundColor: '#05040A' },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 9, padding: 10, backgroundColor: '#191424' },
  waitingText: { color: '#F5C451', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  nameTag: { position: 'absolute', bottom: 12, left: 5, right: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 5, paddingVertical: 6, borderRadius: 9, backgroundColor: 'rgba(10,7,16,0.78)' },
  nameText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', flexShrink: 1 },
  liveTag: { color: '#FFFFFF', backgroundColor: '#D9436B', borderRadius: 5, paddingHorizontal: 4, paddingVertical: 2, fontSize: 8, fontWeight: '900', overflow: 'hidden' },
});
