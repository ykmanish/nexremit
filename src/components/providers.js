"use client";

import { MotionConfig } from "motion/react";
import { Toaster } from "react-hot-toast";

export function Providers({ children }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 380, damping: 32 }}>
      {children}
      {/* Flat ink pills (no shadows), lime for success, coral for errors. */}
      <Toaster
        position="bottom-center"
        gutter={8}
        containerStyle={{ bottom: 24 }}
        toastOptions={{
          duration: 3200,
          style: {
            background: "var(--ink)",
            color: "var(--surface)",
            borderRadius: "999px",
            padding: "10px 16px",
            fontSize: "14px",
            boxShadow: "none",
            maxWidth: "420px",
          },
          success: { iconTheme: { primary: "#cff27f", secondary: "#0d0d0d" } },
          error: { duration: 4500, iconTheme: { primary: "#f07373", secondary: "#0d0d0d" } },
        }}
      />
    </MotionConfig>
  );
}
