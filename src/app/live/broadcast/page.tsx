"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import BroadcastLive from "../BroadcastLive";
import Cookies from "js-cookie";

function BroadcastPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [liveData, setLiveData] = useState<{
    title: string;
    coverImage: File | null;
    liveType: "video" | "audio";
    hostName?: string;
    roomName?: string;
  } | null>(null);

  useEffect(() => {
    const title = searchParams.get("title");
    const liveType = searchParams.get("liveType") as "video" | "audio" | null;
    const hostName = Cookies.get("AegisLive_user_name");
    const roomName = `broadcast_${Date.now()}`; // Generate unique room name for this broadcast

    if (!title || !liveType) {
      router.push("/live");
      return;
    }

    setLiveData({
      title,
      coverImage: null,
      liveType,
      hostName: hostName || "Anonymous",
      roomName,
    });
  }, [searchParams, router]);

  if (!liveData) {
    return (
      <div className="w-screen h-screen bg-dark flex items-center justify-center">
        <p className="text-primary">Loading...</p>
      </div>
    );
  }

  return <BroadcastLive liveData={liveData} />;
}

export default function BroadcastPage() {
  return (
    <Suspense fallback={<div className="w-screen h-screen bg-dark" />}>
      <BroadcastPageContent />
    </Suspense>
  );
}
