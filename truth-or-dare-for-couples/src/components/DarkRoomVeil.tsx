import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useDarkRoom } from '../utils/darkRoom';

/**
 * Dark room: a warm veil over everything, dialogs and the notes page included (it multiplies the
 * colours, so the screen gets darker and loses most of its blue), and the small print a size up and
 * a step brighter (`[data-dark-room]` in index.css). It never takes a tap.
 */
export const DarkRoomVeil: React.FC = () => {
  const on = useDarkRoom();
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute('data-dark-room', on);
    return () => root.removeAttribute('data-dark-room');
  }, [on]);
  return on ? createPortal(<div className="dark-room-veil" data-dark-room-veil aria-hidden="true" />, document.body) : null;
};
