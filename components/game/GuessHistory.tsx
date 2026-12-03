"use client";

interface FeedbackChipProps {
  color: "correct" | "close" | "incorrect" | "neutral";
  children: React.ReactNode;
}

function FeedbackChip({ color, children }: FeedbackChipProps) {
  const colorClasses: Record<string, string> = {
    correct: "bg-correct-soft text-correct border border-correct",
    close: "bg-close-soft text-close border border-close",
    incorrect: "bg-incorrect-soft text-incorrect border border-incorrect",
    neutral: "bg-neutral-soft text-neutral border border-neutral",
  };
  return (
    <span
      className={`px-2.5 py-1 rounded-none border text-[10px] font-mono font-medium uppercase tracking-wider ${colorClasses[color]}`}
    >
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
    <div className="mt-8 space-y-4">
      <h3 className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted mb-4 border-b border-border pb-2">
        Your Guesses
      </h3>
      <div className="space-y-2">
        {guesses.map((g) => (
          <div
            key={g.guess_number}
            className="flex items-start gap-3 p-3 rounded-none border border-border bg-surface"
          >
            <span className="w-5 text-center font-mono text-sm text-muted-soft shrink-0">
              {g.guess_number}
            </span>
            <div className="grid grid-cols-7 gap-1 w-full text-xs font-medium">
              <FeedbackChip color={g.state.color}>{g.state.detail}</FeedbackChip>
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
              <FeedbackChip color="neutral">{g.name_similarity}% match</FeedbackChip>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}