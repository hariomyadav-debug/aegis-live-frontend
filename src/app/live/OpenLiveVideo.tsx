// OpenLiveVideo.tsx
import { useAppDispatch, useAppSelector } from "../utils/hooks";
import {
  clearLiveEvents,
  clearSelectedLive,
  setJoinLiveResponse,
} from "../store/Slice/LiveSlice";
import { Dialog } from "@mui/material";
import { hideModal } from "../store/Slice/ModalsSlice";
import LiveLikeComment from "./LiveLikeComment";
import { useEffect, useState, useRef, useCallback } from "react";
import { socketInstance } from "../socket/socket";
import useLiveKit from "../hooks/useLiveKit";
import usePeerId from "../hooks/usePeerId";
import { requestLiveKitToken } from "../hooks/useLiveKitToken";
import { useLiveKitRoom } from "../context/LiveKitContext";
import LiveKitVideo from "../components/LiveKitVideo";
import Cookies from "js-cookie";
import { IoIosArrowBack } from "react-icons/io";
import Image from "next/image";
import { AiOutlineEye } from "react-icons/ai";
import { JoinLive } from "../types/LiveReels";
import { RemoteParticipant } from "livekit-client";

function OpenLiveVideo() {
  const open = useAppSelector((state) => state.modals.LivePopup);
  const selectedLive = useAppSelector((state) => state.live.selectedLive);
  const dispatch = useAppDispatch();
  const socket_room_id = useAppSelector((state) => state.live.socket_room_id);
  const user_id = useAppSelector((state) => state.live.user_id);
  const liveUser = useAppSelector((state) => state.live.joinLiveResponse);
  const activeResponse = useAppSelector((state) => state.live.liveEvents);
  const socket = socketInstance();
  const { participantName, isInitialized } = useLiveKit();
  const peerId = usePeerId();
  const { room, connectToRoom, disconnectFromRoom, isConnected, participants } = useLiveKitRoom();
  const MyUserId = Cookies.get("AegisLive_user_id");
  const [isConnecting, setIsConnecting] = useState(false);

  // Refs to prevent continuous API calls
  const isConnectingRef = useRef(false);
  const connectionAttemptRef = useRef<string | null>(null);

  // Handle LiveKit connection when dialog opens
  useEffect(() => {
    // Validate all required params before proceeding
    if (!open || !selectedLive || !socket_room_id || !peerId || !isInitialized) {
      return;
    }

    // Create a unique connection identifier to prevent duplicate calls
    const connectionId = `${socket_room_id}-${peerId}-${MyUserId}`;

    // Prevent duplicate connection attempts
    if (isConnectingRef.current && connectionAttemptRef.current === connectionId) {
      return;
    }

    // Check if already connected to this room
    if (isConnected && connectionAttemptRef.current === connectionId) {
      return;
    }

    const connectToLiveKit = async () => {
      try {
        // Double-check before making API call
        if (isConnectingRef.current) {
          return;
        }

        isConnectingRef.current = true;
        connectionAttemptRef.current = connectionId;
        setIsConnecting(true);

        // Request token from backend
        const tokenResponse = await requestLiveKitToken({
          roomName: socket_room_id,
          userId: MyUserId || "anonymous",
        });

        // Validate token was received
        if (!tokenResponse?.token) {
          throw new Error("Invalid token response");
        }

        // Connect to LiveKit room
        await connectToRoom(socket_room_id, peerId, tokenResponse.token);

        // Emit join_live event via socket (only if socket is connected)
        if (socket?.connected) {
          console.log("📡 Emitting join_live event:", {
            socket_room_id,
            user_id: MyUserId,
          });
          socket.emit("join_live", {
            socket_room_id,
            user_id: MyUserId,
          });
        }

        setIsConnecting(false);
      } catch (error) {
        console.error("Failed to connect to LiveKit:", error);
        isConnectingRef.current = false;
        connectionAttemptRef.current = null;
        setIsConnecting(false);
      }
    };

    connectToLiveKit();

    // Handle join_live response
    const handleJoinLive = (data: JoinLive) => {
      dispatch(setJoinLiveResponse(data));
    };

    socket.on("join_live", handleJoinLive);

    return () => {
      socket.off("join_live", handleJoinLive);
      // Reset refs on cleanup
      isConnectingRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedLive, socket_room_id, peerId, isInitialized, MyUserId, dispatch, isConnected]);

  // Handle dialog close and disconnect
  const handleClose = async () => {
    // Reset connection refs to allow fresh connection on next open
    isConnectingRef.current = false;
    connectionAttemptRef.current = null;
    
    await disconnectFromRoom();
    dispatch(hideModal("LivePopup"));
    dispatch(clearSelectedLive());
    dispatch(clearLiveEvents());
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      PaperProps={{
        sx: {
          p: 0,
          overflow: "visible",
          borderRadius: 3,
          width: "500px",
          maxWidth: "100%",
          maxHeight: "800px",
        },
      }}
      BackdropProps={{ sx: { background: "#000000BD" } }}
    >
      <div className="h-[800px] bg-dark sm:block hidden relative rounded-lg">
        {isConnected && room ? (
          <LiveKitVideo
            room={room}
            participants={participants as RemoteParticipant[]}
            isConnected={isConnected}
          />
        ) : (
          <div className="flex items-center justify-center w-full h-full text-primary">
            <p>{isConnecting ? "Connecting to live..." : "Unable to connect"}</p>
          </div>
        )}
        
        {/* live user details */}
        <div className="absolute top-3 flex justify-between w-full z-10">
          <div className="p-2 flex gap-3 place-items-center">
            {/* back button */}
            <IoIosArrowBack
              className="text-primary text-lg drop-shadow-[0_1px_2px_rgba(0,0,0,3)] cursor-pointer"
              onClick={handleClose}
            />

            {/* username and profile */}
            <div className="flex gap-2 place-items-center">
              {/* profile */}
              <div className="w-8 h-8 rounded-full">
                <Image
                  src={liveUser?.User?.profile_pic || "/default-avatar.svg"}
                  alt={liveUser?.User?.user_name || "user avatar"}
                  width={50}
                  height={50}
                  className="w-8 h-8 rounded-full"
                />
              </div>
              <p className="text-sm text-primary inline-block drop-shadow-[0_1px_2px_rgba(0,0,0,3)]">
                {liveUser?.User?.user_name}
              </p>
            </div>
          </div>

          {/* TOTAL VIEWERS AND LIKES */}
          <div className="flex gap-2 rounded-l-md py-1 px-2 absolute top-2 right-0 bg-dark/70 z-20">
            <div className="flex gap-1 items-center">
              <Image
                src="/SidebarIcons/heart.png"
                alt="heart"
                width={12}
                height={12}
              />
              <p className="font-medium text-primary text-[10px]">
                {activeResponse &&
                activeResponse.length > 0 &&
                activeResponse[activeResponse.length - 1].like
                  ? activeResponse[activeResponse.length - 1].current_like
                  : liveUser?.likes}
              </p>
            </div>
            <div className="flex gap-1 items-center">
              <AiOutlineEye className="w-4 h-4 text-primary" />
              <p className="font-medium text-primary text-[10px]">
                {liveUser?.total_viewers}
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-0">
        <LiveLikeComment />
      </div>
    </Dialog>
  );
}

export default OpenLiveVideo;
