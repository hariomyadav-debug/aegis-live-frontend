# PeerJS to LiveKit Migration - Summary

## ✅ Changes Completed

### 1. **Frontend Hooks & Context**

#### Updated: `src/app/hooks/usePeerId.ts`
- **Removed**: PeerJS dependency and initialization
- **Added**: LiveKit participant ID generation
- **New Identifier**: Uses format `user_{userId}_{timestamp}_{random}`
- **Storage**: Maintains participant ID in cookies for persistence

#### Updated: `src/app/hooks/useLiveKitToken.ts`
- **Changed endpoint**: `/api/livekit/token` → `/api/livekit/ll`
- **Updated parameters**: Changed from `participantName` to `userId`
- **Authorization**: Adds Bearer token from authentication cookies
- **Response**: Returns LiveKit JWT token and server URL

#### Completed: `src/app/context/LiveKitContext.tsx`
- **Complete implementation** with full disconnect/cleanup logic
- **Exports**: `LiveKitProvider` component and `useLiveKitRoom()` hook
- **Features**:
  - Room connection management
  - Participant state tracking
  - Event listeners for connections/disconnections
  - Error handling and cleanup

### 2. **Components Updated**

#### `src/app/live/OpenLiveVideo.tsx`
- **Replaced**: `usePeerId()` with both `useLiveKit()` and `usePeerId()` (for compatibility)
- **Added**: `useLiveKitRoom()` context usage
- **New Features**:
  - LiveKit token request before connection
  - Automatic room connection on dialog open
  - Proper cleanup and disconnect on close
  - Socket emission with new participant identity
- **Connection Flow**:
  1. Request token from backend API
  2. Connect to LiveKit room with token
  3. Emit socket event for signaling
  4. Cleanup on close

### 3. **Package Dependencies**

**Current Status**:
- ✅ `livekit-client: ^2.16.1` - Already installed
- ✅ `livekit-server-sdk: ^0.5.0` - Already installed
- ✅ `peerjs` - Not in dependencies (already removed)

No package changes needed - your project is ready!

---

## 🔧 Backend Setup Required

### Implement Token Generation Endpoint

You must create an API endpoint to handle token generation securely:

**Endpoint**: `POST /api/livekit/ll`

**Required Environment Variables**:
```env
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret
LIVEKIT_URL=ws://your-livekit-server:7880
```

**Node.js/Express Example** (see `LIVEKIT_API_EXAMPLE.ts`):
```typescript
app.post('/api/livekit/ll', async (req, res) => {
  try {
    const { roomName, userId } = req.body;

    if (!roomName || !userId) {
      return res.status(400).json({ error: "roomName and userId required" });
    }

    const token = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      { identity: userId, ttl: "2h" }
    );

    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
    });

    const jwt = await token.toJwt();

    res.json({
      token: jwt,
      url: process.env.LIVEKIT_URL,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

See `LIVEKIT_BACKEND_SETUP.md` for detailed backend setup instructions.

---

## 📋 Frontend Integration Checklist

- [x] Replace PeerJS with LiveKit SDK
- [x] Update participant ID generation
- [x] Implement LiveKit context provider
- [x] Update OpenLiveVideo component
- [x] Update token request hook
- [ ] **Implement backend API endpoint** ← YOU NEED TO DO THIS
- [ ] Configure LiveKit server
- [ ] Test room connections
- [ ] Update video streaming for LiveKit tracks
- [ ] Handle participant video/audio rendering
- [ ] Add error handling and reconnection logic

---

## 🚀 Quick Start

### 1. Wrap App with LiveKitProvider

In your `layout.tsx`:
```typescript
import { LiveKitProvider } from "@/app/context/LiveKitContext";

