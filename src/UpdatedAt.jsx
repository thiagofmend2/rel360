import React from 'react';
import { CalendarDays } from 'lucide-react';
import './updated-at.css';

// Mostra "Dados atualizados em: dd/mm/aaaa" no topo da página.
export default function UpdatedAt({ date }) {
  if (!date) return null;
  const [y, m, d] = date.split('-');
  return (
    <div className="updatedAt">
      <CalendarDays size={15} />
      <span>Dados atualizados em: <b>{`${d}/${m}/${y}`}</b></span>
    </div>
  );
}
