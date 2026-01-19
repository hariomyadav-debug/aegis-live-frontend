/**
 * LiveKit Room Manager Context
 * Provides LiveKit room connection and state management across components
 */

"use client";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Room,
  RoomOptions,
  Participant,
  ParticipantEvent,
  RoomEvent,
  TrackEvent,
} from "livekit-client";

interface LiveKitContextType {
  room: Room | null;
  participants: Participant[];
  isConnecting: boolean;
  isConnected: boolean;
  error: string | null;
  connectToRoom: (roomName: string, userName: string, token: string) => Promise<void>;
  disconnectFromRoom: () => Promise<void>;
}

const LiveKitContext = createContext<LiveKitContextType | undefined>(undefined);

export function LiveKitProvider({ children }: { children: React.ReactNode }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);

  const connectToRoom = async (roomName: string, userName: string, token: string): Promise<void> => {
    try {
      setIsConnecting(true);
      setError(null);

      // Create room options
      const options: RoomOptions = {
        dynacast: true,
        adaptiveStream: true,
      };

      // Create new room instance
      const newRoom = new Room(options);
      roomRef.current = newRoom;

      // Set up event listeners
      newRoom.on(RoomEvent.ParticipantConnected, (participant: Participant) => {
        setParticipants((prev) => [...prev, participant]);
        participant.on(ParticipantEvent.TrackSubscribed, (track) => {
          // Track subscribed - video/audio is now available
        });
      });

      newRoom.on(RoomEvent.ParticipantDisconnected, (participant: Participant) => {
        setParticipants((prev) =>
          prev.filter((p) => p.identity !== participant.identity)
        );
      });

      newRoom.on(RoomEvent.LocalTrackPublished, () => {
        console.log("Local track published");
      });

      newRoom.on(RoomEvent.Disconnected, () => {
        setIsConnected(false);
        setParticipants([]);
      });

      // Connect to room
      await newRoom.connect(
        process.env.NEXT_PUBLIC_LIVEKIT_URL || "ws://localhost:7880",
        token
      );

      setRoom(newRoom);
      setIsConnected(true);
      setIsConnecting(false);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to connect to LiveKit";
      setError(errorMsg);
      setIsConnecting(false);
      throw err;
    }
  };

  const disconnectFromRoom = async () => {
    try {
      if (roomRef.current) {
        await roomRef.current.disconnect();
        setRoom(null);
        setIsConnected(false);
        setParticipants([]);
      }
    } catch (err) {
      console.error("Error disconnecting from room:", err);
    }
  };

  useEffect(() => {
    return () => {
      // Cleanup on unmount
      disconnectFromRoom();
    };
  }, []);

  const value: LiveKitContextType = {
    room,
    participants,
    isConnecting,
    isConnected,
    error,
    connectToRoom,
    disconnectFromRoom,
  };

  return (
    <LiveKitContext.Provider value={value}>
      {children}
    </LiveKitContext.Provider>
  );
}

export function useLiveKitRoom() {
  const context = useContext(LiveKitContext);
  if (context === undefined) {
    throw new Error("useLiveKitRoom must be used within LiveKitProvider");
  }
  return context;
}
