"use client";
import { MdVideocam, MdCameraswitch, MdShare, MdPersonAdd } from "react-icons/md";
import React from "react";

interface MoreOptionsMenuProps {
  onTurnOffCamera: () => void;
  onSwitchCamera: () => void;
  onShare: () => void;
  liveLink: string;
  onClose: () => void;
}

export default function MoreOptionsMenu({
  onTurnOffCamera,
  onSwitchCamera,
  onShare,
  liveLink,
  onClose,
}: MoreOptionsMenuProps) {
  const handlePKBattle = () => {
    alert("PK Battle feature coming soon!");
    onClose();
  };

  return (
    <div className="w-80 bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden z-50">
      {/* Option: Turn Off Camera */}
      <button
        onClick={() => {
          onTurnOffCamera();
          onClose();
        }}
        className="w-full px-4 py-3 hover:bg-gray-700 transition flex items-center gap-3 text-primary text-left"
      >
        <MdVideocam size={20} />
        <div>
          <p className="text-sm font-medium">Turn Off Camera</p>
          <p className="text-xs text-gray-500">Pause video broadcast</p>
        </div>
      </button>

      {/* Divider */}
      <div className="h-px bg-gray-700" />

      {/* Option: Switch Camera */}
      <button
        onClick={() => {
          onSwitchCamera();
          onClose();
        }}
        className="w-full px-4 py-3 hover:bg-gray-700 transition flex items-center gap-3 text-primary text-left"
      >
        <MdCameraswitch size={20} />
        <div>
          <p className="text-sm font-medium">Switch Camera</p>
          <p className="text-xs text-gray-500">Front ↔ Back camera</p>
        </div>
      </button>

      {/* Divider */}
      <div className="h-px bg-gray-700" />

      {/* Option: PK Battle */}
      <button
        onClick={handlePKBattle}
        className="w-full px-4 py-3 hover:bg-gray-700 transition flex items-center gap-3 text-primary text-left opacity-50 cursor-not-allowed"
      >
        <MdPersonAdd size={20} />
        <div>
          <p className="text-sm font-medium">PK Battle</p>
          <p className="text-xs text-gray-500">Coming Soon</p>
        </div>
      </button>

      {/* Divider */}
      <div className="h-px bg-gray-700" />

      {/* Option: Share */}
      <button
        onClick={() => {
          onShare();
          onClose();
        }}
        className="w-full px-4 py-3 hover:bg-gray-700 transition flex items-center gap-3 text-primary text-left"
      >
        <MdShare size={20} />
        <div>
          <p className="text-sm font-medium">Share Live</p>
          <p className="text-xs text-gray-500">Copy stream link</p>
        </div>
      </button>

      {/* Divider */}
      <div className="h-px bg-gray-700" />

      {/* Live Link Display */}
      <div className="px-4 py-3 bg-gray-900">
        <p className="text-xs text-gray-500 mb-2">Stream Link:</p>
        <div className="flex gap-2">
          <input
            type="text"
            value={liveLink}
            readOnly
            className="flex-1 bg-gray-800 text-primary text-xs px-2 py-1 rounded border border-gray-700 truncate"
          />
          <button
            onClick={() => {
              navigator.clipboard.writeText(liveLink);
              alert("Link copied!");
            }}
            className="px-3 py-1 bg-orange-500 hover:bg-orange-600 text-white text-xs rounded transition"
          >
            Copy
          </button>
        </div>
      </div>
    </div>
  );
}
