import React from 'react';
import { getInitial } from '../utils/storage';

export default function Avatar({ name, src, size = 36, className = '' }) {
  return (
    <div
      className={`avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" className="avatar-img" /> : getInitial(name)}
    </div>
  );
}
