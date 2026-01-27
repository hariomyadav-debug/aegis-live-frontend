"use client";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import LiveStreamViewer from "../LiveStreamViewer";

function LiveStreamPageContent() {
  const params = useParams();
  const roomId = params.roomId as string;

  if (!roomId) {
    return (
      <div className="w-screen h-screen bg-dark flex items-center justify-center">
        <p className="text-primary">Invalid live stream</p>
      </div>
    );
  }

  return <LiveStreamViewer roomId={roomId} />;
}

export default function LiveStreamPage() {
  return (
    <Suspense fallback={<div className="w-screen h-screen bg-dark flex items-center justify-center">
      <p className="text-primary">Loading...</p>
    </div>}>
      <LiveStreamPageContent />
    </Suspense>
  );
}

