import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LiveKitRoom, VideoTrack, isTrackReference, useTracks } from '@livekit/react-native';
import { Room, RoomEvent, Track } from 'livekit-client';

function subscribeOpponentMedia(room, participant) {
  if (!participant || participant.isLocal) return;
  participant.trackPublications.forEach((publication) => {
    const isMediaTrack = publication.source === Track.Source.Camera
      || publication.source === Track.Source.Microphone;
    if (!isMediaTrack || publication.isSubscribed === true) return;
    if (typeof publication.setSubscribed !== 'function') return;
    Promise.resolve(publication.setSubscribed(true)).catch((error) => {
      console.warn('YOYO PK remote media subscription failed:', error?.message || error);
    });
  });
}

function OpponentTracks({ hostName }) {
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const videoTracks = tracks.filter(isTrackReference);

  return (
    <View style={styles.root}>
      {videoTracks.length ? videoTracks.map((track, index) => (
        <VideoTrack
          key={track.publication.trackSid || `pk-opponent-${track.participant.identity}-${index}`}
          trackRef={track}
          objectFit="cover"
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
      <View pointerEvents="none" style={styles.debug}>
        <Text style={styles.debugText}>{tracks.length} CAMERA PUB · {videoTracks.length} VIDEO TRACK</Text>
      </View>
    </View>
  );
}

export default function PkOpponentRoom({ serverUrl, token, hostName, onConnected, onDisconnected, onError }) {
  const room = useMemo(() => new Room({
    adaptiveStream: false,
    dynacast: false,
    singlePeerConnection: false,
  }), [token]);

  useEffect(() => {
    const subscribeExistingParticipants = () => {
      room.remoteParticipants.forEach((participant) => subscribeOpponentMedia(room, participant));
    };
    const handleParticipantConnected = (participant) => subscribeOpponentMedia(room, participant);
    const handleTrackPublished = (publication, participant) => {
      if (participant) subscribeOpponentMedia(room, participant);
      else if (publication && typeof publication.setSubscribed === 'function') {
        Promise.resolve(publication.setSubscribed(true)).catch((error) => {
          console.warn('YOYO PK published track subscription failed:', error?.message || error);
        });
      }
    };

    room.on(RoomEvent.Connected, subscribeExistingParticipants);
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected);
    room.on(RoomEvent.TrackPublished, handleTrackPublished);

    return () => {
      room.off(RoomEvent.Connected, subscribeExistingParticipants);
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected);
      room.off(RoomEvent.TrackPublished, handleTrackPublished);
      room.disconnect();
    };
  }, [room]);

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      room={room}
      connect={true}
      audio={false}
      video={false}
      onConnected={() => {
        room.remoteParticipants.forEach((participant) => subscribeOpponentMedia(room, participant));
        onConnected?.();
      }}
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
  debug: { position: 'absolute', bottom: 42, left: 4, right: 4, paddingHorizontal: 4, paddingVertical: 3, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.72)' },
  debugText: { color: '#F5C451', fontSize: 7, fontWeight: '700', textAlign: 'center' },
});
