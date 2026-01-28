/**
 * Live chat API - send message via REST.
 * Socket events (receive, chat_list, delete_for_me, typing) are handled in useLiveChat.
 *
 * Backend must use the SAME socket_room_id for a stream everywhere:
 * - start_live response (broadcaster)
 * - live list API (so viewer opens /live/{same_socket_room_id})
 * - send-message and socket broadcast
 * Otherwise the viewer will get "Something went wrong" and won't receive messages.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL || "";

export interface SendMessagePayload {
  message_type: "text";
  message_content: string;
  user_id: string;
  /** Must match the room used when the stream started (broadcaster's socket_room_id) */
  socket_room_id?: string;
  /** Optional: if backend requires chat_id for viewers, pass it here */
  chat_id?: number;
}

export async function sendChatMessage(
  payload: SendMessagePayload,
  token?: string | null
): Promise<unknown> {
  const body: Record<string, unknown> = {
    message_type: payload.message_type,
    message_content: payload.message_content,
    user_id: payload.user_id,
  };
  if (payload.socket_room_id) body.socket_room_id = payload.socket_room_id;
  if (payload.chat_id != null) body.chat_id = payload.chat_id;

  const res = await fetch(`${BASE}/chat/send-message`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Send message failed: ${res.status}`);
  }
  const contentType = res.headers.get("content-type");
  if (contentType?.includes("application/json")) return res.json();
  return undefined;
}

/**
 * Optional: resolve the chat socket_room_id for a stream.
 * If your backend returns a different id in the live list than the broadcaster's room,
 * implement POST /live/get-stream-chat-room with { socket_room_id } returning { socket_room_id }.
 */
export async function getStreamChatRoom(
  roomId: string,
  token?: string | null
): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/live/get-stream-chat-room`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ socket_room_id: roomId }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const id = json?.data?.socket_room_id ?? json?.socket_room_id;
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}
