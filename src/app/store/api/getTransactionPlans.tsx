import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { TransactionPlan } from "@/app/types/Gift";
import Cookies from "js-cookie";

const fetchTransactionPlans = async (
  page: number
): Promise<TransactionPlan> => {
  const token = Cookies.get("AegisLive_auth_token");

  const { data } = await axios.post(
    `${process.env.NEXT_PUBLIC_API_URL}/transaction/get-transaction-plan`,
    { page }, // page goes in body
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  return data;
};

export const useTransactionPlans = (page: number) => {
  return useQuery<TransactionPlan>({
    queryKey: ["transactionPlans", page],
    queryFn: () => fetchTransactionPlans(page),
    // keepPreviousData: true, // prevents flicker when switching pages
    staleTime: 1000 * 60, // cache for 1 min
  });
};
