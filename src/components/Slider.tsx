import React from 'react';
import { motion } from 'motion/react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  onChange: (value: number) => void;
  onReset: () => void;
  unit?: string;
  id: string;
  small?: boolean;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  onChange,
  onReset,
  unit = '',
  id,
  small = false
}) => {
  return (
    <div className={`${small ? 'mb-4' : 'mb-6'} group`} id={id}>
      <div className="flex justify-between items-end mb-1.5">
        <span className={`${small ? 'text-[9px]' : 'text-[11px]'} uppercase tracking-wider font-semibold text-gray-500 group-hover:text-gray-300 transition-colors`}>
          {label}
        </span>
        <div className="flex items-center gap-2">
          <button 
            onClick={onReset}
            className={`font-mono ${small ? 'text-[9px]' : 'text-[11px]'} text-red-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:underline`}
          >
            {value > defaultValue ? '+' : ''}{value}{unit}
          </button>
          <span className={`font-mono ${small ? 'text-[9px]' : 'text-[11px]'} text-gray-400 group-hover:hidden`}>
            {value > defaultValue ? '+' : ''}{value}{unit}
          </span>
        </div>
      </div>
      <div className="relative flex items-center h-3">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={`w-full ${small ? 'h-[1px]' : 'h-[2px]'} bg-[#333] appearance-none cursor-pointer outline-none accent-red-500 hover:bg-[#444] transition-colors`}
        />
        {/* Midpoint marker for bidirectional sliders */}
        {min < 0 && max > 0 && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1px] h-2 bg-gray-600 pointer-events-none opacity-50" />
        )}
      </div>
    </div>
  );
};
