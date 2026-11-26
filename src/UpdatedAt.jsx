import React from 'react';
import { CalendarDays } from 'lucide-react';
import './updated-at.css';

// Topo da página: "Dados atualizados em: dd/mm/aaaa · Dados até: ..."
// date  = data da atualização (vem do updates.js)
// until = até quando vão os dados (calculado a partir dos próprios dados)
export default function UpdatedAt({ date, until }) {
  if (!date && !until) return null;
  const fmt = d => { const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y}`; };
  return (
    <div className="updatedAt">
      <CalendarDays size={15} />
      {date && <span>Dados atualizados em: <b>{fmt(date)}</b></span>}
      {date && until && <span className="sep">·</span>}
      {until && <span>Dados até: <b>{until}</b></span>}
    </div>
  );
}
