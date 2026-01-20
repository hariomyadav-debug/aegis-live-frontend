"use client";
import { useEffect, useState } from "react";
import Cookies from "js-cookie";

/**
 * LiveKit Participant ID Hook (replaces PeerJS usePeerId)
 * Generates or retrieves a unique identifier for the current participant in LiveKit
 * 
 * Note: This is now used for LiveKit participant identity instead of PeerJS peer IDs
 */
export default function usePeerId() {
  const [peerId, setPeerId] = useState<string | null>(null);

  useEffect(() => {
    // Check if we already have a participant ID in cookies
    const existingPeerId = Cookies.get("livekit_participant_id");

    if (existingPeerId) {
      setPeerId(existingPeerId);
      return;
    }

    // Generate a new unique participant ID for LiveKit
    // Format: user_{userId}_{timestamp}_{random}
    const userId = Cookies.get("AegisLive_user_id") || "anonymous";
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const participantId = `user_${userId}_${timestamp}_${random}`;

    // Save in state + cookie
    setPeerId(participantId);
    Cookies.set("livekit_participant_id", participantId, {
      secure: true,
      sameSite: "Strict",
      expires: 30,
    });
  }, []);

  return peerId;
}
