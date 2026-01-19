/**
 * LiveKit Token Generation Service
 * Generates access tokens for LiveKit room connections
 * 
 * Note: This should ideally be called from your backend to keep API keys secure.
 * The backend should validate the user and room authorization before issuing tokens.
 */

import Cookies from "js-cookie";
// import useApiPost from "../postData";

interface LiveKitTokenRequest {
  roomName: string;
  participantName: string;
  canPublish?: boolean;
  canPublishData?: boolean;
  canSubscribe?: boolean;
}

interface LiveKitTokenResponse {
  token: string;
  url: string;
}

export async function requestLiveKitToken(
  data: LiveKitTokenRequest
): Promise<LiveKitTokenResponse> {
  try {
    const token = Cookies.get("AegisLive_auth_token");

    // Call your backend endpoint to generate the token securely
    const response = await fetch("/api/livekit/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        roomName: data.roomName,
        participantName: data.participantName,
        canPublish: data.canPublish ?? true,
        canPublishData: data.canPublishData ?? true,
        canSubscribe: data.canSubscribe ?? true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to get LiveKit token: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error requesting LiveKit token:", error);
    throw error;
  }
}
