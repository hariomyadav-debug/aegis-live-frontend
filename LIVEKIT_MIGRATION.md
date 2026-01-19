# LiveKit Migration Guide

## Overview
This document outlines the migration from PeerJS to LiveKit SDK for WebRTC connections in the ReelBoost application.

## Changes Made

### 1. Removed PeerJS
- **File**: `package.json`
- **Change**: Removed `"peerjs": "^1.5.5"` dependency
- **Added**: `"livekit-server-sdk": "^0.5.0"` for server-side token generation

### 2. New Hook: `useLiveKit.ts`
**Location**: `src/app/hooks/useLiveKit.ts`

Replaces `usePeerId.ts` and provides:
- Unique participant name generation instead of peer ID
- Cookie-based persistence of participant identity
- Simplified initialization flag

**Usage**:
```typescript
const { participantName, isInitialized } = useLiveKit();
```

### 3. New Context: `LiveKitContext.tsx`
**Location**: `src/app/context/LiveKitContext.tsx`

Provides centralized LiveKit room management with:
- Room connection/disconnection
- Participant state management
- Event handling (participant connected/disconnected)
- Error handling

**Usage**:
```typescript
import { useLiveKitRoom } from "@/app/context/LiveKitContext";

const { room, participants, connectToRoom, disconnectFromRoom } = useLiveKitRoom();
```

### 4. Updated Components

#### `OpenLiveVideo.tsx`
- Replaced `usePeerId()` with `useLiveKit()`
- Changed from `peerId` to `participantName`
- Updated socket event to emit `participant_name` instead of `peer_id`

#### `ListenAllEvents.tsx`
- Replaced `usePeerId()` with `useLiveKit()`
- Updated join_live socket event to use `participant_name`
- Added `isInitialized` dependency check

#### `Live.tsx`
- **Note**: Uses `peer_id` from backend response (m3u8 URL for video stream)
- No changes needed - backend continues to provide stream URLs

### 5. Token Generation
**Location**: `src/app/hooks/useLiveKitToken.ts`

New service for requesting LiveKit access tokens from backend:
```typescript
const token = await requestLiveKitToken({
  roomName: "room_name",
  participantName: "user_123",
  canPublish: true,
  canPublish Data: true,
  canSubscribe: true,
});
```

## Backend Integration Steps

### 1. Create Token Generation Endpoint
Create an API endpoint at `/api/livekit/token` that:
- Validates the user is authenticated
- Generates a LiveKit access token using the LiveKit Server SDK
- Returns the token and LiveKit server URL

**Example (Node.js/Express)**:
```typescript
import { AccessToken, VideoGrants } from "livekit-server-sdk";

app.post("/api/livekit/token", async (req, res) => {
  const { roomName, participantName, canPublish, canPublishData, canSubscribe } = req.body;
  const userId = req.user.id; // From authentication

  const token = new AccessToken(
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!,
    {
      identity: participantName,
      grants: new VideoGrants({
        room: roomName,
        canPublish,
        canPublishData,
        canSubscribe,
      }),
    }
  );

  return res.json({
    token: await token.toJwt(),
    url: process.env.LIVEKIT_URL,
  });
});
```

### 2. Update Live Streaming Logic
The socket server should:
- Accept `participant_name` instead of `peer_id` in join_live event
- Manage LiveKit room memberships via backend
- Relay LiveKit room information to clients (room name, token)

### 3. Environment Variables
Set the following environment variables:

**Frontend (.env.local)**:
```
NEXT_PUBLIC_LIVEKIT_URL=ws://your-livekit-server:7880
```

**Backend (.env)**:
```
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret
LIVEKIT_URL=ws://your-livekit-server:7880
```

## Architecture

```
┌─────────────────────────────────────┐
│        ReelBoost Frontend           │
├─────────────────────────────────────┤
│  ┌─────────────────────────────────┐│
│  │   useLiveKit Hook               ││
│  │   (Participant Name)            ││
│  └────────────┬────────────────────┘│
│               │                      │
│  ┌────────────▼────────────────────┐│
│  │   LiveKitProvider Context       ││
│  │   (Room State Management)       ││
│  └────────────┬────────────────────┘│
│               │                      │
│  ┌────────────▼────────────────────┐│
│  │   WebRTC Components             ││
│  │   (Live.tsx, OpenLiveVideo.tsx) ││
│  └────────────┬────────────────────┘│
└───────────────┼─────────────────────┘
                │
        ┌───────┴────────┐
        │                │
    ┌───▼───┐     ┌──────▼──────┐
    │Backend│     │LiveKit Server│
    │Socket │     │   (WebRTC)   │
    └────────┘     └──────────────┘
```

## Migration Checklist

- [x] Remove PeerJS from package.json
- [x] Add livekit-server-sdk to package.json
- [x] Create useLiveKit.ts hook
- [x] Create LiveKitContext.tsx
- [x] Update OpenLiveVideo.tsx
- [x] Update ListenAllEvents.tsx
- [ ] Create backend token endpoint
- [ ] Update backend socket handlers for participant_name
- [ ] Add environment variables
- [ ] Test peer-to-peer connections
- [ ] Test group video calls
- [ ] Test screen sharing (if needed)
- [ ] Deploy and verify

## Key Differences from PeerJS

| Aspect | PeerJS | LiveKit |
|--------|--------|---------|
| **Identification** | Peer ID (auto-generated) | Participant Name (custom) |
| **Architecture** | P2P | Centralized SFU |
| **Setup** | Simple, client-side | Requires backend token + server |
| **Scalability** | Limited (P2P) | Excellent (SFU) |
| **Features** | Basic WebRTC | Rich media features |
| **Token Auth** | None | JWT-based |

## Next Steps

1. Set up LiveKit server (self-hosted or managed service)
2. Create token generation endpoint on backend
3. Update socket event handlers for participant management
4. Add wrap `LiveKitProvider` in your root layout if not already done
5. Test with multiple concurrent live streams
6. Monitor performance and adjust LiveKit settings

## Troubleshooting

### Token Generation Fails
- Verify backend API endpoint is accessible
- Check LIVEKIT_API_KEY and LIVEKIT_API_SECRET are set correctly
- Ensure user is authenticated before requesting token

### Cannot Connect to Room
- Verify LiveKit server is running and accessible
- Check LIVEKIT_URL matches server configuration
- Ensure firewall allows WebRTC traffic (UDP 50000-60000)

### No Video/Audio
- Check browser permissions for camera/microphone
- Verify canPublish/canSubscribe grants in token
- Check LiveKit server logs for connection issues

## Support & Resources

- [LiveKit Documentation](https://docs.livekit.io)
- [LiveKit Client SDK (JavaScript)](https://github.com/livekit/js-sdk)
- [LiveKit Server SDK (Node.js)](https://github.com/livekit/server-sdk-js)
