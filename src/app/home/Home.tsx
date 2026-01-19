"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { HiChevronUp, HiChevronDown } from "react-icons/hi2";

import { useAppDispatch, useAppSelector } from "../utils/hooks";
import { showModal } from "../store/Slice/ModalsSlice";
import { setHashtag, setUserId } from "../store/Slice/UserIdHashtagIdSlice";
import { setActiveReelId } from "../store/Slice/ActiveCommentBox";

import ActionButtons from "./ActionButtons";
import ReelSkeleton from "../components/Shimmer/ReelSkeleton";

import useApiPost from "../hooks/postData";
import { Pagination, SocialMediaResponse, SocialRecord } from "../types/Reels";
import formatDateTime from "../components/formatDates/DateMonthTime";
import {
  resetReelsRefresh,
} from "../store/Slice/fetchFollowReelsSlice";
import DeleteSocial from "./DeleteSocial";
import { toast } from "react-toastify";
import { setMusicData } from "../store/Slice/ViewAudioSlice";

// Helper to safely get cookies
const getCookie = (name: string): string | undefined => {
  if (typeof document === 'undefined') return undefined;
  
  try {
    const Cookies = require('js-cookie');
    return Cookies.default?.get(name) || Cookies.get?.(name);
  } catch (error) {
    console.error('Error getting cookie:', error);
    return undefined;
  }
};

// Helper to convert old IP URLs to production domain
const convertUrlToDomain = (url: string): string => {
  if (!url) return url;
  
  // Convert old IP addresses to production domain
  const oldIpPatterns = [
    /http:\/\/151\.243\.116\.51:3000\//gi,
    /http:\/\/151\.243\.116\.51:3002\//gi,
    /http:\/\/192\.168\.0\.69:3005\//gi,
  ];
  
  let convertedUrl = url;
  oldIpPatterns.forEach(pattern => {
    convertedUrl = convertedUrl.replace(pattern, 'https://aegislive.com/');
  });
  
  return convertedUrl;
};

