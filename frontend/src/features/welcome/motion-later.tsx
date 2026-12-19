"use client";

import dynamic from "next/dynamic";

/** The motion library is not part of what the page needs to appear: it is fetched once the page is up. */
export const WelcomeMotion = dynamic(() => import("./motion").then((m) => m.WelcomeMotion), { ssr: false });
