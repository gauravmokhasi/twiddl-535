"use client";

interface ClueChipProps {
  color: "green" | "orange" | "red" | "gray";
  children: React.ReactNode;
}

export function ClueChip({ color, children }: ClueChipProps) {
  const colorClasses: Record<string, string> = {
    green: "bg-green-100 text-green-800",
    orange: "bg-orange-100 text-orange-800",
    red: "bg-red-100 text-red-800",
    gray: "bg-gray-100 text-gray-600",
  };
  return (
    <span className={`px-2 py-1 rounded border text-xs font-medium ${colorClasses[color]}`}>
      {children}
    </span>
  );
}
