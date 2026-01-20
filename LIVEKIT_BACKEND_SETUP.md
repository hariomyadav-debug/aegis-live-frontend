# LiveKit Backend Setup Guide

## Backend Token Generation API

The frontend requires a backend endpoint to generate secure LiveKit tokens. Here's the implementation:

### Node.js/Express Backend Implementation

#### 1. Install Dependencies
```bash
npm install livekit-server-sdk
```

#### 2. API Endpoint: POST `/api/livekit/ll`

```typescript
import express from "express";
import { AccessToken, VideoGrants } from "livekit-server-sdk";

const app = express();

app.post("/api/livekit/ll", async (req, res) => {
  try {
    const { roomName, userId } = req.body;

    // Validate input
    if (!roomName || !userId) {
      return res.status(400).json({
        error: "roomName and userId are required",
      });
    }

    // Validate environment variables
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!apiKey || !apiSecret) {
      console.error(
        "Missing LIVEKIT_API_KEY or LIVEKIT_API_SECRET environment variables"
      );
      return res.status(500).json({
        error: "Server configuration error",
      });
    }

    // Create access token
    const token = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      ttl: "2h", // Token expires in 2 hours
    });

    // Grant permissions
    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    // Generate JWT
    const jwt = await token.toJwt();

    // Return token and URL
    res.json({
      token: jwt,
      url: process.env.LIVEKIT_URL || "ws://localhost:7880",
    });
  } catch (err) {
    console.error("Token generation error:", err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to generate token",
    });
  }
});

app.listen(3001, () => {
  console.log("Server running on port 3001");
});
```

### Environment Variables

Add these to your `.env` or `.env.local`:

```env
LIVEKIT_API_KEY=your_api_key_here
LIVEKIT_API_SECRET=your_api_secret_here
LIVEKIT_URL=ws://localhost:7880
NEXT_PUBLIC_LIVEKIT_URL=ws://localhost:7880
```

## Frontend Integration

### 1. Setup LiveKit Provider

Wrap your app with `LiveKitProvider` in `layout.tsx`:

```typescript
import { LiveKitProvider } from "@/app/context/LiveKitContext";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html>
      <body>
        <LiveKitProvider>
          {children}
        </LiveKitProvider>
      </body>
    </html>
  );
}
```

### 2. Use LiveKit in Components

```typescript
"use client";
import { useLiveKitRoom } from "@/app/context/LiveKitContext";
import useLiveKit from "@/app/hooks/useLiveKit";
import { requestLiveKitToken } from "@/app/hooks/useLiveKitToken";

export default function LiveComponent() {
  const { participantName, isInitialized } = useLiveKit();
  const { connectToRoom, disconnectFromRoom, room, participants } =
    useLiveKitRoom();

  const joinRoom = async (roomName: string, userId: string) => {
    try {
      // Request token from backend
      const { token, url } = await requestLiveKitToken({
        roomName,
        userId,
      });

      // Connect to room
      await connectToRoom(roomName, participantName!, token);

      console.log("Connected to LiveKit room");
    } catch (error) {
      console.error("Failed to join room:", error);
    }
  };

  const leaveRoom = async () => {
    await disconnectFromRoom();
    console.log("Left LiveKit room");
  };

  return (
    <div>
      <button onClick={() => joinRoom("test-room", "user-123")}>
        Join Room
      </button>
      <button onClick={leaveRoom}>Leave Room</button>
      <p>Participants: {participants.length}</p>
    </div>
  );
}
```

## LiveKit Server Setup

### Using Docker

```bash
# Pull the LiveKit server image
docker pull livekit/livekit-server

# Run LiveKit server
docker run --rm \
  -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  -p 6831:6831/udp \
  -e LIVEKIT_API_KEY=devkey \
  -e LIVEKIT_API_SECRET=secret \
  livekit/livekit-server \
  --dev
```

### Using Docker Compose

```yaml
version: "3.8"

services:
  livekit:
    image: livekit/livekit-server:latest
    ports:
      - "7880:7880"
      - "7881:7881"
      - "7882:7882/udp"
      - "6831:6831/udp"
    environment:
      LIVEKIT_API_KEY: devkey
      LIVEKIT_API_SECRET: secret
      LIVEKIT_LOG_LEVEL: info
    volumes:
      - ./livekit.yaml:/etc/livekit.yaml
```

## Key Differences from PeerJS

| Feature | PeerJS | LiveKit |
|---------|--------|---------|
| Peer ID | Generated locally | Generated server-side (via token) |
| Connection | P2P only | SFU (Selective Forwarding Unit) |
| Scalability | Limited (mesh networks) | Highly scalable |
| Media Quality | Basic | Adaptive bitrate streaming |
| Room Management | Manual | Server managed |
| Token | Not required | JWT token (server-signed) |

## Migration Checklist

- [x] Replace `usePeerId()` with `useLiveKit()`
- [x] Implement `LiveKitContext` for room management
- [x] Update `useLiveKitToken` to call backend API `/api/livekit/ll`
- [x] Update `OpenLiveVideo.tsx` to use LiveKit connection
- [ ] Implement backend token generation endpoint
- [ ] Add LiveKit server configuration
- [ ] Test room connections
- [ ] Update video streaming components
- [ ] Update message components for video calls
- [ ] Add participant event handling
- [ ] Implement error handling and reconnection logic

## Troubleshooting

### Connection Issues

1. **"Failed to connect to LiveKit"**
   - Verify `NEXT_PUBLIC_LIVEKIT_URL` is correct
   - Ensure LiveKit server is running
   - Check firewall rules for WebSocket connections

2. **"Failed to get LiveKit token"**
   - Verify backend endpoint is running
   - Check API key and secret in environment variables
   - Ensure proper CORS configuration

3. **Participants not appearing**
   - Verify participant permissions in token
   - Check `canPublish` and `canSubscribe` settings
   - Monitor browser console for errors

### Performance Optimization

1. **Enable Dynacast**
   ```typescript
   const options: RoomOptions = {
     dynacast: true, // Only send necessary video quality
     adaptiveStream: true, // Adjust bitrate based on network
   };
   ```

2. **Handle Track Events**
   ```typescript
   participant.on(ParticipantEvent.TrackSubscribed, (track) => {
     // Video/audio is now available
   });
   ```

## Next Steps

1. Implement the backend API endpoint
2. Configure LiveKit server
3. Test token generation
4. Update video streaming components to use LiveKit tracks
5. Implement participant-specific video/audio rendering
6. Add reconnection and error handling

For more information, visit: https://docs.livekit.io/
