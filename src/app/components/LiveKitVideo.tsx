"use client";
import { useEffect, useRef } from "react";
import { Room, Participant, RemoteTrack, RemoteTrackPublication } from "livekit-client";

interface LiveKitVideoProps {
  room: Room;
  participants?: Participant[];
  isConnected?: boolean;
}

export default function LiveKitVideo({ room, participants, isConnected }: LiveKitVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!room || !containerRef.current) return;

    const container = containerRef.current;

    const handleTrackSubscribed = (
      track: RemoteTrack,
      _pub: RemoteTrackPublication,
      participant: Participant
    ) => {
      if (track.kind !== "video") return;

      // prevent duplicates
      const trackId = track.sid ?? "";
      if (trackId && container.querySelector(`[data-track="${trackId}"]`)) return;

      const el = track.attach();
      el.setAttribute("data-track", trackId);
      el.setAttribute("data-participant", participant.identity ?? "");

      el.autoplay = true;
      if ("playsInline" in el) (el as HTMLVideoElement).playsInline = true;
      el.muted = true; // REQUIRED for autoplay

      el.className = "w-full h-full object-cover";

      container.appendChild(el);

      console.log("🎥 Attached video:", participant.identity);
    };

    const handleTrackUnsubscribed = (track: RemoteTrack) => {
      track.detach().forEach((el) => el.remove());
      console.log("📴 Detached video:", track.sid);
    };

    room.on("trackSubscribed", handleTrackSubscribed);
    room.on("trackUnsubscribed", handleTrackUnsubscribed);

    // Attach already published tracks (host joined before viewer)
    room.remoteParticipants.forEach((participant) => {
      participant.trackPublications.forEach((pub) => {
        if (pub.track) {
          handleTrackSubscribed(pub.track as RemoteTrack, pub, participant);
        }
      });
    });

    return () => {
      room.off("trackSubscribed", handleTrackSubscribed);
      room.off("trackUnsubscribed", handleTrackUnsubscribed);
    };
  }, [room]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-black flex items-center justify-center"
    />
  );
}