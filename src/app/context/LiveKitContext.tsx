/**
 * LiveKit Room Manager Context - FIXED VERSION
 * Provides LiveKit room connection and state management across components
 */

"use client";
import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import {
  Room,
  RoomOptions,
  Participant,
  ParticipantEvent,
  RoomEvent,
  TrackPublication,
  RemoteParticipant,
  LocalTrack,
  ConnectionState,
} from "livekit-client";

interface LiveKitContextType {
  room: Room | null;
  participants: Participant[];
  remoteParticipants: RemoteParticipant[];
  isConnecting: boolean;
  isConnected: boolean;
  isReconnecting: boolean;
  error: string | null;
  connectToRoom: (roomName: string, userName: string, token: string) => Promise<void>;
  disconnectFromRoom: () => Promise<void>;
  publishTracks: (tracks: LocalTrack[]) => Promise<void>;
  unpublishAllTracks: () => void;
}

const LiveKitContext = createContext<LiveKitContextType | undefined>(undefined);

export function LiveKitProvider({ children }: { children: React.ReactNode }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const isSyncingRef = useRef<boolean>(false);
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Function to sync participants from room - FIXED VERSION
  const syncParticipantsFromRoom = useCallback((currentRoom: Room) => {
    if (isSyncingRef.current) {
      console.log("⏭️ Skipping sync - already in progress");
      return;
    }

    isSyncingRef.current = true;

    try {
      const allParticipants: Participant[] = [];
      const remoteOnly: RemoteParticipant[] = [];

      // Add local participant
      if (currentRoom.localParticipant) {
        allParticipants.push(currentRoom.localParticipant);
      }

      // Get remote participants directly from the Map
      if (currentRoom.remoteParticipants) {
        const remoteMap = currentRoom.remoteParticipants as Map<string, RemoteParticipant>;
        console.log("🔄 Syncing remote participants, count:", remoteMap.size);

        // Iterate through the Map
        remoteMap.forEach((participant: RemoteParticipant) => {
          console.log(`   📡 Adding remote participant: ${participant.identity}`);
          allParticipants.push(participant);
          remoteOnly.push(participant);
        });
      }

      console.log("📊 Total participants:", allParticipants.length, "Remote:", remoteOnly.length);

      // Always update state - React will handle if it's the same
      setParticipants([...allParticipants]);
      setRemoteParticipants([...remoteOnly]);
    } catch (error) {
      console.error("❌ Error syncing participants:", error);
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  // Debounced sync to avoid excessive updates
  const debouncedSync = useCallback((currentRoom: Room) => {
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }
    syncTimeoutRef.current = setTimeout(() => {
      syncParticipantsFromRoom(currentRoom);
    }, 100);
  }, [syncParticipantsFromRoom]);

  // Effect to sync participants when room changes
  useEffect(() => {
    if (!room) return;

    console.log("🔧 Setting up room event handlers");

    // Handler for individual participant connection
    const handleParticipantConnected = (participant: Participant) => {
      console.log("👤 Participant connected:", participant.identity);
      
      // For remote participants, set up track event listeners
      if (participant.identity !== room.localParticipant?.identity) {
        const remoteParticipant = participant as RemoteParticipant;
        
        // Log existing tracks
        const trackPubs = remoteParticipant.trackPublications;
        console.log(`   📹 Participant has ${trackPubs.size} track publications`);
        trackPubs.forEach((pub) => {
          console.log(`      - ${pub.kind}: subscribed=${pub.isSubscribed}, enabled=${pub.isEnabled}, trackSid=${pub.trackSid}`);
        });
      }
      
      syncParticipantsFromRoom(room);
    };

    const handleParticipantDisconnected = (participant: Participant) => {
      console.log("👤 Participant disconnected:", participant.identity);
      syncParticipantsFromRoom(room);
    };

    const handleTrackSubscribed = (_track: any, _publication: any, participant: Participant) => {
      console.log("📺 Track subscribed from:", participant?.identity);
      debouncedSync(room);
    };

    const handleTrackUnsubscribed = (_track: any, _publication: any, participant: Participant) => {
      console.log("📴 Track unsubscribed from:", participant?.identity);
      debouncedSync(room);
    };

    const handleReconnecting = () => {
      console.log("🔄 Reconnecting to room...");
      setIsReconnecting(true);
    };

    const handleReconnected = () => {
      console.log("✅ Reconnected to room!");
      setIsReconnecting(false);
      syncParticipantsFromRoom(room);
    };

    const handleDisconnected = () => {
      console.log("🔌 Disconnected from room");
      setIsConnected(false);
      setIsReconnecting(false);
      setParticipants([]);
      setRemoteParticipants([]);
    };

    const handleConnectionStateChanged = (state: ConnectionState) => {
      console.log("🔌 Connection state changed:", state);
      if (state === 'connected') {
        setIsConnected(true);
        setIsConnecting(false);
        // Sync participants when connection is established
        setTimeout(() => syncParticipantsFromRoom(room), 500);
      } else if (state === 'disconnected') {
        setIsConnected(false);
        setIsReconnecting(false);
      } else if (state === 'connecting') {
        setIsConnecting(true);
      }
    };

    // Register event listeners
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected);
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected);
    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed);
    room.on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed);
    room.on(RoomEvent.Reconnecting, handleReconnecting);
    room.on(RoomEvent.Reconnected, handleReconnected);
    room.on(RoomEvent.Disconnected, handleDisconnected);
    room.on(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged);

    // Initial sync
    syncParticipantsFromRoom(room);

    return () => {
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected);
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected);
      room.off(RoomEvent.TrackSubscribed, handleTrackSubscribed);
      room.off(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed);
      room.off(RoomEvent.Reconnecting, handleReconnecting);
      room.off(RoomEvent.Reconnected, handleReconnected);
      room.off(RoomEvent.Disconnected, handleDisconnected);
      room.off(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged);
    };
  }, [room, syncParticipantsFromRoom, debouncedSync]);

  const connectToRoom = useCallback(
    async (roomName: string, userName: string, token: string): Promise<void> => {
      try {
        // Prevent duplicate connections
        if (roomRef.current && isConnected) {
          console.warn("⚠️ Already connected to a room");
          return;
        }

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

        // Connect to room (options unchanged from pre-chat behavior)
        const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || 'wss://livekit.aegislive.com';
        console.log('🔌 Connecting to LiveKit URL:', livekitUrl);
        console.log('🎯 Room name:', roomName);
        console.log('👤 User name:', userName);

        await newRoom.connect(livekitUrl, token, { autoSubscribe: true });

        console.log('✅ Connected successfully!');
        console.log('   Local participant:', newRoom.localParticipant?.identity);
        console.log('   Connection state:', newRoom.state);

        // Set room state AFTER connection is successful
        setRoom(newRoom);
        setIsConnected(true);
        setIsConnecting(false);
        
        // Initial sync of participants with multiple attempts
        console.log("🔄 Starting initial participant sync...");
        
        const performInitialSync = () => {
          if (newRoom.remoteParticipants) {
            const remoteMap = newRoom.remoteParticipants as Map<string, RemoteParticipant>;
            console.log("🔍 Remote participants check:", remoteMap.size);
            
            if (remoteMap.size > 0) {
              remoteMap.forEach((participant: RemoteParticipant) => {
                console.log(`   👤 Remote: ${participant.identity}`);
                console.log(`      Connection quality: ${participant.connectionQuality}`);

                // Check for tracks
                const pubs = participant.trackPublications;
                console.log(`      Track publications: ${pubs.size}`);
                pubs.forEach((pub) => {
                  console.log(`         - ${pub.kind}: sub=${pub.isSubscribed}, track=${!!pub.track}, sid=${pub.trackSid}`);
                });
              });
            } else {
              console.log("   ⚠️ No remote participants yet");
            }
            
            // Sync participants
            syncParticipantsFromRoom(newRoom);
          }
        };

        // Perform multiple sync attempts with delays
        performInitialSync(); // Immediate
        setTimeout(performInitialSync, 500); // After 500ms
        setTimeout(performInitialSync, 1500); // After 1.5s
        setTimeout(performInitialSync, 3000); // After 3s
        
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Failed to connect to LiveKit";
        console.error("❌ LiveKit connection error:", errorMsg);
        setError(errorMsg);
        setIsConnecting(false);
        setIsConnected(false);
        throw err;
      }
    },
    [isConnected, syncParticipantsFromRoom]
  );

  const disconnectFromRoom = useCallback(async () => {
    try {
      console.log("🔌 Disconnecting from room...");
      
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
      
      if (roomRef.current) {
        await roomRef.current.disconnect();
        setRoom(null);
        setIsConnected(false);
        setParticipants([]);
        setRemoteParticipants([]);
        roomRef.current = null;
        console.log("✅ Disconnected successfully");
      }
    } catch (err) {
      console.error("❌ Error disconnecting from room:", err);
    }
  }, []);

  const publishTracks = useCallback(async (tracks: LocalTrack[]): Promise<void> => {
    if (!roomRef.current) {
      console.warn("⚠️ Cannot publish tracks: room not connected");
      return;
    }

    try {
      console.log("📤 Publishing", tracks.length, "tracks to room");
      
      const localParticipant = roomRef.current.localParticipant;
      if (!localParticipant) {
        console.warn("⚠️ No local participant found");
        return;
      }

      for (const track of tracks) {
        await localParticipant.publishTrack(track);
        console.log("✅ Published track:", track.kind);
      }
      
      syncParticipantsFromRoom(roomRef.current);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to publish tracks";
      console.error("❌ Error publishing tracks:", errorMsg);
      throw err;
    }
  }, [syncParticipantsFromRoom]);

  const unpublishAllTracks = useCallback(() => {
    if (!roomRef.current) {
      console.warn("⚠️ Cannot unpublish tracks: room not connected");
      return;
    }

    try {
      console.log("📤 Unpublishing all tracks from room");
      const localParticipant = roomRef.current.localParticipant;
      if (localParticipant) {
        localParticipant.trackPublications.forEach((publication) => {
          if (publication.track) {
            localParticipant.unpublishTrack(publication.track);
            console.log("✅ Unpublished track:", publication.track.kind);
          }
        });
      }
    } catch (err) {
      console.error("❌ Error unpublishing tracks:", err);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
      disconnectFromRoom();
    };
  }, [disconnectFromRoom]);

  const value: LiveKitContextType = {
    room,
    participants,
    remoteParticipants,
    isConnecting,
    isConnected,
    isReconnecting,
    error,
    connectToRoom,
    disconnectFromRoom,
    publishTracks,
    unpublishAllTracks,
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