"use client";
import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { IoIosArrowBack } from "react-icons/io";
import { MdSend, MdShare, MdVolumeOff, MdVolumeUp } from "react-icons/md";
import { HiUserGroup } from "react-icons/hi";
import { FaShieldAlt, FaGift } from "react-icons/fa";
import { BiMessageDetail } from "react-icons/bi";
import { useLiveKitRoom } from "../context/LiveKitContext";
import LiveKitVideo from "../components/LiveKitVideo";
import Cookies from "js-cookie";
import { socketInstance } from "../socket/socket";
import useLiveKit from "../hooks/useLiveKit";
import usePeerId from "../hooks/usePeerId";
import { requestLiveKitToken } from "../hooks/useLiveKitToken";
import { useLiveChat } from "./useLiveChat";
import { getStreamChatRoom } from "./chatApi";

interface GiftItem {
  id: string;
  emoji: string;
  count: number;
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
  const [viewerCount, setViewerCount] = useState(58);
  const [likes, setLikes] = useState(0);
  const [coins, setCoins] = useState(999);
  const [newMessage, setNewMessage] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [streamDuration, setStreamDuration] = useState(0);
  const [hostName, setHostName] = useState("Sabrina");
  const [videoBgColor, setVideoBgColor] = useState("rgba(180, 180, 180, 0.4)");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [selectedGiftAmount, setSelectedGiftAmount] = useState(1);
  const [isViewersModalOpen, setIsViewersModalOpen] = useState(false);
  
