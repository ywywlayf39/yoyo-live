import React, { useEffect, useRef } from 'react';
import { Room, RoomEvent, Track } from 'livekit-client';

// This component owns ONLY the opponent's receive-only LiveKit Room.
// The host's original publishing Room is owned by LiveRoomScreen and is never
// read, disconnected, or replaced here.
export default function PkOpponentRoom({
  serverUrl,
  token,
  roomName,
  hostId,
  onVideoTrack,
  onConnected,
  onVideoUnavailable,
  onDisconnected,
  onError,
  onOpponentLeft,
}) {
  const roomRef = useRef(null);
  const callbacksRef = useRef({});
  callbacksRef.current = {
    onVideoTrack,
    onConnected,
    onVideoUnavailable,
    onDisconnected,
    onError,
    onOpponentLeft,
  };

  useEffect(() => {
    if (!serverUrl || !token || !roomName) return undefined;

    let mounted = true;
    let opponentRoom = null;
    let opponentIdentity = null;

    const clearVideo = () => {
      if (mounted) callbacksRef.current.onVideoTrack?.(null);
    };

    const subscribePublication = (publication) => {
      if (
        publication &&
        (publication.kind === Track.Kind.Video || publication.kind === Track.Kind.Audio) &&
        typeof publication.setSubscribed === 'function'
      ) {
        publication.setSubscribed(true);
      }
    };

    const subscribeParticipant = (participant) => {
      participant?.trackPublications?.forEach(subscribePublication);
    };

    const handleTrackSubscribed = (track, publication, participant) => {
      if (!mounted || publication?.kind !== Track.Kind.Video) return;
      if (hostId && participant?.identity !== hostId) return;
      opponentIdentity = participant?.identity || opponentIdentity;
      callbacksRef.current.onVideoTrack?.({
        participant,
        publication,
        source: publication.source || Track.Source.Camera,
      });
    };

    const handleTrackUnsubscribed = (_track, publication, participant) => {
      if (publication?.kind !== Track.Kind.Video ||
        (hostId && participant?.identity !== hostId)) return;
      clearVideo();
      // A transient unsubscribe can leave the PK tile stuck on its avatar.
      // Ask LiveKit to subscribe again, then let the owner refresh its token
      // if the video track still does not return.
      subscribePublication(publication);
      callbacksRef.current.onVideoUnavailable?.();
    };

    const handleTrackMuted = (_publication, participant) => {
      if (!hostId || participant?.identity === hostId) clearVideo();
    };

    const handleTrackUnmuted = (publication, participant) => {
      if (!hostId || participant?.identity === hostId) subscribePublication(publication);
    };

    const handleParticipantDisconnected = (participant) => {
      if (!hostId || participant?.identity === hostId ||
        participant?.identity === opponentIdentity) {
        clearVideo();
        callbacksRef.current.onOpponentLeft?.();
        callbacksRef.current.onVideoUnavailable?.();
      }
    };

    const handleConnected = () => {
      if (!mounted || !opponentRoom) return;
      opponentRoom.remoteParticipants?.forEach(subscribeParticipant);
      callbacksRef.current.onConnected?.();
    };

    const connectOpponentRoom = async () => {
      try {
        // A brand-new Room instance, separate from the host's myRoom.
        opponentRoom = new Room({
          adaptiveStream: false,
          dynacast: false,
          singlePeerConnection: false,
        });
        roomRef.current = opponentRoom;

        opponentRoom.on(RoomEvent.TrackSubscribed, handleTrackSubscribed);
        opponentRoom.on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed);
        opponentRoom.on(RoomEvent.TrackPublished, subscribePublication);
        opponentRoom.on(RoomEvent.TrackMuted, handleTrackMuted);
        opponentRoom.on(RoomEvent.TrackUnmuted, handleTrackUnmuted);
        opponentRoom.on(RoomEvent.ParticipantConnected, subscribeParticipant);
        opponentRoom.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected);
        opponentRoom.on(RoomEvent.Connected, handleConnected);
        opponentRoom.on(RoomEvent.Reconnected, handleConnected);
        opponentRoom.on(RoomEvent.Disconnected, () => {
          if (mounted) callbacksRef.current.onDisconnected?.();
        });

        await opponentRoom.connect(serverUrl, token, { autoSubscribe: true });
        if (mounted) {
          opponentRoom.remoteParticipants?.forEach(subscribeParticipant);
          callbacksRef.current.onConnected?.();
        } else {
          await opponentRoom.disconnect();
        }
      } catch (error) {
        if (mounted) callbacksRef.current.onError?.(error);
        if (opponentRoom) {
          try { await opponentRoom.disconnect(); } catch (_) {}
        }
      }
    };

    connectOpponentRoom();

    return () => {
      mounted = false;
      clearVideo();
      const ownedOpponentRoom = opponentRoom;
      if (roomRef.current === ownedOpponentRoom) roomRef.current = null;
      // Disconnect ONLY opponentRoom. Never touch the host's original myRoom.
      if (ownedOpponentRoom) {
        ownedOpponentRoom.removeAllListeners();
        ownedOpponentRoom.disconnect().catch(() => {});
      }
    };
  }, [serverUrl, token, roomName, hostId]);

  return null;
}
