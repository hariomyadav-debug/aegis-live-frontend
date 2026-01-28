"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Cookies from "js-cookie";
import { socketInstance } from "@/app/socket/socket";
import { sendChatMessage } from "./chatApi";

export interface LiveChatMessage {
  id: string;
  user_id?: string;
  userName: string;
  message: string;
  timestamp: number;
  userPic?: string;
}

const TYPING_DEBOUNCE_MS = 400;
const TYPING_RESET_MS = 2000;

export function useLiveChat(
  roomName: string | null,
  userId: string | undefined,
  options?: { chatId?: number }
) {
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const typingTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});
  const emitTypingRef = useRef<NodeJS.Timeout | null>(null);

  const socket = typeof window !== "undefined" ? socketInstance() : null;
  const token = typeof window !== "undefined" ? Cookies.get("AegisLive_auth_token") : undefined;
  const userName = typeof window !== "undefined" ? Cookies.get("AegisLive_user_name") : undefined;

  const room = roomName || "";
  const chatId = options?.chatId;

  // Join socket room so server can send receive/chat_list/typing/delete_for_me to this room
  useEffect(() => {
    if (!socket || !room) return;
    socket.emit("join_live_room", { socket_room_id: room, room_name: room });
    return () => {
      socket.emit("leave_live_room", { socket_room_id: room, room_name: room });
    };
  }, [socket, room]);

  const normalizeMsg = useCallback((data: any): LiveChatMessage => ({
    id: data.id ?? data.message_id ?? `${Date.now()}-${Math.random()}`,
    user_id: data.user_id,
    userName: data.user_name ?? data.userName ?? data.username ?? "User",
    message: data.message ?? data.message_content ?? "",
    timestamp: typeof data.timestamp === "number" ? data.timestamp : (data.timestamp ? new Date(data.timestamp).getTime() : Date.now()),
    userPic: data.user_pic ?? data.userPic ?? data.avatar,
  }), []);

  const addMessageDedup = useCallback((next: LiveChatMessage) => {
    setMessages((prev) => {
      const isDuplicate = prev.length > 0 && prev[prev.length - 1].user_id === next.user_id && prev[prev.length - 1].message === next.message && Math.abs((prev[prev.length - 1].timestamp || 0) - next.timestamp) < 4000;
      return isDuplicate ? prev : [...prev, next];
    });
  }, []);

  // ---- Receive: new message ("receive", "recieve", and legacy "live_chat_message")
  useEffect(() => {
    if (!socket || !room) return;

    const onReceive = (data: any) => {
      addMessageDedup(normalizeMsg(data));
    };

    socket.on("receive", onReceive);
    socket.on("recieve", onReceive);
    socket.on("live_chat_message", onReceive);

    return () => {
      socket.off("receive", onReceive);
      socket.off("recieve", onReceive);
      socket.off("live_chat_message", onReceive);
    };
  }, [socket, room, normalizeMsg, addMessageDedup]);

  // ---- chat_list: full or incremental list from server
  useEffect(() => {
    if (!socket || !room) return;

    const onChatList = (data: any) => {
      const list = Array.isArray(data) ? data : data?.messages ?? data?.list ?? [];
      setMessages(list.map((item: any) => normalizeMsg(item)));
    };

    socket.on("chat_list", onChatList);

    return () => {
      socket.off("chat_list", onChatList);
    };
  }, [socket, room, normalizeMsg]);

  // ---- delete_for_me: remove message for current user (payload usually has message id)
  useEffect(() => {
    if (!socket || !room) return;

    const onDeleteForMe = (data: any) => {
      const id = data?.id ?? data?.message_id ?? data?.msg_id;
      if (id != null) {
        setMessages((prev) => prev.filter((m) => m.id !== String(id)));
      }
    };

    socket.on("delete_for_me", onDeleteForMe);

    return () => {
      socket.off("delete_for_me", onDeleteForMe);
    };
  }, [socket, room]);

  // ---- typing: show "X is typing..."
  useEffect(() => {
    if (!socket || !room) return;

    const onTyping = (data: any) => {
      const name = data?.user_name ?? data?.userName ?? data?.username ?? data?.user_id ?? "Someone";
      const key = String(data?.user_id ?? name);

      setTypingUsers((prev) => {
        if (prev.includes(name)) return prev;
        return [...prev.filter((n) => n !== name), name];
      });

      if (typingTimeoutRef.current[key]) clearTimeout(typingTimeoutRef.current[key]);
      typingTimeoutRef.current[key] = setTimeout(() => {
        setTypingUsers((prev) => prev.filter((n) => n !== name));
        delete typingTimeoutRef.current[key];
      }, TYPING_RESET_MS);
    };

    socket.on("typing", onTyping);

    return () => {
      socket.off("typing", onTyping);
      Object.values(typingTimeoutRef.current).forEach(clearTimeout);
      typingTimeoutRef.current = {};
    };
  }, [socket, room]);

  // ---- Send message: emit socket (send_live_chat) for real-time + optional REST API for persistence
  const sendMessage = useCallback(
    async (messageContent: string) => {
      const content = (messageContent ?? "").trim();
      if (!content || !userId) return;

      // CRITICAL: Prevent sending with null/empty room_name - messages won't reach viewers!
      if (!room) {
        console.error("❌ Cannot send message: room is not set. Waiting for actual socket_room_id...");
        return;
      }

      const tempId = `temp-${Date.now()}-${Math.random()}`;
      const optimistic: LiveChatMessage = {
        id: tempId,
        user_id: userId,
        userName: userName || "You",
        message: content,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, optimistic]);

      // Emit socket so backend can broadcast (live_chat_message) — matches original flow
      if (socket && room) {
        console.log("📤 Sending message with socket_room_id:", room);
        socket.emit("send_live_chat", {
          room_name: room,
          socket_room_id: room,
          user_id: userId,
          user_name: userName || "User",
          message: content,
        });
      }

      try {
        await sendChatMessage(
          {
            message_type: "text",
            message_content: content,
            user_id: userId,
            socket_room_id: room || undefined,
            ...(chatId != null ? { chat_id: chatId } : {}),
          },
          token
        );
      } catch (_) {
        // REST optional; socket may have already delivered. Keep optimistic message.
      }
    },
    [userId, userName, room, token, socket, chatId]
  );

  // ---- Emit typing (debounced)
  const emitTyping = useCallback(() => {
    if (!socket || !room || !userId) return;

    if (emitTypingRef.current) clearTimeout(emitTypingRef.current);
    socket.emit("typing", {
      socket_room_id: room,
      room_name: room,
      user_id: userId,
      user_name: userName || "User",
    });
    emitTypingRef.current = setTimeout(() => {
      emitTypingRef.current = null;
    }, TYPING_DEBOUNCE_MS);
  }, [socket, room, userId, userName]);

  return { messages, setMessages, typingUsers, sendMessage, emitTyping };
}
