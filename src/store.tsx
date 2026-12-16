import React, { createContext, useContext, useMemo, useState } from 'react';
import { firstOpenSlot, professionals, Professional } from './data';
import { useLocal } from './local';

/** O pedido que está sendo montado agora (serviço, profissional, descrição, endereço, data). */
type Booking = {
  category: string;
  setCategory: (c: string) => void;
  pro: Professional;
  setProId: (id: string) => void;
  /** Pedido sem profissional escolhido: quem aceitar primeiro atende. */
  openRequest: boolean;
  startOpenRequest: () => void;
  description: string;
  setDescription: (s: string) => void;
  address: string;
  setAddress: (s: string) => void;
  day: number;
  setDay: (n: number) => void;
  time: number;
  setTime: (n: number) => void;
  reset: () => void;
};

const Ctx = createContext<Booking | null>(null);

export function BookingProvider({ children }: { children: React.ReactNode }) {
  const { proById } = useLocal();
  const [category, setCategory] = useState('Encanador');
  const [proId, setProId] = useState<string | null>(professionals[0].id);
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('Rua das Flores, 120, Pinheiros');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState(() => firstOpenSlot(0));

  const value = useMemo<Booking>(
    () => ({
      category, setCategory,
      pro: proById(proId ?? '') ?? professionals[0],
      setProId,
      openRequest: proId === null,
      startOpenRequest: () => setProId(null),
      description, setDescription,
      address, setAddress,
      day, setDay, time, setTime,
      reset: () => { setDescription(''); setDay(0); setTime(firstOpenSlot(0)); },
    }),
    [category, proId, description, address, day, time, proById],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBooking() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBooking fora do BookingProvider');
  return v;
}
