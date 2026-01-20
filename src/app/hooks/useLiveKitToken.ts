/**
 * LiveKit Token Generation Service
 * Generates access tokens for LiveKit room connections
 * 
 * Calls the backend endpoint to generate secure tokens.
 * The backend validates the user and room authorization before issuing tokens.
 */

import Cookies from "js-cookie";

interface LiveKitTokenRequest {
  roomName: string;
  userId: string;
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
    // This endpoint should use AccessToken from livekit-server-sdk
    const response = await fetch(
  `${process.env.NEXT_PUBLIC_API_URL}/livekit/ll`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      roomName: data.roomName,
      userId: data.userId,
      canPublish: data.canPublish ?? true,
      canPublishData: data.canPublishData ?? true,
      canSubscribe: data.canSubscribe ?? true,
    }),
  }
);


    if (!response.ok) {
      throw new Error(`Failed to get LiveKit token: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error requesting LiveKit token:", error);
    throw error;
  }
}
