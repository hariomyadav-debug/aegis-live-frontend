"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { socketInstance } from "@/app/socket/socket";
import { useLiveKitRoom } from "@/app/context/LiveKitContext";
import { LocalVideoTrack, LocalAudioTrack, createLocalVideoTrack, createLocalAudioTrack } from "livekit-client";
import { requestLiveKitToken } from "@/app/hooks/useLiveKitToken";
import usePeerId from "@/app/hooks/usePeerId";
import { useLiveChat } from "@/app/live/useLiveChat";

interface BroadcastLiveProps {
  liveData?: {
    title: string;
    coverImage: File | null;
    liveType: "video" | "audio";
    hostName?: string;
    roomName?: string;
  };
}

export default function BroadcastLive({ liveData }: BroadcastLiveProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const liveStartedRef = useRef<boolean>(false);
  const socketListenerSetupRef = useRef<boolean>(false);
  
  // CRITICAL: Track the ACTUAL room ID from backend
  const [actualRoomId, setActualRoomId] = useState<string | null>(null);
  const [isWaitingForRoomId, setIsWaitingForRoomId] = useState(true);
  
  // Camera error handling state
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveKitError, setLiveKitError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [availableDevices, setAvailableDevices] = useState<{
    videoDevices: MediaDeviceInfo[];
    audioDevices: MediaDeviceInfo[];
  }>({ videoDevices: [], audioDevices: [] });
  const [selectedVideoDevice, setSelectedVideoDevice] = useState<string>("");
  const [selectedAudioDevice, setSelectedAudioDevice] = useState<string>("");
  const [isAudioOnlyMode, setIsAudioOnlyMode] = useState(false);
  const [liveKitConnectionRetries, setLiveKitConnectionRetries] = useState(0);
  
  const [viewerCount] = useState(3);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isCameraEnabled, setIsCameraEnabled] = useState(true);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showEndStreamModal, setShowEndStreamModal] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [selectedGiftCategory, setSelectedGiftCategory] = useState("gift-heaven");
  const [bulkSendCount, setBulkSendCount] = useState(1);
  const [userCoins] = useState(5000);
  const [liveTimer, setLiveTimer] = useState(0);
  const [dynamicGifts, setDynamicGifts] = useState<any[]>([]);
  const [isLoadingGifts, setIsLoadingGifts] = useState(false);
  const [selectedGiftId, setSelectedGiftId] = useState<number | null>(null);
  const [isSendingGift, setIsSendingGift] = useState(false);
  const [videoTrackReady, setVideoTrackReady] = useState(false);

  const MyUserId = Cookies.get("AegisLive_user_id");

  // CRITICAL FIX: Use actualRoomId from backend, not liveData.roomName
  console.log("🔑 [Broadcaster] Room ID status:", { 
    actualRoomId, 
    isWaitingForRoomId,
    providedRoomName: liveData?.roomName 
  });
  
  // Use actualRoomId for chat (will be null until backend confirms)
  const { messages: chatMessages, typingUsers, sendMessage, emitTyping } = useLiveChat(
    actualRoomId, 
    MyUserId || undefined
  );

  // LiveKit connection state
  const { room, connectToRoom, disconnectFromRoom, publishTracks, unpublishAllTracks, isConnected: isLiveKitConnected, isConnecting: isLiveKitConnecting } = useLiveKitRoom();
  const peerId = usePeerId();
  const [isConnectingToLiveKit, setIsConnectingToLiveKit] = useState(false);
  
  // Refs for LiveKit tracks
  const localVideoTrackRef = useRef<LocalVideoTrack | null>(null);
  const localAudioTrackRef = useRef<LocalAudioTrack | null>(null);

  // Category ID mapping for gifts
  const categoryIdMap: { [key: string]: number } = {
    "gift-heaven": 5,
    luxury: 4,
    foods: 3,
    super: 2,
    live: 1,
  };

  // Fetch gifts by category
  const fetchGiftsByCategory = useCallback(async (categoryKey: string) => {
    setIsLoadingGifts(true);
    try {
      const categoryId = categoryIdMap[categoryKey] || 1;
      const token = Cookies.get("AegisLive_auth_token");
      
      if (!token) {
        console.error('❌ No auth token found');
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/gift/get-gift`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({
            gift_category_id: categoryId,
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch gifts');
      }

      const data = await response.json();
      if (data.status && data.data.Records) {
        setDynamicGifts(data.data.Records);
        setSelectedGiftId(null);
        console.log(`✅ Loaded ${data.data.Records.length} gifts from category ${categoryKey}`);
      }
    } catch (error) {
      console.error('❌ Error fetching gifts:', error);
    } finally {
      setIsLoadingGifts(false);
    }
  }, [categoryIdMap]);

  // Send gift function
  const sendGift = useCallback(async () => {
    if (!selectedGiftId) {
      alert('Please select a gift first');
      return;
    }

    setIsSendingGift(true);
    try {
      const token = Cookies.get("AegisLive_auth_token");
      const userId = Cookies.get("AegisLive_user_id");

      if (!token || !userId) {
        console.error('❌ Missing authentication data');
        alert('Please login to send gifts');
        return;
      }

      const receiverId = 8; // TODO: Get from broadcaster data

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/transaction/send-gift`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({
            reciever_id: receiverId,
            gift_id: selectedGiftId,
            social_id: 0,
            transaction_ref_id: "",
            transaction_ref: "live",
            quantity: bulkSendCount,
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to send gift');
      }

      const data = await response.json();
      if (data.status) {
        console.log('✅ Gift sent successfully!');
        alert(`Gift sent x${bulkSendCount}!`);
        setSelectedGiftId(null);
        setShowGiftModal(false);
      } else {
        throw new Error(data.message || 'Failed to send gift');
      }
    } catch (error) {
      console.error('❌ Error sending gift:', error);
      alert('Failed to send gift. Please try again.');
    } finally {
      setIsSendingGift(false);
    }
  }, [selectedGiftId, bulkSendCount]);

  // Load gifts when modal opens
  useEffect(() => {
    if (showGiftModal && dynamicGifts.length === 0) {
      fetchGiftsByCategory(selectedGiftCategory);
    }
  }, [showGiftModal, fetchGiftsByCategory, selectedGiftCategory, dynamicGifts.length]);

  // Timer for live stream
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setLiveTimer(prev => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // CRITICAL: Setup socket listeners FIRST to receive room ID
  useEffect(() => {
    if (socketListenerSetupRef.current) return;
    
    const socket = socketInstance();
    
    console.log("🔌 [Broadcaster] Setting up socket listeners for room ID...");
    
    // Listen for backend's response with actual room ID
    const handleStartLiveSuccess = (data: any) => {
      console.log("✅ [Broadcaster] Received start_live_success from backend:", data);
      
      if (data.socket_room_id) {
        console.log("🎯 [Broadcaster] Backend confirmed room ID:", data.socket_room_id);
        setActualRoomId(data.socket_room_id);
        setIsWaitingForRoomId(false);
      }
    };

    // Also listen for any live_stream_created event
    const handleLiveStreamCreated = (data: any) => {
      console.log("✅ [Broadcaster] Received live_stream_created:", data);
      
      if (data.socket_room_id || data.room_id || data.roomId) {
        const roomId = data.socket_room_id || data.room_id || data.roomId;
        console.log("🎯 [Broadcaster] Got room ID from live_stream_created:", roomId);
        setActualRoomId(roomId);
        setIsWaitingForRoomId(false);
      }
    };

    // Listen for receive messages to extract room ID
    const handleReceive = (data: any) => {
      if (data.socket_room_id && !actualRoomId) {
        console.log("🎯 [Broadcaster] Extracted room ID from receive event:", data.socket_room_id);
        setActualRoomId(data.socket_room_id);
        setIsWaitingForRoomId(false);
      }
    };

    socket.on("start_live_success", handleStartLiveSuccess);
    socket.on("live_stream_created", handleLiveStreamCreated);
    socket.on("receive", handleReceive);
    socket.on("recieve", handleReceive); // Handle typo in backend

    socketListenerSetupRef.current = true;

    return () => {
      socket.off("start_live_success", handleStartLiveSuccess);
      socket.off("live_stream_created", handleLiveStreamCreated);
      socket.off("receive", handleReceive);
      socket.off("recieve", handleReceive);
    };
  }, [actualRoomId]);

  // Emit start_live event AFTER setting up listeners
  useEffect(() => {
    if (liveStartedRef.current) return;
    if (!socketListenerSetupRef.current) return; // Wait for listeners to be setup
    
    const socket = socketInstance();
    const peerId = Cookies.get("AegisLive_user_id") || "unknown";
    const liveTitle = liveData?.title || "Live Stream";
    
    // If liveData has a roomName, check if it's a proper UUID (not broadcast_)
    let initialRoomName = liveData?.roomName;
    
    if (!initialRoomName || initialRoomName.startsWith("broadcast_")) {
      // Generate a temporary ID, but backend should override this
      initialRoomName = `broadcast_${Date.now()}`;
      console.warn("⚠️ [Broadcaster] Using temporary room ID, waiting for backend...");
    } else {
      // Use provided room name immediately if it's not a broadcast_ ID
      console.log("✅ [Broadcaster] Using provided room ID:", initialRoomName);
      setActualRoomId(initialRoomName);
      setIsWaitingForRoomId(false);
    }

    console.log("📡 [Broadcaster] Emitting start_live event:", {
      live_title: liveTitle,
      peer_id: peerId,
      socket_room_id: initialRoomName,
    });

    socket.emit("start_live", {
      live_title: liveTitle,
      peer_id: peerId,
      socket_room_id: initialRoomName,
    });

    liveStartedRef.current = true;

    return () => {
      if (liveStartedRef.current) {
        console.log("📡 [Broadcaster] Emitting end_live event on unmount");
        socket.emit("end_live", { 
          peer_id: peerId, 
          socket_room_id: actualRoomId || initialRoomName 
        });
      }
    };
  }, [liveData?.title, liveData?.roomName, actualRoomId]);

  // Enumerate available devices
  const enumerateDevices = async () => {
    try {
      const isSecureContext = window.isSecureContext;
      if (!isSecureContext) {
        console.warn("⚠️ Not in secure context - camera access may be blocked");
      }
      
      let devices = await navigator.mediaDevices.enumerateDevices();
      let videoDevices = devices.filter(d => d.kind === 'videoinput');
      let audioDevices = devices.filter(d => d.kind === 'audioinput');
      
      if (videoDevices.length === 0 && audioDevices.length === 0) {
        console.log("📱 No devices found initially, requesting permissions...");
        try {
          const testStream = await navigator.mediaDevices.getUserMedia({ 
            audio: true, 
            video: true 
          });
          
          testStream.getTracks().forEach(track => track.stop());
          
          devices = await navigator.mediaDevices.enumerateDevices();
          videoDevices = devices.filter(d => d.kind === 'videoinput');
          audioDevices = devices.filter(d => d.kind === 'audioinput');
        } catch (permError: any) {
          console.error("❌ Permission error during enumeration:", permError.name);
        }
      }
      
      setAvailableDevices({ videoDevices, audioDevices });
      
      if (videoDevices.length > 0 && !selectedVideoDevice) {
        setSelectedVideoDevice(videoDevices[0].deviceId);
      }
      if (audioDevices.length > 0 && !selectedAudioDevice) {
        setSelectedAudioDevice(audioDevices[0].deviceId);
      }
      
      console.log(`✅ Found ${videoDevices.length} cameras and ${audioDevices.length} microphones`);
      return { videoDevices, audioDevices };
    } catch (error) {
      console.error("❌ Error enumerating devices:", error);
      return { videoDevices: [], audioDevices: [] };
    }
  };

  // Initialize camera with proper error handling
  const initializeCamera = async () => {
    setIsInitializing(true);
    setCameraError(null);
    
    try {
      if (!window.isSecureContext) {
        console.warn("⚠️ Not in secure context - camera access requires HTTPS");
        setCameraError("Camera access requires a secure connection (HTTPS). Please ensure you're using HTTPS or localhost.");
        setIsInitializing(false);
        return;
      }
      
      const { videoDevices, audioDevices } = await enumerateDevices();
      
      if (videoDevices.length === 0 && audioDevices.length === 0) {
        console.warn("⚠️ No media devices found");
        setCameraError("No camera or microphone found. Please connect a device and refresh, or use audio-only mode.");
        setIsInitializing(false);
        return;
      }
      
      if (videoDevices.length === 0 && audioDevices.length > 0) {
        console.log("🎤 No camera found, switching to audio-only mode");
        await startAudioOnlyMode();
        return;
      }
      
      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
        frameRate: { ideal: 30, max: 60 }
      };
      
      if (selectedVideoDevice) {
        videoConstraints.deviceId = { exact: selectedVideoDevice };
      }
      
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      };
      
      if (selectedAudioDevice) {
        audioConstraints.deviceId = { exact: selectedAudioDevice };
      }
      
      let stream: MediaStream | null = null;
      let lastError: Error | null = null;
      
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: audioConstraints
        });
      } catch (firstAttemptError: any) {
        lastError = firstAttemptError;
        console.log("📹 First attempt failed, trying with basic constraints...");
        
        try {
          stream = await navigator.mediaDevices.getUserMedia({ 
            video: true, 
            audio: selectedAudioDevice ? { deviceId: { exact: selectedAudioDevice } } : true 
          });
        } catch (secondAttemptError: any) {
          lastError = secondAttemptError;
          console.log("📹 Second attempt failed, trying video only...");
          
          try {
            stream = await navigator.mediaDevices.getUserMedia({ 
              video: selectedVideoDevice ? { deviceId: { exact: selectedVideoDevice } } : true 
            });
          } catch (thirdAttemptError: any) {
            lastError = thirdAttemptError;
            console.log("📹 All video attempts failed, checking for audio-only fallback...");
          }
        }
      }
      
      if (!stream) {
        const { audioDevices: availAudioDevices } = await enumerateDevices();
        
        if (availAudioDevices.length > 0) {
          console.log("🎤 Switching to audio-only mode");
          await startAudioOnlyMode();
          return;
        } else {
          throw lastError || new Error("Could not access any media devices");
        }
      }
      
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        console.warn("⚠️ Stream has no video track, checking for audio-only...");
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          await startAudioOnlyMode();
          return;
        }
      }
      
      streamRef.current = stream;
      
      const initTimeout = setTimeout(() => {
        console.log("⏰ Initialization timeout - marking as ready");
        setVideoTrackReady(true);
        setIsInitializing(false);
      }, 5000);
      
      if (videoRef.current) {
        const video = videoRef.current;
        video.srcObject = stream;
        
        const handleLoadedMetadata = () => {
          clearTimeout(initTimeout);
          console.log("✅ Video metadata loaded");
          video.play()
            .then(() => {
              console.log("✅ Video started playing");
              setVideoTrackReady(true);
              setIsInitializing(false);
            })
            .catch((error) => {
              console.error("❌ Video play error:", error);
              setVideoTrackReady(true);
              setIsInitializing(false);
            });
        };
        
        video.onloadedmetadata = handleLoadedMetadata;
        
        if (video.readyState >= 2) {
          clearTimeout(initTimeout);
          video.play()
            .then(() => {
              console.log("✅ Video started playing immediately");
              setVideoTrackReady(true);
              setIsInitializing(false);
            })
            .catch((error) => {
              console.log("⏳ Video play pending (will wait for metadata)...", error);
            });
        } else {
          console.log("⏳ Waiting for video metadata...");
        }
      } else {
        clearTimeout(initTimeout);
        setVideoTrackReady(true);
        setIsInitializing(false);
      }
      
      console.log("✅ Camera initialized successfully");
      
      // Connect to LiveKit (will wait for actualRoomId)
      connectToLiveKit(stream);
    } catch (error: any) {
      let errorMessage = "Failed to access camera. ";
      let shouldSuggestAudioOnly = false;
      
      if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage = "Camera not found. Please check your camera connection and permissions.";
        shouldSuggestAudioOnly = true;
      } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage = "Camera access denied. Please allow camera permissions in your browser settings.";
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage = "Camera is in use by another application.";
      } else if (error.name === 'OverconstrainedError') {
        errorMessage = "Camera doesn't support the requested settings.";
        shouldSuggestAudioOnly = true;
      } else {
        errorMessage = `Camera error: ${error.message || error.name || 'Unknown error'}`;
      }
      
      console.error("❌ Camera initialization error:", error.name, error.message);
      setCameraError(errorMessage);
      setIsInitializing(false);
      
      if (shouldSuggestAudioOnly) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasAudio = devices.filter(d => d.kind === 'audioinput').length > 0;
        if (hasAudio) {
          setIsAudioOnlyMode(true);
        }
      }
    }
  };

  // Start audio-only mode
  const startAudioOnlyMode = async () => {
    try {
      setIsInitializing(true);
      setCameraError(null);
      setIsAudioOnlyMode(true);
      
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      };
      
      if (selectedAudioDevice) {
        audioConstraints.deviceId = { exact: selectedAudioDevice };
      }
      
      let audioStream: MediaStream | null = null;
      
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({ 
          audio: audioConstraints 
        });
      } catch (firstAttemptError: any) {
        console.log("🎤 First audio attempt failed, trying with basic constraints...");
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      
      if (audioStream) {
        streamRef.current = audioStream;
        setIsInitializing(false);
        console.log("✅ Audio-only mode started successfully");
        
        connectToLiveKit(audioStream);
      } else {
        throw new Error("Could not obtain audio stream");
      }
    } catch (error: any) {
      console.error("❌ Failed to start audio-only mode:", error);
      setCameraError("Failed to access microphone. Please check your microphone connection and permissions.");
      setIsInitializing(false);
    }
  };

  // Connect to LiveKit and publish tracks
  const connectToLiveKit = async (stream: MediaStream, retryCount = 0) => {
    // CRITICAL: Wait for actualRoomId from backend
    if (!actualRoomId) {
      console.log("⏳ [Broadcaster] Waiting for actual room ID from backend before connecting to LiveKit...");
      
      // Retry after 1 second (up to 10 times = 10 seconds)
      if (retryCount < 10) {
        setTimeout(() => {
          connectToLiveKit(stream, retryCount + 1);
        }, 1000);
      } else {
        console.error("❌ [Broadcaster] Timeout waiting for room ID from backend");
        setLiveKitError("Failed to get room ID from server. Please refresh and try again.");
      }
      return;
    }
    
    if (isLiveKitConnected || isLiveKitConnecting) {
      console.log("⚠️ Already connected or connecting");
      return;
    }
    
    console.log("🔌 [Broadcaster] Connecting to LiveKit with room:", actualRoomId);

    try {
      setIsConnectingToLiveKit(true);
      setLiveKitError(null);
      
      const tokenResponse = await requestLiveKitToken({
        roomName: actualRoomId,
        userId: MyUserId || "anonymous",
        canPublish: true,
        canSubscribe: false,
      });

      if (!tokenResponse?.token) {
        throw new Error("Failed to get LiveKit token");
      }

      console.log("✅ Got LiveKit token, connecting to room:", actualRoomId);
      
      await connectToRoom(actualRoomId, peerId || "broadcaster", tokenResponse.token);

      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];

      const tracks: (LocalVideoTrack | LocalAudioTrack)[] = [];

      if (videoTrack) {
        const livekitVideoTrack = await createLocalVideoTrack({
          deviceId: videoTrack.getSettings().deviceId,
        });
        localVideoTrackRef.current = livekitVideoTrack;
        tracks.push(livekitVideoTrack);
        console.log("✅ Created LiveKit video track");

        if (videoRef.current && !videoRef.current.srcObject && livekitVideoTrack.mediaStream) {
          videoRef.current.srcObject = livekitVideoTrack.mediaStream;
        }
      }

      if (audioTrack) {
        const livekitAudioTrack = await createLocalAudioTrack({
          deviceId: audioTrack.getSettings().deviceId,
        });
        localAudioTrackRef.current = livekitAudioTrack;
        tracks.push(livekitAudioTrack);
        console.log("✅ Created LiveKit audio track");
      }

      if (tracks.length > 0) {
        console.log(`📤 Publishing ${tracks.length} tracks to room: ${actualRoomId}`);
        await publishTracks(tracks);
        console.log("✅ Published tracks to LiveKit");
      }

      setLiveKitConnectionRetries(0);
      console.log("🔴 LiveKit broadcasting started!");
    } catch (error: any) {
      const errorMessage = error.message || "Failed to connect to LiveKit";
      console.error("❌ Failed to connect to LiveKit:", errorMessage);
      
      setLiveKitError(errorMessage);
      
      if (retryCount < 3 && !errorMessage.includes("token")) {
        const nextRetry = retryCount + 1;
        setLiveKitConnectionRetries(nextRetry);
        console.log(`🔄 Retrying LiveKit connection (${nextRetry}/3) in 2 seconds...`);
        
        setTimeout(() => {
          connectToLiveKit(stream, nextRetry);
        }, 2000);
      }
    } finally {
      setIsConnectingToLiveKit(false);
    }
  };

  // Retry camera initialization
  const retryCamera = () => {
    setIsAudioOnlyMode(false);
    initializeCamera();
  };

  // Ensure video element plays when stream is available
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    
    if (video && stream && !videoTrackReady) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      
      const playVideo = async () => {
        try {
          await video.play();
          console.log("✅ Video started playing via useEffect");
          setVideoTrackReady(true);
          setIsInitializing(false);
        } catch (error: any) {
          console.log("⏳ Video play pending:", error.name);
          setVideoTrackReady(true);
          setIsInitializing(false);
        }
      };
      
      if (video.readyState >= 2) {
        playVideo();
      } else {
        const handleLoadedMetadata = () => {
          playVideo();
          video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        };
        video.addEventListener('loadedmetadata', handleLoadedMetadata);
        playVideo();
      }
    }
  }, [videoTrackReady]);

  // Initialize camera on mount
  useEffect(() => {
    initializeCamera();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      
      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.stop();
      }
      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.stop();
      }
      
      disconnectFromRoom();
    };
  }, [disconnectFromRoom]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleToggleCamera = useCallback(() => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !isCameraEnabled;
        setIsCameraEnabled(!isCameraEnabled);
      }
    }
  }, [isCameraEnabled]);

  const handleToggleMic = useCallback(() => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !isAudioEnabled;
        setIsAudioEnabled(!isAudioEnabled);
      }
    }
  }, [isAudioEnabled]);

  const handleSendMessage = useCallback(() => {
    if (!chatMessage.trim()) return;
    if (!actualRoomId) {
      console.warn("⚠️ Cannot send message: waiting for room ID from backend...");
      return;
    }
    const text = chatMessage;
    setChatMessage("");
    sendMessage(text);
  }, [chatMessage, sendMessage, actualRoomId]);

  const handleChatInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChatMessage(e.target.value);
    emitTyping();
  };

  const handleCloseStream = () => {
    setShowEndStreamModal(true);
  };

  const handleEndStream = () => {
    const socket = socketInstance();

    console.log("🛑 Emitting stop_live event:", {
      socket_room_id: actualRoomId,
    });

    socket.emit("stop_live", {
      socket_room_id: actualRoomId,
    });

    unpublishAllTracks();
    disconnectFromRoom();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }

    if (localVideoTrackRef.current) {
      localVideoTrackRef.current.stop();
    }
    if (localAudioTrackRef.current) {
      localAudioTrackRef.current.stop();
    }

    setShowEndStreamModal(false);
    router.push("/live");
  };

  return (
    <div className="w-screen h-screen bg-black flex overflow-hidden relative">
      {/* Left Sidebar: Chat Section */}
      <div className="w-96 bg-[#2a2a2a] flex flex-col relative z-10">
        <div className="p-4 border-b border-gray-700/30 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold">
            {(Cookies.get("AegisLive_user_name") || "U").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="text-white text-sm font-semibold">{Cookies.get("AegisLive_user_name") || "Anonymous"}</div>
            <div className="text-gray-400 text-xs">ID: {Cookies.get("AegisLive_user_id") || "Not Available"}</div>
          </div>
          <div className="flex items-center gap-3 text-white text-sm">
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
              </svg>
              <span>{viewerCount}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
          {isWaitingForRoomId && (
            <div className="text-yellow-400 text-xs p-3 bg-yellow-900/20 rounded">
              ⏳ Waiting for server to confirm room ID...
            </div>
          )}
          {!isWaitingForRoomId && actualRoomId && (
            <div className="text-green-400 text-xs p-3 bg-green-900/20 rounded">
              ✅ Room ID: {actualRoomId}
            </div>
          )}
          <div className="text-white text-xs opacity-70 p-3 bg-gray-800/30 rounded">
            You must be at least 18 years old to broadcast.
          </div>
          {typingUsers.length > 0 && (
            <div className="text-pink-400/90 text-xs italic">
              {typingUsers.length === 1 ? `${typingUsers[0]} is typing...` : `${typingUsers.length} people typing...`}
            </div>
          )}
          {chatMessages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2">
              <div className="w-6 h-6 rounded-full bg-gray-700 flex-shrink-0 flex items-center justify-center text-xs overflow-hidden">
                {msg.userPic ? (
                  <img src={msg.userPic} alt="" className="w-full h-full object-cover" />
                ) : (
                  (msg.userName?.[0]?.toUpperCase() ?? "👤")
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-white text-xs">
                  <span className="font-semibold">{msg.userName}</span>
                  <span className="text-gray-300"> {msg.message}</span>
                  <span className="text-gray-500 text-xs ml-1">
                    ({new Date(msg.timestamp).toLocaleTimeString()})
                  </span>
                </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-gray-700/30">
          <div className="flex items-center gap-2 bg-gray-800/50 rounded-full px-4 py-2.5">
            <input
              type="text"
              value={chatMessage}
              onChange={handleChatInputChange}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={actualRoomId ? "Say something..." : "Waiting for room ID..."}
              disabled={!actualRoomId}
              className="flex-1 bg-transparent text-white placeholder-gray-500 outline-none text-sm disabled:opacity-50"
            />
            <button 
              onClick={handleSendMessage} 
              disabled={!actualRoomId}
              className="text-pink-500 hover:text-pink-400 disabled:opacity-50"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Center Container - Video */}
      <div className="flex-1 relative bg-[#0a0a0a] flex items-center justify-center">
        <div className="w-full h-full max-w-[56.25vh] relative mx-auto">
          {/* Rest of the component remains the same... */}
          {/* Error State */}
          {cameraError && (
            <div className="absolute inset-0 bg-gradient-to-br from-red-900/20 via-gray-900 to-gray-900 flex flex-col items-center justify-center z-30 p-6">
              <div className="bg-[#2a2a2a] rounded-2xl p-6 w-full max-w-md text-center shadow-2xl">
                <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h3 className="text-white text-xl font-bold mb-2">Camera Error</h3>
                <p className="text-gray-300 text-sm mb-6">{cameraError}</p>
                
                <div className="flex gap-3">
                  <button
                    onClick={retryCamera}
                    className="flex-1 bg-pink-600 hover:bg-pink-700 text-white py-3 rounded-lg font-semibold transition"
                  >
                    Retry Camera
                  </button>
                  <button
                    onClick={startAudioOnlyMode}
                    className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg font-semibold transition"
                  >
                    Audio Only
                  </button>
                </div>
              </div>
            </div>
          )}
          
          {/* Loading State */}
          {isInitializing && !cameraError && (
            <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-700 to-gray-900 flex items-center justify-center z-20">
              <div className="text-center">
                <div className="animate-pulse">
                  <div className="h-16 w-16 bg-gray-600 rounded-full mx-auto mb-4"></div>
                  <p className="text-gray-400 text-lg">Initializing camera...</p>
                </div>
              </div>
            </div>
          )}
          
          {/* Video Display */}
          {!cameraError && (
            <>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${!isCameraEnabled ? 'hidden' : ''}`}
              />
              {(isInitializing || !videoTrackReady) && isCameraEnabled && (
                <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-700 to-gray-900 flex items-center justify-center z-10">
                  <div className="text-center">
                    <div className="animate-pulse">
                      <div className="h-16 w-16 bg-gray-600 rounded-full mx-auto mb-4"></div>
                      <p className="text-gray-400 text-lg">Initializing camera...</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          
          {!isInitializing && !cameraError && !isCameraEnabled && (
            <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-700 to-gray-900 flex items-center justify-center">
              <div className="text-center">
                <svg className="w-16 h-16 text-gray-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                </svg>
                <p className="text-gray-400 text-lg">Camera is off</p>
              </div>
            </div>
          )}
        </div>

        {/* Top Right Corner */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <div className="bg-black/70 text-white px-3 py-1 rounded text-sm font-semibold">
            <span>{formatTime(liveTimer)}</span>
          </div>
          <div className="bg-red-600 text-white px-3 py-1 rounded flex items-center gap-1.5 text-sm font-semibold">
            <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
            LIVE
          </div>
          <button 
            onClick={handleCloseStream}
            className="w-9 h-9 bg-gray-800/70 hover:bg-gray-700/70 text-white rounded-full flex items-center justify-center transition"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Bottom Controls */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4">
          <button 
            onClick={handleToggleMic}
            className="w-14 h-14 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center transition"
          >
            {isAudioEnabled ? (
              <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 018.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
              </svg>
            )}
          </button>

          <button
            onClick={() => setShowSettings(!showSettings)}
            className="w-14 h-14 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center transition"
          >
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </div>

      {/* End Stream Modal */}
      {showEndStreamModal && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center">
          <div className="bg-[#2a2a2a] rounded-2xl p-6 w-96 shadow-2xl">
            <h3 className="text-white text-xl font-bold mb-4 text-center">End Stream?</h3>
            <p className="text-gray-300 text-center mb-6">Are you sure you want to end this live stream?</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowEndStreamModal(false)}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg font-semibold transition"
              >
                No
              </button>
              <button
                onClick={handleEndStream}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-semibold transition"
              >
                Yes, End
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Panel - simplified for brevity */}
      {showSettings && (
        <div className="absolute right-0 top-0 bottom-0 w-96 z-50 bg-[#1f1f1f] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between p-4 border-b border-gray-700">
            <h3 className="text-white text-lg font-bold">SETTINGS</h3>
            <button
              onClick={() => setShowSettings(false)}
              className="text-gray-400 hover:text-white text-2xl"
            >
              ✕
            </button>
          </div>
          <div className="flex-1 p-6">
            <p className="text-gray-400 text-sm">Settings panel content...</p>
          </div>
        </div>
      )}
    </div>
  );
}