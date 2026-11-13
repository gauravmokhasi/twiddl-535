"use client";

interface FeedbackChipProps {
  color: "green" | "orange" | "red";
  children: React.ReactNode;
}

function FeedbackChip({ color, children }: FeedbackChipProps) {
  const colorClasses: Record<string, string> = {
    green: "bg-green-100 text-green-800",
    orange: "bg-orange-100 text-orange-800",
    red: "bg-red-100 text-red-800",
  };
  return (
    <span className={`px-2 py-1 rounded border text-xs font-medium ${colorClasses[color]}`}>
      {children}
    </span>
  );
}

interface GuessHistoryProps {
  guesses: any[];
}

export function GuessHistory({ guesses }: GuessHistoryProps) {
  if (guesses.length === 0) return null;

  return (
    <div className="mt-6 space-y-3">
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
        Your Guesses
      </h3>
      <div className="space-y-2">
        {guesses.map((g) => (
          <div
            key={g.guess_number}
            className="flex items-center gap-4 p-3 rounded-lg border bg-gray-50"
          >
            <span className="w-6 text-center font-mono text-sm">
              {g.guess_number}
            </span>
            <div className="grid grid-cols-6 gap-1 text-xs font-medium">
              <FeedbackChip color={g.state.color}>
                {g.state.detail}
              </FeedbackChip>
              <FeedbackChip color={g.party.color}>
                {g.party.match ? "Same party" : "Different party"}
              </FeedbackChip>
              <FeedbackChip color={g.chamber.color}>
                {g.chamber.match ? "Same chamber" : "Different chamber"}
              </FeedbackChip>
              <FeedbackChip color={g.age.color}>
                {g.age.direction} {g.age.yearsDifference}y
              </FeedbackChip>
              <FeedbackChip color={g.gender.color}>
                {g.gender.match ? "Same gender" : "Different gender"}
              </FeedbackChip>
              <FeedbackChip color={g.tenure.color}>
                {g.tenure.direction} {g.tenure.yearsDifference}y
              </FeedbackChip>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}