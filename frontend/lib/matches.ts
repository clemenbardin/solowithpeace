import { formatStay } from './trips';

export type Person = {
  id: string;
  firstName: string;
  avatar_initials?: string;
  role: string;
  bio: string;
  interests: string[];
};

export type ContactStatus = 'pending' | 'accepted' | 'declined';

export type Match = {
  person: Person;
  score: number;
  sharedInterests: string[];
  weekdays: string[] | null;
  contact: { status: ContactStatus; direction: 'sent' | 'received' } | null;
};

export type Contact = {
  id: string;
  direction: 'sent' | 'received';
  status: ContactStatus;
  score: number;
  city: string;
  startDate: string | null; // masquées tant que la personne contactée n'a pas accepté
  endDate: string | null;
  conversation: { unread: number; archived: boolean } | null; // seulement si le contact est accepté
  person: Person;
};

export const whereAndWhen = ({ city, startDate, endDate }: Contact) =>
  startDate && endDate ? `${city}, ${formatStay({ destination: city, startDate, endDate }).toLowerCase()}` : city;
