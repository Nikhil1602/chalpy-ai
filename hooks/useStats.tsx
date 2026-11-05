"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { DashboardStats } from "@/types";

/* Dashboard numbers. Cached briefly and shared between the dashboard and chatbot list. */
export default function useStats() {
    return useQuery({
        queryKey: ["stats"],
        queryFn: async () => (await axios.get<DashboardStats>("/api/stats")).data,
        staleTime: 10_000,
        refetchOnWindowFocus: true,
    });
}
