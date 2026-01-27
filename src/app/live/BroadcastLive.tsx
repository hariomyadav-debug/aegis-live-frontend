"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { socketInstance } from "@/app/socket/socket";
import { useLiveKitRoom } from "@/app/context/LiveKitContext";
import { LocalVideoTrack, LocalAudioTrack, createLocalVideoTrack, createLocalAudioTrack } from "livekit-client";
import { requestLiveKitToken } from "@/app/hooks/useLiveKitToken";
import usePeerId from "@/app/hooks/usePeerId";

interface ChatMessage {
  id: string;
  username: string;
  message: string;
  avatar?: string;
  timestamp?: string;
}

interface Gift {
  emoji: string;
  value: number;
  name: string;
  id?: number;
}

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

  // Category ID mapping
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
  
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { id: "1", username: "Ayse Yilmaz", message: "💬 Got you on while working - makes spreadsheets better", avatar: "👤" },
    { id: "2", username: "Varun Kumar", message: "New Follower!", avatar: "👤" },
    { id: "3", username: "Rocky T G", message: "💬 started watching", avatar: "👤" },
  ]);
  const [videoTrackReady, setVideoTrackReady] = useState(false);

  // LiveKit connection state
  const { room, connectToRoom, disconnectFromRoom, publishTracks, unpublishAllTracks, isConnected: isLiveKitConnected, isConnecting: isLiveKitConnecting } = useLiveKitRoom();
  const peerId = usePeerId();
  const MyUserId = Cookies.get("AegisLive_user_id");
  const [isConnectingToLiveKit, setIsConnectingToLiveKit] = useState(false);
  
  // Refs for LiveKit tracks
  const localVideoTrackRef = useRef<LocalVideoTrack | null>(null);
  const localAudioTrackRef = useRef<LocalAudioTrack | null>(null);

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

      // Get receiver ID from the broadcaster (in real app, this should come from the stream data)
      // For now, using a placeholder - you should pass the broadcaster's ID as prop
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
            transaction_ref_id: "", // Should be the live stream ID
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
  }, [showGiftModal]);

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

  // Enumerate available devices
  const enumerateDevices = async () => {
    try {
      // Check if we're in a secure context (HTTPS or localhost)
      const isSecureContext = window.isSecureContext;
      if (!isSecureContext) {
        console.warn("⚠️ Not in secure context - camera access may be blocked");
      }
      
      // First, enumerate devices WITHOUT requesting permissions
      let devices = await navigator.mediaDevices.enumerateDevices();
      let videoDevices = devices.filter(d => d.kind === 'videoinput');
      let audioDevices = devices.filter(d => d.kind === 'audioinput');
      
      // If no devices found, try requesting permission and enumerate again
      if (videoDevices.length === 0 && audioDevices.length === 0) {
        console.log("📱 No devices found initially, requesting permissions...");
        try {
          // Request minimal permissions
          const testStream = await navigator.mediaDevices.getUserMedia({ 
            audio: true, 
            video: true 
          });
          
          // Stop test stream immediately
          testStream.getTracks().forEach(track => track.stop());
          
          // Enumerate again after permission granted
          devices = await navigator.mediaDevices.enumerateDevices();
          videoDevices = devices.filter(d => d.kind === 'videoinput');
          audioDevices = devices.filter(d => d.kind === 'audioinput');
        } catch (permError: any) {
          console.error("❌ Permission error during enumeration:", permError.name);
          // Continue with empty devices list
        }
      }
      
      setAvailableDevices({ videoDevices, audioDevices });
      
      // Auto-select first available devices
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
      // Check secure context first
      if (!window.isSecureContext) {
        console.warn("⚠️ Not in secure context - camera access requires HTTPS");
        setCameraError("Camera access requires a secure connection (HTTPS). Please ensure you're using HTTPS or localhost.");
        setIsInitializing(false);
        return;
      }
      
      // First, enumerate available devices
      const { videoDevices, audioDevices } = await enumerateDevices();
      
      if (videoDevices.length === 0 && audioDevices.length === 0) {
        // No devices at all - suggest audio-only mode
        console.warn("⚠️ No media devices found");
        setCameraError("No camera or microphone found. Please connect a device and refresh, or use audio-only mode.");
        setIsInitializing(false);
        return;
      }
      
      if (videoDevices.length === 0 && audioDevices.length > 0) {
        // No camera but have microphone - go to audio-only mode
        console.log("🎤 No camera found, switching to audio-only mode");
        await startAudioOnlyMode();
        return;
      }
      
      // Build constraints based on selected devices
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
      
      // Request media stream with retry logic
      let stream: MediaStream | null = null;
      let lastError: Error | null = null;
      
      // Try with full constraints first
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: audioConstraints
        });
      } catch (firstAttemptError: any) {
        lastError = firstAttemptError;
        console.log("📹 First attempt failed, trying with basic constraints...");
        
        // Try with basic video constraints
        try {
          stream = await navigator.mediaDevices.getUserMedia({ 
            video: true, 
            audio: selectedAudioDevice ? { deviceId: { exact: selectedAudioDevice } } : true 
          });
        } catch (secondAttemptError: any) {
          lastError = secondAttemptError;
          console.log("📹 Second attempt failed, trying video only...");
          
          // Try with video only (no audio)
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
        // All attempts failed, check if we have at least audio
        const { audioDevices: availAudioDevices } = await enumerateDevices();
        
        if (availAudioDevices.length > 0) {
          // We have audio devices, switch to audio-only mode
          console.log("🎤 Switching to audio-only mode");
          await startAudioOnlyMode();
          return;
        } else {
          // No audio devices either
          throw lastError || new Error("Could not access any media devices");
        }
      }
      
      // Verify stream has video track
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
      
      // Set a timeout to ensure initialization completes even if video doesn't load
      const initTimeout = setTimeout(() => {
        console.log("⏰ Initialization timeout - marking as ready");
        setVideoTrackReady(true);
        setIsInitializing(false);
      }, 5000); // 5 second timeout
      
      if (videoRef.current) {
        const video = videoRef.current;
        video.srcObject = stream;
        
        // Ensure video plays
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
              // Still mark as ready even if play fails (user interaction might be needed)
              setVideoTrackReady(true);
              setIsInitializing(false);
            });
        };
        
        video.onloadedmetadata = handleLoadedMetadata;
        
        // Also try to play immediately (in case metadata is already loaded)
        if (video.readyState >= 2) {
          // Metadata already loaded
          clearTimeout(initTimeout);
          video.play()
            .then(() => {
              console.log("✅ Video started playing immediately");
              setVideoTrackReady(true);
              setIsInitializing(false);
            })
            .catch((error) => {
              console.log("⏳ Video play pending (will wait for metadata)...", error);
              // Wait for onloadedmetadata handler
            });
        } else {
          // Wait for metadata - timeout will handle if it doesn't load
          console.log("⏳ Waiting for video metadata...");
        }
      } else {
        // Video ref not ready yet, set ready anyway
        clearTimeout(initTimeout);
        setVideoTrackReady(true);
        setIsInitializing(false);
      }
      
      console.log("✅ Camera initialized successfully");
      
      // Connect to LiveKit and publish tracks
      // Use a small delay to ensure actualRoomName is set if backend responded quickly
      setTimeout(() => {
        connectToLiveKit(stream);
      }, 500);
    } catch (error: any) {
      // Handle specific error types with helpful messages
      let errorMessage = "Failed to access camera. ";
      let shouldSuggestAudioOnly = false;
      
      if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage = "Camera not found. Please check your camera connection and permissions.";
        shouldSuggestAudioOnly = true;
      } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage = "Camera access denied. Please allow camera permissions in your browser settings.\n\n" +
                      "To enable:\n" +
                      "• Click the lock/camera icon in your address bar\n" +
                      "• Select 'Allow' for camera and microphone\n" +
                      "• Refresh the page";
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage = "Camera is in use by another application. Please close other apps using the camera (e.g., Zoom, Teams, FaceTime).";
      } else if (error.name === 'OverconstrainedError') {
        errorMessage = "Camera doesn't support the requested settings. The app will try with lower quality settings...";
        
        // Auto-retry with basic constraints
        try {
          setCameraError("Adjusting camera settings...");
          const basicStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          streamRef.current = basicStream;
          if (videoRef.current) {
            videoRef.current.srcObject = basicStream;
            setVideoTrackReady(true);
          }
          console.log("✅ Camera initialized with basic constraints");
          setIsInitializing(false);
          setCameraError(null);
          return;
        } catch (retryError) {
          errorMessage = "Could not access camera. Please try audio-only mode.";
          shouldSuggestAudioOnly = true;
        }
      } else if (error.name === 'TypeError') {
        errorMessage = "Invalid camera configuration. Please refresh and try again.";
      } else if (error.name === 'AbortError') {
        errorMessage = "Camera access was aborted. Please try again.";
      } else if (error.name === 'SecurityError') {
        errorMessage = "Camera access blocked due to security settings. Please ensure you're using HTTPS or localhost.";
      } else {
        errorMessage = `Camera error: ${error.message || error.name || 'Unknown error'}`;
      }
      
      console.error("❌ Camera initialization error:", error.name, error.message);
      setCameraError(errorMessage);
      setIsInitializing(false);
      
      // If no cameras available, suggest audio-only mode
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
      
      // Build audio constraints
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      };
      
      if (selectedAudioDevice) {
        audioConstraints.deviceId = { exact: selectedAudioDevice };
      }
      
      // Try to get audio stream with selected device
      let audioStream: MediaStream | null = null;
      
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({ 
          audio: audioConstraints 
        });
      } catch (firstAttemptError: any) {
        console.log("🎤 First audio attempt failed, trying with basic constraints...");
        
        // Try with basic audio constraints
        try {
          audioStream = await navigator.mediaDevices.getUserMedia({ 
            audio: selectedAudioDevice ? { deviceId: { exact: selectedAudioDevice } } : true 
          });
        } catch (secondAttemptError: any) {
          console.log("🎤 Second audio attempt failed, trying without device selection...");
          
          // Try without device ID
          try {
            audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          } catch (thirdAttemptError: any) {
            console.error("❌ All audio attempts failed:", thirdAttemptError);
            throw thirdAttemptError;
          }
        }
      }
      
      if (audioStream) {
        streamRef.current = audioStream;
        setIsInitializing(false);
        console.log("✅ Audio-only mode started successfully");
        
        // Connect to LiveKit with audio only
        connectToLiveKit(audioStream);
      } else {
        throw new Error("Could not obtain audio stream");
      }
    } catch (error: any) {
      console.error("❌ Failed to start audio-only mode:", error);
      
      let errorMessage = "Failed to access microphone. Please check your microphone connection and permissions.";
      
      if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage = "No microphone found. Please connect a microphone and refresh the page.";
      } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage = "Microphone access denied. Please allow microphone permissions in your browser settings.\n\n" +
                      "To enable:\n" +
                      "• Click the lock/microphone icon in your address bar\n" +
                      "• Select 'Allow' for microphone\n" +
                      "• Refresh the page";
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage = "Microphone is in use by another application. Please close other apps using the microphone.";
      } else if (error.name === 'OverconstrainedError') {
        errorMessage = "Microphone doesn't support the requested settings. The app will try with default settings...";
        // Try with very basic constraints
        try {
          const basicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamRef.current = basicStream;
          setIsInitializing(false);
          console.log("✅ Audio-only mode started with basic constraints");
          setCameraError(null);
          return;
        } catch (retryError) {
          errorMessage = "Could not access microphone with any settings.";
        }
      } else if (error.name === 'SecurityError') {
        errorMessage = "Microphone access blocked due to security settings. Please ensure you're using HTTPS or localhost.";
      }
      
      setCameraError(errorMessage);
      setIsInitializing(false);
    }
  };

  // Connect to LiveKit and publish tracks
  const connectToLiveKit = async (stream: MediaStream, retryCount = 0) => {
    // Use actualRoomName if available, otherwise fall back to liveData.roomName
    // Wait a bit for actualRoomName to be set from backend response
    const roomNameToUse: string | null = actualRoomName || liveData?.roomName || null;
    
    if (!roomNameToUse) {
      console.log("⚠️ No room name available yet, waiting...", { 
        actualRoomName,
        liveDataRoomName: liveData?.roomName,
      });
      
      // If we don't have actualRoomName yet, wait a bit and retry
      if (!actualRoomName && retryCount < 5) {
        setTimeout(() => {
          connectToLiveKit(stream, retryCount + 1);
        }, 1000);
      }
      return;
    }
    
    if (isLiveKitConnected || isLiveKitConnecting) {
      console.log("⚠️ Already connected or connecting:", { 
        isLiveKitConnected, 
        isLiveKitConnecting 
      });
      return;
    }
    
    // Type guard: roomNameToUse is now guaranteed to be a string
    const roomName: string = roomNameToUse;
    
    console.log("🔌 Connecting to LiveKit with room name:", roomName);

    try {
      setIsConnectingToLiveKit(true);
      setLiveKitError(null);
      console.log("🔌 Connecting to LiveKit...");
      
      // Request token for the room
      const tokenResponse = await requestLiveKitToken({
        roomName: roomName,
        userId: MyUserId || "anonymous",
        canPublish: true,
        canSubscribe: false, // As broadcaster, we don't need to subscribe
      });

      if (!tokenResponse?.token) {
        throw new Error("Failed to get LiveKit token");
      }

      console.log("✅ Got LiveKit token, connecting to room:", roomName);
      
      // Connect to LiveKit room
      await connectToRoom(roomName, peerId || "broadcaster", tokenResponse.token);

      // Create LiveKit tracks from the existing MediaStream
      // We use the tracks from the already-obtained stream to avoid asking for camera permission twice
      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];

      const tracks: (LocalVideoTrack | LocalAudioTrack)[] = [];

      if (videoTrack) {
        // Create LiveKit video track from the existing MediaStreamTrack
        const livekitVideoTrack = await createLocalVideoTrack({
          deviceId: videoTrack.getSettings().deviceId,
        });
        localVideoTrackRef.current = livekitVideoTrack;
        tracks.push(livekitVideoTrack);
        console.log("✅ Created LiveKit video track");

        // Attach the LiveKit track's media stream to the video element
        if (videoRef.current && !videoRef.current.srcObject && livekitVideoTrack.mediaStream) {
          videoRef.current.srcObject = livekitVideoTrack.mediaStream;
        }
      }

      if (audioTrack) {
        // Create LiveKit audio track from the existing MediaStreamTrack
        const livekitAudioTrack = await createLocalAudioTrack({
          deviceId: audioTrack.getSettings().deviceId,
        });
        localAudioTrackRef.current = livekitAudioTrack;
        tracks.push(livekitAudioTrack);
        console.log("✅ Created LiveKit audio track");
      }

      // Publish tracks to LiveKit room
      if (tracks.length > 0) {
        console.log(`📤 Publishing ${tracks.length} tracks to room: ${roomName}`);
        await publishTracks(tracks);
        console.log("✅ Published tracks to LiveKit room:", roomName);
      } else {
        console.warn("⚠️ No tracks to publish!");
      }

      // Reset retry count on success
      setLiveKitConnectionRetries(0);
      console.log("🔴 LiveKit broadcasting started successfully!");
    } catch (error: any) {
      const errorMessage = error.message || "Failed to connect to LiveKit";
      console.error("❌ Failed to connect to LiveKit:", errorMessage);
      
      setLiveKitError(errorMessage);
      
      // Retry logic for connection errors (max 3 retries)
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
      // Set stream if not already set
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      
      // Try to play the video
      const playVideo = async () => {
        try {
          await video.play();
          console.log("✅ Video started playing via useEffect");
          setVideoTrackReady(true);
          setIsInitializing(false);
        } catch (error: any) {
          console.log("⏳ Video play pending:", error.name);
          // If autoplay is blocked, mark as ready anyway (user can click to play)
          setVideoTrackReady(true);
          setIsInitializing(false);
        }
      };
      
      if (video.readyState >= 2) {
        // Video metadata already loaded
        playVideo();
      } else {
        // Wait for metadata
        const handleLoadedMetadata = () => {
          playVideo();
          video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        };
        video.addEventListener('loadedmetadata', handleLoadedMetadata);
        
        // Also try immediately in case it's already loaded
        playVideo();
      }
    }
  }, [videoTrackReady]);

  // Initialize camera on mount
  useEffect(() => {
    initializeCamera();

    return () => {
      // Stop the camera/audio streams
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      
      // Stop LiveKit tracks if they exist
      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.stop();
      }
      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.stop();
      }
      
      // Disconnect from LiveKit
      disconnectFromRoom();
    };
  }, [disconnectFromRoom]);

  // Socket listener for incoming chat messages
  useEffect(() => {
    const socket = socketInstance();

    const handleChatMessage = (data: { user_name: string; message: string; timestamp: string }) => {
      const newMessage: ChatMessage = {
        id: Date.now().toString(),
        username: data.user_name,
        message: data.message,
        avatar: "👤",
        timestamp: new Date(data.timestamp).toLocaleTimeString(),
      };
      setChatMessages(prev => [...prev, newMessage]);
    };

    socket.on("live_chat_message", handleChatMessage);

    return () => {
      socket.off("live_chat_message", handleChatMessage);
    };
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // State to store the actual socket_room_id from backend
  const [actualRoomName, setActualRoomName] = useState<string | null>(liveData?.roomName || null);

  // Emit start_live event when broadcast begins and listen for response
  useEffect(() => {
    // Only emit once - prevent duplicate emissions in React StrictMode
    if (liveStartedRef.current) return;
    
    const socket = socketInstance();
    const peerId = Cookies.get("AegisLive_user_id") || "unknown";
    const liveTitle = liveData?.title || "Live Stream";
    const initialRoomName = liveData?.roomName || `broadcast_${Date.now()}`;

    console.log("📡 Emitting start_live event:", {
      live_title: liveTitle,
      peer_id: peerId,
      socket_room_id: initialRoomName,
    });

    // Listen for start_live response to get the actual socket_room_id from backend
    const handleStartLiveResponse = (data: any) => {
      console.log("📡 Received start_live response:", data);
      if (data.socket_room_id) {
        console.log("✅ Backend returned socket_room_id:", data.socket_room_id);
        console.log("🔄 Updating room name from", actualRoomName || liveData?.roomName, "to", data.socket_room_id);
        setActualRoomName(data.socket_room_id);
        
        // If we already have a stream but haven't connected to LiveKit yet, connect now
        if (streamRef.current && !isLiveKitConnected && !isLiveKitConnecting) {
          console.log("🔄 Room name updated, connecting to LiveKit now...");
          connectToLiveKit(streamRef.current);
        }
      } else {
        console.warn("⚠️ start_live response missing socket_room_id:", data);
      }
    };

    socket.on("start_live", handleStartLiveResponse);

    socket.emit("start_live", {
      live_title: liveTitle,
      peer_id: peerId,
      socket_room_id: initialRoomName,
    });

    liveStartedRef.current = true;

    return () => {
      socket.off("start_live", handleStartLiveResponse);
      // Emit end_live only when component unmounts (stream is truly ending)
      if (liveStartedRef.current) {
        console.log("📡 Emitting end_live event on unmount");
        socket.emit("end_live", { peer_id: peerId });
      }
    };
  }, [liveData?.title]);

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
    if (!chatMessage.trim()) {
      console.log("❌ Message is empty");
      return;
    }

    const roomNameToUse = actualRoomName || liveData?.roomName;
    if (!roomNameToUse) {
      console.log("❌ No room name:", { actualRoomName, liveData });
      return;
    }

    const socket = socketInstance();
    const userId = Cookies.get("AegisLive_user_id") || "unknown";
    const userName = Cookies.get("AegisLive_user_name") || "Anonymous";

    console.log("📤 Emitting message:", {
      room_name: roomNameToUse,
      user_id: userId,
      user_name: userName,
      message: chatMessage,
    });

    // Emit message via socket
    socket.emit("send_live_chat", {
      room_name: roomNameToUse,
      user_id: userId,
      user_name: userName,
      message: chatMessage,
    });

    // Add message to local state immediately for better UX
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      username: userName,
      message: chatMessage,
      avatar: "👤",
      timestamp: new Date().toLocaleTimeString(),
    };
    setChatMessages(prev => [...prev, newMessage]);
    setChatMessage("");
  }, [chatMessage, liveData?.roomName]);

  const handleCloseStream = () => {
    setShowEndStreamModal(true);
  };

  const handleEndStream = () => {
    const socket = socketInstance();
    const socketRoomId = actualRoomName || liveData?.roomName || "unknown";

    console.log("🛑 Emitting stop_live event:", {
      socket_room_id: socketRoomId,
    });

    // Emit stop_live event
    socket.emit("stop_live", {
      socket_room_id: socketRoomId,
    });

    // Unpublish LiveKit tracks first
    unpublishAllTracks();
    
    // Disconnect from LiveKit
    disconnectFromRoom();

    // Stop the camera/audio streams
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }

    // Stop LiveKit tracks if they exist
    if (localVideoTrackRef.current) {
      localVideoTrackRef.current.stop();
    }
    if (localAudioTrackRef.current) {
      localAudioTrackRef.current.stop();
    }

    setShowEndStreamModal(false);
    
    // Navigate back to live page
    console.log("🔄 Redirecting to /live");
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
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
              </svg>
              <span>0</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
          <div className="text-white text-xs opacity-70 p-3 bg-gray-800/30 rounded">
            You must be at least 18 years old to broadcast.
            <br />Broadcasts are reviewed by Tango's Moderation system. Guidelines available at Tango.me For questions contact Customer Support.
          </div>
          
          {chatMessages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2">
              <div className="w-6 h-6 rounded-full bg-gray-700 flex-shrink-0 flex items-center justify-center text-xs">
                {msg.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-white text-xs">
                  <span className="font-semibold">{msg.username}</span>
                  <span className="text-gray-300"> {msg.message}</span>
                  {msg.timestamp && <span className="text-gray-500 text-xs ml-1">({msg.timestamp})</span>}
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
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Say something..."
              className="flex-1 bg-transparent text-white placeholder-gray-500 outline-none text-sm"
            />
            <button onClick={handleSendMessage} className="text-pink-500 hover:text-pink-400">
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
                
                {/* Device Selection */}
                {availableDevices.videoDevices.length > 0 && (
                  <div className="mb-4 text-left">
                    <label className="text-gray-400 text-xs block mb-2">Select Camera</label>
                    <select 
                      value={selectedVideoDevice}
                      onChange={(e) => setSelectedVideoDevice(e.target.value)}
                      className="w-full bg-[#1a1a1a] text-white text-sm rounded-lg px-4 py-2.5 border border-gray-700 focus:outline-none focus:border-gray-600"
                    >
                      {availableDevices.videoDevices.map(device => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${availableDevices.videoDevices.indexOf(device) + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                
                {availableDevices.audioDevices.length > 0 && (
                  <div className="mb-4 text-left">
                    <label className="text-gray-400 text-xs block mb-2">Select Microphone</label>
                    <select 
                      value={selectedAudioDevice}
                      onChange={(e) => setSelectedAudioDevice(e.target.value)}
                      className="w-full bg-[#1a1a1a] text-white text-sm rounded-lg px-4 py-2.5 border border-gray-700 focus:outline-none focus:border-gray-600"
                    >
                      {availableDevices.audioDevices.map(device => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Microphone ${availableDevices.audioDevices.indexOf(device) + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                
                {/* Action Buttons */}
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
                
                <button
                  onClick={() => setCameraError(null)}
                  className="mt-3 text-gray-400 hover:text-white text-sm underline"
                >
                  Dismiss and continue
                </button>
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
                  <p className="text-gray-500 text-sm mt-2">Checking for available devices</p>
                </div>
              </div>
            </div>
          )}
          
          {/* LiveKit Connection Status */}
          {(isConnectingToLiveKit || liveKitError) && !isInitializing && !cameraError && (
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center z-15">
              {isConnectingToLiveKit ? (
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-500 mx-auto mb-4"></div>
                  <p className="text-white text-lg">
                    {liveKitConnectionRetries > 0 
                      ? `Retrying connection (${liveKitConnectionRetries}/3)...` 
                      : "Connecting to LiveKit..."}
                  </p>
                </div>
              ) : liveKitError ? (
                <div className="bg-[#2a2a2a] rounded-2xl p-6 w-full max-w-sm text-center">
                  <div className="w-12 h-12 bg-yellow-600/20 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg className="w-6 h-6 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <p className="text-white text-sm mb-4">LiveKit: {liveKitError}</p>
                  {liveKitConnectionRetries < 3 && (
                    <button
                      onClick={() => {
                        if (streamRef.current) {
                          connectToLiveKit(streamRef.current, liveKitConnectionRetries);
                        }
                      }}
                      className="bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
                    >
                      Retry Connection
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          )}
          
          {/* Camera/Video Display */}
          {/* Always render video element so it's available for stream attachment */}
          {!cameraError && (
            <>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${!isCameraEnabled ? 'hidden' : ''}`}
                onLoadedMetadata={() => {
                  console.log("✅ Video metadata loaded");
                  if (videoRef.current) {
                    videoRef.current.play().catch((error) => {
                      console.log("⏳ Autoplay blocked, user interaction required:", error);
                    });
                  }
                }}
                onPlay={() => {
                  console.log("✅ Video is playing");
                  setVideoTrackReady(true);
                  setIsInitializing(false);
                }}
                onError={(e) => {
                  console.error("❌ Video error:", e);
                  const video = e.currentTarget;
                  if (video.error) {
                    console.error("Video error code:", video.error.code, "message:", video.error.message);
                  }
                }}
                onClick={async (e) => {
                  // Allow manual play if autoplay was blocked
                  const video = e.currentTarget;
                  if (video.paused) {
                    try {
                      await video.play();
                      console.log("✅ Video started via user click");
                      setVideoTrackReady(true);
                      setIsInitializing(false);
                    } catch (error) {
                      console.error("❌ Failed to play video on click:", error);
                    }
                  }
                }}
              />
              {/* Show loading overlay when initializing or video not ready */}
              {(isInitializing || !videoTrackReady) && isCameraEnabled && (
                <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-700 to-gray-900 flex items-center justify-center z-10">
                  <div className="text-center">
                    <div className="animate-pulse">
                      <div className="h-16 w-16 bg-gray-600 rounded-full mx-auto mb-4"></div>
                      <p className="text-gray-400 text-lg">Initializing camera...</p>
                      <p className="text-gray-500 text-sm mt-2">Click the video if it doesn't start automatically</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          
          {/* Camera disabled or audio-only mode */}
          {!isInitializing && !cameraError && !isCameraEnabled && (
            <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-700 to-gray-900 flex items-center justify-center">
              <div className="text-center">
                {isAudioOnlyMode ? (
                  <>
                    <svg className="w-16 h-16 text-gray-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
                    </svg>
                    <p className="text-gray-400 text-lg">Audio Only Mode</p>
                    <p className="text-gray-500 text-sm mt-2">Camera is off</p>
                  </>
                ) : (
                  <>
                    <svg className="w-16 h-16 text-gray-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                    </svg>
                    <p className="text-gray-400 text-lg">Camera is off</p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Top Right Corner - Timer, Share, LIVE badge and Close */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <div className="bg-black/70 text-white px-3 py-1 rounded flex items-center gap-2 text-sm font-semibold">
            <span>{formatTime(liveTimer)}</span>
          </div>
          <button className="w-9 h-9 bg-gray-800/70 hover:bg-gray-700/70 text-white rounded-full flex items-center justify-center transition">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          </button>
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

        {/* Bottom Controls - Centered */}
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
            onClick={() => setShowGiftModal(!showGiftModal)}
            className="relative w-14 h-14 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center transition"
          >
            <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5 5a3 3 0 015-2.236A3 3 0 0114.83 6H16a2 2 0 110 4h-5V9a1 1 0 10-2 0v1H4a2 2 0 110-4h1.17C5.06 5.687 5 5.35 5 5zm4 1V5a1 1 0 10-1 1h1zm3 0a1 1 0 10-1-1v1h1z" clipRule="evenodd" />
              <path d="M9 11H3v5a2 2 0 002 2h4v-7zM11 18h4a2 2 0 002-2v-5h-6v7z" />
            </svg>
            <div className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
              NEW
            </div>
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

        {/* Bottom Right - Settings Icon */}
        <div className="absolute bottom-6 right-6 z-20">
          {/* <button 
            onClick={() => setShowSettings(!showSettings)}
            className="w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center transition"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button> */}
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

      {/* Settings Panel */}
      {showSettings && (
        <div className="absolute right-0 top-0 bottom-0 w-96 z-50 bg-[#1f1f1f] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between p-4 border-b border-gray-700">
            <h3 className="text-white text-lg font-bold tracking-wide">SETTINGS</h3>
            <button
              onClick={() => setShowSettings(false)}
              className="text-gray-400 hover:text-white text-2xl w-8 h-8 flex items-center justify-center"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 p-6 space-y-6">
            <div className="flex items-center gap-3 text-white">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span className="text-sm">1:1 Stream</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-white text-sm">Camera</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCameraEnabled}
                    onChange={handleToggleCamera}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-600"></div>
                </label>
              </div>
              <select 
                value={selectedVideoDevice}
                onChange={(e) => setSelectedVideoDevice(e.target.value)}
                className="w-full bg-[#2a2a2a] text-white text-sm rounded-lg px-4 py-2.5 border border-gray-700 focus:outline-none focus:border-gray-600"
                disabled={availableDevices.videoDevices.length === 0}
              >
                {availableDevices.videoDevices.length > 0 ? (
                  availableDevices.videoDevices.map((device, index) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${index + 1}`}
                    </option>
                  ))
                ) : (
                  <option value="">No camera found</option>
                )}
              </select>
              {availableDevices.videoDevices.length > 0 && (
                <p className="text-gray-500 text-xs mt-1">
                  {availableDevices.videoDevices.length} camera(s) available
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-white text-sm">Mic</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAudioEnabled}
                    onChange={handleToggleMic}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-600"></div>
                </label>
              </div>
              <select 
                value={selectedAudioDevice}
                onChange={(e) => setSelectedAudioDevice(e.target.value)}
                className="w-full bg-[#2a2a2a] text-white text-sm rounded-lg px-4 py-2.5 border border-gray-700 focus:outline-none focus:border-gray-600"
                disabled={availableDevices.audioDevices.length === 0}
              >
                {availableDevices.audioDevices.length > 0 ? (
                  availableDevices.audioDevices.map((device, index) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${index + 1}`}
                    </option>
                  ))
                ) : (
                  <option value="">No microphone found</option>
                )}
              </select>
              {availableDevices.audioDevices.length > 0 && (
                <p className="text-gray-500 text-xs mt-1">
                  {availableDevices.audioDevices.length} microphone(s) available
                </p>
              )}
            </div>

            <div>
              <div className="text-white text-sm mb-3">Who can invite me in Party</div>
              <div className="space-y-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="party-invite"
                    defaultChecked
                    className="w-4 h-4 accent-pink-600"
                  />
                  <span className="text-white text-sm">Everyone</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="party-invite"
                    className="w-4 h-4 accent-pink-600"
                  />
                  <span className="text-white text-sm">Friends Only</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gift Panel */}
      {showGiftModal && (
        <div className="absolute right-0 top-0 bottom-0 w-96 z-50 bg-[#1f1f1f] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between p-4 border-b border-gray-700">
            <h3 className="text-white text-lg font-bold tracking-wide">ENTRY GIFT</h3>
            <button
              onClick={() => setShowGiftModal(false)}
              className="text-gray-400 hover:text-white text-2xl w-8 h-8 flex items-center justify-center"
            >
              ✕
            </button>
          </div>

          {/* Send To Section */}
          <div className="px-4 py-3 border-b border-gray-700">
            <div className="text-gray-400 text-xs mb-2">Send to</div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold">
                {(Cookies.get("AegisLive_user_name") || "U").charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-white text-sm font-semibold">{Cookies.get("AegisLive_user_name") || "Anonymous"}</div>
                <div className="text-gray-400 text-xs">ID: {Cookies.get("AegisLive_user_id") || "Not Available"}</div>
              </div>
            </div>
          </div>

          {/* Category Dropdown */}
          <div className="px-4 py-3 border-b border-gray-700">
            <select 
              value={selectedGiftCategory}
              onChange={(e) => {
                setSelectedGiftCategory(e.target.value);
                fetchGiftsByCategory(e.target.value);
              }}
              disabled={isLoadingGifts}
              className="w-full bg-[#2a2a2a] text-white text-sm rounded-lg px-4 py-2.5 border border-gray-700 focus:outline-none focus:border-gray-600 disabled:opacity-50"
            >
              {/* <option value="classic">Classic</option> */}
              <option value="gift-heaven">Gift Heaven</option>
              <option value="luxury">Luxury</option>
              <option value="foods">Foods</option>
              <option value="super">Super</option>
              <option value="live">Live</option>
            </select>
          </div>

          {/* Gifts Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {isLoadingGifts ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-500 mx-auto mb-3"></div>
                  <p className="text-gray-400 text-sm">Loading gifts...</p>
                </div>
              </div>
            ) : dynamicGifts.length > 0 ? (
              <div className="grid grid-cols-4 gap-3">
                {dynamicGifts.map((gift) => (
                  <button
                    key={gift.gift_id}
                    onClick={() => setSelectedGiftId(gift.gift_id)}
                    className={`flex flex-col items-center rounded-lg p-3 transition ${
                      selectedGiftId === gift.gift_id
                        ? 'bg-pink-600/60 border border-pink-500'
                        : 'bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700'
                    }`}
                  >
                    <img 
                      src={gift.gift_thumbnail} 
                      alt={gift.name}
                      className="w-10 h-10 object-contain mb-2"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    <span className="text-xs text-white text-center mb-1 line-clamp-1">{gift.name}</span>
                    <span className="text-yellow-400 text-xs font-bold">🟡 {gift.gift_value}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-gray-400 text-sm">No gifts available</p>
              </div>
            )}
          </div>

          {/* Bottom Section */}
          <div className="border-t border-gray-700 p-4 space-y-3">
            {/* Coins Display */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-yellow-400 text-xl">🟡</span>
                <span className="text-white font-semibold">{userCoins}</span>
              </div>
              <button className="text-pink-500 hover:text-pink-400 text-sm font-semibold">
                First Recharge &gt;
              </button>
            </div>

            {/* Bulk Send Options */}
            <div>
              <div className="text-gray-400 text-xs mb-2">Bulk Send</div>
              <div className="flex gap-2 mb-3">
                {[1, 10, 50, 100, 200, 500].map((count) => (
                  <button
                    key={count}
                    onClick={() => setBulkSendCount(count)}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
                      bulkSendCount === count
                        ? 'bg-pink-600 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            {/* Send Button */}
            <button 
              onClick={sendGift}
              disabled={!selectedGiftId || isLoadingGifts || isSendingGift}
              className="w-full bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white py-3 rounded-lg font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSendingGift ? 'Sending...' : `Send (${bulkSendCount}x)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
