"use client";
import { useState, useEffect, useRef } from "react";
import { socketInstance } from "../socket/socket";
import Cookies from "js-cookie";
import { MdSend } from "react-icons/md";

interface ChatMessage {
  id: string;
  userName: string;
  message: string;
  timestamp: number;
}

interface LiveChatSectionProps {
  roomName: string;
}

export default function LiveChatSection({ roomName }: LiveChatSectionProps) {
  const socket = socketInstance();
  const MyUserId = Cookies.get("AegisLive_user_id");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [userName, setUserName] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Get user name from localStorage or cookies
  useEffect(() => {
    const storedName = localStorage.getItem("userName") || "Anonymous";
    setUserName(storedName);
  }, []);

  // Listen for chat messages
  useEffect(() => {
    const handleChatMessage = (data: {
      user_name: string;
      message: string;
      timestamp?: number;
    }) => {
      const newMsg: ChatMessage = {
        id: `${Date.now()}-${Math.random()}`,
        userName: data.user_name || "User",
        message: data.message,
        timestamp: data.timestamp || Date.now(),
      };
      setMessages((prev) => [...prev, newMsg]);
    };

    socket.on("live_chat_message", handleChatMessage);
    return () => {
      socket.off("live_chat_message", handleChatMessage);
    };
  }, [socket]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    // Emit message through socket
    socket.emit("send_live_chat", {
      room_name: roomName,
      user_id: MyUserId,
      user_name: userName,
      message: newMessage,
    });

    // Add message to local state immediately
    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random()}`,
      userName: userName,
      message: newMessage,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, msg]);
    setNewMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-dark border-r border-gray-700">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-gray-700">
        <h3 className="text-sm font-semibold text-primary">Live Chat</h3>
        <p className="text-xs text-gray-500">{messages.length} messages</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500">
            <p className="text-sm">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="text-sm">
              <div className="flex gap-2">
                <span className="font-semibold text-orange-500 truncate max-w-xs">
                  {msg.userName}
                </span>
                <span className="text-gray-400 text-xs">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-gray-300 break-words">{msg.message}</p>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-gray-700">
        <div className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Write a message..."
            className="flex-1 bg-gray-800 text-primary placeholder-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-green"
          />
          <button
            onClick={handleSendMessage}
            disabled={!newMessage.trim()}
            className="p-2 bg-green hover:background-opacityGradient disabled:bg-gray-600 text-white rounded-lg transition cursor-pointer flex items-center justify-center"
          >
            <MdSend size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
