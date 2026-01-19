"use client";
import Image from "next/image";
import React, { useEffect, useState } from "react";

interface DemoComment {
  fullName: string;
  profilePic: string;
  commentContent: string;
}

const staticComments: DemoComment[] = [
  {
    fullName: "Sophia",
    profilePic: "/demo/sophia_profile_photo.jpg",
    commentContent: "Hello!!",
  },
  {
    fullName: "Olivia",
    profilePic: "/demo/olivia_profile_photo.jpg",
    commentContent: "Hello, I am here!!",
  },
  {
    fullName: "Amelia",
    profilePic: "/demo/amelia_profile_photo.jpg",
    commentContent: "Is this a giveaway live?",
  },
  {
    fullName: "Isla",
    profilePic: "/demo/isla_profile_photo.jpg",
    commentContent:
      "I am excited to have this giveaway, looking forward if I get the chance.",
  },
  {
    fullName: "Jack",
    profilePic: "/demo/jack_profile_photo.jpg",
    commentContent: "When you collaborate with channel? I am interested too.",
  },
  {
    fullName: "Mia",
    profilePic: "/demo/mia_profile_photo.jpg",
    commentContent:
      "This live is so knowledgeable, it’s good cause with knowledge and giveaway!!",
  },
  {
    fullName: "Emily",
    profilePic: "/demo/emily_profile_photo.jpg",
    commentContent:
      "Let us know soon who is lucky one to get a giveaway??",
  },
  {
    fullName: "Harry",
    profilePic: "/demo/harry_profile_photo.jpg",
    commentContent: "Waiting!!! To Start !!!",
  },
  {
    fullName: "Jaylon Calzoni",
    profilePic: "/demo/jaylon_profile_photo.png",
    commentContent: "This is next level! Absolutely love it! 👏💯",
  },
];

function DemoComments() {
  const [visibleComments, setVisibleComments] = useState<DemoComment[]>([]);

  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      if (index < staticComments.length) {
        setVisibleComments((prev) => [...prev, staticComments[index]]);
        index++;
      } else {
        clearInterval(interval);
      }
    }, 5000); 

    return () => clearInterval(interval);
  }, []);

  return (
    <>
      {visibleComments.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <Image
            src={c?.profilePic}
            alt={c?.fullName}
            width={28}
            height={28}
            className="rounded-full"
          />
          <div className="flex flex-col text-primary">
            <span className="text-sm font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,3)]">
              {c?.fullName}
            </span>
            <span className="text-xs text-primary drop-shadow-[0_1px_2px_rgba(0,0,0,3)]">
              {c?.commentContent}
            </span>
          </div>
        </div>
      ))}
    </>
  );
}

export default DemoComments;