function Home() {
  const dispatch = useAppDispatch();
  const router = useRouter();

  const [isMounted, setIsMounted] = useState(false);
  const [token, setToken] = useState<string | undefined>(undefined);
  const [MyUserId, setMyUserId] = useState<string | undefined>(undefined);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const observer = useRef<IntersectionObserver | null>(null);

  const [reels, setReels] = useState<SocialRecord[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [muted, setMuted] = useState(true);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasInitialLoad, setHasInitialLoad] = useState(false);
  const isUploadVideoOpen = useAppSelector((state) => state.modals.UploadVideo);

  const [expandedCaptions, setExpandedCaptions] = useState<{
    [key: string]: boolean;
  }>({});

  // Track which reels have had views recorded to prevent duplicate API calls
  const viewsRecordedRef = useRef<Set<number>>(new Set());

  const { postData } = useApiPost();

  // Initialize client-side only data
  useEffect(() => {
    setIsMounted(true);
    setToken(getCookie("AegisLive_auth_token"));
    setMyUserId(getCookie("AegisLive_user_id"));
  }, []);

  const toggleCaption = (id: number) => {
    setExpandedCaptions((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const refreshReels = useAppSelector((state) => state.follow.refreshReels);
  const followingCount = useAppSelector(
    (state) => state.followFollowingSlice.followingCount
  );

  const fetchReels = useCallback(async (
    pageNumber: number,
    fetchFollowingOnly = followingCount > 0
  ) => {
    if (!isMounted) {
      console.log('⏳ Skipping fetch - component not mounted yet');
      return;
    }

    setIsLoading(true);
    console.log('🚀 fetchReels called with:', { pageNumber, fetchFollowingOnly, followingCount });

    try {
      let endpoint = "";
      let body = {};

      if (fetchFollowingOnly) {
        endpoint = "/social/get-social-of-followers";
        body = token
          ? { page: pageNumber }
          : { order: "random", page: pageNumber };
      } else {
        endpoint = token ? "/social/get-social" : "/social/get-social-noauth";
        body = token
          ? { social_type: "reel", page: pageNumber }
          : { order: "random", page: pageNumber };
      }

      console.log(`📡 Fetching reels from: ${endpoint}`, { body, fetchFollowingOnly, pageNumber });

      const res: SocialMediaResponse = await postData(endpoint, body);

      console.log("✅ API Response:", res);

      if (res?.status) {
        // Validate and filter records
        const validRecords = res.data.Records.filter((record: SocialRecord) => {
          const hasValidMedia = record.Media && record.Media.length > 0 && record.Media[0]?.media_location;
          const hasUser = record.User && record.User.user_id;
          
          if (!hasValidMedia) {
            console.warn("⚠️ Skipping reel without valid media:", record.social_id);
          }
          if (!hasUser) {
            console.warn("⚠️ Skipping reel without user data:", record.social_id);
          }
          
          return hasValidMedia && hasUser;
        });

        console.log(`📊 Valid records: ${validRecords.length} out of ${res.data.Records.length}`);

        // If result from followers endpoint is empty AND user is following no one, fallback
        if (
          fetchFollowingOnly &&
          validRecords.length === 0 &&
          followingCount === 0
        ) {
          console.log("🔄 Fallback to public reels - no following");
          fetchReels(1, false);
          return;
        }

        // If we got data but all records were invalid, show empty state
        if (res.data.Records.length > 0 && validRecords.length === 0) {
          console.warn("❌ All reels were filtered out due to missing data");
        }

        // Convert old IP URLs to production domain
        const convertedRecords = validRecords.map(record => ({
          ...record,
          Media: record.Media?.map(media => ({
            ...media,
            media_location: convertUrlToDomain(media.media_location)
          })) || []
        }));

        setReels((prev) =>
          pageNumber === 1 ? convertedRecords : [...prev, ...convertedRecords]
        );
        setPagination(res.data.Pagination);
        setPage(pageNumber);
        
        console.log(`✅ Loaded ${convertedRecords.length} reels. Total: ${pageNumber === 1 ? convertedRecords.length : 'previous + ' + convertedRecords.length}`);
      } else {
        console.error("❌ API returned status false:", res?.message);
        if (isMounted) {
          toast.error(res?.message || "Failed to load reels");
        }
      }
    } catch (err) {
      console.error("💥 Error fetching reels:", err);
      if (isMounted) {
        toast.error("Failed to load reels. Please try again.");
      }
    } finally {
      setIsLoading(false);
      setHasInitialLoad(true);
    }
  }, [token, postData, followingCount, isMounted]);

  // ✅ Initial load on mount - only after client-side hydration
  useEffect(() => {
    if (isMounted && !hasInitialLoad) {
      console.log('🎬 Initial load triggered');
      fetchReels(1);
    }
  }, [isMounted, hasInitialLoad, fetchReels]);

  // ✅ Handle refresh reels
  useEffect(() => {
    if (refreshReels && isMounted) {
      console.log('🔄 Refresh reels triggered');
      // Reset views tracking when refreshing reels
      viewsRecordedRef.current.clear();
      fetchReels(1, true);
      dispatch(resetReelsRefresh());
    }
  }, [refreshReels, dispatch, fetchReels, isMounted]);

  // route to user profile
  const handleUserRoute = (userId: number) => {
    if (!token) {
      dispatch(showModal("Signin"));
    } else {
      dispatch(setUserId(userId));
      router.push(`/profile/${userId}`);
    }
  };

  // Follow Unfollow
  const handleFollowUnfollow = async (userId: number, isFollowed: boolean) => {
    if (!token) {
      dispatch(showModal("Signin"));
    } else {
      try {
        // Update UI immediately (optimistic)
        setReels((prev) =>
          prev.map((r) =>
            r.user_id === userId ? { ...r, isFollowing: !isFollowed } : r
          )
        );

        // Call API
        const res = await postData("/follow/follow-unfollow", {
          user_id: userId,
        });

        if (res.status) {
          toast.success(res.message);
        } else {
          // If API failed, revert UI
          setReels((prev) =>
            prev.map((r) =>
              r.user_id === userId ? { ...r, isFollowing: isFollowed } : r
            )
          );
          toast.error(res.message || "Failed to update follow status");
        }
      } catch (error) {
        // Revert UI on error
        setReels((prev) =>
          prev.map((r) =>
            r.user_id === userId ? { ...r, isFollowing: isFollowed } : r
          )
        );

        toast.error("Something went wrong");
      }
    }
  };

  // Setup observer for auto-play
  const videoRefs = useRef<(HTMLDivElement | null)[]>([]);

  const observeReels = useCallback(() => {
    if (!isMounted) return;
    
    if (observer.current) observer.current.disconnect();

    observer.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = Number(entry.target.getAttribute("data-index"));
          const video = entry.target.querySelector("video") as HTMLVideoElement;

          if (entry.isIntersecting) {
            video?.play().catch(e => console.log('Video play prevented:', e));
            setCurrentIndex(index);
            setPlayingIndex(index);

            const visibleReel = reels[index];
            if (visibleReel) {
              // Dispatch active reel
              dispatch(
                setActiveReelId({
                  activeReelId: visibleReel.social_id,
                  activeReelUserId: visibleReel.user_id,
                })
              );

              // Call add-views API only once per reel
              if (!viewsRecordedRef.current.has(visibleReel.social_id)) {
                viewsRecordedRef.current.add(visibleReel.social_id);
                postData("/social/add-views", {
                  social_ids: visibleReel.social_id,
                }).catch(e => console.log('Views API error:', e));
              }
            }

            // Fetch more reels when near end
            if (
              index >= reels.length - 2 &&
              pagination &&
              page < pagination.total_pages &&
              !isLoading
            ) {
              console.log('📥 Loading more reels...', { currentPage: page, totalPages: pagination.total_pages });
              fetchReels(page + 1);
            }
          } else {
            video?.pause();
          }
        });
      },
      {
        root: scrollContainerRef.current,
        threshold: 0.8,
      }
    );

    videoRefs.current.forEach((ref) => {
      if (ref) observer.current?.observe(ref);
    });
  }, [isMounted, dispatch, postData, reels, pagination, page, isLoading, fetchReels]);

  useEffect(() => {
    if (isMounted) {
      observeReels();
    }
    
    return () => {
      if (observer.current) {
        observer.current.disconnect();
      }
    };
  }, [observeReels, isMounted]);

  // Handle volume of reel
  useEffect(() => {
    if (!isMounted) return;
    
    videoRefs.current.forEach((ref) => {
      const video = ref?.querySelector("video") as HTMLVideoElement | null;
      if (video) {
        video.muted = muted;
      }
    });
  }, [muted, reels, isMounted]);

  // Always mute when upload modal is open
  useEffect(() => {
    if (isUploadVideoOpen) {
      setMuted(true);
    }
  }, [isUploadVideoOpen]);

  // Don't render anything until mounted (prevent SSR hydration issues)
  if (!isMounted) {
    return (
      <>
        {Array(3)
          .fill(0)
          .map((_, idx) => (
            <ReelSkeleton key={idx} />
          ))}
      </>
    );
  }

  if (isLoading && reels.length === 0) {
    return (
      <>
        {Array(3)
          .fill(0)
          .map((_, idx) => (
            <ReelSkeleton key={idx} />
          ))}
      </>
    );
  }

  if (!isLoading && reels.length === 0 && hasInitialLoad) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <Image src="/home/Empty.png" width={30} height={30} alt="empty" />
        <h2 className="text-base font-semibold text-dark">No Reels</h2>
        <p className="text-sm mt-1 text-center text-gray">
          No Reels to show. Start following other users.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="relative h-screen w-full bg-[#F6F9FB]">
        <div
          className="h-screen overflow-y-scroll snap-y snap-mandatory scrollbar-hide"
          ref={scrollContainerRef}
        >
          {reels.map((reel, index) => (
            <div
              key={reel.social_id}
              ref={(el) => { videoRefs.current[index] = el; }}
              data-index={index}
              className="relative h-screen snap-start flex justify-center gap-4 items-center"
            >
              <div className="relative w-full h-screen overflow-hidden bg-dark md:max-w-lg">
                {/* Video */}
                <video
                  src={reel?.Media[0]?.media_location}
                  className="w-full h-full object-cover"
                  loop
                  playsInline
                  preload="metadata"
                  onClick={(e) => {
                    const video = e.currentTarget;
                    if (video.paused) {
                      video.play().catch(e => console.log('Play prevented:', e));
                      setPlayingIndex(index);
                    } else {
                      video.pause();
                      setPlayingIndex(null);
                    }
                  }}
                />

                {/* Mute button */}
                <button
                  onClick={() => setMuted((prev) => !prev)}
                  className="absolute cursor-pointer sm:bottom-4 bottom-12 sm:right-4 right-3 bg-dark/50 text-primary p-2 text-xs rounded-full z-20"
                >
                  <Image
                    src={muted ? "/home/muted.png" : "/home/unmuted.png"}
                    height={20}
                    width={20}
                    alt="muted"
                  />
                </button>

                {/* Overlay Play Icon */}
                {playingIndex !== index && (
                  <div
                    className="absolute inset-0 flex items-center justify-center cursor-pointer"
                    onClick={() => {
                      const video = videoRefs.current[index]?.querySelector(
                        "video"
                      ) as HTMLVideoElement;
                      if (video) {
                        video.play().catch(e => console.log('Play prevented:', e));
                        setPlayingIndex(index);
                      }
                    }}
                  >
                    <Image
                      src="/home/play.png"
                      alt="play"
                      width={60}
                      height={60}
                      className="bg-dark/[0.3] rounded-full p-4"
                    />
                  </div>
                )}

                {/* Caption + Username */}
                <div
                  className="absolute md:bottom-0 pb-6 bottom-9 left-0 px-4 text-primary w-full space-y-2
                bg-gradient-to-t from-[#000000cc] via-[#00000080] to-transparent z-10"
                >
                  <div className="flex items-center gap-2 mb-4">
                    {/* username and music */}
                    <div className="flex flex-col">
                      <span
                        className="cursor-pointer text-sm inline-block drop-shadow"
                        onClick={() => handleUserRoute(reel.User.user_id)}
                      >
                        {reel.User.user_name}
                      </span>
                      {/* music */}
                      {reel.Music != null && (
                        <>
                          <div className="flex gap-1 place-items-center">
                            <Image
                              src="/ReelBoost/AddMusic.png"
                              alt="music"
                              height={0}
                              width={10}
                              className="w-3 h-3"
                            />
                            <span
                              className="cursor-pointer text-xs gap-2 inline-block drop-shadow max-w-[190px] truncate"
                              onClick={() => {
                                if (!token) {
                                  dispatch(showModal("Signin"));
                                } else {
                                  dispatch(showModal("ViewAudio"));
                                  dispatch(
                                    setMusicData({
                                      musicId: reel.Music?.music_id,
                                      musicName: reel?.Music?.music_title,
                                      musicImage: reel?.Music?.music_thumbnail,
                                      total_socials: reel?.Music?.total_use,
                                    })
                                  );
                                }
                              }}
                            >
                              {reel.Music?.music_title}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                    {/* Follow Following button */}
                    {reel.user_id != Number(MyUserId) && (
                      <button
                        onClick={() =>
                          handleFollowUnfollow(
                            reel.user_id,
                            reel.isFollowing === true
                          )
                        }
                        className={`cursor-pointer text-[12px] text-primary rounded-xl font-normal inline-block drop-shadow w-16 py-1.5 ${
                          reel.isFollowing === true
                            ? "border border-primary"
                            : "bg-main-green"
                        }`}
                      >
                        {reel.isFollowing === true ? "Following" : "Follow"}
                      </button>
                    )}
                  </div>

                  {/* Caption */}
                  {reel?.social_desc != "" && (
                    <div className="text-sm text-primary pointer-events-auto max-w-[80%] md:max-w-[24rem]">
                      <p
                        className={`leading-tight drop-shadow ${
                          expandedCaptions[reel.social_id] ? "" : "line-clamp-1"
                        } transition-all duration-200`}
                      >
                        {reel.social_desc.split(/(\s+)/).map((part, index) =>
                          part.startsWith("#") ? (
                            <span
                              key={index}
                              className="text-main-green cursor-pointer"
                              onClick={() => {
                                dispatch(
                                  setHashtag({
                                    hashtag_name: part.replace("#", ""),
                                  })
                                );
                                router.push("/explore");
                              }}
                            >
                              {part}
                            </span>
                          ) : (
                            part
                          )
                        )}
                      </p>

                      {reel.social_desc?.length > 100 && (
                        <button
                          className="text-[#ABABAB] text-xs font-medium cursor-pointer"
                          onClick={() => toggleCaption(reel.social_id)}
                        >
                          {expandedCaptions[reel.social_id] ? "less" : "more"}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Date and Location */}
                  <div className="flex gap-2 place-items-center">
                    {/* Date */}
                    <div className="flex gap-1 place-items-center">
                      <Image
                        src="/home/calendar.png"
                        alt="calendar"
                        width={16}
                        height={16}
                      />
                      <p className="text-[12px] drop-shadow">
                        {formatDateTime(reel.createdAt)}
                      </p>
                    </div>

                    {reel.location && (
                      <>
                        <div className="w-1 h-1 bg-primary rounded-full" />
                        {/* Loc */}
                        <div className="flex gap-1 place-items-center max-w-[250px]">
                          <Image
                            src="/home/locationW.png"
                            alt="location"
                            width={16}
                            height={16}
                          />
                          <p className="text-[12px] drop-shadow truncate">
                            {reel?.location}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Action Buttons → On phone floats right side, on desktop stays outside */}
                <div className="absolute right-2 sm:top-1 -top-28 flex flex-col gap-4 z-20 md:hidden">
                  <ActionButtons
                    reel={reel}
                    setReels={setReels}
                    user_id={reel.User.user_id}
                  />
                </div>
              </div>

              {/* Desktop Action Buttons (outside reel box) */}
              <div className="hidden md:block">
                <ActionButtons
                  reel={reel}
                  setReels={setReels}
                  user_id={reel.User.user_id}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Scroll Controls */}
        <div className="fixed right-4 top-1/2 -translate-y-1/2 hidden z-50 md:flex flex-col gap-4">
          <button
            onClick={() =>
              videoRefs.current[currentIndex - 1]?.scrollIntoView({
                behavior: "smooth",
              })
            }
            disabled={currentIndex === 0}
            className="bg-dark/[0.08] p-2 rounded-full cursor-pointer disabled:opacity-50"
          >
            <HiChevronUp className="text-dark text-xl" />
          </button>
          <button
            onClick={() =>
              videoRefs.current[currentIndex + 1]?.scrollIntoView({
                behavior: "smooth",
              })
            }
            disabled={currentIndex === reels.length - 1}
            className="bg-dark/[0.08] p-2 rounded-full cursor-pointer disabled:opacity-50"
          >
            <HiChevronDown className="text-dark text-xl" />
          </button>
        </div>
      </div>
      <DeleteSocial setReels={setReels} />
    </>
  );
}

export default Home;