  const [chatRoomId, setChatRoomId] = useState<string>(roomIdParam);
  const { messages, typingUsers, sendMessage, emitTyping } = useLiveChat(chatRoomId, MyUserId || undefined);
  const [gifts, setGifts] = useState<GiftItem[]>([
    { id: '1', emoji: '💕', count: 8 },
    { id: '2', emoji: '🎁', count: 8 },
    { id: '3', emoji: '🎉', count: 10 },
    { id: '4', emoji: '🎺', count: 14 },
    { id: '5', emoji: '🎂', count: 39 },
    { id: '6', emoji: '💐', count: 49 },
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Gift catalog for modal
  const giftCatalog = [
    { id: 1, name: 'Like', emoji: '💕', price: 0, badge: 'FREE' },
    { id: 2, name: 'Heart', emoji: '❤️', price: 8 },
    { id: 3, name: 'Strawberry', emoji: '🍓', price: 10 },
    { id: 4, name: 'Lucky Bell', emoji: '🔔', price: 14 },
    { id: 5, name: 'Coffee', emoji: '☕', price: 39 },
    { id: 6, name: 'Wine Glass', emoji: '🍷', price: 49 },
    { id: 7, name: 'Dart', emoji: '🎯', price: 49 },
    { id: 8, name: 'Rose', emoji: '🌹', price: 59 },
  ];

  const quickAmounts = [10, 100, 1000];

  // Mock data for viewers and gift senders
  const giftSenders = [
    { 
      id: 1, 
      rank: 1,
      name: 'HERO', 
      level: 22,
      avatar: '/default-avatar.svg',
      badges: ['🏆', '⚡', '⚡', '💎', '💎', '✅', '✅', '✅', '✅'],
      coins: 15,
      isVip: true
    },
    { 
      id: 2, 
      rank: 2,
      name: '💖 SANJU 💖', 
      level: 17,
      avatar: '/default-avatar.svg',
      badges: [],
      coins: 0,
      isVip: false
    },
    { 
      id: 3, 
      rank: 3,
      name: 'Ahmed', 
      level: 9,
      avatar: '/default-avatar.svg',
      badges: [],
      coins: 0,
      isVip: false
    },
    { 
      id: 4, 
      rank: 4,
      name: 'Lokesh Chellaiya', 
      level: 0,
      avatar: null,
      badges: [],
      coins: 0,
      isVip: false
    },
    { 
      id: 5, 
      rank: 5,
      name: 'Vrishti', 
      level: 6,
      avatar: '/default-avatar.svg',
      badges: [],
      coins: 0,
      isVip: false
    },
  ];

  const viewerStats = {
    totalGifts: 15,
    totalViewers: 56,
    vipViewers: 0
  };

  // Extract dominant color from video
  useEffect(() => {
    if (!room || !isConnected) return;

    const extractColorFromVideo = () => {
      try {
        const videoElements = document.querySelectorAll('video');
        if (videoElements.length === 0) return;

        const video = videoElements[0];
        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }
        
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx || !video.videoWidth || !video.videoHeight) return;

        canvas.width = 50;
        canvas.height = 50;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        let r = 0, g = 0, b = 0;
        const pixelCount = data.length / 4;

        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }

        r = Math.floor(r / pixelCount);
        g = Math.floor(g / pixelCount);
        b = Math.floor(b / pixelCount);

        setVideoBgColor(`rgba(${r}, ${g}, ${b}, 0.4)`);
      } catch (error) {
        console.error('Error extracting video color:', error);
      }
    };

    const interval = setInterval(extractColorFromVideo, 2000);
    return () => clearInterval(interval);
  }, [room, isConnected]);

  // Timer function
  useEffect(() => {
    if (isConnected) {
      timerIntervalRef.current = setInterval(() => {
        setStreamDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      setStreamDuration(0);
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [isConnected]);

  const formatTime = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleMute = () => {
    if (room) {
      room.remoteParticipants.forEach((participant) => {
        participant.audioTrackPublications.forEach((publication) => {
          if (publication.track) {
            publication.setEnabled(isMuted);
          }
        });
      });
      setIsMuted(!isMuted);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/live/${roomIdParam}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Watch ${hostName}'s live stream`,
          text: `Join me watching ${hostName} live!`,
          url: shareUrl,
        });
      } catch (error) {
        console.log('Share cancelled or failed:', error);
        copyToClipboard(shareUrl);
      }
    } else {
      copyToClipboard(shareUrl);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      alert('Live stream link copied to clipboard!');
    }).catch((error) => {
      console.error('Failed to copy:', error);
    });
  };

  useEffect(() => {
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (room && room.remoteParticipants.size > 0) {
      const firstParticipant = Array.from(room.remoteParticipants.values())[0];
      if (firstParticipant?.identity) {
        setHostName(firstParticipant.identity);
      }
    } else if (liveData?.Live_hosts?.[0]?.User?.user_name) {
      setHostName(liveData.Live_hosts[0].User.user_name);
    }
  }, [room, remoteParticipants, liveData]);

  useEffect(() => {
    if (!roomIdParam) return;
    const token = Cookies.get("AegisLive_auth_token");
    getStreamChatRoom(roomIdParam, token).then((resolved) => {
      if (resolved && resolved !== roomIdParam) {
        setChatRoomId(resolved);
      }
    });
  }, [roomIdParam]);

  useEffect(() => {
    if (!isInitialized || !peerId || isConnecting || isConnected) return;

    const connect = async () => {
      setIsConnecting(true);
      try {
        console.log("🔌 Viewer: Requesting LiveKit token for room:", roomIdParam);
        const tokenResponse = await requestLiveKitToken({
          roomName: roomIdParam,
          userId: MyUserId || "anonymous",
          canPublish: false,
          canSubscribe: true,
          canPublishData: true,
        });

        if (tokenResponse?.token) {
          console.log("✅ Viewer: Token received, connecting to room:", roomIdParam);
          await connectToRoom(roomIdParam, peerId, tokenResponse.token);
          console.log("✅ Viewer: Connected to room:", roomIdParam);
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

  useEffect(() => {
    if (!socket) return;

    const handleViewerUpdate = (data: { count: number }) => {
      setViewerCount(data.count);
    };

    const handleLikeUpdate = (data: { likes: number }) => {
      setLikes(data.likes);
    };

    socket.on("viewer_count_update", handleViewerUpdate);
    socket.on("like_update", handleLikeUpdate);

    return () => {
      socket.off("viewer_count_update", handleViewerUpdate);
      socket.off("like_update", handleLikeUpdate);
    };
  }, [socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;
    const text = newMessage;
    setNewMessage("");
    sendMessage(text);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    emitTyping();
  };

  const handleLike = () => {
    if (socket) {
      socket.emit("send_like", {
        room_name: roomIdParam,
        user_id: MyUserId,
      });
      setLikes((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    disconnectFromRoom();
    router.back();
  };

  const handleSendGift = (gift: any) => {
    console.log(`Sending ${selectedGiftAmount}x ${gift.name}`);
    setIsGiftModalOpen(false);
    setSelectedGiftAmount(1);
  };

  if (isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gray-900">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-cyan-500"></div>
      </div>
    );
  }

  return (
    <div 
      className="fixed inset-0 w-full h-full overflow-hidden flex lg:transition-colors lg:duration-1000"
      style={{ backgroundColor: videoBgColor }}
    >
      {/* Left Sidebar - Desktop ONLY with BLUR */}
      <div className="hidden lg:flex w-80 flex-col backdrop-blur-3xl bg-black/10">
        {/* Top Header */}
        <div className="flex items-center gap-3 p-4 border-b border-white/10">
          <button
            onClick={handleBack}
            className="w-11 h-11 flex items-center justify-center bg-gray-800/80 hover:bg-gray-700/80 rounded-full transition"
          >
            <IoIosArrowBack size={24} className="text-white" />
          </button>
          
          <div className="flex items-center gap-2 flex-1">
            <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-cyan-400">
              <Image
                src={liveData?.Live_hosts?.[0]?.User?.profile_pic || "/default-avatar.svg"}
                alt="Host"
                width={44}
                height={44}
                unoptimized
              />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="bg-cyan-500 text-white text-xs font-bold px-2 py-0.5 rounded">33</span>
                <span className="text-white text-sm font-bold">{hostName}</span>
                <span className="text-yellow-400">👑</span>
                <span className="text-pink-400">💎</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-gray-300">
                <span className="bg-red-500 text-white px-1.5 py-0.5 rounded text-[10px] font-bold">TOP 11</span>
                <span className="text-yellow-400">👑</span>
                <span>14.2M</span>
              </div>
            </div>
          </div>

          <button className="w-11 h-11 flex items-center justify-center bg-cyan-500 hover:bg-cyan-600 rounded-full transition">
            <span className="text-white text-2xl font-bold">+</span>
          </button>
        </div>

        {/* Premium/Video Section */}
        <div className="px-4 py-3 space-y-3">
          <div className="bg-gray-800/60 backdrop-blur-sm rounded-2xl px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🚗</span>
              <span className="text-white text-sm font-semibold">FUL PREM/VIDEO</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-yellow-400 text-lg">●</span>
              <span className="text-white font-bold">3000</span>
            </div>
          </div>

          <div className="bg-gray-800/60 backdrop-blur-sm rounded-2xl px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🎡</span>
              <span className="text-3xl">👁️</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-yellow-400 text-lg">●</span>
              <span className="text-white font-bold">749</span>
              <span className="text-white text-xl">›</span>
            </div>
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-2 scrollbar-hide">
          {messages.length === 0 ? (
            <>
              <ChatMessage userName="shravv" message="How much for 💸" />
              <ChatMessage userName="shravv" message="**** 🙊" />
            </>
          ) : (
            messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                userName={msg.userName}
                message={msg.message}
                userPic={msg.userPic}
              />
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input */}
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-2 bg-gray-800/60 backdrop-blur-sm rounded-full px-4 py-3">
            <input
              type="text"
              value={newMessage}
              onChange={handleInputChange}
              onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Chat"
              className="flex-1 bg-transparent text-white placeholder-gray-400 text-sm focus:outline-none"
            />
            <button
              onClick={handleSendMessage}
              className="w-9 h-9 flex items-center justify-center hover:bg-white/10 rounded-full transition"
            >
              <MdSend size={20} className="text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Center: Video Section */}
      <div className="flex-1 relative flex items-center justify-center">
        {/* MOBILE: Top Header - Full Width */}
        <div className="lg:hidden absolute top-0 left-0 right-0 z-50 px-3 pt-3 pb-2 bg-gradient-to-b from-black/60 to-transparent">
          <div className="flex items-center justify-between">
            {/* Left Side: Back + Profile Info */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleBack}
                className="w-9 h-9 flex items-center justify-center bg-black/40 backdrop-blur-sm rounded-full"
              >
                <IoIosArrowBack size={20} className="text-white" />
              </button>
              
              <div className="flex items-center gap-2 bg-black/40 backdrop-blur-sm rounded-full px-3 py-1.5">
                <div className="w-7 h-7 rounded-full overflow-hidden border border-red-500">
                  <Image
                    src={liveData?.Live_hosts?.[0]?.User?.profile_pic || "/default-avatar.svg"}
                    alt="Host"
                    width={28}
                    height={28}
                    unoptimized
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">25</span>
                  <span className="text-white text-sm font-semibold max-w-[100px] truncate">{hostName}</span>
                  <span className="text-red-500 text-xs">❤️</span>
                  <span className="text-yellow-400 text-xs">👑</span>
                </div>
              </div>
              
              <button className="w-7 h-7 flex items-center justify-center bg-cyan-500 rounded-full">
                <span className="text-white text-lg font-bold leading-none">+</span>
              </button>
            </div>

            {/* Right Side: Viewer Count */}
            <button 
              onClick={() => setIsViewersModalOpen(true)}
              className="flex items-center gap-2 bg-black/40 backdrop-blur-sm rounded-full px-3 py-1.5 active:scale-95 transition-transform"
            >
              <span className="text-white text-xl">👁️</span>
              <span className="text-white text-sm font-bold">{viewerCount}</span>
            </button>
          </div>
        </div>

        {/* MOBILE: Top Right Coins Badge */}
        <div className="lg:hidden absolute top-20 right-3 z-50">
          <div className="bg-black/50 backdrop-blur-md rounded-2xl px-3 py-2 flex flex-col items-center gap-1">
            <span className="text-2xl">👑</span>
            <div className="flex items-center gap-1">
              <span className="text-yellow-400 text-sm">●</span>
              <span className="text-white text-xs font-bold">{coins}</span>
            </div>
          </div>
        </div>

        {/* DESKTOP: Top Right Header Icons */}
        <div className="hidden lg:flex absolute top-4 right-4 z-50 items-center gap-3">
          <button className="w-12 h-12 flex items-center justify-center bg-gray-800/80 hover:bg-gray-700/80 rounded-full transition backdrop-blur-sm">
            <FaShieldAlt size={20} className="text-white" />
          </button>
          <button 
            onClick={handleShare}
            className="w-12 h-12 flex items-center justify-center bg-gray-800/80 hover:bg-gray-700/80 rounded-full transition backdrop-blur-sm"
          >
            <MdShare size={20} className="text-white" />
          </button>
          <button 
            onClick={toggleMute}
            className="w-12 h-12 flex items-center justify-center bg-gray-800/80 hover:bg-gray-700/80 rounded-full transition backdrop-blur-sm"
          >
            {isMuted ? <MdVolumeOff size={20} className="text-white" /> : <MdVolumeUp size={20} className="text-white" />}
          </button>
          <button 
            onClick={() => setIsViewersModalOpen(true)}
            className="flex items-center gap-2 bg-gray-800/80 hover:bg-gray-700/80 backdrop-blur-sm rounded-full px-3 py-2 transition"
          >
            <HiUserGroup size={18} className="text-white" />
            <span className="text-white text-sm font-bold">{viewerCount}</span>
          </button>
        </div>

        {/* Video Player - Full Screen on Mobile, 9:16 on Desktop */}
        {isConnected && room ? (
          <div className="relative w-full h-full lg:aspect-[9/16] lg:w-auto lg:max-w-[500px] lg:h-full z-[2] overflow-hidden">
            <LiveKitVideo
              room={room}
              participants={participants}
              isConnected={isConnected}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center">
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-cyan-500 mb-6"></div>
            <p className="text-white text-xl">{isConnecting ? "Connecting..." : "Waiting for host..."}</p>
          </div>
        )}

        {/* MOBILE: Bottom Overlay with Notification + Buttons */}
        <div className="lg:hidden absolute bottom-0 left-0 right-0 z-50 px-4 pb-4 bg-gradient-to-t from-black/60 via-black/40 to-transparent pt-16">
          {/* New Follower Notification */}
          <div className="mb-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-yellow-500 flex items-center justify-center text-white font-bold text-sm">
              D
            </div>
            <div className="flex-1">
              <p className="text-white text-sm font-semibold">Dayal mallick</p>
              <p className="text-white/90 text-xs flex items-center gap-1">
                New Follower 
                <span className="inline-block">👋</span>
                <span className="inline-block">🎉</span>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 mb-3">
            <button className="flex-1 h-12 bg-gradient-to-r from-yellow-600 to-yellow-500 rounded-full flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-transform">
              <span className="text-xl">📞</span>
              <span className="text-white text-sm font-bold">FREE CALL</span>
              <span className="text-white text-lg">›</span>
            </button>
            
            <button className="flex-1 h-12 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-transform">
              <span className="text-xl">💝</span>
              <span className="text-white text-sm font-bold">FREE GIFT</span>
              <span className="text-white text-lg">›</span>
            </button>
          </div>

          {/* Bottom Action Icons */}
          <div className="flex items-center justify-around">
            <button className="w-11 h-11 flex items-center justify-center">
              <span className="text-white text-2xl">😊</span>
            </button>
            
            <button className="w-11 h-11 flex items-center justify-center">
              <span className="text-white text-2xl">💬</span>
            </button>
            
            <button className="w-11 h-11 flex items-center justify-center relative">
              <span className="text-white text-2xl">✉️</span>
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold">
                1
              </span>
            </button>
            
            <button className="w-11 h-11 flex items-center justify-center">
              <span className="text-white text-2xl">🔗</span>
            </button>
            
            <button 
              onClick={toggleMute}
              className="w-11 h-11 flex items-center justify-center"
            >
              {isMuted ? (
                <MdVolumeOff size={28} className="text-white" />
              ) : (
                <MdVolumeUp size={28} className="text-white" />
              )}
            </button>
          </div>
        </div>

        {/* MOBILE: Floating Gift Button */}
        <button 
          onClick={() => setIsGiftModalOpen(true)}
          className="lg:hidden absolute right-4 bottom-36 z-50 w-14 h-14 flex items-center justify-center bg-gradient-to-br from-yellow-400 to-red-500 rounded-full shadow-2xl active:scale-95 transition-transform"
        >
          <FaGift size={24} className="text-white" />
        </button>
      </div>

      {/* Right Sidebar - Desktop ONLY with BLUR */}
      <div className="hidden lg:flex w-20 flex-col items-center py-4 gap-4 backdrop-blur-3xl bg-black/10">
        {/* Gift Items */}
        <div className="flex-1 flex flex-col items-center gap-3 overflow-y-auto scrollbar-hide py-4">
          {gifts.map((gift, index) => (
            <div key={gift.id} className="flex flex-col items-center gap-1">
              <div className="relative">
                <div className="w-14 h-14 flex items-center justify-center">
                  <span className="text-3xl">{gift.emoji}</span>
                </div>
                {gift.id === '1' && (
                  <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                    FREE
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-yellow-400 text-xs">●</span>
                <span className="text-white text-xs font-bold">{gift.count}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Action Icons */}
        <button className="w-12 h-12 flex items-center justify-center bg-gray-800/80 hover:bg-gray-700/80 rounded-full transition">
          <BiMessageDetail size={20} className="text-white" />
        </button>
        {/* <button className="w-12 h-12 flex items-center justify-center bg-gray-800/80 hover:bg-gray-700/80 rounded-full transition relative">
          <span className="text-2xl">✉️</span>
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
            1
          </span>
        </button> */}
        <button 
          onClick={() => setIsGiftModalOpen(true)}
          className="w-12 h-12 flex items-center justify-center bg-white hover:bg-gray-100 rounded-full transition"
        >
          <FaGift size={22} className="text-red-500" />
        </button>
      </div>

      {/* Viewers Modal */}
      {isViewersModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-fadeIn"
            onClick={() => setIsViewersModalOpen(false)}
          ></div>

          <div className="relative w-full max-w-[500px] max-h-[90vh] bg-gradient-to-b from-[#1a1a1a] via-[#0f0f0f] to-black rounded-3xl overflow-hidden flex flex-col shadow-2xl animate-scaleIn">
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-800/50 relative">
              <h2 className="text-white text-lg font-bold text-center">Gift Senders & Viewers</h2>
              <button
                onClick={() => setIsViewersModalOpen(false)}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white transition rounded-full hover:bg-gray-800/50"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M15 5L5 15M5 5l10 10" />
                </svg>
              </button>
            </div>

            {/* Stats Banner */}
            <div className="relative px-6 py-4 bg-gradient-to-r from-orange-500/20 via-yellow-500/20 to-orange-500/20 border-b border-gray-800/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-yellow-400 text-lg">💎</span>
                    <span className="text-white text-sm font-bold">{viewerStats.totalGifts}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-white text-lg">👁️</span>
                    <span className="text-white text-sm font-bold">{viewerStats.totalViewers}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-white text-sm">VIP</span>
                    <span className="text-white text-sm font-bold">{viewerStats.vipViewers}</span>
                  </div>
                </div>
                <div className="absolute right-6 -bottom-2">
                  <img src="/gift-icon.png" alt="Gift" className="w-24 h-24 object-contain" onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }} />
                  <span className="text-6xl">🎁</span>
                </div>
              </div>
            </div>

            {/* Viewers List */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {giftSenders.map((sender) => (
                <div 
                  key={sender.id}
                  className="flex items-center gap-3 px-4 py-3 bg-gray-800/30 hover:bg-gray-800/50 rounded-2xl transition-colors"
                >
                  {/* Rank Number */}
                  <span className="text-gray-400 text-sm font-bold w-6">{sender.rank}</span>

                  {/* Avatar */}
                  <div className="relative">
                    {sender.avatar ? (
                      <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-gray-700">
                        <Image
                          src={sender.avatar}
                          alt={sender.name}
                          width={48}
                          height={48}
                          unoptimized
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center border-2 border-gray-700">
                        <span className="text-white text-lg font-bold">
                          {sender.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    {/* Level Badge */}
                    {sender.level > 0 && (
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full border-2 border-[#0f0f0f]">
                        {sender.level}
                      </div>
                    )}
                  </div>

                  {/* User Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-white text-sm font-semibold truncate">{sender.name}</span>
                      {sender.rank === 1 && (
                        <span className="text-yellow-400 text-xs">👑</span>
                      )}
                    </div>
                    {/* Badges */}
                    {sender.badges.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {sender.badges.map((badge, idx) => (
                          <span key={idx} className="text-xs">{badge}</span>
                        ))}
                      </div>
                    )}
                    {/* Coins */}
                    {sender.coins > 0 && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="text-yellow-400 text-xs">💎</span>
                        <span className="text-yellow-400 text-xs font-bold">{sender.coins}</span>
                      </div>
                    )}
                  </div>

                  {/* Follow Button */}
                  <button className="px-6 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-full flex items-center gap-1.5 transition-all shadow-lg whitespace-nowrap">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <line x1="19" y1="8" x2="19" y2="14" />
                      <line x1="22" y1="11" x2="16" y2="11" />
                    </svg>
                    Follow
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Gift Modal */}
      {isGiftModalOpen && (
        <div className="fixed inset-0 z-[100] flex lg:items-center lg:justify-end items-end">
          <div 
            className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-fadeIn"
            onClick={() => setIsGiftModalOpen(false)}
          ></div>

          <div className="relative w-full lg:w-[420px] lg:h-full max-w-[420px] lg:max-w-none mx-auto lg:mx-0 bg-gradient-to-b from-gray-900 via-[#1a1a1a] to-black rounded-t-3xl lg:rounded-none overflow-hidden flex flex-col shadow-2xl animate-slideInBottom lg:animate-slideInRight">
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-800/50 relative">
              <h2 className="text-white text-lg font-bold text-center">Send Gift</h2>
              <button
                onClick={() => setIsGiftModalOpen(false)}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white transition rounded-full hover:bg-gray-800/50"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M15 5L5 15M5 5l10 10" />
                </svg>
              </button>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800/50 bg-[#0a0a0a]/50 overflow-x-auto scrollbar-hide">
              <button className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full transition whitespace-nowrap">
                Suggested
              </button>
              <button className="px-3 py-1.5 bg-transparent hover:bg-gray-800/50 text-gray-400 text-xs font-semibold rounded-full flex items-center gap-1.5 transition whitespace-nowrap border border-gray-700/50">
                <span className="text-yellow-400 text-sm">👑</span>
                <span>VIP</span>
              </button>
              <button className="px-3 py-1.5 bg-transparent hover:bg-gray-800/50 text-gray-400 text-xs font-semibold rounded-full flex items-center gap-1.5 transition whitespace-nowrap border border-gray-700/50">
                <span className="text-sm">🎲</span>
                <span>LUCKY</span>
              </button>
              <button className="px-3 py-1.5 bg-transparent hover:bg-gray-800/50 text-gray-400 text-xs font-semibold rounded-full flex items-center gap-1.5 transition whitespace-nowrap border border-gray-700/50">
                <span className="text-sm">💎</span>
                <span>SUPER</span>
              </button>
            </div>

            {/* Gift Grid */}
            <div className="px-5 py-6 bg-[#0a0a0a]">
              <div className="grid grid-cols-4 gap-3 mb-5">
                {giftCatalog.map((gift, index) => (
                  <button
                    key={gift.id}
                    onClick={() => handleSendGift(gift)}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl transition-all ${
                      index === 0 
                        ? 'bg-gray-800/60 border-2 border-blue-500' 
                        : 'bg-gray-800/30 border-2 border-transparent hover:border-blue-500/50 hover:bg-gray-800/50'
                    }`}
                  >
                    <div className="relative mb-1">
                      <span className="text-[42px] leading-none">{gift.emoji}</span>
                      {gift.badge && (
                        <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          {gift.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-white text-[11px] font-medium text-center leading-tight">{gift.name}</span>
                    <div className="flex items-center gap-0.5">
                      <span className="text-yellow-400 text-xs">●</span>
                      <span className="text-white text-xs font-bold">{gift.price}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Pagination Dots */}
              <div className="flex items-center justify-center gap-1.5">
                <span className="w-2 h-2 bg-white rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
                <span className="w-1.5 h-1.5 bg-gray-600 rounded-full"></span>
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="px-5 py-4 bg-black border-t border-gray-800/50">
              <div className="flex items-center gap-3">
                {/* Coin Balance */}
                <div className="flex items-center gap-1">
                  <span className="text-yellow-400 text-base">●</span>
                  <span className="text-white text-base font-bold">{coins}</span>
                </div>

                {/* Amount Selector */}
                <div className="flex items-center gap-0 bg-gray-800/40 rounded-full p-0.5 flex-1">
                  <button
                    onClick={() => setSelectedGiftAmount(1)}
                    className={`flex-1 px-3 py-2 rounded-full text-xs font-bold transition-all ${
                      selectedGiftAmount === 1 
                        ? 'bg-white text-black shadow-lg' 
                        : 'bg-transparent text-gray-400'
                    }`}
                  >
                    1
                  </button>
                  {quickAmounts.map((amount) => (
                    <button
                      key={amount}
                      onClick={() => setSelectedGiftAmount(amount)}
                      className={`flex-1 px-3 py-2 rounded-full text-xs font-bold transition-all ${
                        selectedGiftAmount === amount 
                          ? 'bg-white text-black shadow-lg' 
                          : 'bg-transparent text-gray-400'
                      }`}
                    >
                      {amount}
                    </button>
                  ))}
                </div>

                {/* Send Button */}
                <button 
                  onClick={() => handleSendGift(giftCatalog[0])}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-full transition-all shadow-lg"
                >
                  SEND
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }

        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        @keyframes slideInRight {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }

        @keyframes slideInBottom {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0);
          }
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .animate-slideInRight {
          animation: slideInRight 0.3s ease-out;
        }

        .animate-slideInBottom {
          animation: slideInBottom 0.3s ease-out;
        }

        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }

        .animate-scaleIn {
          animation: scaleIn 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}

// Chat Message Component
function ChatMessage({ userName, message, userPic }: { userName: string; message: string; userPic?: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
        {userPic ? (
          <img src={userPic} alt={userName} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center">
            <span className="text-white text-xs font-bold">{userName[0]?.toUpperCase()}</span>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-white text-sm font-semibold">{userName}</span>
        <p className="text-gray-300 text-xs break-words">{message}</p>
      </div>
    </div>
  );
}