export default function RootLayout({ children }) {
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

export default function MyComponent() {
  const { participantName, isInitialized } = useLiveKit();
  const { connectToRoom, disconnectFromRoom, room, participants } = useLiveKitRoom();

  const joinRoom = async (roomName, userId) => {
    try {
      const { token } = await requestLiveKitToken({
        roomName,
        userId,
      });
      await connectToRoom(roomName, participantName, token);
    } catch (error) {
      console.error("Failed to join:", error);
    }
  };

  return (
    <div>
      <button onClick={() => joinRoom("room-name", "user-id")}>Join</button>
      <button onClick={disconnectFromRoom}>Leave</button>
      <p>Participants: {participants.length}</p>
    </div>
  );
}
```

### 3. Environment Variables

Add to your `.env.local`:
```env
NEXT_PUBLIC_LIVEKIT_URL=ws://localhost:7880
```

---

## 📚 Key Files

| File | Purpose |
|------|---------|
| `src/app/hooks/usePeerId.ts` | Generate participant IDs |
| `src/app/hooks/useLiveKit.ts` | Participant name management |
| `src/app/hooks/useLiveKitToken.ts` | Request tokens from backend |
| `src/app/context/LiveKitContext.tsx` | LiveKit room management |
| `src/app/live/OpenLiveVideo.tsx` | Updated to use LiveKit |
| `LIVEKIT_BACKEND_SETUP.md` | Backend setup guide |
| `LIVEKIT_API_EXAMPLE.ts` | Backend API example code |

---

## 🔄 Architecture Overview

```
┌─────────────────────────────┐
│   Frontend (Next.js/React)  │
├─────────────────────────────┤
│  OpenLiveVideo Component    │
│   ↓ Uses Hooks              │
│  - useLiveKit()             │
│  - usePeerId()              │
│  - requestLiveKitToken()    │
│   ↓ Updates State via       │
│  - LiveKitContext           │
│   ↓ Connects to             │
│  LiveKit Server (WebRTC)    │
└─────────────────────────────┘
         ↓ HTTP
┌─────────────────────────────┐
│  Backend (Node.js/Express)  │
├─────────────────────────────┤
│  POST /api/livekit/ll       │
│  - Validate request         │
│  - Read API Key/Secret      │
│  - Generate JWT Token       │
│  - Return token + URL       │
└─────────────────────────────┘
         ↓ WebSocket
┌─────────────────────────────┐
│   LiveKit Server (SFU)      │
├─────────────────────────────┤
│  - Manage rooms             │
│  - Forward media            │
│  - Handle participants      │
└─────────────────────────────┘
```

---

## 🐛 Troubleshooting

### "Failed to connect to LiveKit"
1. Verify `NEXT_PUBLIC_LIVEKIT_URL` is correct
2. Check if LiveKit server is running
3. Verify firewall allows WebSocket (7880) connections

### "Failed to get LiveKit token"
1. Ensure backend `/api/livekit/ll` endpoint is running
2. Check environment variables: `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
3. Verify CORS configuration on backend

### Token generation fails on backend
1. Install `livekit-server-sdk`: `npm install livekit-server-sdk`
2. Verify environment variables are set
3. Check API key/secret validity

---

## 📖 Documentation

- **LiveKit Docs**: https://docs.livekit.io/
- **LiveKit SDK Reference**: https://docs.livekit.io/client-sdk/
- **Server SDK**: https://docs.livekit.io/server-apis/

---

## ⚠️ Important Notes

1. **Security**: Always generate tokens on your backend, never expose API secrets to frontend
2. **Token Expiration**: Tokens in this implementation expire after 2 hours
3. **Room Permissions**: Adjust `VideoGrants` based on your use case
4. **Media Handling**: Additional work needed to render video/audio from LiveKit tracks

---

## Next Steps

1. ✅ Frontend migration complete
2. ⏳ **Implement backend token endpoint** (REQUIRED)
3. ⏳ Setup LiveKit server (Docker or self-hosted)
4. ⏳ Test token generation and room connections
5. ⏳ Update video rendering for LiveKit tracks
6. ⏳ Add comprehensive error handling

**Good luck with your migration! 🚀**
