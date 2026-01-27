"use client";
import { useState } from "react";
import { Dialog, TextField, Button, RadioGroup, FormControlLabel, Radio } from "@mui/material";
import { FiX } from "react-icons/fi";

interface StartLiveDialogProps {
  open: boolean;
  onClose: () => void;
  onStartLive: (liveData: {
    title: string;
    coverImage: File | null;
    liveType: "video" | "audio";
  }) => void;
}

export default function StartLiveDialog({ open, onClose, onStartLive }: StartLiveDialogProps) {
  const [title, setTitle] = useState("");
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState<string>("");
  const [liveType, setLiveType] = useState<"video" | "audio">("video");
  const [errors, setErrors] = useState<{ title?: string }>({});

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const validateForm = () => {
    const newErrors: { title?: string } = {};
    if (!title.trim()) {
      newErrors.title = "Live title is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleStartLive = () => {
    if (validateForm()) {
      onStartLive({
        title,
        coverImage,
        liveType,
      });
    }
  };

  const handleClose = () => {
    setTitle("");
    setCoverImage(null);
    setCoverImagePreview("");
    setLiveType("video");
    setErrors({});
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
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
          <h2 className="text-lg font-semibold text-primary">Start Live Stream</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-primary transition"
          >
            <FiX size={24} />
          </button>
        </div>

        {/* Form */}
        <div className="space-y-5">
          {/* Live Title */}
          <div>
            <label className="block text-sm font-medium text-primary mb-2">
              Live Title <span className="text-red-500">*</span>
            </label>
            <TextField
              fullWidth
              placeholder="Enter live stream title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) {
                  setErrors({ ...errors, title: undefined });
                }
              }}
              error={!!errors.title}
              helperText={errors.title}
              sx={{
                "& .MuiOutlinedInput-root": {
                  color: "#ffffff",
                  backgroundColor: "#2a2a2a",
                  "& fieldset": {
                    borderColor: "#444444",
                  },
                  "&:hover fieldset": {
                    borderColor: "#666666",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: "#f97316",
                  },
                },
                "& .MuiOutlinedInput-input::placeholder": {
                  color: "#999999",
                  opacity: 1,
                },
                "& .MuiFormHelperText-root": {
                  color: "#ef4444",
                },
              }}
            />
          </div>

          {/* Cover Image */}
          <div>
            <label className="block text-sm font-medium text-primary mb-2">
              Cover Image
            </label>
            <div className="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center cursor-pointer hover:border-primary transition">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
                id="cover-image-input"
              />
              <label htmlFor="cover-image-input" className="block cursor-pointer">
                {coverImagePreview ? (
                  <div className="space-y-2">
                    <img
                      src={coverImagePreview}
                      alt="Cover preview"
                      className="w-full h-40 object-cover rounded"
                    />
                    <p className="text-sm text-gray-400">Click to change image</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-primary">📷 Upload Cover Image</p>
                    <p className="text-xs text-gray-500">PNG, JPG up to 5MB</p>
                  </div>
                )}
              </label>
            </div>
          </div>

          {/* Live Type Selection */}
          <div>
            <label className="block text-sm font-medium text-primary mb-3">
              Stream Type <span className="text-red-500">*</span>
            </label>
            <RadioGroup
              value={liveType}
              onChange={(e) => setLiveType(e.target.value as "video" | "audio")}
            >
              <div className="space-y-3">
                <div className="flex items-center p-3 border border-gray-600 rounded-lg hover:bg-gray-900/50 transition cursor-pointer">
                  <FormControlLabel
                    value="video"
                    control={
                      <Radio
                        sx={{
                          color: "#999",
                          "&.Mui-checked": {
                            color: "#f97316",
                          },
                        }}
                      />
                    }
                    label={
                      <div className="ml-2">
                        <p className="font-medium text-primary">🎥 Video Live</p>
                        <p className="text-xs text-gray-500">Stream with video and audio</p>
                      </div>
                    }
                  />
                </div>

                <div className="flex items-center p-3 border border-gray-600 rounded-lg hover:bg-gray-900/50 transition cursor-pointer">
                  <FormControlLabel
                    value="audio"
                    control={
                      <Radio
                        sx={{
                          color: "#999",
                          "&.Mui-checked": {
                            color: "#f97316",
                          },
                        }}
                      />
                    }
                    label={
                      <div className="ml-2">
                        <p className="font-medium text-primary">🎙️ Audio Live</p>
                        <p className="text-xs text-gray-500">Stream with audio only</p>
                      </div>
                    }
                  />
                </div>
              </div>
            </RadioGroup>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 mt-7 pt-4 border-t border-gray-700">
          <button
            onClick={handleClose}
            className="flex-1 px-4 py-2.5 rounded-lg border border-gray-600 text-primary hover:bg-gray-900/50 transition font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleStartLive}
            className="hover:cursor-pointer flex-1 px-4 py-2.5 rounded-lg bg-green text-grey hover:bg-green transition font-medium"
          >
            Start Live Stream
          </button>
        </div>
      </div>
    </Dialog>
  );
}
