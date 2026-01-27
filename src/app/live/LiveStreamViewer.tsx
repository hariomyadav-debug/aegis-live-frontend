"use client";
import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { IoIosArrowBack } from "react-icons/io";
import { AiOutlineEye, AiOutlineHeart, AiOutlineGift } from "react-icons/ai";
import { MdSend, MdShare, MdMoreVert } from "react-icons/md";
import { useLiveKitRoom } from "../context/LiveKitContext";
import LiveKitVideo from "../components/LiveKitVideo";
import Cookies from "js-cookie";
import { socketInstance } from "../socket/socket";
import useLiveKit from "../hooks/useLiveKit";
import usePeerId from "../hooks/usePeerId";
import { requestLiveKitToken } from "../hooks/useLiveKitToken";

interface ChatMessage {
  id: string;
  userName: string;
  message: string;
  timestamp: number;
  userPic?: string;
}

interface LiveStreamViewerProps {
  roomId: string;
}

export default function LiveStreamViewer({ roomId }: LiveStreamViewerProps) {
  const router = useRouter();
  const params = useParams();
  const roomIdParam = params.roomId as string;
  const socket = socketInstance();
  const MyUserId = Cookies.get("AegisLive_user_id");
  const MyUserName = Cookies.get("AegisLive_user_name");
  
  const { room, participants, remoteParticipants, isConnected, connectToRoom, disconnectFromRoom, isReconnecting } = useLiveKitRoom();
  const { participantName, isInitialized } = useLiveKit();
  const peerId = usePeerId();
  
  const [liveData, setLiveData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewerCount, setViewerCount] = useState(0);
  const [likes, setLikes] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Remove loading state immediately since we're not fetching details
  useEffect(() => {
    setIsLoading(false);
  }, []);

  // Connect to LiveKit
  useEffect(() => {
    if (!isInitialized || !peerId || isConnecting || isConnected) return;

    const connect = async () => {
      setIsConnecting(true);
      try {
        console.log("🔌 Viewer: Requesting LiveKit token for room:", roomIdParam);
        const tokenResponse = await requestLiveKitToken({
          roomName: roomIdParam,
          userId: MyUserId || "anonymous",
          canPublish: false, // Viewers don't publish
          canSubscribe: true, // Viewers must subscribe to see the stream
          canPublishData: true, // Allow chat messages
        });

        if (tokenResponse?.token) {
          console.log("✅ Viewer: Token received, connecting to room:", roomIdParam);
          await connectToRoom(roomIdParam, peerId, tokenResponse.token);
          console.log("✅ Viewer: Connected to room:", roomIdParam);
          
          // Log room state after connection
          setTimeout(() => {
            if (room) {
              console.log("📊 Room state after connection:", {
                remoteParticipants: room.remoteParticipants ? (room.remoteParticipants as Map<string, any>).size : 0,
                localParticipant: room.localParticipant?.identity,
              });
              
              // Check for remote participants
              if (room.remoteParticipants) {
                const remoteMap = room.remoteParticipants as Map<string, any>;
                console.log(`👥 Found ${remoteMap.size} remote participants`);
                remoteMap.forEach((participant: any) => {
                  const pubs = participant.getTrackPublications();
                  console.log(`   - ${participant.identity}: ${pubs.length} track publications`);
                  pubs.forEach((pub: any) => {
                    console.log(`     * ${pub.kind}: subscribed=${pub.isSubscribed}, hasTrack=${!!pub.track}`);
                  });
                });
              }
            }
          }, 2000);
        } else {
          console.error("❌ Viewer: No token received");
        }
      } catch (error) {
        console.error("❌ Viewer: Failed to connect to LiveKit:", error);
      } finally {
        setIsConnecting(false);
      }
    };

    connect();
  }, [isInitialized, peerId, roomIdParam, connectToRoom, isConnected, isConnecting, MyUserId]);

  // Listen for socket events
  useEffect(() => {
    if (!socket) return;

    const handleChatMessage = (data: any) => {
      const newMsg: ChatMessage = {
        id: `${Date.now()}-${Math.random()}`,
        userName: data.user_name || "User",
        message: data.message,
        timestamp: data.timestamp || Date.now(),
        userPic: data.user_pic,
      };
      setMessages((prev) => [...prev, newMsg]);
    };

    const handleViewerUpdate = (data: { count: number }) => {
      setViewerCount(data.count);
    };

    const handleLikeUpdate = (data: { likes: number }) => {
      setLikes(data.likes);
    };

    socket.on("live_chat_message", handleChatMessage);
    socket.on("viewer_count_update", handleViewerUpdate);
    socket.on("like_update", handleLikeUpdate);

    return () => {
      socket.off("live_chat_message", handleChatMessage);
      socket.off("viewer_count_update", handleViewerUpdate);
      socket.off("like_update", handleLikeUpdate);
    };
  }, [socket]);

  // Auto scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle send message
  const handleSendMessage = () => {
    if (!newMessage.trim() || !socket) return;

    socket.emit("send_live_chat", {
      room_name: roomIdParam,
      user_id: MyUserId,
      user_name: MyUserName || "User",
      message: newMessage,
    });

    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random()}`,
      userName: MyUserName || "User",
      message: newMessage,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, msg]);
    setNewMessage("");
  };

  // Handle like
  const handleLike = () => {
    if (socket) {
      socket.emit("send_like", {
        room_name: roomIdParam,
        user_id: MyUserId,
      });
      setLikes((prev) => prev + 1);
    }
  };

  // Handle back
  const handleBack = () => {
    disconnectFromRoom();
    router.back();
  };

  // Handle share
  const handleShare = () => {
    const shareUrl = `${window.location.origin}/live/${roomIdParam}`;
    if (navigator.share) {
      navigator.share({
        title: liveData?.live_title || "Live Stream",
        url: shareUrl,
      });
    } else {
      navigator.clipboard.writeText(shareUrl);
      alert("Link copied to clipboard!");
    }
  };

  if (isLoading) {
    return (
      <div className="w-screen h-screen bg-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500"></div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-dark overflow-hidden flex">
      {/* Left Side: Chat Section */}
      <div className="w-80 bg-dark border-r border-gray-700 flex flex-col hidden md:flex">
        {/* Chat Header */}
        <div className="px-4 py-3 border-b border-gray-700 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-primary">Live Chat</h3>
          <span className="text-xs text-gray-500">{viewerCount} watching</span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              <p className="text-sm">No messages yet. Say hello!</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="text-sm">
                <div className="flex gap-2 items-center">
                  {msg.userPic ? (
                    <img src={msg.userPic} alt={msg.userName} className="w-5 h-5 rounded-full" />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                      <span className="text-xs text-white">{msg.userName[0]?.toUpperCase()}</span>
                    </div>
                  )}
                  <span className="font-semibold text-orange-500 text-xs">{msg.userName}</span>
                  <span className="text-gray-500 text-xs">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p className="text-gray-300 mt-0.5 ml-7 break-words">{msg.message}</p>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="px-4 py-3 border-t border-gray-700">
          <div className="flex gap-2">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Write a message..."
              className="flex-1 bg-gray-800 text-primary placeholder-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-green"
            />
            <button
              onClick={handleSendMessage}
              disabled={!newMessage.trim()}
              className="p-2 bg-green hover:bg-green/80 disabled:bg-gray-600 text-white rounded-lg transition flex items-center justify-center"
            >
              <MdSend size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Center: Video Section */}
      <div className="flex-1 relative bg-black flex items-center justify-center">
        {/* Video Player */}
        {isConnected && room ? (
          <div className="w-full h-full">
            <LiveKitVideo
              room={room}
              participants={participants}
              isConnected={isConnected}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500 mb-4"></div>
            <p className="text-primary">{isConnecting ? "Connecting..." : "Waiting for host..."}</p>
            {room && !isConnected && (
              <p className="text-gray-400 text-sm mt-2">Room exists but not connected</p>
            )}
          </div>
        )}

        {/* Top Left: Back Button + Host Info */}
        <div className="absolute top-4 left-4 z-20 flex items-center gap-3">
          <button
            onClick={handleBack}
            className="p-2 bg-dark/50 hover:bg-dark/80 rounded-full transition"
          >
            <IoIosArrowBack size={24} className="text-white" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full overflow-hidden">
              <Image
                src={liveData?.Live_hosts?.[0]?.User?.profile_pic || "/default-avatar.svg"}
                alt="Host"
                width={32}
                height={32}
                unoptimized
              />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">{liveData?.Live_hosts?.[0]?.User?.user_name || "Host"}</h3>
              <p className="text-xs text-gray-400">{viewerCount} viewers</p>
            </div>
          </div>
        </div>

        {/* Top Right: Action Buttons */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button
            onClick={handleShare}
            className="p-2 bg-dark/50 hover:bg-dark/80 rounded-full transition"
            title="Share"
          >
            <MdShare size={20} className="text-white" />
          </button>
          <button
            className="p-2 bg-dark/50 hover:bg-dark/80 rounded-full transition"
            title="More"
          >
            <MdMoreVert size={20} className="text-white" />
          </button>
        </div>

        {/* Bottom Actions: Like & Gift */}
        <div className="absolute bottom-4 left-4 z-20 flex items-center gap-3">
          <button
            onClick={handleLike}
            className="flex items-center gap-1 px-3 py-1.5 bg-dark/50 hover:bg-dark/80 rounded-full transition"
          >
            <AiOutlineHeart size={20} className="text-red-500" />
            <span className="text-sm text-white">{likes}</span>
          </button>
          <button
            className="flex items-center gap-1 px-3 py-1.5 bg-dark/50 hover:bg-dark/80 rounded-full transition"
            title="Send Gift"
          >
            <AiOutlineGift size={20} className="text-pink-500" />
          </button>
        </div>

        {/* Live Badge */}
        <div className="absolute top-4 left-20 z-20 bg-red-600 px-3 py-1 rounded-full">
          <span className="text-xs font-semibold text-white">LIVE</span>
        </div>
      </div>

      {/* Mobile Chat (visible only on small screens) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-dark border-t border-gray-700 p-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
            placeholder="Say something..."
            className="flex-1 bg-gray-800 text-primary placeholder-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-green"
          />
          <button
            onClick={handleSendMessage}
            className="p-2 bg-green text-white rounded-lg"
          >
            <MdSend size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

