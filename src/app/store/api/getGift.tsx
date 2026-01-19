// src/hooks/useGifts.ts
import { useInfiniteQuery } from "@tanstack/react-query";
import axios from "axios";
import Cookies from "js-cookie";
import { GetGiftResponse } from "@/app/types/Gift";

const fetchGifts = async ({
  pageParam = 1,
  categoryId,
}: {
  pageParam?: number;
  categoryId: number | null;
}): Promise<GetGiftResponse> => {
  const token = Cookies.get("AegisLive_auth_token");

  const { data } = await axios.post(
    `${process.env.NEXT_PUBLIC_API_URL}/gift/get-gift`,
    { page: pageParam, gift_category_id: categoryId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  return data;
};

export const useGifts = (categoryId: number | null) => {
  return useInfiniteQuery<GetGiftResponse>({
    queryKey: ["gifts", categoryId],
    //@ts-ignore
    queryFn: ({ pageParam }) => fetchGifts({ pageParam, categoryId }),
    enabled: !!categoryId,
    initialPageParam: 1, 
    getNextPageParam: (lastPage) => {
      const { Pagination } = lastPage?.data || {};
      if (!Pagination) return undefined;

      if (Pagination.current_page < Pagination.total_pages) {
        return Pagination.current_page + 1;
      }
      return undefined;
    },
  });
};
