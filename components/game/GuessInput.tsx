"use client";

interface GuessInputProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  results: any[];
  open: boolean;
  onResultSelect: (politician: any) => void;
  disabled: boolean;
  placeholder: string;
}

export function GuessInput({
  value,
  onChange,
  results,
  open,
  onResultSelect,
  disabled,
  placeholder,
}: GuessInputProps) {
  return (
    <div className="relative space-y-2">
      <input
        type="text"
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
        className="w-full px-5 py-4 rounded-none border border-border focus:border-accent focus:ring-0 outline-none text-lg font-sans text-ink bg-surface placeholder:text-muted-soft transition-colors autoComplete off spellCheck false"
        autoCapitalize="words"
      />
      {open && results.length > 0 && (
        <div className="absolute z-20 w-full mt-1 bg-surface rounded-none border border-border border-t-0 shadow-2xl max-h-80 overflow-y-auto">
          {results.map((r) => (
            <button
              key={r.id}
              onClick={() => onResultSelect(r)}
              className="w-full text-left px-5 py-3.5 border-b border-border-soft last:border-b-0 text-sm font-medium text-ink hover:bg-accent-soft hover:text-ink hover:border-accent transition-colors group"
            >
              <div className="flex justify-between items-start">
                <span className="font-semibold">{r.name}</span>
                <span className="text-xs font-mono text-muted-soft">{r.state ?? ""}</span>
              </div>
              {r.state && r.chamber && (
                <div className="text-[10px] font-mono text-muted-soft mt-0.5 uppercase tracking-wider">
                  {r.state} · {r.chamber}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}