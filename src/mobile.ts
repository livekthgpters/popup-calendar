import { Menu } from 'obsidian';
import type { Moment } from 'moment';
import type { OpenMode } from './types';

const LONG_PRESS_MS = 550;
const SWIPE_THRESHOLD_PX = 45;

export function bindLongPress(
  el: HTMLElement,
  date: Moment,
  onOpen: (date: Moment, mode: OpenMode) => Promise<void>,
  onSelect?: (date: Moment) => void,
): void {
  let timeoutId: number | null = null;
  let startX = 0;
  let startY = 0;
  let longPressed = false;

  const clear = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  el.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) {
      return;
    }

    const touch = event.touches[0];
    longPressed = false;
    startX = touch.clientX;
    startY = touch.clientY;

    timeoutId = window.setTimeout(() => {
      longPressed = true;
      const menu = new Menu();
      menu.addItem((item) => item.setTitle('Open').setIcon('file').onClick(() => void onOpen(date, 'current')));
      menu.addItem((item) => item.setTitle('New tab').setIcon('file-plus').onClick(() => void onOpen(date, 'tab')));
      menu.addItem((item) => item.setTitle('Split').setIcon('separator-horizontal').onClick(() => void onOpen(date, 'split')));
      if (onSelect) {
        menu.addItem((item) => item.setTitle('Select').setIcon('check-square').onClick(() => onSelect(date)));
      }
      menu.showAtPosition({ x: startX, y: startY });
      timeoutId = null;
    }, LONG_PRESS_MS);
  }, { passive: true });

  el.addEventListener('touchmove', (event) => {
    if (timeoutId === null || event.touches.length !== 1) {
      return;
    }

    const touch = event.touches[0];
    if (Math.abs(touch.clientX - startX) > 12 || Math.abs(touch.clientY - startY) > 12) {
      clear();
    }
  }, { passive: true });

  el.addEventListener('touchend', clear, { passive: true });
  el.addEventListener('touchcancel', clear, { passive: true });
  el.addEventListener('click', (event) => {
    if (!longPressed) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    longPressed = false;
  }, true);
}

export function bindSwipe(el: HTMLElement, onSwipeMonth: (delta: number) => void): void {
  let startX: number | null = null;
  let startY: number | null = null;

  el.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) {
      return;
    }

    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });

  el.addEventListener('touchend', (event) => {
    if (startX === null || startY === null || event.changedTouches.length !== 1) {
      return;
    }

    const touch = event.changedTouches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    startX = null;
    startY = null;

    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy) * 1.5) {
      return;
    }

    onSwipeMonth(dx > 0 ? -1 : 1);
  }, { passive: true });
}
