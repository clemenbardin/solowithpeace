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
  startDate: string;
  endDate: string;
  weekdays: string[] | null;
  contact: { status: ContactStatus; direction: 'sent' | 'received' } | null;
};

export type Contact = {
  id: string;
  direction: 'sent' | 'received';
  status: ContactStatus;
  score: number;
  city: string;
  startDate: string;
  endDate: string;
  person: Person;
};
