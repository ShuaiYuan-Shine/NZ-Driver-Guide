import React, { useState, useRef, TouchEvent } from 'react';
import { Trash2 } from 'lucide-react';

interface SwipeableCityCardProps {
  children: React.ReactNode;
  onDelete: () => void;
  onClick: () => void;
  isExpanded: boolean;
}

export const SwipeableCityCard: React.FC<SwipeableCityCardProps> = ({ 
  children, 
  onDelete, 
  onClick,
  isExpanded 
}) => {
  const [translateX, setTranslateX] = useState(0);
  const startX = useRef<number | null>(null);
  const currentX = useRef<number | null>(null);
  const isDragging = useRef(false);
  
  // Threshold to trigger delete reveal
  const SWIPE_THRESHOLD = -80;
  // Maximum drag distance
  const MAX_DRAG = -100;

  const handleTouchStart = (e: TouchEvent) => {
    // If expanded, disable swiping to prevent interaction conflicts
    if (isExpanded) return;
    
    startX.current = e.touches[0].clientX;
    currentX.current = e.touches[0].clientX;
    isDragging.current = false;
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (isExpanded || startX.current === null) return;

    const touchX = e.touches[0].clientX;
    const deltaX = touchX - startX.current;
    
    // Check if movement is horizontal enough to be considered a swipe
    // This helps preserve vertical scrolling
    if (!isDragging.current) {
        // Simple check to see if user is trying to swipe horizontally
        if (Math.abs(deltaX) > 5) {
            isDragging.current = true;
        }
    }

    if (isDragging.current) {
      // Allow dragging to the left (negative values)
      // If already open (SWIPE_THRESHOLD), allow dragging back to 0
      let newTranslate = deltaX;
      
      // If we started from an open state (roughly), adjust logic if needed, 
      // but simpler to just assume start from 0 for this specific "reveal" interaction
      
      // Clamp values
      if (newTranslate > 0) newTranslate = 0;
      if (newTranslate < MAX_DRAG) newTranslate = MAX_DRAG;
      
      setTranslateX(newTranslate);
    }
  };

  const handleTouchEnd = () => {
    if (isExpanded) return;
    
    startX.current = null;
    currentX.current = null;
    isDragging.current = false;

    // Snap to open or closed
    if (translateX < SWIPE_THRESHOLD / 2) {
      setTranslateX(SWIPE_THRESHOLD);
    } else {
      setTranslateX(0);
    }
  };

  const handleClick = () => {
    // If swiped open, close it
    if (translateX < 0) {
      setTranslateX(0);
      return;
    }
    // Otherwise toggle expand
    onClick();
  };

  return (
    <div className="relative overflow-hidden rounded-xl mb-4 group">
      {/* Background Action Layer */}
      <div className="absolute inset-0 flex items-center justify-end bg-red-500 rounded-xl pr-5">
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="flex flex-col items-center text-white"
        >
          <Trash2 size={20} />
          <span className="text-[10px] font-bold mt-1">DELETE</span>
        </button>
      </div>

      {/* Foreground Content Layer */}
      <div
        className="relative bg-white transition-transform duration-200 ease-out rounded-xl border border-slate-200"
        style={{ transform: `translateX(${translateX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div onClick={handleClick}>
           {children}
        </div>
      </div>
    </div>
  );
};