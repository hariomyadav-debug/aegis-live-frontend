"use client";
import { useEffect, useRef, useState } from "react";
import {
  Room,
  Participant,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
} from "livekit-client";

interface LiveKitVideoProps {
  room: Room;
  /** Array of participants - can be Participant[] or RemoteParticipant[] */
  participants?: Participant[] | RemoteParticipant[];
  isConnected: boolean;
}

export default function LiveKitVideo({
  room,
  participants = [],
  isConnected,
}: LiveKitVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!room || !isConnected || !containerRef.current) {
      return;
    }

    console.log("🎥 LiveKitVideo: Setting up track rendering", {
      participantCount: participants.length,
      isConnected,
    });

    const renderTracks = () => {
      if (!containerRef.current) return;

      // Clear previous content
      containerRef.current.innerHTML = "";

      try {
        // Get remote participants - handle both Participant[] and RemoteParticipant[] types
        const remoteParticipantsList = (participants as Participant[]).filter(
          (p) => p.identity !== room.localParticipant?.identity
        );

        console.log("🎥 LiveKitVideo: Found remote participants:", remoteParticipantsList.length);

        if (remoteParticipantsList.length === 0) {
          // No participants yet, show waiting state
          containerRef.current.innerHTML = `
            <div class="flex items-center justify-center w-full h-full bg-gray-900">
              <div class="text-center text-white">
                <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-pink-500 mx-auto mb-4"></div>
                <p class="text-gray-400">Waiting for host...</p>
              </div>
            </div>
          `;
          return;
        }

        // Track which participants we've rendered
        const renderedParticipantIds = new Set<string>();

        // Render each participant's tracks
        remoteParticipantsList.forEach((participant: Participant | RemoteParticipant) => {
          const remoteP = participant as RemoteParticipant;
          
          if (renderedParticipantIds.has(remoteP.identity)) {
            return; // Skip if already rendered
          }
          renderedParticipantIds.add(remoteP.identity);

          console.log(`🎥 LiveKitVideo: Rendering participant: ${remoteP.identity}`);

          // Create participant container
          const participantContainer = document.createElement("div");
          participantContainer.className =
            "w-full h-full flex items-center justify-center";
          participantContainer.dataset.participantId = remoteP.identity;

          // Get all track publications for this participant
          const publications = Array.from(
            remoteP.trackPublications.values()
          );

          console.log(
            `🎥 LiveKitVideo: ${remoteP.identity} has ${publications.length} publications`
          );

          // First, try to get published video track
          const videoPublication = publications.find(
            (pub: RemoteTrackPublication) =>
              pub.kind === "video" && pub.isSubscribed && pub.track
          );

          // Then, try to get published audio track
          const audioPublication = publications.find(
            (pub: RemoteTrackPublication) =>
              pub.kind === "audio" && pub.isSubscribed && pub.track
          );

          if (videoPublication?.track) {
            // Attach video track
            const videoTrack = videoPublication.track;
            const mediaStream = videoTrack.mediaStream;
            
            if (mediaStream) {
              const videoElement = document.createElement("video");
              videoElement.autoplay = true;
              videoElement.playsInline = true;
              videoElement.muted = false;
              videoElement.srcObject = mediaStream;
              videoElement.className = "w-full h-full object-cover";
              
              // Try to play the video
              videoElement.play().catch((err) => {
                console.warn(
                  `🎥 LiveKitVideo: Could not autoplay video for ${remoteP.identity}:`,
                  err
                );
              });

              participantContainer.appendChild(videoElement);
              console.log(
                `🎥 LiveKitVideo: Attached video track for ${remoteP.identity}`
              );
            }
          } else {
            // No video, show placeholder
            const placeholder = document.createElement("div");
            placeholder.className =
              "w-full h-full bg-gray-800 flex items-center justify-center";
            placeholder.innerHTML = `
              <div class="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-3xl font-bold">
                ${remoteP.identity.charAt(0).toUpperCase()}
              </div>
            `;
            participantContainer.appendChild(placeholder);
          }

          // If there's an audio track, attach it (but don't show it)
          if (audioPublication?.track) {
            const audioTrack = audioPublication.track;
            const mediaStream = audioTrack.mediaStream;
            
            if (mediaStream) {
              const audioElement = document.createElement("audio");
              audioElement.autoplay = true;
              audioElement.muted = false;
              audioElement.srcObject = mediaStream;
              
              // Try to play the audio
              audioElement.play().catch((err) => {
                console.warn(
                  `🎥 LiveKitVideo: Could not autoplay audio for ${remoteP.identity}:`,
                  err
                );
              });

              // Don't append audio element to DOM, just create it for the stream
              console.log(
                `🎥 LiveKitVideo: Attached audio track for ${remoteP.identity}`
              );
            }
          }

          containerRef.current.appendChild(participantContainer);
        });
      } catch (err) {
        console.error("🎥 LiveKitVideo: Error rendering tracks:", err);
        setError("Failed to render video tracks");
      }
    };

    // Initial render
    renderTracks();

    // Set up event listeners for track changes
    const handleTrackSubscribed = (
      track: RemoteTrack,
      publication: RemoteTrackPublication,
      participant: Participant
    ) => {
      console.log("🎥 LiveKitVideo: Track subscribed:", {
        participant: participant.identity,
        kind: track.kind,
      });
      renderTracks();
    };

    const handleTrackUnsubscribed = (
      track: RemoteTrack,
      publication: RemoteTrackPublication,
      participant: Participant
    ) => {
      console.log("🎥 LiveKitVideo: Track unsubscribed:", {
        participant: participant.identity,
        kind: track.kind,
      });
      renderTracks();
    };

    const handleParticipantConnected = (participant: Participant) => {
      console.log("🎥 LiveKitVideo: Participant connected:", participant.identity);
      renderTracks();
    };

    const handleParticipantDisconnected = (participant: Participant) => {
      console.log("🎥 LiveKitVideo: Participant disconnected:", participant.identity);
      renderTracks();
    };

    // Subscribe to room events
    room.on("trackSubscribed", handleTrackSubscribed);
    room.on("trackUnsubscribed", handleTrackUnsubscribed);
    room.on("participantConnected", handleParticipantConnected);
    room.on("participantDisconnected", handleParticipantDisconnected);

    return () => {
      // Cleanup event listeners
      room.off("trackSubscribed", handleTrackSubscribed);
      room.off("trackUnsubscribed", handleTrackUnsubscribed);
      room.off("participantConnected", handleParticipantConnected);
      room.off("participantDisconnected", handleParticipantDisconnected);
    };
  }, [room, isConnected, participants]);

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900">
        <div className="text-center text-white">
          <p className="text-red-500 mb-2">Error</p>
          <p className="text-gray-400 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-black flex items-center justify-center"
    >
      {/* Initial loading state */}
      {!room && (
        <div className="flex items-center justify-center w-full h-full">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-pink-500 mx-auto mb-4"></div>
            <p className="text-gray-400">Connecting...</p>
          </div>
        </div>
      )}
    </div>
  );
}

