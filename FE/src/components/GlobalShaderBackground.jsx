import React from "react";

export default function GlobalShaderBackground() {
  // Solid Bastion Monolith canvas across all routes:
  // Architectural Concrete (#ECEEF2) in Light Mode and Deep Bastion (#09090B) in Night Shift.
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none bg-[#ECEEF2] dark:bg-[#09090B] transition-colors duration-200"
    />
  );
}
