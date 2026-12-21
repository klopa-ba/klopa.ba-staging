"use client";
import { useEffect } from "react";
import { markShopSeenAction } from "@/server/actions";

/** The bell of the shop is quiet after this page was opened. */
export function ShopSeen({ branch }: { branch: string }) {
  useEffect(() => { void markShopSeenAction(branch); }, [branch]);
  return null;
}
