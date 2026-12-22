import { CITIES } from '../lib/cities';
import { TextField } from './AuthShell';

export default function CityField({ label, value, onChange }: { label: string; value: string; onChange: (city: string) => void }) {
  return (
    <>
      <TextField id="city" label={label} list="cities" autoComplete="off" required maxLength={80} placeholder="Barcelone" value={value} onChange={(e) => onChange(e.target.value)} />
      <datalist id="cities">
        {CITIES.map((city) => <option key={city} value={city} />)}
      </datalist>
    </>
  );
}
