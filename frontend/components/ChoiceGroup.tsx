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
      <legend className="font-semibold">{legend}</legend>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-muted bg-white px-4 text-sm font-medium transition-colors hover:bg-mist has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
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
