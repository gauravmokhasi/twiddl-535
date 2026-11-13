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
        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-lg"
        autoComplete="off"
        spellCheck={false}
      />
      {open && results.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-white rounded-lg shadow-lg border border-gray-200 max-h-64 overflow-y-auto">
          {results.map((r) => (
            <button
              key={r.id}
              onClick={() => onResultSelect(r)}
              className="w-full text-left px-4 py-3 hover:bg-gray-100 border-b border-gray-100 last:border-b-0 text-sm"
            >
              <div className="font-medium">{r.name}</div>
              {r.state && r.chamber && (
                <div className="text-xs text-gray-500">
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