export const APPOINTMENT_TYPES = [
  { id: 'atelier', name: 'In het atelier', note: '60 min · kosteloos', label: 'In het atelier' },
  { id: 'video', name: 'Videoconsult', note: '30 min · kosteloos', label: 'Videoconsult' },
  { id: 'aan-huis', name: 'Aan huis', note: '90 min · € 150', label: 'Aan huis' },
] as const;

export type AppointmentType = (typeof APPOINTMENT_TYPES)[number]['id'];

export const SLOTS = ['10.00', '11.30', '13.00', '14.30', '16.00'];

/** Atelier open di – za. */
export const isOpenDay = (d: Date) => d.getDay() >= 2 && d.getDay() <= 6;
