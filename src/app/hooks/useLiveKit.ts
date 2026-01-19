/**
 * LiveKit Integration Hook
 * Replaces PeerJS with LiveKit SDK for WebRTC connections
 * 
 * Features:
 * - Generate unique participant names
 * - Handle LiveKit token generation (call backend)
 * - Manage room connection
 * - Handle local tracks (audio/video)
 * - Provide participant info for signaling
 */

"use client";
import { useEffect, useState } from "react";
import Cookies from "js-cookie";

interface LiveKitConfig {
  serverUrl: string; // LiveKit server URL (e.g., ws://localhost:7880)
  apiKey: string;    // LiveKit API key
  apiSecret: string; // LiveKit API secret
}

export default function useLiveKit() {
  const [participantName, setParticipantName] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // Check if we already have a participant name in cookies
    const existingName = Cookies.get("livekit_participant");

    if (existingName) {
      setParticipantName(existingName);
      setIsInitialized(true);
      return;
    }

    // Generate a new unique participant name
    // Format: user_{timestamp}_{random}
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const userId = Cookies.get("AegisLive_user_id") || "anonymous";
    
    const newParticipantName = `user_${userId}_${timestamp}_${random}`;

    // Save in state + cookie
    setParticipantName(newParticipantName);
    Cookies.set("livekit_participant", newParticipantName, {
      secure: true,
      sameSite: "Strict",
      expires: 30,
    });
    
    setIsInitialized(true);
  }, []);

  return {
    participantName,
    isInitialized,
  };
}
