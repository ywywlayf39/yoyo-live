import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LiveKitRoom, VideoTrack, isTrackReference, useTracks } from '@livekit/react-native';
import { Room, Track } from 'livekit-client';

function OpponentTracks({ hostName }) {
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const videoTracks = tracks.filter((reference) =>
    isTrackReference(reference) && !!reference.publication?.track
  );

  useEffect(() => {
    tracks.forEach((reference) => {
      const participant = reference?.participant;
      const publication = reference?.publication;
      if (!participant || participant.isLocal || !publication) return;
      if (publication.isSubscribed !== true && typeof publication.setSubscribed === 'function') {
        Promise.resolve(publication.setSubscribed(true)).catch((error) => {
          console.warn('YOYO PK camera subscription failed:', error?.message || error);
        });
      }
    });
  }, [tracks]);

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

  useEffect(() => () => { room.disconnect(); }, [room]);

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      room={room}
      connect={true}
      audio={false}
      video={false}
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
  debug: { position: 'absolute', bottom: 42, left: 4, right: 4, paddingHorizontal: 4, paddingVertical: 3, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.72)' },
  debugText: { color: '#F5C451', fontSize: 7, fontWeight: '700', textAlign: 'center' },
});
