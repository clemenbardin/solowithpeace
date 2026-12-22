type Props = {
  legend: string;
  hint?: string;
  name: string;
  options: readonly string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  multiple?: boolean;
};

export default function ChoiceGroup({ legend, hint, name, options, selected, onChange, multiple = true }: Props) {
  const toggle = (option: string) => {
    if (!multiple) return onChange([option]);
    onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  };

  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      {hint && <p className="mt-0.5 text-xs text-zinc-600">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="cursor-pointer rounded-full border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium transition hover:border-zinc-500 has-checked:border-zinc-900 has-checked:bg-zinc-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-zinc-900"
          >
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={option}
              checked={selected.includes(option)}
              onChange={() => toggle(option)}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
