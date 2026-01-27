"use client";
import { Dialog } from "@mui/material";
import { FiX } from "react-icons/fi";
import { useState } from "react";

interface Gift {
  id: number;
  name: string;
  emoji: string;
  price: number;
}

const GIFTS: Gift[] = [
  { id: 1, name: "Rose", emoji: "🌹", price: 10 },
  { id: 2, name: "Heart", emoji: "❤️", price: 20 },
  { id: 3, name: "Star", emoji: "⭐", price: 30 },
  { id: 4, name: "Fire", emoji: "🔥", price: 50 },
  { id: 5, name: "Diamond", emoji: "💎", price: 100 },
  { id: 6, name: "Crown", emoji: "👑", price: 200 },
  { id: 7, name: "Flower", emoji: "🌸", price: 15 },
  { id: 8, name: "Cake", emoji: "🎂", price: 25 },
  { id: 9, name: "Gift", emoji: "🎁", price: 40 },
  { id: 10, name: "Rocket", emoji: "🚀", price: 75 },
  { id: 11, name: "Airplane", emoji: "✈️", price: 60 },
  { id: 12, name: "Yacht", emoji: "🛥️", price: 150 },
];

interface GiftModalProps {
  open: boolean;
  onClose: () => void;
  onSendGift: (gift: Gift) => void;
}

export default function GiftModal({ open, onClose, onSendGift }: GiftModalProps) {
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);

  const handleSendGift = () => {
    if (selectedGift) {
      onSendGift(selectedGift);
      setSelectedGift(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2,
          backgroundColor: "#1a1a1a",
        },
      }}
    >
      <div className="p-6 bg-dark">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold text-primary">🎁 Send a Gift</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-primary">
            <FiX size={24} />
          </button>
        </div>

        {/* Gifts Grid */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {GIFTS.map((gift) => (
            <button
              key={gift.id}
              onClick={() => setSelectedGift(gift)}
              className={`p-3 rounded-lg flex flex-col items-center gap-2 transition ${
                selectedGift?.id === gift.id
                  ? "bg-orange-500 border-2 border-orange-600"
                  : "bg-gray-800 border-2 border-gray-700 hover:border-gray-600"
              }`}
            >
              <span className="text-3xl">{gift.emoji}</span>
              <div>
                <p className="text-xs font-medium text-primary">{gift.name}</p>
                <p className="text-xs text-gray-400">${gift.price}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Selected Gift Info */}
        {selectedGift && (
          <div className="bg-gray-800 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-5xl">{selectedGift.emoji}</span>
              <div>
                <p className="text-primary font-semibold">{selectedGift.name}</p>
                <p className="text-orange-500 font-bold">${selectedGift.price}</p>
              </div>
            </div>
            <p className="text-sm text-gray-400">
              Send this gift to support the streamer and show your appreciation!
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-lg border border-gray-600 text-primary hover:bg-gray-900/50 transition font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleSendGift}
            disabled={!selectedGift}
            className="flex-1 px-4 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-gray-600 text-white transition font-medium"
          >
            Send Gift
          </button>
        </div>
      </div>
    </Dialog>
  );
}
